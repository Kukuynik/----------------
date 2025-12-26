(function () {
  const appEl = document.getElementById('app');
  document.getElementById('year').textContent = String(new Date().getFullYear());

  const routes = {
    '/': window.HomePage,
    '/train': window.TrainPage,
    '/race': window.RacePage,
    '/stats': window.StatsPage,
    '/settings': window.SettingsPage,
    '/about': window.AboutPage,
  };

  function highlightActive(path) {
    document.querySelectorAll('nav a[data-link]').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('href') === path);
    });
  }

  function render(pathname) {
    const Page = routes[pathname] || routes['/'];
    appEl.innerHTML = '';
    const el = Page();
    if (el instanceof HTMLElement) appEl.appendChild(el);
    highlightActive(pathname);
  }

  function navigate(url) {
    if (location.pathname !== url) history.pushState({}, '', url);
    render(url);
  }

  // перехват кликов по ссылкам
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-link]');
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    e.preventDefault();
    navigate(a.getAttribute('href'));
  });

  // back/forward
  window.addEventListener('popstate', () => render(location.pathname));

  // ===== Theme =====
  function setTheme(mode) {
    document.documentElement.classList.toggle('dark', mode === 'dark');
    localStorage.setItem('theme', mode);
  }
  window.setTheme = setTheme;

  document.getElementById('themeToggle').onclick = () => {
    const isDark = document.documentElement.classList.contains('dark');
    setTheme(isDark ? 'light' : 'dark');
  };

  // init theme
  const stored = localStorage.getItem('theme');
  if (stored === 'dark' || stored === 'light') setTheme(stored);
  else setTheme(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  // ===== Utils =====
  window.Utils = {
    computeWPM(chars, ms) {
      if (ms <= 0) return 0;
      const minutes = ms / 60000;
      return Math.round(((chars / 5) / minutes) * 10) / 10;
    },
    computeAccuracy(target, typed) {
      const len = Math.max(target.length, typed.length, 1);
      let correct = 0;
      for (let i = 0; i < len; i++) if (target[i] === typed[i]) correct++;
      return Math.round((correct / len) * 1000) / 10;
    },
    wsUrlAuto() {
      return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
    }
  };

  // стартовый рендер
  document.addEventListener('DOMContentLoaded', () => render(location.pathname));
})();