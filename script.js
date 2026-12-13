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

// Starfield drawn on one canvas, with a slow drift as you scroll
const canvas = document.getElementById('starfield');
const ctx = canvas.getContext('2d');
let stars = [];
let width = 0;
let height = 0;
let scrollProgress = 0;

function buildStars() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const count = width < 600 ? 60 : 120;
  stars = [];

  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.5 + Math.random() * 1.1,
      // Further stars (smaller) drift less, which reads as depth
      depth: 0.2 + Math.random() * 0.8,
      speed: 0.4 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2
    });
  }
}

function drawStars(time) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#fff';

  const drift = scrollProgress * height * 0.35;

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const twinkle = reduceMotion ? 0.6 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.001 * s.speed + s.phase));
    let y = (s.y - drift * s.depth) % height;
    if (y < 0) y += height;

    ctx.globalAlpha = twinkle;
    ctx.beginPath();
    ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

function loop(time) {
  drawStars(time);
  window.requestAnimationFrame(loop);
}

buildStars();

if (reduceMotion) {
  drawStars(0);
} else {
  window.requestAnimationFrame(loop);
}

// Scroll progress bar and header fade, batched into one frame
const progressEl = document.getElementById('progress');
const headerEl = document.querySelector('header');
let scrollMax = 1;
let ticking = false;

function measure() {
  scrollMax = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
}

function onScroll() {
  const y = window.scrollY;
  scrollProgress = Math.min(y / scrollMax, 1);
  progressEl.style.transform = 'scaleX(' + scrollProgress + ')';

  if (!reduceMotion && y < 700) {
    const fade = y / 500;
    headerEl.style.opacity = Math.max(1 - fade * 0.7, 0.3);
    headerEl.style.transform = 'translate3d(0,' + (y * 0.15) + 'px,0)';
  }

  if (reduceMotion) drawStars(0);
  ticking = false;
}

window.addEventListener('scroll', function () {
  if (!ticking) {
    window.requestAnimationFrame(onScroll);
    ticking = true;
  }
}, { passive: true });

window.addEventListener('resize', function () {
  buildStars();
  measure();
  onScroll();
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
