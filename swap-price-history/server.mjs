import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { OFFICIAL_MINT, quoteUsd, selectExactMintPair, volumeUsd } from '../dist/swap/quote.mjs';

const PATH = '/swap/api/price-history';
const UPSTREAM = `https://api.dexscreener.com/token-pairs/v1/solana/${OFFICIAL_MINT}`;
const SECOND = 1000;
const WINDOW = 15 * 60;
const RETENTION = 24 * 60 * 60;
const STALE_AFTER = 12;

function retryAfterMs(value, now) {
  if (!value) return 0;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * SECOND : Date.parse(value) - now;
  return Number.isFinite(ms) ? Math.max(0, Math.min(ms, 2_147_483_647)) : 0;
}

export async function readQuote(fetchQuote = fetch, clock = Date.now, stop) {
  const timeout = AbortSignal.timeout(4 * SECOND);
  const signal = stop ? AbortSignal.any([stop, timeout]) : timeout;
  const response = await fetchQuote(UPSTREAM, {
    headers: { Accept: 'application/json' }, redirect: 'error', signal,
  });
  if (!response.ok) {
    const error = new Error('Quote provider returned an error');
    error.retryAfter = retryAfterMs(response.headers.get('retry-after'), clock());
    error.rateLimited = response.status === 429;
    await response.body?.cancel();
    throw error;
  }
  const pair = selectExactMintPair(await response.json());
  if (!pair) throw new Error('No valid exact-mint quote');
  return {
    second: Math.floor(clock() / SECOND),
    usd: quoteUsd(pair.priceUsd),
    volume6h: volumeUsd(pair.volume?.h6),
    volume24h: volumeUsd(pair.volume?.h24),
  };
}

export function database(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS observation (
      second INTEGER PRIMARY KEY,
      usd REAL NOT NULL,
      volume6h REAL,
      volume24h REAL
    );
    CREATE TABLE IF NOT EXISTS collector (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      failures INTEGER NOT NULL,
      resume_at INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO collector VALUES (1, 0, 0);
  `);
  const insert = db.prepare('INSERT OR IGNORE INTO observation VALUES (?, ?, ?, ?)');
  const removeOld = db.prepare('DELETE FROM observation WHERE second < ?');
  const range = db.prepare('SELECT * FROM observation WHERE second BETWEEN ? AND ? ORDER BY second LIMIT 900');
  const control = db.prepare('SELECT failures, resume_at FROM collector WHERE id = 1');
  const update = db.prepare('UPDATE collector SET failures = ?, resume_at = ? WHERE id = 1');
  let lastPrune = -Infinity;
  return {
    close: () => db.close(),
    state: () => control.get(),
    fail: (count, resumeAt) => update.run(count, resumeAt),
    record({second, usd, volume6h, volume24h}) {
      db.exec('BEGIN');
      try {
        insert.run(second, usd, volume6h, volume24h);
        update.run(0, 0);
        if (second - lastPrune >= 60) {
          removeOld.run(second - RETENTION + 1);
          lastPrune = second;
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    history(now) {
      const end = Math.floor(now / SECOND);
      const start = end - WINDOW + 1;
      const points = range.all(start, end).map(row => [row.second, row.usd, row.volume6h, row.volume24h]);
      const failed = control.get().failures > 0;
      const latest = points.at(-1);
      const status = latest ? (failed || end - latest[0] > STALE_AFTER ? 'stale' : 'current')
        : (failed ? 'unavailable' : 'empty');
      return { status, start, end, points };
    },
  };
}

export function collector(store, {fetchQuote = fetch, clock = Date.now, monotonic = () => performance.now(),
  schedule = setTimeout, cancel = clearTimeout} = {}) {
  const abort = new AbortController();
  let timer;
  let active;
  const run = () => { active = poll(); };

  async function poll() {
    const started = monotonic();
    let next = SECOND;
    try {
      const sample = await readQuote(fetchQuote, clock, abort.signal);
      if (!abort.signal.aborted) store.record(sample);
    } catch (error) {
      if (abort.signal.aborted) return;
      const failures = Math.min(store.state().failures + 1, 10);
      const minimum = error.rateLimited ? 30 * SECOND : 2 * SECOND;
      const wait = Math.max(Math.min(5 * 60 * SECOND, minimum * 2 ** (failures - 1)), error.retryAfter ?? 0);
      store.fail(failures, clock() + wait);
      next = monotonic() - started + wait;
      console.warn('DEX Screener quote unavailable. Retrying after backoff.');
    } finally {
      if (!abort.signal.aborted) timer = schedule(run, Math.max(0, Math.ceil(next - (monotonic() - started))));
    }
  }

  const remaining = Math.max(0, store.state().resume_at - clock());
  timer = schedule(run, Math.min(remaining, 2_147_483_647));
  return async () => {
    abort.abort();
    cancel(timer);
    await active;
  };
}

export function historyServer(store, clock = Date.now) {
  return createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    let output = { status: 'unavailable' };
    if (request.url !== PATH) {
      response.statusCode = 404;
    } else if (request.method !== 'GET') {
      response.statusCode = 405;
      response.setHeader('Allow', 'GET');
    } else {
      try {
        output = store.history(clock());
        if (output.status === 'unavailable') response.statusCode = 503;
      } catch {
        response.statusCode = 503;
      }
    }
    response.end(JSON.stringify(output));
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const store = database(process.env.PRICE_HISTORY_DB || '/data/prices.sqlite');
  const server = historyServer(store);
  let stop;
  server.listen(Number(process.env.PORT || 8093), '0.0.0.0', () => { stop = collector(store); });
  process.once('SIGTERM', async () => {
    await stop?.();
    server.close(() => store.close());
  });
}
