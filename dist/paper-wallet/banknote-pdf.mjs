import { qrcode } from './qrcode.mjs';

const pointsPerInch = 72;
const pixelsPerInch = 300;
const pageWidth = 11 * pointsPerInch;
const pageHeight = 8.5 * pointsPerInch;
const billWidth = 6.14 * pointsPerInch;
const billHeight = 2.61 * pointsPerInch;
const encoder = new TextEncoder();

function drawQr(ctx, value, x, y, size) {
  const code = qrcode(0, 'M');
  code.addData(value);
  code.make();
  const modules = code.getModuleCount();
  const cell = size / (modules + 8);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#102b1d';
  for (let row = 0; row < modules; row++) {
    for (let column = 0; column < modules; column++) {
      if (code.isDark(row, column)) {
        ctx.fillRect(x + (column + 4) * cell, y + (row + 4) * cell, cell + 0.01, cell + 0.01);
      }
    }
  }
}

function cutLine(ctx) {
  ctx.strokeStyle = '#54765a';
  ctx.lineWidth = 0.6;
  ctx.setLineDash([3, 2]);
  ctx.strokeRect(0.3, 0.3, billWidth - 0.6, billHeight - 0.6);
  ctx.setLineDash([]);
}

function drawFront(ctx, image, denomination) {
  const sideWidth = (billWidth - billHeight * 2) / 2;
  ctx.fillStyle = '#e7e4ca';
  ctx.fillRect(0, 0, billWidth, billHeight);
  ctx.drawImage(image, sideWidth, 0, billHeight * 2, billHeight);
  for (const left of [0, billWidth - sideWidth]) {
    const gradient = ctx.createLinearGradient(left, 0, left + sideWidth, billHeight);
    gradient.addColorStop(0, '#d9e5c4');
    gradient.addColorStop(0.5, '#f2e9c8');
    gradient.addColorStop(1, '#d9e5c4');
    ctx.fillStyle = gradient;
    ctx.fillRect(left, 0, sideWidth, billHeight);
    ctx.strokeStyle = '#34583c';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(left + 1, 1, sideWidth - 2, billHeight - 2);
    ctx.fillStyle = '#214b2d';
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px Georgia';
    ctx.fillText(denomination, left + sideWidth / 2, 29);
    ctx.fillText(denomination, left + sideWidth / 2, billHeight - 14);
    ctx.fillStyle = '#a37f3f';
    ctx.font = 'bold 20px Georgia';
    ctx.fillText('✦', left + sideWidth / 2, billHeight / 2 + 7);
  }
  cutLine(ctx);
}

function noteLines(ctx, note, width) {
  const lines = [];
  for (const paragraph of note.split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > width) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

function keyRow(ctx, label, value, top, shaded) {
  if (shaded) {
    ctx.fillStyle = '#e5ead5';
    ctx.fillRect(0, top, billWidth, 59);
  }
  ctx.strokeStyle = '#a0b09b';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(0, top);
  ctx.lineTo(billWidth, top);
  ctx.stroke();
  drawQr(ctx, value, 8, top + 5, 49);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#173a25';
  ctx.font = 'bold 8px Arial';
  ctx.fillText(label, 65, top + 20);
  ctx.font = 'bold 8.5px monospace';
  ctx.fillText(value, 65, top + 39);
}

function drawBack(ctx, wallet, network, denomination, note, index) {
  ctx.fillStyle = '#f3f1d9';
  ctx.fillRect(0, 0, billWidth, billHeight);
  ctx.fillStyle = '#dbe7cf';
  ctx.fillRect(0, 0, billWidth, 20);
  ctx.fillStyle = '#173a25';
  ctx.textAlign = 'left';
  ctx.font = 'bold 9px Arial';
  ctx.fillText(`CATE CASH · ${network} · ${denomination} CATE`, 9, 14);
  ctx.textAlign = 'right';
  ctx.fillText(`WALLET ${index}`, billWidth - 9, 14);
  ctx.textAlign = 'left';
  ctx.font = 'bold 8px Arial';
  ctx.fillText('NOTE', 9, 33);
  ctx.font = '8px Arial';
  const lines = noteLines(ctx, note, billWidth - 55);
  if (lines.length > 3) throw new Error('Shorten the note to three printed lines.');
  lines.forEach((line, offset) => ctx.fillText(line, 46, 32 + offset * 9));
  keyRow(ctx, 'PUBLIC ADDRESS', wallet.address, 52, false);
  keyRow(ctx, 'PRIVATE KEY · WIF', wallet.wif, 111, true);
  ctx.fillStyle = '#173a25';
  ctx.textAlign = 'left';
  ctx.font = 'bold 7px Arial';
  ctx.fillText('KEEP PRIVATE KEY SECRET', 9, 182);
  ctx.textAlign = 'right';
  ctx.fillText('CATECASH.COM', billWidth - 9, 182);
  cutLine(ctx);
}

function createCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(pageWidth * pixelsPerInch / pointsPerInch);
  canvas.height = Math.round(pageHeight * pixelsPerInch / pointsPerInch);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is unavailable.');
  ctx.setTransform(pixelsPerInch / pointsPerInch, 0, 0, pixelsPerInch / pointsPerInch, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, pageWidth, pageHeight);
  return { canvas, ctx };
}

function drawSheet(ctx, wallets, back, options, image) {
  const cellWidth = billHeight;
  const cellHeight = billWidth;
  const left = (pageWidth - 4 * cellWidth) / 2;
  const top = (pageHeight - cellHeight) / 2;
  wallets.forEach((wallet, index) => {
    const column = back && options.backFlip === 'short' ? 3 - index : index;
    ctx.save();
    ctx.translate(left + column * cellWidth + cellWidth, top);
    ctx.rotate(Math.PI / 2);
    if (back) drawBack(ctx, wallet, options.network, options.denomination, options.note, index + 1);
    else drawFront(ctx, image, options.denomination);
    ctx.restore();
  });
  ctx.strokeStyle = '#294d34';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let boundary = 0; boundary <= wallets.length; boundary++) {
    const x = left + boundary * cellWidth;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, top);
    ctx.moveTo(x, top + cellHeight);
    ctx.lineTo(x, pageHeight);
  }
  for (const y of [top, top + cellHeight]) {
    ctx.moveTo(0, y);
    ctx.lineTo(left, y);
    ctx.moveTo(left + wallets.length * cellWidth, y);
    ctx.lineTo(pageWidth, y);
  }
  ctx.stroke();
}

async function imageObject(canvas) {
  const rgba = canvas.getContext('2d', { willReadFrequently: true })
    .getImageData(0, 0, canvas.width, canvas.height).data;
  const rgb = new Uint8Array(canvas.width * canvas.height * 3);
  for (let source = 0, target = 0; target < rgb.length; source += 4, target += 3) {
    rgb[target] = rgba[source];
    rgb[target + 1] = rgba[source + 1];
    rgb[target + 2] = rgba[source + 2];
  }
  let bytes = rgb;
  let filter = '';
  if (typeof CompressionStream === 'function') {
    bytes = new Uint8Array(await new Response(
      new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate')),
    ).arrayBuffer());
    filter = '/Filter /FlateDecode ';
  }
  return { bytes, filter, width: canvas.width, height: canvas.height };
}

function pdfBlob(front, back) {
  const parts = [];
  const offsets = [0];
  let length = 0;
  const append = value => {
    const bytes = typeof value === 'string' ? encoder.encode(value) : value;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (number, body) => {
    offsets[number] = length;
    append(`${number} 0 obj\n`);
    append(body);
    append('\nendobj\n');
  };
  const image = (number, data) => {
    offsets[number] = length;
    append(`${number} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${data.width} /Height ${data.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 ${data.filter}/Length ${data.bytes.length} >>\nstream\n`);
    append(data.bytes);
    append('\nendstream\nendobj\n');
  };
  const content = name => {
    const stream = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /${name} Do Q\n`;
    return `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}endstream`;
  };
  append('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Front 5 0 R >> >> /Contents 4 0 R >>`);
  object(4, content('Front'));
  image(5, front);
  object(6, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Back 8 0 R >> >> /Contents 7 0 R >>`);
  object(7, content('Back'));
  image(8, back);
  const xref = length;
  append('xref\n0 9\n0000000000 65535 f \n');
  for (let number = 1; number <= 8; number++) append(`${String(offsets[number]).padStart(10, '0')} 00000 n \n`);
  append(`trailer\n<< /Size 9 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

export async function downloadBanknotePdf(wallets, options) {
  if (wallets.length !== 4) throw new Error('The PDF requires four wallets.');
  const artwork = new Image();
  artwork.src = options.artwork;
  await artwork.decode();
  const frontCanvas = createCanvas();
  drawSheet(frontCanvas.ctx, wallets, false, options, artwork);
  const front = await imageObject(frontCanvas.canvas);
  frontCanvas.canvas.width = 0;
  frontCanvas.canvas.height = 0;
  const backCanvas = createCanvas();
  drawSheet(backCanvas.ctx, wallets, true, options, artwork);
  const back = await imageObject(backCanvas.canvas);
  backCanvas.canvas.width = 0;
  backCanvas.canvas.height = 0;
  const url = URL.createObjectURL(pdfBlob(front, back));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${wallets[0].address}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
