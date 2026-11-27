import { qrcode } from './qrcode.mjs';
import { networks, newSecret, addressAndWif } from './address.mjs';

const $ = selector => document.querySelector(selector);
const generateButton = $('#generate');
const revealButton = $('#reveal');
const revealLabel = $('.reveal-slider-label');
const printButton = $('#print');
const clearButton = $('#clear');
const status = $('#maker-status');
const secretCover = $('#secret-cover');
const publicValue = $('#public-value');
const privateValue = $('#private-value');
const publicQr = $('#public-qr');
const privateQr = $('#private-qr');
const privatePanel = document.querySelector('.private-panel');
const denominationSelect = $('#denomination');
const networkSelect = $('#network');
const networkLabel = $('#note-network');
const privateLabel = $('#private-label');
const publicLabel = $('#public-label');
const networkNotice = $('#network-notice');
const flapBillImage = $('#flap-bill-image');
const introBillImage = $('#intro-bill-image');
const noteDenomination = $('#note-denomination');
const selectedDenomination = $('#selected-denomination');
const denominations = new Set(['1', '2', '5', '10', '20', '50', '100']);
const pageTitle = document.title;
let secretBytes = null;
let secretWif = '';
let activePointer = null;
let keyboardHeld = false;
let printing = false;
let printCleanupTimer = null;

function updateNetwork() {
  const network = networks[networkSelect.value] || networks.devnet;
  networkLabel.textContent = network.name;
  networkNotice.textContent = network.notice;
  privateLabel.textContent = `${network.name} PRIVATE KEY · COMPRESSED WIF`;
  publicLabel.textContent = `${network.name} TRANSPARENT P2PKH ADDRESS`;
}

function updateDenomination() {
  const amount = denominations.has(denominationSelect.value) ? denominationSelect.value : '1';
  const artwork = amount === '100' ? 'catecash-100-wordmark.webp' : `catecash-${amount}.webp`;
  flapBillImage.src = `/assets/${artwork}`;
  flapBillImage.alt = `Catecash ${amount} concept banknote artwork`;
  introBillImage.src = `/assets/${artwork}`;
  noteDenomination.textContent = `${amount} CATE`;
  selectedDenomination.textContent = `${amount} CATE`;
}

function renderQr(target, payload, label, correction = 'M') {
  const code = qrcode(0, correction);
  code.addData(payload);
  code.make();
  const count = code.getModuleCount();
  const quiet = 4;
  const size = count + quiet * 2;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  background.setAttribute('width', String(size));
  background.setAttribute('height', String(size));
  background.setAttribute('fill', '#fff');
  svg.append(background);
  let squares = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (code.isDark(row, col)) squares += `M${col + quiet} ${row + quiet}h1v1h-1z`;
    }
  }
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', squares);
  path.setAttribute('fill', '#102b1d');
  svg.append(path);
  target.replaceChildren(svg);
}

function hideSecret() {
  clearTimeout(printCleanupTimer);
  privateValue.textContent = '';
  privateQr.replaceChildren();
  secretCover.classList.remove('open');
  privatePanel.classList.remove('printing');
  printing = false;
  revealButton.classList.remove('revealing');
  revealButton.setAttribute('aria-pressed', 'false');
  revealLabel.textContent = 'SLIDE & HOLD TO REVEAL';
}

function renderSecret() {
  if (!secretWif) return;
  privateValue.textContent = secretWif;
  renderQr(privateQr, secretWif, 'Private key WIF QR code');
}

function showSecret() {
  if (!secretWif || secretCover.classList.contains('open')) return;
  renderSecret();
  secretCover.classList.add('open');
  revealButton.classList.add('revealing');
  revealButton.setAttribute('aria-pressed', 'true');
  revealLabel.textContent = 'SECRET VISIBLE · KEEP HOLDING';
  status.textContent = 'Private key visible while you hold the slider.';
}

function setSlide(progress) {
  const travel = Math.max(0, revealButton.clientWidth - 62);
  revealButton.style.setProperty('--slide-x', `${Math.round(progress * travel)}px`);
  if (progress >= 0.95) {
    showSecret();
  } else if (secretCover.classList.contains('open')) {
    hideSecret();
    status.textContent = 'Private key covered again.';
  }
}

function endReveal() {
  const wasVisible = secretCover.classList.contains('open');
  activePointer = null;
  keyboardHeld = false;
  revealButton.style.setProperty('--slide-x', '0px');
  hideSecret();
  if (wasVisible) status.textContent = 'Private key covered again.';
}

function clearWallet() {
  endReveal();
  if (secretBytes) secretBytes.fill(0);
  secretBytes = null;
  secretWif = '';
  document.title = pageTitle;
  publicValue.textContent = 'Generate an address';
  publicQr.replaceChildren(Object.assign(document.createElement('span'), { className: 'qr-placeholder', textContent: 'QR' }));
  revealButton.disabled = true;
  printButton.disabled = true;
  clearButton.disabled = true;
  status.textContent = 'Key cleared from this page.';
}

async function generateWallet() {
  if (!globalThis.crypto?.getRandomValues || !globalThis.crypto?.subtle) {
    status.textContent = 'Secure browser cryptography is unavailable. Use a current browser over HTTPS.';
    return;
  }
  generateButton.disabled = true;
  networkSelect.disabled = true;
  try {
    clearWallet();
    const network = networks[networkSelect.value];
    if (!network) throw new Error('Unknown network');
    secretBytes = newSecret();
    const { address, wif } = await addressAndWif(secretBytes, networkSelect.value);
    secretWif = wif;
    document.title = address;
    publicValue.textContent = address;
    renderQr(publicQr, address, 'Public address QR code');
    revealButton.disabled = false;
    printButton.disabled = false;
    clearButton.disabled = false;
    status.textContent = `${network.name} address ready. Back up the private key before receiving funds.`;
  } catch {
    clearWallet();
    status.textContent = 'Could not generate a key and address in this browser.';
  } finally {
    generateButton.disabled = false;
    networkSelect.disabled = false;
  }
}

generateButton.addEventListener('click', generateWallet);
denominationSelect.addEventListener('change', updateDenomination);
networkSelect.addEventListener('change', () => { clearWallet(); updateNetwork(); });
revealButton.addEventListener('pointerdown', event => {
  if (revealButton.disabled || activePointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
  const rect = revealButton.getBoundingClientRect();
  if (event.clientX > rect.left + 70) return;
  event.preventDefault();
  activePointer = event.pointerId;
  revealButton.setPointerCapture(event.pointerId);
  revealButton.classList.add('dragging');
});
revealButton.addEventListener('pointermove', event => {
  if (event.pointerId !== activePointer) return;
  const rect = revealButton.getBoundingClientRect();
  const travel = Math.max(1, rect.width - 62);
  const progress = Math.max(0, Math.min(1, (event.clientX - rect.left - 31) / travel));
  setSlide(progress);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  revealButton.addEventListener(type, event => {
    if (event.pointerId !== activePointer) return;
    revealButton.classList.remove('dragging');
    endReveal();
  });
}
revealButton.addEventListener('keydown', event => {
  if (revealButton.disabled || keyboardHeld || ![' ', 'Enter'].includes(event.key)) return;
  event.preventDefault();
  keyboardHeld = true;
  setSlide(1);
});
addEventListener('keyup', event => {
  if (keyboardHeld && [' ', 'Enter'].includes(event.key)) endReveal();
});
revealButton.addEventListener('blur', () => {
  if (keyboardHeld) endReveal();
});
revealButton.addEventListener('click', event => event.preventDefault());
addEventListener('blur', () => { if (!printing) endReveal(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !printing) endReveal();
});
function preparePrint() {
  endReveal();
  printing = true;
  renderSecret();
  privatePanel.classList.add('printing');
  printCleanupTimer = setTimeout(() => {
    if (printing) {
      endReveal();
    }
  }, 60000);
}

printButton.addEventListener('click', () => {
  if (!secretWif) return;
  preparePrint();
  window.print();
});
clearButton.addEventListener('click', clearWallet);
addEventListener('beforeprint', () => {
  if (secretWif) {
    preparePrint();
  }
});
addEventListener('afterprint', () => {
  if (printing) {
    endReveal();
    status.textContent = 'Print preview closed. Private key covered on screen.';
  }
});
addEventListener('pagehide', () => {
  clearWallet();
});

updateDenomination();
updateNetwork();
