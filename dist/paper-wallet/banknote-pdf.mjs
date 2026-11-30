import { qrcode } from './qrcode.mjs';

const pointsPerInch = 72;
const pixelsPerInch = 300;
const pageWidth = 11 * pointsPerInch;
const pageHeight = 8.5 * pointsPerInch;
const billWidth = pageWidth / 2;
const billHeight = pageHeight / 3;
const encoder = new TextEncoder();

function drawQr(ctx, value, x, y, size, background = '#fff') {
  const code = qrcode(0, 'M');
  code.addData(value);
  code.make();
  const modules = code.getModuleCount();
  const cell = size / (modules + 8);
  ctx.fillStyle = background;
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

function cartouche(ctx, x, y, width, height) {
  ctx.fillStyle = '#f7efc9';
  ctx.strokeStyle = '#123b21';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 9);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#8f6e2b';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, width - 6, height - 6, 7);
  ctx.stroke();
  ctx.fillStyle = '#8f6e2b';
  for (const dx of [8, width - 8]) {
    for (const dy of [8, height - 8]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function qrSeal(ctx, value, left) {
  cartouche(ctx, left, billHeight - 80, 72, 72);
  drawQr(ctx, value, left + 4, billHeight - 76, 64, '#f7efc9');
}

function drawFront(ctx, image, wallet, network, note, index) {
  ctx.drawImage(image, 0, 0, billWidth, billHeight);
  ctx.fillStyle = '#f5f7e8';
  ctx.fillRect(0, billHeight - 54, billWidth, 54);
  ctx.strokeStyle = '#123b21';
  ctx.lineWidth = 0.8;
  for (const y of [billHeight - 52, billHeight - 2]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(billWidth, y);
    ctx.stroke();
  }
  qrSeal(ctx, wallet.address, 8);
  qrSeal(ctx, wallet.wif, billWidth - 80);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#123b21';
  ctx.font = 'bold 6.6px Arial';
  ctx.fillText(`${network.toUpperCase()} / WALLET ${index} / RECEIVE LEFT / SPEND RIGHT`, 88, billHeight - 44);
  ctx.font = 'bold 6.5px Arial';
  const lines = noteLines(ctx, note.replace(/\r?\n/g, ' '), billWidth - 176);
  if (lines.length > 2) throw new Error('Shorten the note to two printed lines.');
  lines.forEach((line, row) => ctx.fillText(line, 88, billHeight - 36 + row * 7));
  ctx.font = 'bold 5.7px Arial';
  ctx.fillText('ADDR', 88, billHeight - 19);
  ctx.fillText('WIF', 88, billHeight - 9);
  ctx.font = 'bold 5.5px monospace';
  ctx.fillText(wallet.address, 121, billHeight - 19);
  ctx.fillText(wallet.wif, 121, billHeight - 9);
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

function drawSheet(ctx, wallets, options, image) {
  wallets.forEach((wallet, index) => {
    ctx.save();
    ctx.translate((index % 2) * billWidth, Math.floor(index / 2) * billHeight);
    drawFront(ctx, image, wallet, options.network, options.note, index + 1);
    ctx.restore();
  });
  ctx.strokeStyle = '#294d34';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(billWidth, 0);
  ctx.lineTo(billWidth, pageHeight);
  for (const y of [billHeight, 2 * billHeight]) {
    ctx.moveTo(0, y);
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

function pdfBlob(front) {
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
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Front 5 0 R >> >> /Contents 4 0 R >>`);
  object(4, content('Front'));
  image(5, front);
  const xref = length;
  append('xref\n0 6\n0000000000 65535 f \n');
  for (let number = 1; number <= 5; number++) append(`${String(offsets[number]).padStart(10, '0')} 00000 n \n`);
  append(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

export async function downloadBanknotePdf(wallets, options) {
  if (wallets.length !== 6) throw new Error('The PDF requires six wallets.');
  const artwork = new Image();
  artwork.src = options.artwork;
  await artwork.decode();
  const frontCanvas = createCanvas();
  drawSheet(frontCanvas.ctx, wallets, options, artwork);
  const front = await imageObject(frontCanvas.canvas);
  frontCanvas.canvas.width = 0;
  frontCanvas.canvas.height = 0;
  const url = URL.createObjectURL(pdfBlob(front));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${wallets[0].address}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
