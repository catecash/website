const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('#site-nav');
menuButton?.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!expanded));
  menuButton.setAttribute('aria-label', expanded ? 'Open menu' : 'Close menu');
  nav.classList.toggle('open', !expanded);
});
nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  menuButton?.setAttribute('aria-expanded', 'false');
  menuButton?.setAttribute('aria-label', 'Open menu');
  nav.classList.remove('open');
}));

// Type "fun" or tap the header wordmark three times to find the hidden cat.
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
    <span class="laser-cat-shadow"><svg viewBox="-78 -66 156 132" aria-hidden="true">
      <ellipse class="cat-ground" cx="-4" cy="48" rx="50" ry="7"/>
      <g class="cat-facing">
        <g class="cat-tail"><path d="M-49 -13 Q-68 -30 -67 -45 Q-66 -57 -56 -59"/></g>
        <g class="cat-hind-far"><path d="M-39 8 Q-44 22 -51 37 Q-55 43 -46 44 L-28 44 Q-25 40 -34 37 L-28 20Z"/></g>
        <g class="cat-front-far"><path d="M17 8 Q17 23 12 37 Q9 43 18 44 L35 44 Q39 40 29 37 L28 13Z"/></g>
        <g class="cat-body"><path d="M-56 -12 Q-51 -31 -31 -32 Q-14 -35 5 -24 Q20 -28 33 -17 Q42 -8 38 8 Q29 19 10 19 Q-9 23 -26 17 Q-49 18 -56 3 Q-60 -4 -56 -12Z"/>
          <g class="cat-head"><path d="M28 -19 L31 -43 Q32 -47 37 -42 L49 -30 L61 -43 Q65 -46 66 -41 L66 -18 Q72 -11 69 0 Q65 11 54 13 Q43 14 34 8 Q24 -1 27 -12Z"/><path d="M58 3 Q69 2 73 -2 Q69 -8 62 -8 Q56 -5 58 3Z"/></g>
        </g>
        <g class="cat-hind-near"><path d="M-43 9 Q-38 23 -47 37 Q-52 42 -44 44 L-25 44 Q-21 41 -30 37 Q-25 23 -22 14Z"/></g>
        <g class="cat-front-near"><path d="M19 10 Q24 24 17 38 Q14 43 23 44 L40 44 Q43 40 33 37 L35 11Z"/></g>
      </g>
    </svg></span>`;
  document.body.append(overlay);
  const dot = overlay.querySelector('.laser-dot');
  const shadow = overlay.querySelector('.laser-cat-shadow');
  const facing = shadow.querySelector('.cat-facing');
  const body = shadow.querySelector('.cat-body');
  const head = shadow.querySelector('.cat-head');
  const tail = shadow.querySelector('.cat-tail');
  const legs = [shadow.querySelector('.cat-hind-far'), shadow.querySelector('.cat-front-far'), shadow.querySelector('.cat-hind-near'), shadow.querySelector('.cat-front-near')];
  const beamPaths = overlay.querySelectorAll('.laser-beam path');
  const pointer = { x: 0, y: 0, visible: false };
  const cat = { x: 0, y: 0, vx: 0, vy: 0, offsetX: 0, offsetY: 0, previousX: 0, previousY: 0, nextJump: 0, jumpAt: 0, gait: 0, lastFrame: 0, facing: 1 };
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
    const dt = Math.min(48, now - (cat.lastFrame || now));
    cat.lastFrame = now;
    cat.vx = (cat.vx + (targetX - cat.x) * selected.spring) * .76;
    cat.vy = (cat.vy + (targetY - cat.y) * selected.spring) * .76;
    cat.x += cat.vx;
    cat.y += cat.vy;
    const hop = Math.max(0, Math.sin(Math.min(1, (now - cat.jumpAt) / 420) * Math.PI));
    const speed = Math.hypot(cat.vx, cat.vy);
    const energy = clamp(speed / 5, 0, 1);
    cat.gait += dt * (.004 + energy * .024);
    const stride = Math.sin(cat.gait);
    const breathe = Math.sin(now * .0025);
    const lookX = pointer.x - cat.x;
    if (Math.abs(lookX) > 12) cat.facing = lookX < 0 ? -1 : 1;
    const lean = clamp(cat.vy * .45, -9, 9);
    facing.setAttribute('transform', `translate(0 ${(-hop * 9).toFixed(2)}) scale(${cat.facing} 1) rotate(${lean})`);
    body.setAttribute('transform', `translate(0 ${(-hop * 3 + stride * energy * 2 + breathe * 1.2).toFixed(2)}) scale(${(1 + hop * .08 + energy * .04).toFixed(3)} ${(1 - hop * .05 - energy * .025 + breathe * .012).toFixed(3)})`);
    head.setAttribute('transform', `rotate(${(clamp((pointer.y - cat.y) * .13, -11, 11) + Math.sin(now * .005) * 2).toFixed(2)} 47 -12)`);
    tail.setAttribute('transform', `rotate(${(Math.sin(now * .006 + cat.gait * .35) * 17 - energy * 11).toFixed(2)} -49 -13)`);
    legs.forEach((leg, index) => {
      const angle = Math.sin(cat.gait + (index === 0 || index === 3 ? 0 : Math.PI)) * (7 + energy * 23);
      leg.setAttribute('transform', `rotate(${angle.toFixed(2)} ${index % 2 === 0 ? -34 : 25} 11)`);
    });
    shadow.style.transform = `translate3d(${cat.x}px, ${cat.y}px, 0) translate(-50%, -50%)`;
    frame = requestAnimationFrame(animate);
  }

  function hideLaser() {
    pointer.visible = false;
    cat.lastFrame = 0;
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
