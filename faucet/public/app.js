const form = document.getElementById('claim-form');
const button = document.getElementById('claim-button');
const message = document.getElementById('message');
const availability = document.getElementById('availability');
let widgetId;
let config;

function show(text, kind = '') {
  message.textContent = text;
  message.className = `message ${kind}`;
}

function renderWidget() {
  if (!config?.enabled || !config.siteKey || widgetId !== undefined || !window.turnstile) return;
  widgetId = window.turnstile.render('#turnstile', { sitekey: config.siteKey, action: 'claim', theme: 'light' });
}

async function init() {
  try {
    const response = await fetch('api/config', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    config = await response.json();
    const names = { devnet: 'devnet', testnet: 'testnet', mainnet: 'mainnet' };
    const networkName = names[config.network];
    if (!networkName) throw new Error('Unknown network');
    document.title = `cate cash ${config.networkLabel} Faucet`;
    document.querySelectorAll('.network-name').forEach(node => { node.textContent = networkName; });
    document.getElementById('explorer-link').href = config.network === 'mainnet' ? 'https://scan.catecash.com' : `https://scan-${config.network}.catecash.com`;
    document.getElementById('claim-amount').textContent = `${config.amount} CATE`;
    document.getElementById('cooldown').textContent = `${config.addressCooldownHours} hours`;
    if (!config.enabled) {
      availability.textContent = 'Opening soon';
      show('The faucet is being prepared. Check back soon.');
      return;
    }
    availability.textContent = 'Open for claims';
    availability.classList.add('open');
    button.disabled = false;
    renderWidget();
    const timer = setInterval(() => { renderWidget(); if (widgetId !== undefined) clearInterval(timer); }, 250);
    setTimeout(() => clearInterval(timer), 15_000);
  } catch {
    availability.textContent = 'Temporarily unavailable';
    show('The faucet is unavailable right now. Please check back later.', 'error');
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!config?.enabled) return;
  const turnstileToken = widgetId === undefined ? '' : window.turnstile?.getResponse(widgetId);
  if (!turnstileToken) { show('Complete the human check first.', 'error'); return; }
  button.disabled = true;
  show('Checking your claim…');
  try {
    const response = await fetch('api/claim', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ address: document.getElementById('address').value.trim(), turnstileToken })
    });
    const result = await response.json();
    if (!response.ok) {
      if (result.reason === 'cooldown' && result.nextAt) throw new Error(`This wallet or visitor can claim again after ${new Date(result.nextAt).toLocaleString()}.`);
      if (result.reason === 'daily_limit') throw new Error('Today’s allocation has been claimed. Please try tomorrow.');
      if (result.reason === 'total_limit') throw new Error('The faucet allocation is exhausted.');
      throw new Error(result.error || 'Claim unavailable. Please try again later.');
    }
    show(`Claim submitted! Transaction: ${result.txid}`, 'success');
    form.reset();
  } catch (error) {
    show(error.message, 'error');
  } finally {
    if (widgetId !== undefined) window.turnstile?.reset(widgetId);
    button.disabled = false;
  }
});

init();
