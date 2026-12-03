const OFFICIAL_MINT = '4kShvfhLCUbNHbiG1PoYyi5e318jrUBtj3HSxqtRpump';
const PAIRS_ENDPOINT = `https://api.dexscreener.com/token-pairs/v1/solana/${OFFICIAL_MINT}`;
const TOKEN_SOURCE = `https://dexscreener.com/solana/${OFFICIAL_MINT}`;

function positiveNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function pairScore(pair) {
  const liquidity = positiveNumber(pair?.liquidity?.usd) ?? 0;
  const volume = positiveNumber(pair?.volume?.h24) ?? 0;
  return [liquidity, volume];
}

export function selectExactMintPair(pairs) {
  if (!Array.isArray(pairs)) return null;

  const candidates = pairs.filter((pair) =>
    pair?.chainId === 'solana' &&
    pair?.baseToken?.address === OFFICIAL_MINT &&
    positiveNumber(pair?.priceUsd) !== null
  );

  candidates.sort((left, right) => {
    const [leftLiquidity, leftVolume] = pairScore(left);
    const [rightLiquidity, rightVolume] = pairScore(right);
    return rightLiquidity - leftLiquidity || rightVolume - leftVolume;
  });

  return candidates[0] ?? null;
}

export function impliedNativeUsd(catecoinUsd) {
  const price = positiveNumber(catecoinUsd);
  return price === null ? null : price * 100;
}

function formatUsd(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumSignificantDigits: 6,
  }).format(value);
}

function safeSourceUrl(pair) {
  const url = typeof pair?.url === 'string' ? pair.url : '';
  return url.startsWith('https://dexscreener.com/solana/') ? url : TOKEN_SOURCE;
}

function renderUnavailable() {
  document.querySelector('#catecoin-price').textContent = 'Unavailable';
  document.querySelector('#native-cate-price').textContent = 'Unavailable';
  document.querySelector('#price-status').textContent = 'No valid exact-mint USD quote is available from DEX Screener right now.';
}

async function loadPrice() {
  try {
    const response = await fetch(PAIRS_ENDPOINT, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`DEX Screener returned HTTP ${response.status}`);

    const pair = selectExactMintPair(await response.json());
    const catecoinUsd = positiveNumber(pair?.priceUsd);
    const nativeUsd = impliedNativeUsd(catecoinUsd);
    if (!pair || catecoinUsd === null || nativeUsd === null) {
      renderUnavailable();
      return;
    }

    document.querySelector('#catecoin-price').textContent = formatUsd(catecoinUsd);
    document.querySelector('#native-cate-price').textContent = formatUsd(nativeUsd);
    document.querySelector('#price-source').href = safeSourceUrl(pair);
    const checkedAt = new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'medium',
    }).format(new Date());
    document.querySelector('#price-status').textContent = `Checked at ${checkedAt} (retrieval time, not last-trade time).`;
  } catch {
    renderUnavailable();
  }
}

if (typeof document !== 'undefined') loadPrice();
