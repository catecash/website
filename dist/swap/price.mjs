import { impliedNativeUsd, quoteUsd, volumeUsd } from './quote.mjs';
import { drawHistory } from './chart.mjs';
export { impliedNativeUsd, selectExactMintPair } from './quote.mjs';

const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const dollars = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumSignificantDigits: 6});
const volume = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 2});
const element = id => document.getElementById(id);
const write = (id, text) => {
  const node = element(id);
  if (node.textContent !== text) node.textContent = text;
};

export function parseHistory(payload) {
  if (!['current', 'stale', 'empty', 'unavailable'].includes(payload?.status) ||
      !Number.isSafeInteger(payload.start) || !Number.isSafeInteger(payload.end) ||
      payload.end > 8_640_000_000_000 || payload.start < 0 || payload.end - payload.start !== 899 ||
      !Array.isArray(payload.points) || payload.points.length > 900) return null;
  let previous = payload.start - 1;
  const points = [];
  for (const row of payload.points) {
    if (!Array.isArray(row) || row.length !== 4) return null;
    const [second, quote, sixHours, day] = row;
    if (!Number.isSafeInteger(second) || second <= previous || second > payload.end ||
        typeof quote !== 'number' || quoteUsd(quote) === null ||
        [sixHours, day].some(value => value !== null && (typeof value !== 'number' || volumeUsd(value) === null))) return null;
    points.push(row);
    previous = second;
  }
  if (['current', 'stale'].includes(payload.status) !== (points.length > 0)) return null;
  return {...payload, points};
}

let currentHistory;
let requestFailed = false;

export function renderHistory(history, failed = false) {
  const latest = history?.points.at(-1);
  const stale = failed || history?.status === 'stale';
  if (!latest) {
    write('native-cate-price', 'Unavailable');
    write('catecoin-price', 'Unavailable');
    write('volume-day-latest', 'Unavailable');
    write('price-status', history?.status === 'empty'
      ? 'Waiting for the first recorded quote.'
      : 'No valid exact-mint USD quote is available from DEX Screener right now.');
  } else {
    write('native-cate-price', dollars.format(impliedNativeUsd(latest[1])));
    write('catecoin-price', dollars.format(latest[1]));
    const volumeSummary = latest[3] === null ? 'Unavailable' : volume.format(latest[3]);
    write('volume-day-latest', volumeSummary);
    const observed = time.format(new Date(latest[0] * 1000));
    write('price-status', stale ? `Chart updates delayed. Last observation at ${observed}.`
      : `Latest observation at ${observed}.`);
  }
  write('history-note', latest
    ? (stale ? 'Showing stored observations while updates are unavailable.' : 'Showing recorded observations from the last 15 minutes.')
    : (history?.status === 'empty' ? 'History will appear as quotes are recorded.' : 'Price history is temporarily unavailable.'));
  for (const [id, value, color, formatter] of [
    ['history-native', row => impliedNativeUsd(row[1]), '#245940', dollars],
    ['history-catecoin', row => row[1], '#775225', dollars],
    ['history-volume', row => row[3], '#4f5685', volume],
  ]) {
    drawHistory(element(id), history, value, color, formatter);
  }
}

async function refresh() {
  if (!document.hidden) {
    try {
      const response = await fetch('/swap/api/price-history', {cache: 'no-store', signal: AbortSignal.timeout(5_000)});
      const history = parseHistory(await response.json());
      if (!history || (!response.ok && history.status !== 'unavailable')) throw new Error('Price history unavailable');
      currentHistory = history;
      requestFailed = false;
    } catch {
      requestFailed = true;
    }
    renderHistory(currentHistory, requestFailed);
  }
  setTimeout(refresh, 5_000);
}

if (typeof window !== 'undefined') {
  new ResizeObserver(() => renderHistory(currentHistory, requestFailed)).observe(element('history-plots'));
  void refresh();
}
