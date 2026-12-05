const verifyButton = document.querySelector('#holder-verify');
const message = document.querySelector('#holder-message');
const details = document.querySelector('#holder-result');
const claimPanel = document.querySelector('#holder-claim-panel');
const claimButton = document.querySelector('#holder-claim');
const claimMessage = document.querySelector('#holder-claim-message');
const publicStatus = document.querySelector('#holder-public-status');
const faqStatus = document.querySelector('#holder-faq-status');
let status, account, widgetId;
const formatAtoms = (atoms, places = 6) => {
  const value = BigInt(atoms);
  const divisor = 10n ** BigInt(places);
  const whole = value / divisor, fraction = (value % divisor).toString().padStart(places, '0').replace(/0+$/, '');
  return `${whole}${fraction ? '.' + fraction : ''}`;
};
const waitForWallet = (mode, challenge) => new Promise((resolve, reject) => {
  const id = crypto.randomUUID();
  const timer = setTimeout(() => { window.removeEventListener('catecash-holder-result', done); reject(new Error('Wallet request timed out.')); }, 5 * 60_000);
  function done(event) {
    if (event.detail?.id !== id) return;
    clearTimeout(timer);
    window.removeEventListener('catecash-holder-result', done);
    if (event.detail.error) reject(new Error(event.detail.error));
    else resolve(event.detail);
  }
  window.addEventListener('catecash-holder-result', done);
  window.dispatchEvent(new CustomEvent('catecash-holder-request', { detail: { id, mode, challenge } }));
});

async function post(path, body) {
  const response = await fetch(path, { method: 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Holder verification unavailable.');
  return data;
}

fetch('/api/holder/status', { cache: 'no-store' }).then(async response => {
  if (!response.ok) throw new Error('Status unavailable');
  status = await response.json();
  publicStatus.textContent = status.claimsOpen ? 'Claims are open' : 'Claims are closed';
  faqStatus.textContent = status.claimsOpen
    ? 'Yes, if you have at least 1 million eligible CATECASH, your qualifying token account has been idle for 24 hours, and you have not claimed in the past 24 hours. Use Catecash Chrome wallet 0.1.3 or later and complete the human check below.'
    : 'Claims are currently closed. You can still verify your holding with Catecash Chrome wallet 0.1.3 or later.';
  if (!status.proofAvailable) return;
  verifyButton.disabled = false;
  message.textContent = status.claimsOpen ? 'Verify your holding before claiming.' : 'You can verify your holding. Claims remain closed.';
  if (status.claimsOpen && status.turnstileSiteKey) {
    const reward = `${formatAtoms(status.rateAtomsPerMillion, 8)} CATE per 1 million eligible CATECASH`;
    document.querySelector('#holder-claim-terms').textContent = `Minimum holding: ${formatAtoms(status.minimumAtoms)} CATECASH. Reward: ${reward}, rounded down to native CATE's 8 decimal places. The qualifying token account must have no recorded activity for 24 hours. Cooldown: ${status.cooldownHours} hours. Claims use the shared mainnet faucet wallet until its spendable balance is exhausted.`;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => { widgetId = window.turnstile.render('#holder-turnstile', { sitekey: status.turnstileSiteKey, action: 'holder_claim', theme: 'light' }); };
    document.head.append(script);
  }
}).catch(() => { publicStatus.textContent = 'Claims unavailable'; faqStatus.textContent = 'The claim service is unavailable right now. Please check again later.'; });

verifyButton.addEventListener('click', async () => {
  verifyButton.disabled = true;
  details.hidden = true;
  try {
    if (document.documentElement.dataset.catecashHolderWallet !== 'ready') throw new Error('Install or update the Catecash Chrome wallet to verify your holding.');
    message.textContent = 'Approve the address request in your wallet…';
    account = await waitForWallet('connect');
    if (typeof account.owner !== 'string' || typeof account.cateAddress !== 'string') throw new Error('Wallet returned invalid addresses.');
    const challenge = await post('/api/holder/challenge', { solanaAddress: account.owner, cateAddress: account.cateAddress, purpose: 'verify' });
    if (challenge.origin !== location.origin || challenge.solanaAddress !== account.owner || challenge.cateAddress !== account.cateAddress) throw new Error('Holder challenge mismatch.');
    message.textContent = 'Approve the holder proof in your wallet…';
    const signed = await waitForWallet('sign', challenge);
    if (signed.owner !== account.owner || signed.cateAddress !== account.cateAddress || signed.nonce !== challenge.nonce) throw new Error('Wallet account changed.');
    const proof = await post('/api/holder/verify', { nonce: signed.nonce, signature: signed.signature });
    if (proof.solanaAddress !== account.owner || proof.cateAddress !== account.cateAddress || proof.claimsOpen !== Boolean(status.claimsOpen)) throw new Error('Holder proof mismatch.');
    document.querySelector('#holder-balance').textContent = `${formatAtoms(proof.tokenAtoms)} CATECASH`;
    document.querySelector('#holder-destination').textContent = proof.cateAddress;
    details.hidden = false;
    message.textContent = status.claimsOpen ? 'Holding verified on Solana. Review the claim terms and human check.' : 'Holding verified on Solana. Native CATE claims are not open yet.';
    claimPanel.hidden = !status.claimsOpen;
  } catch (error) { message.textContent = error.message; }
  finally { verifyButton.disabled = false; }
});

claimButton.addEventListener('click', async () => {
  if (!status?.claimsOpen || !account) return;
  const turnstileToken = widgetId === undefined ? '' : window.turnstile?.getResponse(widgetId);
  if (!turnstileToken) { claimMessage.textContent = 'Complete the human check first.'; return; }
  claimButton.disabled = true;
  try {
    claimMessage.textContent = 'Approve a fresh claim proof in your wallet…';
    const challenge = await post('/api/holder/challenge', { solanaAddress: account.owner, cateAddress: account.cateAddress, purpose: 'claim' });
    if (challenge.origin !== location.origin || challenge.solanaAddress !== account.owner || challenge.cateAddress !== account.cateAddress) throw new Error('Holder challenge mismatch.');
    const signed = await waitForWallet('sign', challenge);
    if (signed.owner !== account.owner || signed.cateAddress !== account.cateAddress || signed.nonce !== challenge.nonce) throw new Error('Wallet account changed.');
    const receipt = await post('/api/holder/claim', { nonce: signed.nonce, signature: signed.signature, turnstileToken });
    if (receipt.state !== 'submitted' || !/^[0-9a-f]{64}$/.test(receipt.txid)) throw new Error('Claim pending review. Do not submit again.');
    claimMessage.textContent = `Claim submitted. Transaction: ${receipt.txid}`;
    claimPanel.hidden = true;
  } catch (error) { claimMessage.textContent = error.message; }
  finally { if (widgetId !== undefined) window.turnstile?.reset(widgetId); claimButton.disabled = false; }
});
