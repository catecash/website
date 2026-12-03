const tickTime = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

export function drawHistory(canvas, history, metric, color, formatter) {
  const measured = canvas.getBoundingClientRect();
  const width = Math.round(measured.width);
  const height = Math.round(measured.height);
  if (!width || !height) return;
  const scale = Math.min(globalThis.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#465848';
  ctx.textBaseline = 'middle';
  const samples = (history?.points ?? []).map(row => [row[0], metric(row)]);
  const usable = samples.filter(([, value]) => value !== null);
  if (!usable.length) {
    ctx.textAlign = 'center';
    ctx.fillText('No observations', width / 2, height / 2);
    return;
  }

  const values = usable.map(([, value]) => value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const variation = max - min;
  const padding = variation === 0 ? (max ? max * .05 : 1) : variation * .08;
  const low = Math.max(0, min - padding);
  const high = Math.min(Number.MAX_VALUE, max + padding);
  const gap = high - low || 1;
  const ticks = [high, low + gap / 2, low];
  const labels = ticks.map(value => formatter.format(value));
  const left = Math.min(width * .38, Math.max(...labels.map(label => ctx.measureText(label).width)) + 12);
  const right = width - 8;
  const top = 10;
  const bottom = height - 24;
  const plotHeight = bottom - top;
  const x = second => left + (right - left) * (second - history.start) / (history.end - history.start);
  const y = value => bottom - (value - low) / gap * plotHeight;
  ctx.strokeStyle = '#d4dac8';
  ctx.textAlign = 'right';
  for (const [index, mark] of ticks.entries()) {
    const row = y(mark);
    ctx.fillText(labels[index], left - 6, row, left - 7);
    ctx.beginPath();
    ctx.moveTo(left, row);
    ctx.lineTo(right, row);
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  ctx.fillText(tickTime.format(new Date(history.start * 1000)), left, height - 8);
  ctx.textAlign = 'right';
  ctx.fillText(tickTime.format(new Date(history.end * 1000)), right, height - 8);

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.7;
  let previous;
  for (const [second, value] of samples) {
    if (value === null) {
      previous = undefined;
      continue;
    }
    ctx.beginPath();
    if (previous && second - previous[0] <= 2) {
      ctx.moveTo(x(previous[0]), y(previous[1]));
      ctx.lineTo(x(second), y(value));
      ctx.stroke();
    } else {
      ctx.arc(x(second), y(value), 1.65, 0, Math.PI * 2);
      ctx.fill();
    }
    previous = [second, value];
  }
}
