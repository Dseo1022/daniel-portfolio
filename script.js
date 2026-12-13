// Highlight the nav link for the section currently on screen
const navLinks = document.querySelectorAll('.nav-link');
const sections = document.querySelectorAll('main section');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;

      navLinks.forEach(function (link) {
        link.classList.toggle('active', link.getAttribute('href') === '#' + entry.target.id);
      });
    });
  }, { rootMargin: '-30% 0px -60% 0px' });

  sections.forEach(function (section) { observer.observe(section); });
}

// Twinkling stars
const starsEl = document.getElementById('stars');

if (starsEl) {
  const count = window.innerWidth < 600 ? 50 : 100;

  function place(star) {
    star.style.left = Math.random() * 100 + '%';
    star.style.top = Math.random() * 100 + '%';
  }

  for (let i = 0; i < count; i++) {
    const star = document.createElement('span');
    const size = 1 + Math.random() * 2;

    star.className = 'star';
    star.style.width = size + 'px';
    star.style.height = size + 'px';
    star.style.setProperty('--dur', (2 + Math.random() * 4) + 's');
    star.style.setProperty('--delay', (-Math.random() * 6) + 's');

    place(star);
    star.addEventListener('animationiteration', function () {
      place(star);
    });

    starsEl.appendChild(star);
  }
}