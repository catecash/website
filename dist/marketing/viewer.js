const dialog = document.querySelector('#model-viewer');
const canvas = dialog.querySelector('canvas');
const title = dialog.querySelector('h2');
const status = dialog.querySelector('[role="status"]');
const download = dialog.querySelector('a[download]');
const controls = dialog.querySelectorAll('[data-zoom], [data-reset]');
const pointers = new Map();
const defaultView = { yaw: -0.45, pitch: -0.64, zoom: 1 };
let view = { ...defaultView };
let request;
let renderer;
let model;

function readStl(data) {
  const header = new DataView(data);
  const triangles = data.byteLength >= 84 ? header.getUint32(80, true) : 0;
  let positions;
  if (triangles > 0 && 84 + triangles * 50 === data.byteLength) {
    positions = new Float32Array(triangles * 9);
    for (let i = 0; i < triangles; i++) {
      for (let j = 0; j < 9; j++) {
        positions[i * 9 + j] = header.getFloat32(96 + i * 50 + j * 4, true);
      }
    }
  } else {
    const ascii = new TextDecoder().decode(data);
    const vertices = ascii.matchAll(/^[ \t]*vertex[ \t]+(\S+)[ \t]+(\S+)[ \t]+(\S+)/gm);
    positions = Float32Array.from(Array.from(vertices).flatMap(vertex => vertex.slice(1).map(Number)));
  }
  if (!positions.length || positions.length % 9) throw new Error('Invalid STL');

  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const coordinate = positions[i];
    if (!Number.isFinite(coordinate)) throw new Error('Invalid STL vertex');
    const axis = i % 3;
    low[axis] = Math.min(low[axis], coordinate);
    high[axis] = Math.max(high[axis], coordinate);
  }
  const center = low.map((coordinate, axis) => (coordinate + high[axis]) / 2);
  const radius = Math.hypot(...high.map((coordinate, axis) => coordinate - center[axis]));
  if (radius === 0) throw new Error('Empty STL geometry');
  for (let i = 0; i < positions.length; i++) {
    positions[i] = (positions[i] - center[i % 3]) / radius;
  }

  const normals = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i + 3] - positions[i];
    const ay = positions[i + 4] - positions[i + 1];
    const az = positions[i + 5] - positions[i + 2];
    const bx = positions[i + 6] - positions[i];
    const by = positions[i + 7] - positions[i + 1];
    const bz = positions[i + 8] - positions[i + 2];
    const normal = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    const length = Math.hypot(...normal);
    if (!length) continue;
    for (let j = 0; j < 9; j++) normals[i + j] = normal[j % 3] / length;
  }
  const projected = new Float32Array(positions.length);
  const faces = Array.from({ length: positions.length / 9 }, (_, i) => ({ offset: i * 9, depth: 0 }));
  return { positions, normals, projected, faces };
}

let frame;

function draw() {
  if (frame !== undefined) return;
  frame = requestAnimationFrame(() => {
    frame = undefined;
    if (dialog.open && renderer) paint();
  });
}

function paint() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(canvas.clientWidth * pixelRatio);
  const height = Math.round(canvas.clientHeight * pixelRatio);
  if (!width || !height) return;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = renderer;
  ctx.fillStyle = '#e8eddc';
  ctx.fillRect(0, 0, width, height);
  if (!model) return;

  const { positions, normals, projected, faces } = model;
  const cy = Math.cos(view.yaw);
  const sy = Math.sin(view.yaw);
  const cp = Math.cos(view.pitch);
  const sp = Math.sin(view.pitch);
  const scale = Math.min(width, height) * 0.47 * view.zoom;

  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    const flatY = sy * x + cy * y;
    projected[i] = width / 2 + (cy * x - sy * y) * scale;
    projected[i + 1] = height / 2 - (cp * flatY + sp * z) * scale;
    projected[i + 2] = -sp * flatY + cp * z;
  }

  // Paint the back of the mesh first. The camera looks along the depth axis.
  for (const face of faces) {
    const i = face.offset;
    face.depth = projected[i + 2] + projected[i + 5] + projected[i + 8];
  }
  faces.sort((a, b) => a.depth - b.depth || a.offset - b.offset);

  for (const { offset: i } of faces) {
    const nx = normals[i];
    const ny = normals[i + 1];
    const nz = normals[i + 2];
    const flatNormalY = sy * nx + cy * ny;
    const normalX = cy * nx - sy * ny;
    const normalY = cp * flatNormalY + sp * nz;
    const normalZ = -sp * flatNormalY + cp * nz;
    const facing = normalZ < 0 ? -1 : 1;
    const light = facing * (-0.37 * normalX + 0.53 * normalY + 0.76 * normalZ);
    const shade = 0.34 + 0.66 * Math.max(light, 0);

    ctx.beginPath();
    ctx.moveTo(projected[i], projected[i + 1]);
    ctx.lineTo(projected[i + 3], projected[i + 4]);
    ctx.lineTo(projected[i + 6], projected[i + 7]);
    ctx.closePath();
    ctx.fillStyle = `rgb(${Math.round(69 * shade)}, ${Math.round(163 * shade)}, ${Math.round(107 * shade)})`;
    ctx.fill();
  }
}

function enableControls(enabled) {
  controls.forEach(control => { control.disabled = !enabled; });
}

function reset() {
  view = { ...defaultView };
  draw();
}

function zoom(factor) {
  view.zoom = Math.max(0.45, Math.min(4, view.zoom * factor));
  draw();
}

async function openPreview(name, url) {
  request?.abort();
  request = new AbortController();
  const { signal } = request;
  title.textContent = name;
  download.href = url;
  model = null;
  status.textContent = 'Loading 3D preview…';
  enableControls(false);
  if (!dialog.open) dialog.showModal();
  reset();

  try {
    renderer ??= canvas.getContext('2d', { alpha: false });
  } catch {
    renderer = null;
  }
  if (!renderer) {
    status.textContent = 'This browser could not open the preview. You can still download the STL.';
    return;
  }
  draw();

  try {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('STL request failed');
    const data = await response.arrayBuffer();
    if (signal.aborted) return;
    if (data.byteLength > 16 * 1024 * 1024) throw new Error('STL too large');
    model = readStl(data);
    draw();
    enableControls(true);
    status.textContent = '';
  } catch {
    if (signal.aborted) return;
    model = null;
    status.textContent = 'This preview could not load. You can still download the STL.';
  }
}

if (typeof dialog.showModal === 'function') {
  for (const row of document.querySelectorAll('#models tbody tr')) {
    const label = row.querySelector('th[scope="row"]');
    const stl = row.querySelector('a[download][href^="/marketing/downloads/STL/"]');
    if (!label || !stl) continue;
    const name = label.textContent.trim();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preview-model';
    button.textContent = 'Preview in 3D';
    button.setAttribute('aria-label', `Preview ${name} in 3D`);
    button.addEventListener('click', () => openPreview(name, stl.href));
    label.append(button);
  }
}

dialog.addEventListener('close', () => {
  if (dialog.open) return;
  request?.abort();
  pointers.clear();
  model = null;
});
if ('ResizeObserver' in window) new ResizeObserver(draw).observe(canvas);
window.addEventListener('resize', draw);

canvas.addEventListener('pointerdown', event => {
  if (!model || !renderer || event.button !== 0 || pointers.size >= 2) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, [event.clientX, event.clientY]);
});
canvas.addEventListener('pointermove', event => {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  const next = [event.clientX, event.clientY];
  pointers.set(event.pointerId, next);
  if (pointers.size === 2) {
    const other = [...pointers.values()].find(point => point !== next);
    const before = Math.hypot(previous[0] - other[0], previous[1] - other[1]);
    const after = Math.hypot(next[0] - other[0], next[1] - other[1]);
    if (before > 0) zoom(after / before);
    return;
  }
  view.yaw += (next[0] - previous[0]) * 0.012;
  view.pitch += (next[1] - previous[1]) * 0.012;
  draw();
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(event, ({ pointerId }) => pointers.delete(pointerId));
}

canvas.addEventListener('wheel', event => {
  if (!model || !renderer) return;
  event.preventDefault();
  zoom(event.deltaY < 0 ? 1.09 : 1 / 1.09);
}, { passive: false });

canvas.addEventListener('keydown', event => {
  if (!model || !renderer) return;
  const update = {
    ArrowLeft: () => { view.yaw -= 0.15; },
    ArrowRight: () => { view.yaw += 0.15; },
    ArrowUp: () => { view.pitch -= 0.15; },
    ArrowDown: () => { view.pitch += 0.15; }
  }[event.key];
  if (!update) return;
  event.preventDefault();
  update();
  draw();
});

dialog.querySelector('[data-zoom="in"]').addEventListener('click', () => zoom(1.22));
dialog.querySelector('[data-zoom="out"]').addEventListener('click', () => zoom(1 / 1.22));
dialog.querySelector('[data-reset]').addEventListener('click', reset);
