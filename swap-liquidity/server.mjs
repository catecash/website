import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { observeLiquidity } from './chain.mjs';

const PATH = '/swap/api/liquidity';
const INTERVAL = 15_000;
const MAX_AGE = 45_000;
const endpoint = new URL(process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com');
if (endpoint.protocol !== 'https:') throw new Error('The upstream RPC must use HTTPS');

const db = new DatabaseSync(process.env.LIQUIDITY_DB || '/data/liquidity.sqlite');
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS latest_liquidity (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    observation TEXT NOT NULL,
    observation_time INTEGER NOT NULL
  );
`);
const latest = db.prepare('SELECT observation FROM latest_liquidity WHERE id = 1');
const save = db.prepare(`
  INSERT INTO latest_liquidity VALUES (1, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    observation = excluded.observation, observation_time = excluded.observation_time
`);

function retryAfter(value) {
  if (!value) return 0;
  const seconds = Number(value);
  const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(delay) ? Math.max(0, delay) : 0;
}

async function upstream(method, params, signal) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    redirect: 'error', signal,
  });
  if (!response.ok) {
    const error = new Error('RPC rejected the read');
    error.retry = retryAfter(response.headers.get('retry-after'));
    await response.body?.cancel();
    throw error;
  }
  const payload = await response.json();
  if (payload?.jsonrpc !== '2.0' || payload.id !== 1 || payload.error || !('result' in payload)) {
    throw new Error('Invalid RPC response');
  }
  return payload.result;
}

let failures = 0;
let healthy = true;
let timer;
let stopping = false;
async function poll() {
  const started = Date.now();
  let delay = INTERVAL;
  try {
    const signal = AbortSignal.timeout(12_000);
    const snapshot = await observeLiquidity((method, params) => upstream(method, params, signal));
    save.run(JSON.stringify(snapshot), snapshot.observedAt);
    failures = 0;
    healthy = true;
  } catch (error) {
    failures += 1;
    healthy = false;
    delay = Math.max(Math.min(300_000, INTERVAL * 2 ** Math.min(failures, 5)), error.retry || 0);
    // Avoid logging errors that might contain a configured upstream URL or key.
    console.warn('Solana liquidity observation failed; retry scheduled.');
  } finally {
    if (!stopping) timer = setTimeout(poll,
      failures ? delay : Math.max(0, delay - (Date.now() - started)));
  }
}

function reply(response, code, body) {
  response.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  response.end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  if (request.url?.split('?')[0] !== PATH) return reply(response, 404, { status: 'unavailable' });
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return reply(response, 405, { status: 'unavailable' });
  }
  try {
    const row = latest.get();
    if (!row) return reply(response, 503, { status: 'unavailable' });
    const { atoms, observedAt, slot } = JSON.parse(row.observation);
    const status = healthy && Date.now() - observedAt <= MAX_AGE ? 'current' : 'stale';
    return reply(response, 200, { status, atoms, observedAt: new Date(observedAt).toISOString(), slot });
  } catch {
    return reply(response, 503, { status: 'unavailable' });
  }
});
server.listen(Number(process.env.PORT || 8092), '0.0.0.0', () => { void poll(); });
process.once('SIGTERM', () => {
  stopping = true;
  clearTimeout(timer);
  server.close(() => process.exit(0));
});
