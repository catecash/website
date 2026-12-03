export const OFFICIAL_MINT = '4kShvfhLCUbNHbiG1PoYyi5e318jrUBtj3HSxqtRpump';
export const TOKEN_SOURCE = `https://dexscreener.com/solana/${OFFICIAL_MINT}`;

function numberField(value, min) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const result = Number(value);
  return Number.isFinite(result) && result >= min ? result : null;
}

export function quoteUsd(value) {
  const result = numberField(value, 0);
  return result > 0 && Number.isFinite(result * 100) ? result : null;
}

export function volumeUsd(value) {
  return numberField(value, 0);
}

export function selectExactMintPair(pairs) {
  if (!Array.isArray(pairs)) return null;
  const candidates = pairs.filter(pair => pair?.chainId === 'solana' &&
    pair?.baseToken?.address === OFFICIAL_MINT && quoteUsd(pair.priceUsd) !== null);
  candidates.sort((a, b) =>
    (volumeUsd(b.liquidity?.usd) ?? 0) - (volumeUsd(a.liquidity?.usd) ?? 0) ||
    (volumeUsd(b.volume?.h24) ?? 0) - (volumeUsd(a.volume?.h24) ?? 0));
  return candidates[0] ?? null;
}

export function impliedNativeUsd(value) {
  const price = quoteUsd(value);
  return price === null ? null : price * 100;
}
