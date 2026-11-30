/* Kenzz Store shared theme controller (Mode Siang & Mode Malam) */
(() => {
  const KEY = 'kenzz-theme';
  const root = document.documentElement;

  const read = () => {
    try {
      const saved = localStorage.getItem(KEY);
      return saved === 'light' || saved === 'dark' ? saved : 'dark';
    } catch (_) {
      return 'dark';
    }
  };

  const apply = (mode) => {
    const theme = mode === 'light' ? 'light' : 'dark';
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch (_) {}

    const toggleBtn = document.getElementById('themeToggle');
    if (toggleBtn) {
      toggleBtn.textContent = theme === 'light' ? '🌙' : '☀️';
      toggleBtn.title = theme === 'light' ? 'Aktifkan Mode Malam' : 'Aktifkan Mode Siang';
      toggleBtn.setAttribute('aria-label', toggleBtn.title);
    }

    const drawerBtn = document.getElementById('drawerThemeToggle');
    if (drawerBtn) {
      drawerBtn.textContent = theme === 'light' ? '🌙 Mode Malam' : '☀️ Mode Siang';
    }

    const globalBtn = document.getElementById('globalThemeToggle');
    if (globalBtn) {
      globalBtn.textContent = theme === 'light' ? '🌙 Mode Malam' : '☀️ Mode Siang';
    }

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.content = theme === 'light' ? '#fff8dc' : '#11111b';
    }
    return theme;
  };

  const toggle = () => apply(root.dataset.theme === 'light' ? 'dark' : 'light');

  const bindElement = (el) => {
    if (!el || el.dataset.themeBound === '1') return;
    el.dataset.themeBound = '1';
    el.addEventListener('click', (e) => {
      e.preventDefault();
      toggle();
    });
  };

  const init = () => {
    apply(root.dataset.theme || read());
    const navToggle = document.getElementById('themeToggle');
    const drawerToggle = document.getElementById('drawerThemeToggle');
    const existingGlobal = document.getElementById('globalThemeToggle');

    bindElement(navToggle);
    bindElement(drawerToggle);
    bindElement(existingGlobal);

    if (!navToggle && !drawerToggle && !existingGlobal && document.body) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'globalThemeToggle';
      btn.className = 'globalThemeToggle';
      bindElement(btn);
      document.body.appendChild(btn);
      apply(root.dataset.theme || read());
    }
  };

  window.KENZZ_THEME = { read, apply, toggle, init };
  apply(read());

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
