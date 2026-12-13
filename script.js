const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasObserver = 'IntersectionObserver' in window;

// Highlight the nav link for the section currently on screen
const navLinks = document.querySelectorAll('.nav-link');
const sections = document.querySelectorAll('main section');

if (hasObserver) {
  const spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;

      navLinks.forEach(function (link) {
        link.classList.toggle('active', link.getAttribute('href') === '#' + entry.target.id);
      });
    });
  }, { rootMargin: '-30% 0px -60% 0px' });

  sections.forEach(function (section) { spy.observe(section); });
}

// On phones, project cards show their first bullet with a toggle for the rest
document.querySelectorAll('.cards .card').forEach(function (card) {
  const list = card.querySelector('ul:not(.tags)');
  if (!list || list.children.length < 2) return;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'details-toggle';
  toggle.textContent = 'Show details';
  toggle.setAttribute('aria-expanded', 'false');

  toggle.addEventListener('click', function () {
    const expanded = card.classList.toggle('expanded');
    toggle.textContent = expanded ? 'Hide details' : 'Show details';
    toggle.setAttribute('aria-expanded', String(expanded));
    // The page got taller or shorter, so the sky's color stops move
    measure();
  });

  card.classList.add('collapsible');
  list.after(toggle);
});

// Fade content up as it scrolls into view
const revealEls = document.querySelectorAll('h2, .card, .entry, .skill-group, #contact p');

if (!reduceMotion && hasObserver) {
  const revealObserver = new IntersectionObserver(function (entries) {
    let batch = 0;

    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;

      // Stagger items that enter together, like a row of cards on load
      const el = entry.target;
      el.style.transitionDelay = (batch * 70) + 'ms';
      el.classList.add('in');
      el.addEventListener('transitionend', function () {
        el.style.transitionDelay = '';
      }, { once: true });
      batch++;
      revealObserver.unobserve(el);
    });
  }, { rootMargin: '0px 0px -8% 0px' });

  revealEls.forEach(function (el) { revealObserver.observe(el); });
} else {
  revealEls.forEach(function (el) { el.classList.add('in'); });
}

// Firm up the nav once it sticks: watch a marker just above it instead of measuring on scroll
const navEl = document.querySelector('nav');
const navMarker = document.createElement('div');
navMarker.setAttribute('aria-hidden', 'true');
navEl.before(navMarker);

if (hasObserver) {
  new IntersectionObserver(function (entries) {
    navEl.classList.toggle('stuck', !entries[0].isIntersecting);
  }, { rootMargin: '-13px 0px 0px 0px' }).observe(navMarker);
}

// Night sky on one canvas: twinkling stars that drift as you scroll,
// and constellations that form around the cursor
const starsEl = document.getElementById('stars');
const canvas = document.getElementById('starfield');
const ctx = canvas.getContext('2d');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
// Nebula clouds drawn on a tiny canvas that CSS stretches to fill the screen;
// soft gradients don't need full resolution, so this costs almost nothing
const nebula = document.getElementById('nebula');
const nctx = nebula.getContext('2d');
const NEBULA_SCALE = 0.125;
// Five palettes down the page: violet night, deep ocean, emerald aurora,
// magenta nebula, and a sunset at Contact. Each cloud lists its color per stop.
const clouds = [
  { x: 0.08, y: 0.05, r: 0.62, a: 0.42, period: 38000, dx: 0.08, dy: 0.06,
    colors: [[124, 58, 237], [37, 99, 235], [16, 185, 129], [219, 39, 119], [249, 115, 22]] },
  { x: 0.92, y: 0.92, r: 0.64, a: 0.34, period: 46000, dx: -0.09, dy: -0.07,
    colors: [[6, 182, 212], [20, 184, 166], [34, 211, 238], [168, 85, 247], [245, 158, 11]] },
  { x: 0.55, y: 0.55, r: 0.44, a: 0.2, period: 54000, dx: -0.07, dy: 0.08,
    colors: [[192, 38, 211], [14, 165, 233], [132, 204, 22], [244, 63, 94], [236, 72, 153]] },
  { x: 0.95, y: 0.25, r: 0.5, a: 0.26, period: 62000, dx: -0.05, dy: 0.1,
    colors: [[79, 70, 229], [59, 130, 246], [13, 148, 136], [147, 51, 234], [220, 38, 38]] }
];

// Base sky at the top and bottom of the screen, per stop
const skyTop = [[8, 6, 24], [3, 10, 30], [2, 16, 20], [18, 4, 26], [24, 6, 14]];
const skyBottom = [[10, 12, 34], [2, 22, 40], [4, 26, 28], [28, 6, 32], [36, 12, 8]];

// Colors blend in OKLab, which matches how eyes see color, so a shift
// between very different hues stays vivid instead of turning gray
function toLinear(c) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function fromLinear(c) {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.min(Math.max(v, 0), 1) * 255);
}

function toOklab(rgb) {
  const r = toLinear(rgb[0]);
  const g = toLinear(rgb[1]);
  const b = toLinear(rgb[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
}

function fromOklab(lab) {
  const l = Math.pow(lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2], 3);
  const m = Math.pow(lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2], 3);
  const s = Math.pow(lab[0] - 0.0894841775 * lab[1] - 1.291485548 * lab[2], 3);
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  ];
}

// Convert every stop once up front
clouds.forEach(function (c) { c.labs = c.colors.map(toOklab); });
const skyTopLab = skyTop.map(toOklab);
const skyBottomLab = skyBottom.map(toOklab);

// Scroll positions (0 to 1) where each palette is fully showing: the header,
// then the moment Projects, Experience, Skills, and Contact come into view.
// Measured from the layout, so the colors line up with sections on any screen.
let paletteStops = [0, 0.25, 0.5, 0.75, 1];

function measurePaletteStops() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max <= 0) return;

  const at = function (id) {
    const el = document.getElementById(id);
    return Math.min(Math.max((el.offsetTop - window.innerHeight * 0.5) / max, 0), 1);
  };

  const stops = [0, at('projects'), at('experience'), at('skills'), 1];

  // Keep the stops in order with a little room between them
  for (let i = 1; i < stops.length; i++) {
    stops[i] = Math.max(stops[i], stops[i - 1] + 0.02);
  }
  paletteStops = stops.map(function (s) { return Math.min(s, 1); });
}

// Blend between stops for a scroll position, easing in and out of each stop
// so the color never changes direction abruptly
function paletteAt(stops, p) {
  const pos = paletteStops;
  let i = 0;
  while (i < pos.length - 2 && p > pos[i + 1]) i++;
  const span = pos[i + 1] - pos[i];
  let f = span > 0 ? Math.min(Math.max((p - pos[i]) / span, 0), 1) : 1;
  f = f * f * (3 - 2 * f);
  const a = stops[i];
  const b = stops[i + 1];
  return fromOklab([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
}

function rgba(c, alpha) {
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
}

function drawNebula(time) {
  const w = nebula.width;
  const h = nebula.height;
  const reach = Math.max(w, h);
  const p = colorProgress;

  const base = nctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, rgba(paletteAt(skyTopLab, p), 1));
  base.addColorStop(1, rgba(paletteAt(skyBottomLab, p), 1));
  nctx.fillStyle = base;
  nctx.fillRect(0, 0, w, h);

  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const color = paletteAt(c.labs, p);
    const wave = Math.sin(time / c.period * Math.PI * 2);
    const x = (c.x + c.dx * wave) * w;
    const y = (c.y + c.dy * wave) * h;
    const r = c.r * reach * (1 + 0.08 * wave);
    const alpha = c.a * (0.8 + 0.2 * Math.sin(time / c.period * Math.PI * 4));
    const g = nctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, alpha));
    g.addColorStop(1, rgba(color, 0));
    nctx.fillStyle = g;
    nctx.fillRect(0, 0, w, h);
  }
}

let stars = [];
let width = 0;
let height = 0;
let scrollProgress = 0;
// Eased toward scrollProgress each frame, so the sky glides instead of snapping;
// colors ease a little slower than the stars so palettes melt into each other
let shownProgress = 0;
let colorProgress = 0;

// The sky's height, taken from the #stars layer. On phones that's the largest
// viewport height, which stays the same while the address bar moves.
function skyHeight() {
  return starsEl.clientHeight || window.innerHeight;
}

// Match both canvases to the sky without touching the stars
function sizeSky() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = skyHeight();
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  nebula.width = Math.ceil(width * NEBULA_SCALE);
  nebula.height = Math.ceil(height * NEBULA_SCALE);
}

function buildStars() {
  sizeSky();

  const count = width < 600 ? 60 : 120;
  stars = [];

  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      sy: 0,
      r: 0.5 + Math.random() * 1.1,
      // Further stars (smaller) drift less, which reads as depth
      depth: 0.2 + Math.random() * 0.8,
      speed: 0.4 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2
    });
  }
}

function drawStars(time) {
  ctx.fillStyle = '#fff';

  const drift = shownProgress * height * 0.35;

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const twinkle = reduceMotion ? 0.6 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.001 * s.speed + s.phase));
    let y = (s.y - drift * s.depth) % height;
    if (y < 0) y += height;
    s.sy = y;

    ctx.globalAlpha = twinkle;
    ctx.beginPath();
    ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

// Constellations: link stars near the cursor, fading out when it leaves
const LINK_RADIUS = 170;
const LINK_DISTANCE = 120;
const pointer = { x: 0, y: 0, active: false, strength: 0 };
const nearby = [];

if (finePointer && !reduceMotion) {
  window.addEventListener('pointermove', function (e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', function () {
    pointer.active = false;
  });
}

function drawConstellations() {
  pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * 0.06;
  if (pointer.strength < 0.01) return;

  nearby.length = 0;

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const d = Math.hypot(s.x - pointer.x, s.sy - pointer.y);

    if (d < LINK_RADIUS) {
      s.closeness = 1 - d / LINK_RADIUS;
      nearby.push(s);
    }
  }

  ctx.lineWidth = 0.7;

  for (let i = 0; i < nearby.length; i++) {
    for (let j = i + 1; j < nearby.length; j++) {
      const a = nearby[i];
      const b = nearby[j];
      const d = Math.hypot(a.x - b.x, a.sy - b.sy);
      if (d > LINK_DISTANCE) continue;

      const alpha = 0.55 * pointer.strength * Math.min(a.closeness, b.closeness) * (1 - d / LINK_DISTANCE);
      ctx.strokeStyle = 'rgba(103, 232, 249, ' + alpha + ')';
      ctx.beginPath();
      ctx.moveTo(a.x, a.sy);
      ctx.lineTo(b.x, b.sy);
      ctx.stroke();
    }
  }
}

// Twinkling is slow, so the sky redraws at 30 fps and only goes to full
// frame rate while a constellation is on screen
let lastFrame = 0;
let lastTick = 0;
let lastNebula = -Infinity;

function loop(time) {
  window.requestAnimationFrame(loop);

  // Ease toward the real scroll position at the same speed on any refresh rate
  const dt = Math.min(time - lastTick, 100);
  lastTick = time;
  const gap = scrollProgress - shownProgress;
  const colorGap = scrollProgress - colorProgress;
  const gliding = Math.abs(gap) > 0.0002 || Math.abs(colorGap) > 0.0002;
  shownProgress = Math.abs(gap) > 0.0002 ? shownProgress + gap * (1 - Math.pow(0.86, dt / 16.7)) : scrollProgress;
  colorProgress = Math.abs(colorGap) > 0.0002 ? colorProgress + colorGap * (1 - Math.pow(0.93, dt / 16.7)) : scrollProgress;

  // Full frame rate while scrolling or drawing constellations; 30 fps otherwise
  if (!gliding && pointer.strength < 0.01 && time - lastFrame < 32) return;
  lastFrame = time;

  // Idle clouds move a few pixels a second, so 10 updates a second is plenty;
  // while scrolling the colors shift, so they redraw every frame (the canvas is tiny)
  if (gliding || time - lastNebula > 100) {
    drawNebula(time);
    lastNebula = time;
  }

  ctx.clearRect(0, 0, width, height);
  drawStars(time);
  drawConstellations();
}

buildStars();

if (reduceMotion) {
  drawNebula(0);
  drawStars(0);
} else {
  window.requestAnimationFrame(loop);
}

// A school of pixel fish swims through the sky, each one a different species
const SPECIES = ['goldfish', 'clownfish', 'koi', 'puffer', 'angelfish', 'minnow', 'betta', 'tang'];
const maxFish = window.innerWidth < 600 ? 3 : 5;
let fishBag = [];
let swimming = 0;

// Draw species from a shuffled bag so the same fish never shows up twice in a row
function nextSpecies() {
  if (!fishBag.length) {
    fishBag = SPECIES.slice().sort(function () { return Math.random() - 0.5; });
  }
  return fishBag.pop();
}

function releaseFish(midway) {
  if (document.hidden || swimming >= maxFish) return;

  const img = document.createElement('img');
  img.src = 'images/fish/' + nextSpecies() + '.svg';
  img.alt = '';
  img.className = 'fish';
  swimming++;

  img.decode().then(function () {
    // Each pixel of the art becomes 2.5 to 4.5 screen pixels
    const size = img.naturalWidth * (2.5 + Math.random() * 2);
    img.width = size;
    starsEl.appendChild(img);

    // The art faces left, so fish heading right are mirrored
    const toRight = Math.random() < 0.5;
    const flip = toRight ? -1 : 1;
    const startX = toRight ? -size - 20 : width + 20;
    const endX = toRight ? width + 20 : -size - 20;
    const y = height * (0.05 + Math.random() * 0.85);
    const bob = 8 + Math.random() * 22;
    const waves = 1 + Math.floor(Math.random() * 3);
    const steps = [];

    for (let i = 0; i <= 8; i++) {
      const p = i / 8;
      const x = startX + (endX - startX) * p;
      const lift = Math.sin(p * Math.PI * 2 * waves) * bob;
      const tilt = Math.cos(p * Math.PI * 2 * waves) * 4;
      steps.push({ transform: 'translate3d(' + x + 'px,' + (y + lift) + 'px,0) scaleX(' + flip + ') rotate(' + tilt + 'deg)' });
    }

    // Slow cruisers and quick darters, 35 to 95 pixels a second
    const duration = (width + size * 2) / (35 + Math.random() * 60) * 1000;
    const swim = img.animate(steps, { duration: duration, easing: 'linear' });

    // On load, start a few fish part of the way across so the sky isn't empty
    if (midway) swim.currentTime = duration * (0.15 + Math.random() * 0.6);

    swim.onfinish = function () {
      img.remove();
      swimming--;
    };
  }).catch(function () {
    swimming--;
  });
}

function scheduleFish() {
  window.setTimeout(function () {
    releaseFish(false);
    scheduleFish();
  }, 3000 + Math.random() * 5000);
}

if (!reduceMotion && typeof Element.prototype.animate === 'function') {
  for (let i = 0; i < Math.min(2, maxFish); i++) releaseFish(true);
  scheduleFish();
}

// Scroll progress bar and header fade, batched into one frame
const progressEl = document.getElementById('progress');
const headerEl = document.querySelector('header');
let scrollMax = 1;
let ticking = false;

function measure() {
  scrollMax = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  measurePaletteStops();
}

function onScroll() {
  // iPhones report a negative scroll position while bouncing past the top
  const y = Math.max(window.scrollY, 0);
  scrollProgress = Math.min(y / scrollMax, 1);
  progressEl.style.transform = 'scaleX(' + scrollProgress + ')';

  // Contact is short and can never reach the middle of the screen, so light it up at the bottom
  if (y >= scrollMax - 2) {
    navLinks.forEach(function (link, i) {
      link.classList.toggle('active', i === navLinks.length - 1);
    });
  }

  if (!reduceMotion && y < 700) {
    const fade = y / 500;
    headerEl.style.opacity = Math.max(1 - fade * 0.7, 0.3);
    headerEl.style.transform = 'translate3d(0,' + (y * 0.15) + 'px,0)';
  }

  if (reduceMotion) {
    shownProgress = scrollProgress;
    colorProgress = scrollProgress;
    drawNebula(0);
    ctx.clearRect(0, 0, width, height);
    drawStars(0);
  }
  ticking = false;
}

window.addEventListener('scroll', function () {
  if (!ticking) {
    window.requestAnimationFrame(onScroll);
    ticking = true;
  }
}, { passive: true });

// Phones fire resize events while the address bar slides in and out during
// scrolling. Only a width change (like rotating) gets a fresh starfield; a height
// change just resizes the canvases, so the stars stay put. Batched to one per frame.
let resizeQueued = false;

window.addEventListener('resize', function () {
  if (resizeQueued) return;
  resizeQueued = true;

  window.requestAnimationFrame(function () {
    resizeQueued = false;

    // The page's scroll length changes with the address bar, so always re-measure
    measure();
    onScroll();

    if (window.innerWidth !== width) {
      buildStars();
    } else if (skyHeight() !== height) {
      sizeSky();
    } else {
      return;
    }

    drawNebula(reduceMotion ? 0 : performance.now());
    if (reduceMotion) drawStars(0);
  });
});

window.addEventListener('load', measure);
measure();
onScroll();

// Soft glow that follows the cursor across cards, moved with a transform only
if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
  document.querySelectorAll('.cards .card').forEach(function (card) {
    let pending = null;

    card.addEventListener('pointermove', function (e) {
      const first = pending === null;
      pending = e;
      if (!first) return;

      window.requestAnimationFrame(function () {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (pending.clientX - rect.left) + 'px');
        card.style.setProperty('--my', (pending.clientY - rect.top) + 'px');
        pending = null;
      });
    });
  });
}
