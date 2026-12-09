// Type "fun" or tap the header wordmark three times to find the hidden cat.
document.documentElement.classList.add('js');
const menuToggle = document.querySelector('.menu-toggle');
const siteNav = document.querySelector('#site-nav');
function closeMenu() {
  siteNav?.classList.remove('open');
  menuToggle?.setAttribute('aria-expanded', 'false');
}
menuToggle?.addEventListener('click', () => {
  const open = siteNav?.classList.toggle('open') ?? false;
  menuToggle.setAttribute('aria-expanded', String(open));
});
siteNav?.addEventListener('click', event => {
  if (event.target.closest('a')) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMenu();
});
let funKeys = '';
let funTaps = 0;
let lastFunTap = 0;
let funDialog;
let previousFocus;

function closeFun() {
  if (!funDialog) return;
  funDialog.remove();
  funDialog = null;
  previousFocus?.focus();
}

function openFun() {
  if (funDialog) return;
  previousFocus = document.activeElement;
  funDialog = document.createElement('div');
  funDialog.className = 'fun-overlay';
  funDialog.innerHTML = `<div class="fun-sparkles" aria-hidden="true"></div>
    <div class="fun-card" role="dialog" aria-modal="true" aria-labelledby="fun-title">
      <button class="fun-close" type="button" aria-label="Close Easter egg">×</button>
      <div class="fun-cat" aria-hidden="true">🐈</div>
      <p class="fun-kicker">YOU FOUND THE EASTER EGG</p>
      <h2 id="fun-title">The cat is out of the bag.</h2>
      <p>Purrmission granted. Enjoy the secret cat parade.</p>
    </div>`;
  const sparkles = funDialog.querySelector('.fun-sparkles');
  if (!reducedMotion.matches) {
    for (let i = 0; i < 20; i++) {
      const sparkle = document.createElement('span');
      sparkle.textContent = i % 3 === 0 ? '✦' : '🐾';
      sparkle.style.setProperty('--x', `${5 + Math.random() * 90}%`);
      sparkle.style.setProperty('--delay', `${Math.random() * 1.5}s`);
      sparkle.style.setProperty('--duration', `${2 + Math.random() * 2}s`);
      sparkles.append(sparkle);
    }
  }
  funDialog.querySelector('.fun-close').addEventListener('click', closeFun);
  funDialog.addEventListener('click', event => { if (event.target === funDialog) closeFun(); });
  document.body.append(funDialog);
  funDialog.querySelector('.fun-close').focus();
}

document.addEventListener('keydown', event => {
  if (funDialog) {
    if (event.key === 'Escape') closeFun();
    if (event.key === 'Tab') {
      const buttons = [...funDialog.querySelectorAll('button')];
      const next = event.shiftKey ? buttons[0] : buttons[buttons.length - 1];
      if (document.activeElement === next) {
        event.preventDefault();
        (event.shiftKey ? buttons[buttons.length - 1] : buttons[0]).focus();
      }
    }
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
  funKeys = (funKeys + event.key.toLowerCase()).slice(-3);
  if (funKeys === 'fun') { funKeys = ''; openFun(); }
});

document.querySelector('.site-header .brand')?.addEventListener('click', event => {
  const now = Date.now();
  funTaps = now - lastFunTap < 1600 ? funTaps + 1 : 1;
  lastFunTap = now;
  if (funTaps === 3) {
    event.preventDefault();
    funTaps = 0;
    openFun();
  }
});

function showFaqImmediately() {
  const faq = document.querySelector('#faq');
  if (!faq) return;
  const previousBehavior = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = 'auto';
  faq.scrollIntoView({ block: 'start' });
  faq.querySelector('h2')?.focus({ preventScroll: true });
  requestAnimationFrame(() => {
    document.documentElement.style.scrollBehavior = previousBehavior;
  });
}

document.querySelectorAll('a[href="#faq"]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    history.pushState(null, '', '#faq');
    showFaqImmediately();
  });
});

if (location.hash === '#faq') {
  addEventListener('load', showFaqImmediately, { once: true });
}

// Decorative motion evolves a small population of wave-field genomes. Mutation
// and crossover keep the path varied; velocity smoothing keeps each frame fluid.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const progress = document.querySelector('.scroll-progress');
let progressQueued = false;
function updateProgress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress?.style.setProperty('transform', `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`);
  progressQueued = false;
}
addEventListener('scroll', () => {
  if (!progressQueued) {
    progressQueued = true;
    requestAnimationFrame(updateProgress);
  }
}, { passive: true });
updateProgress();
const canvas = document.querySelector('.motion-field');
const context = canvas?.getContext('2d', { alpha: true });
if (canvas && context && !reducedMotion.matches) {
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let active = true;
  let particles = [];
  const random = (min, max) => min + Math.random() * (max - min);
  const makeGenome = () => ({
    a: random(.35, 1.1), b: random(.35, 1.1),
    c: random(.35, 1.1), d: random(.35, 1.1),
    fx: random(.001, .004), fy: random(.001, .004),
    phase: random(0, Math.PI * 2), speed: random(.25, .8)
  });
  const keys = Object.keys(makeGenome());
  let genomes = Array.from({ length: 8 }, makeGenome);
  let genome = genomes[0];
  const fitness = g => 1 / (1 + Math.abs(g.a + g.c - 1.4) + Math.abs(g.b + g.d - 1.4)) + Math.random() * .35;
  function evolve() {
    genomes.sort((a, b) => fitness(b) - fitness(a));
    const parents = genomes.slice(0, 3);
    genomes = [parents[0], ...Array.from({ length: 7 }, () => {
      const a = parents[Math.floor(Math.random() * parents.length)];
      const b = parents[Math.floor(Math.random() * parents.length)];
      return Object.fromEntries(keys.map(key => [key, Math.random() < .08 ? a[key] * random(.82, 1.18) : (Math.random() < .5 ? a[key] : b[key])]));
    })];
    genome = genomes[Math.floor(Math.random() * 3)];
  }
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.min(85, Math.max(28, Math.round(width / 18)));
    particles = Array.from({ length: count }, () => ({
      x: random(0, width), y: random(0, height), vx: 0, vy: 0,
      r: random(.8, 2.5), hue: random(35, 93), alpha: random(.16, .55)
    }));
  }
  function draw(time) {
    if (!active) return;
    const dt = Math.min((time - (last || time)) / 16.67, 2);
    last = time;
    context.clearRect(0, 0, width, height);
    if (++frame % 720 === 0) evolve();
    for (const p of particles) {
      const waveX = Math.sin(p.y * genome.fy + time * .00025 * genome.speed + genome.phase) * genome.a
        + Math.cos(p.x * genome.fx - time * .00017) * genome.c;
      const waveY = Math.cos(p.x * genome.fx + time * .00022 * genome.speed) * genome.b
        - Math.sin(p.y * genome.fy - time * .00019 + genome.phase) * genome.d;
      p.vx += (waveX * .52 - p.vx) * .045 * dt;
      p.vy += (waveY * .52 - p.vy) * .045 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < -8) p.x = width + 8;
      if (p.x > width + 8) p.x = -8;
      if (p.y < -8) p.y = height + 8;
      if (p.y > height + 8) p.y = -8;
      context.beginPath();
      context.fillStyle = `hsla(${p.hue}, 45%, 55%, ${p.alpha})`;
      context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      context.fill();
    }
    requestAnimationFrame(draw);
  }
  resize();
  addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => {
    active = !document.hidden && !reducedMotion.matches;
    if (active) { last = 0; requestAnimationFrame(draw); }
  });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) {
      active = false;
      context.clearRect(0, 0, width, height);
      document.body.classList.remove('motion-ready');
    } else if (!active) {
      active = !document.hidden;
      last = 0;
      if (active) requestAnimationFrame(draw);
    }
  });
  requestAnimationFrame(draw);
}

if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  document.body.classList.add('motion-ready');
  document.querySelectorAll('.principle-grid .reveal, .timeline .reveal').forEach((element, index) => {
    element.style.setProperty('--reveal-delay', `${(index % 4) * 110}ms`);
  });
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .08, rootMargin: '0px 0px -30px 0px' });
  document.querySelectorAll('.reveal, .motion-title, .section-heading, .hero-intro, .hero-note').forEach(element => observer.observe(element));
}

if (!reducedMotion.matches) {
  document.querySelectorAll('.tilt-art').forEach(element => {
    element.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      element.style.setProperty('--tilt-x', `${(-y * 5).toFixed(2)}deg`);
      element.style.setProperty('--tilt-y', `${(x * 5).toFixed(2)}deg`);
    });
    element.addEventListener('pointerleave', () => {
      element.style.setProperty('--tilt-x', '0deg');
      element.style.setProperty('--tilt-y', '0deg');
    });
  });
}

// The laser stays on the actual pointer. Only the cat shadow chooses and
// evolves nearby jump targets, so links and buttons still point exactly where
// the visitor expects.
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
if (finePointer.matches && !reducedMotion.matches) {
  const overlay = document.createElement('div');
  overlay.className = 'laser-play';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `<svg class="laser-beam" aria-hidden="true"><path class="laser-beam-glow"/><path class="laser-beam-core"/></svg>
    <span class="laser-dot"></span>
    <span class="laser-cat-shadow"><svg viewBox="0 0 120 110" aria-hidden="true"><path d="M28 67c-3-12-2-29 3-46l14 11c9-4 20-4 29 0l14-11c5 17 6 34 3 46-2 10-10 18-20 22l4 8H38l4-8C34 85 30 78 28 67Z"/><path d="M31 68c-17 2-20 18-11 24 7 5 16 2 19-4" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round"/></svg></span>`;
  document.body.append(overlay);
  const dot = overlay.querySelector('.laser-dot');
  const shadow = overlay.querySelector('.laser-cat-shadow');
  const beamPaths = overlay.querySelectorAll('.laser-beam path');
  const pointer = { x: 0, y: 0, visible: false };
  const cat = { x: 0, y: 0, vx: 0, vy: 0, offsetX: 0, offsetY: 0, previousX: 0, previousY: 0, nextJump: 0, jumpAt: 0 };
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const makeGene = () => ({ angle: random(0, Math.PI * 2), radius: random(30, 105), pace: random(650, 1350), spring: random(.035, .095) });
  let population = Array.from({ length: 10 }, makeGene);
  let selected = population[0];
  let frame = 0;

  function chooseJump(now) {
    const score = gene => {
      const x = clamp(pointer.x + Math.cos(gene.angle) * gene.radius, 35, innerWidth - 35);
      const y = clamp(pointer.y + Math.sin(gene.angle) * gene.radius, 35, innerHeight - 35);
      const travel = Math.hypot(x - cat.x, y - cat.y);
      const novelty = Math.hypot(x - cat.previousX, y - cat.previousY);
      return -Math.abs(travel - 85) * .6 - Math.abs(gene.radius - 65) * .25 + Math.min(novelty, 130) * .28 + random(-12, 12);
    };
    const ranked = population.map(gene => ({ gene, fitness: score(gene) })).sort((a, b) => b.fitness - a.fitness);
    const parents = ranked.slice(0, 3).map(item => item.gene);
    selected = parents[0];
    population = [selected, ...Array.from({ length: 9 }, () => {
      const a = parents[Math.floor(random(0, parents.length))];
      const b = parents[Math.floor(random(0, parents.length))];
      return {
        angle: (Math.random() < .25 ? random(0, Math.PI * 2) : (Math.random() < .5 ? a.angle : b.angle) + random(-.55, .55) + Math.PI * 2) % (Math.PI * 2),
        radius: clamp((a.radius + b.radius) / 2 + random(-30, 30), 25, 110),
        pace: clamp((a.pace + b.pace) / 2 + random(-240, 240), 600, 1450),
        spring: clamp((a.spring + b.spring) / 2 + random(-.018, .018), .03, .11)
      };
    })];
    cat.previousX = cat.x;
    cat.previousY = cat.y;
    cat.offsetX = Math.cos(selected.angle) * selected.radius;
    cat.offsetY = Math.sin(selected.angle) * selected.radius;
    cat.jumpAt = now;
    cat.nextJump = now + selected.pace;
  }

  function animate(now) {
    frame = 0;
    if (reducedMotion.matches || !finePointer.matches) { hideLaser(); return; }
    if (!pointer.visible || document.hidden) return;
    if (now >= cat.nextJump) chooseJump(now);
    const targetX = clamp(pointer.x + cat.offsetX, 36, innerWidth - 36);
    const targetY = clamp(pointer.y + cat.offsetY, 36, innerHeight - 36);
    cat.vx = (cat.vx + (targetX - cat.x) * selected.spring) * .76;
    cat.vy = (cat.vy + (targetY - cat.y) * selected.spring) * .76;
    cat.x += cat.vx;
    cat.y += cat.vy;
    const hop = Math.max(0, Math.sin(Math.min(1, (now - cat.jumpAt) / 420) * Math.PI));
    shadow.style.transform = `translate3d(${cat.x}px, ${cat.y - hop * 13}px, 0) translate(-50%, -50%) scale(${1 + hop * .12}) rotate(${clamp(cat.vx * .18, -11, 11)}deg)`;
    frame = requestAnimationFrame(animate);
  }

  function hideLaser() {
    pointer.visible = false;
    overlay.classList.remove('is-visible');
    document.body.classList.remove('laser-active');
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches || !finePointer.matches) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) translate(-50%, -50%)`;
    const fromX = pointer.x < innerWidth / 2 ? 0 : innerWidth;
    const fromY = clamp(pointer.y - 85, 28, innerHeight - 28);
    const path = `M ${fromX} ${fromY} L ${pointer.x} ${pointer.y}`;
    beamPaths.forEach(beam => beam.setAttribute('d', path));
    if (!pointer.visible) {
      pointer.visible = true;
      cat.x = pointer.x + 55;
      cat.y = pointer.y + 40;
      cat.nextJump = 0;
      overlay.classList.add('is-visible');
      document.body.classList.add('laser-active');
      if (!frame) frame = requestAnimationFrame(animate);
    }
  }, { passive: true });
  addEventListener('pointerout', event => { if (!event.relatedTarget) hideLaser(); });
  addEventListener('blur', hideLaser);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hideLaser(); });
  reducedMotion.addEventListener('change', event => { if (event.matches) hideLaser(); });
  finePointer.addEventListener('change', event => { if (!event.matches) hideLaser(); });
}
