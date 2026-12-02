import { qrcode } from './qrcode.mjs';
import { networks, newSecret, addressAndWif } from './address.mjs';
import { downloadBanknotePdf } from './banknote-pdf.mjs?v=cate-cash-lowercase';

const $ = selector => document.querySelector(selector);
const generateButton = $('#generate');
const revealButton = $('#reveal');
const revealLabel = $('.reveal-slider-label');
const printButton = $('#print');
const walletStyle = $('#wallet-style');
const printLayout = $('#print-layout');
const printLayoutPicker = $('#print-layout-picker');
const printLayoutHint = $('#print-layout-hint');
const printGrid = $('#print-grid');
const duplexPages = $('#duplex-pages');
const duplexOptions = $('#duplex-options');
const backFlip = $('#back-flip');
const sheetScroller = $('.sheet-scroller');
const banknotePreview = $('#banknote-preview');
const banknotePreviewImage = $('#banknote-preview-image');
const foldHelp = $('#fold-help');
const banknoteHelp = $('#banknote-help');
const noteInput = $('#wallet-note');
const noteLimit = $('#note-limit');
const notesValue = $('#notes-value');
const noteMeasure = document.createElement('div');
noteMeasure.className = 'note-measure';
noteMeasure.setAttribute('aria-hidden', 'true');
document.body.append(noteMeasure);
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
const specimenLabel = $('#specimen-label');
const networkLabel = $('#note-network');
const privateLabel = $('#private-label');
const publicLabel = $('#public-label');
const networkNotice = $('#network-notice');
const flapBillImage = $('#flap-bill-image');
const introBillImage = $('#intro-bill-image');
const noteDenomination = $('#note-denomination');
const selectedDenomination = $('#selected-denomination');
const denominations = new Set(['1', '2', '5', '10', '20', '50', '100']);
const noteLimits = { 1: 150, 4: 80, 16: 32 };
const pageTitle = document.title;
let secretBytes = null;
let secretWif = '';
let activePointer = null;
let keyboardHeld = false;
let printing = false;
let printCleanupTimer = null;
let printRequest = null;
let foldingLayout = printLayout.value;

function updateNetwork() {
  const network = networks[networkSelect.value] || networks.devnet;
  specimenLabel.textContent = networkSelect.value === 'mainnet' ? 'cate cash' : 'SPECIMEN · cate cash';
  networkLabel.textContent = network.name;
  networkNotice.textContent = network.notice;
  privateLabel.textContent = `${network.name} PRIVATE KEY · COMPRESSED WIF`;
  publicLabel.textContent = `${network.name} TRANSPARENT P2PKH ADDRESS`;
}

function updateDenomination() {
  const amount = denominations.has(denominationSelect.value) ? denominationSelect.value : '1';
  const artwork = amount === '100' ? 'catecash-100-wordmark.webp' : `catecash-${amount}.webp`;
  flapBillImage.src = `/assets/${artwork}`;
  flapBillImage.alt = `cate cash ${amount} concept banknote artwork`;
  introBillImage.src = `/assets/${artwork}`;
  banknotePreviewImage.src = `/assets/${artwork}`;
  banknotePreviewImage.alt = `cate cash ${amount} banknote front`;
  banknotePreview.querySelectorAll('.banknote-side-value').forEach(label => { label.textContent = amount; });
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
  printGrid.replaceChildren();
  printGrid.className = 'print-grid';
  duplexPages.replaceChildren();
  duplexPages.className = 'duplex-pages';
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

function updatePrintLayout() {
  const count = Number(printLayout.value);
  if (walletStyle.value === 'fold') foldingLayout = printLayout.value;
  printLayoutHint.textContent = walletStyle.value === 'banknote'
    ? `${count} banknote ${count === 1 ? 'front' : 'fronts'} on page 1, with matching ${count === 1 ? 'back' : 'backs'} on page 2. Print double-sided at 100% scale.`
    : count === 1
      ? 'One folding wallet on a landscape page.'
      : `${count} separate wallets on one landscape page. Cut apart and keep each private key covered.`;
  printGrid.replaceChildren();
  printGrid.className = 'print-grid';
  duplexPages.replaceChildren();
  duplexPages.className = 'duplex-pages';
  updateNote();
}

function updateWalletStyle() {
  const banknote = walletStyle.value === 'banknote';
  if (banknote) {
    foldingLayout = printLayout.value;
    printLayout.value = '4';
  } else {
    printLayout.value = foldingLayout;
  }
  printLayoutPicker.hidden = banknote;
  duplexOptions.hidden = !banknote;
  sheetScroller.hidden = banknote;
  banknotePreview.hidden = !banknote;
  foldHelp.hidden = banknote;
  banknoteHelp.hidden = !banknote;
  printButton.textContent = banknote ? 'Download two-sided PDF' : 'Print note';
  updatePrintLayout();
}

function updateNote() {
  const count = Number(printLayout.value);
  const limit = walletStyle.value === 'banknote' ? 48 : noteLimits[count];
  const note = noteInput.value.trim();
  const overLimit = note.length > limit;
  noteMeasure.textContent = note;
  const lineHeight = parseFloat(getComputedStyle(noteMeasure).lineHeight);
  const overLines = walletStyle.value === 'banknote'
    ? note.split(/\r?\n/).length > 3
    : count === 1 && noteMeasure.getBoundingClientRect().height > 8 * lineHeight + 1;
  notesValue.textContent = note;
  noteInput.setCustomValidity(overLimit ? `Shorten the note to ${limit} characters for this print layout.` : overLines ? `Shorten the note to fit within ${walletStyle.value === 'banknote' ? 3 : 8} printed lines.` : '');
  noteInput.setAttribute('aria-invalid', String(overLimit || overLines));
  noteLimit.classList.toggle('note-limit-error', overLimit || overLines);
  noteLimit.textContent = overLimit
    ? `${note.length} / ${limit} characters. Shorten the note to print ${count} wallets.`
    : overLines ? `${note.length} / ${limit} characters. Shorten the note to fit within ${walletStyle.value === 'banknote' ? 3 : 8} printed lines.`
    : `${note.length} / ${limit} characters for ${count === 1 ? 'one wallet' : `${count} wallets`}.`;
  printButton.disabled = !secretWif || overLimit || overLines;
}

function makePrintCard(address, wif, index) {
  const card = document.createElement('article');
  card.className = 'print-card';
  const heading = document.createElement('header');
  heading.className = 'print-card-heading';
  const name = document.createElement('strong');
  name.textContent = `cate cash · ${networkLabel.textContent} · ${noteDenomination.textContent}`;
  const number = document.createElement('span');
  number.textContent = `WALLET ${index}`;
  heading.append(name, number);
  card.append(heading);
  const artwork = document.createElement('img');
  artwork.className = 'print-card-art';
  artwork.src = flapBillImage.getAttribute('src');
  artwork.alt = flapBillImage.alt;
  card.append(artwork);
  const note = document.createElement('section');
  note.className = 'print-card-note';
  const noteLabel = document.createElement('strong');
  noteLabel.textContent = 'NOTE';
  const notePaper = document.createElement('div');
  notePaper.className = 'print-card-note-paper';
  const noteRuling = document.createElement('img');
  noteRuling.className = 'print-card-note-ruling';
  noteRuling.src = '/assets/paper-wallet-notes-ruling-compact.svg';
  noteRuling.alt = '';
  noteRuling.setAttribute('aria-hidden', 'true');
  const noteValue = document.createElement('span');
  noteValue.textContent = noteInput.value.trim().replace(/\s+/g, ' ');
  notePaper.append(noteRuling, noteValue);
  note.append(noteLabel, notePaper);
  card.append(note);
  for (const [kind, value] of [['PUBLIC ADDRESS', address], ['PRIVATE KEY · WIF', wif]]) {
    const row = document.createElement('section');
    row.className = `print-card-row ${kind.startsWith('PRIVATE') ? 'print-card-private' : ''}`;
    const qr = document.createElement('div');
    qr.className = 'print-card-qr';
    renderQr(qr, value, kind);
    const copy = document.createElement('div');
    const label = document.createElement('b');
    label.textContent = kind;
    const code = document.createElement('code');
    code.textContent = value;
    copy.append(label, code);
    row.append(qr, copy);
    card.append(row);
  }
  const footer = document.createElement('footer');
  footer.textContent = 'FOLD PRIVATE SIDE INWARD · VERIFY NETWORK';
  card.append(footer);
  return card;
}

function makeBanknoteBack(address, wif, index, count) {
  const card = document.createElement('article');
  card.className = 'banknote-back';
  card.dataset.wallet = String(index);
  const heading = document.createElement('header');
  const title = document.createElement('span');
  title.textContent = `cate cash · ${networkLabel.textContent} · ${noteDenomination.textContent}`;
  const number = document.createElement('span');
  number.textContent = `WALLET ${index}`;
  heading.append(title, number);
  const note = document.createElement('section');
  note.className = 'banknote-back-note';
  const noteLabel = document.createElement('strong');
  noteLabel.textContent = 'NOTE';
  const noteValue = document.createElement('span');
  noteValue.textContent = count === 1 ? noteInput.value.trim() : noteInput.value.trim().replace(/\s+/g, ' ');
  note.append(noteLabel, noteValue);
  const keys = document.createElement('div');
  keys.className = 'banknote-back-keys';
  for (const [kind, value, privateKey] of [['PUBLIC ADDRESS', address, false], ['PRIVATE KEY · WIF', wif, true]]) {
    const row = document.createElement('section');
    row.className = `banknote-back-key${privateKey ? ' private' : ''}`;
    const qr = document.createElement('div');
    qr.className = 'banknote-back-qr';
    renderQr(qr, value, `${kind} QR code`);
    const copy = document.createElement('div');
    copy.className = 'banknote-back-copy';
    const label = document.createElement('b');
    label.textContent = kind;
    const code = document.createElement('code');
    code.textContent = value;
    copy.append(label, code);
    row.append(qr, copy);
    keys.append(row);
  }
  const footer = document.createElement('footer');
  const footerLeft = document.createElement('span');
  footerLeft.textContent = 'KEEP PRIVATE KEY SECRET';
  const footerRight = document.createElement('span');
  footerRight.textContent = 'CATECASH.COM';
  footer.append(footerLeft, footerRight);
  card.append(heading, note, keys, footer);
  return card;
}

function makeBanknoteSide() {
  const side = document.createElement('div');
  side.className = 'banknote-side';
  for (const [className, value] of [['banknote-side-value', denominationSelect.value], ['banknote-side-emblem', '✦'], ['banknote-side-value', denominationSelect.value]]) {
    const mark = document.createElement('span');
    mark.className = className;
    mark.textContent = value;
    side.append(mark);
  }
  return side;
}

async function buildDuplexPages() {
  const count = Number(printLayout.value);
  if (count !== 4) throw new Error('Two-sided banknotes require four wallets per sheet.');
  const network = networkSelect.value;
  const wallets = [{ address: publicValue.textContent, wif: secretWif }];
  for (let index = 2; index <= count; index++) {
    const secret = newSecret();
    try {
      wallets.push(await addressAndWif(secret, network));
    } finally {
      secret.fill(0);
    }
  }
  const frontPage = document.createElement('div');
  frontPage.className = `duplex-page duplex-page-${count} duplex-front`;
  const backPage = document.createElement('div');
  backPage.className = `duplex-page duplex-page-${count} duplex-back`;
  const columns = 2;
  const rows = count / columns;
  wallets.forEach(({ address, wif }, position) => {
    const index = position + 1;
    const front = document.createElement('article');
    front.className = 'banknote-front';
    front.dataset.wallet = String(index);
    const artwork = document.createElement('img');
    artwork.src = flapBillImage.getAttribute('src');
    artwork.alt = flapBillImage.alt;
    front.append(makeBanknoteSide(), artwork, makeBanknoteSide());
    frontPage.append(front);
    const back = makeBanknoteBack(address, wif, index, count);
    const row = Math.floor(position / columns);
    const column = position % columns;
    back.style.gridColumn = String((backFlip.value === 'short' ? columns - 1 - column : column) + 1);
    back.style.gridRow = String((backFlip.value === 'long' ? rows - 1 - row : row) + 1);
    backPage.append(back);
  });
  duplexPages.replaceChildren(frontPage, backPage);
  duplexPages.className = 'duplex-pages ready';
  await Promise.all([...frontPage.querySelectorAll('img')].map(image => image.decode()));
}

async function banknoteWallets() {
  const wallets = [{ address: publicValue.textContent, wif: secretWif }];
  for (let index = 1; index < 4; index++) {
    const secret = newSecret();
    try {
      wallets.push(await addressAndWif(secret, networkSelect.value));
    } finally {
      secret.fill(0);
    }
  }
  return wallets;
}

async function buildPrintGrid() {
  if (walletStyle.value === 'banknote') {
    await buildDuplexPages();
    return;
  }
  const count = Number(printLayout.value);
  if (count === 1) return;
  const network = networkSelect.value;
  const cards = [makePrintCard(publicValue.textContent, secretWif, 1)];
  for (let index = 2; index <= count; index++) {
    const secret = newSecret();
    try {
      const { address, wif } = await addressAndWif(secret, network);
      cards.push(makePrintCard(address, wif, index));
    } finally {
      secret.fill(0);
    }
  }
  printGrid.replaceChildren(...cards);
  printGrid.className = `print-grid print-grid-${count}`;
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
    updateNote();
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
walletStyle.addEventListener('change', updateWalletStyle);
printLayout.addEventListener('change', updatePrintLayout);
backFlip.addEventListener('change', () => {
  duplexPages.replaceChildren();
  duplexPages.className = 'duplex-pages';
});
noteInput.addEventListener('input', updateNote);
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

printButton.addEventListener('click', async () => {
  if (!secretWif || printRequest || !noteInput.checkValidity()) return;
  printButton.disabled = true;
  generateButton.disabled = true;
  clearButton.disabled = true;
  networkSelect.disabled = true;
  denominationSelect.disabled = true;
  printLayout.disabled = true;
  walletStyle.disabled = true;
  backFlip.disabled = true;
  noteInput.disabled = true;
  status.textContent = 'Preparing paper wallets for print…';
  printRequest = (async () => {
    try {
      if (walletStyle.value === 'banknote') {
        await downloadBanknotePdf(await banknoteWallets(), {
          artwork: flapBillImage.src,
          network: networkLabel.textContent,
          denomination: denominationSelect.value,
          note: noteInput.value.trim(),
          backFlip: backFlip.value,
        });
        status.textContent = 'Two-page US Letter PDF downloaded. Print at 100% scale, double-sided.';
      } else {
        await buildPrintGrid();
        preparePrint();
        window.print();
      }
    } catch {
      endReveal();
      printGrid.replaceChildren();
      printGrid.className = 'print-grid';
      duplexPages.replaceChildren();
      duplexPages.className = 'duplex-pages';
      status.textContent = 'Could not prepare the print sheet. Please try again.';
    } finally {
      printRequest = null;
      printButton.disabled = !secretWif || !noteInput.checkValidity();
      generateButton.disabled = false;
      clearButton.disabled = !secretWif;
      networkSelect.disabled = false;
      denominationSelect.disabled = false;
      printLayout.disabled = false;
      walletStyle.disabled = false;
      backFlip.disabled = false;
      noteInput.disabled = false;
    }
  })();
  await printRequest;
});
clearButton.addEventListener('click', () => {
  clearWallet();
  noteInput.value = '';
  updateNote();
});
addEventListener('beforeprint', () => {
  if (secretWif) {
    preparePrint();
  }
});
addEventListener('afterprint', () => {
  if (printing) {
    endReveal();
    printGrid.replaceChildren();
    printGrid.className = 'print-grid';
    duplexPages.replaceChildren();
    duplexPages.className = 'duplex-pages';
    status.textContent = 'Print preview closed. Private key covered on screen.';
  }
});
addEventListener('pagehide', () => {
  clearWallet();
});

updateDenomination();
updateNetwork();
updateWalletStyle();
