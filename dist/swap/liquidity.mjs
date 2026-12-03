const quantity = new Intl.NumberFormat();
const separator = quantity.formatToParts(1.1).find((part) => part.type === 'decimal').value;

function formatCatecoin(atoms) {
  const value = BigInt(atoms);
  const whole = quantity.format(value / 1_000_000n);
  const fraction = (value % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  if (!fraction) return whole;
  return whole + separator + fraction.replace(/\d/g, (digit) => quantity.format(Number(digit)));
}

async function showLiquidity() {
  const amount = document.querySelector('#catecoin-liquidity');
  const detail = document.querySelector('#liquidity-status');
  try {
    const response = await fetch('/swap/api/liquidity', {
      cache: 'no-store', signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error('Observation unavailable');
    const data = await response.json();
    const observed = new Date(data.observedAt);
    if (!['current', 'stale'].includes(data.status) || typeof data.atoms !== 'string' ||
        !/^\d{1,32}$/.test(data.atoms) || !Number.isFinite(observed.getTime()) ||
        !Number.isSafeInteger(data.slot) || data.slot < 1) throw new Error('Invalid observation');

    const checked = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(observed);
    if (data.status === 'stale' || Date.now() - observed.getTime() > 45_000) {
      amount.textContent = 'Unavailable';
      detail.textContent = `Last verified total: ${formatCatecoin(data.atoms)} Catecoin at ${checked}. This observation is stale.`;
      return;
    }
    amount.textContent = `${formatCatecoin(data.atoms)} Catecoin`;
    detail.textContent = `Verified at ${checked} · Solana slot ${data.slot.toLocaleString()}`;
  } catch {
    amount.textContent = 'Unavailable';
    detail.textContent = 'A verified swap liquidity observation is temporarily unavailable.';
  }
}

async function refresh() {
  if (!document.hidden) await showLiquidity();
  setTimeout(refresh, 15_000);
}

void refresh();
