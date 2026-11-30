/* Kenzz Store shared theme controller */
(() => {
  const KEY = 'kenzz-theme';
  const root = document.documentElement;
  const read = () => { try { return localStorage.getItem(KEY) || 'dark'; } catch (_) { return 'dark'; } };
  const apply = (mode) => {
    const theme = mode === 'light' ? 'light' : 'dark';
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    try { localStorage.setItem(KEY, theme); } catch (_) {}
    const toggle = document.getElementById('themeToggle');
    if (toggle) { toggle.textContent = theme === 'light' ? '🌙' : '☀️'; toggle.setAttribute('aria-label', theme === 'light' ? 'Aktifkan mode malam' : 'Aktifkan mode siang'); }
    const drawer = document.getElementById('drawerThemeToggle');
    if (drawer) drawer.textContent = theme === 'light' ? '🌙 Mode Malam' : '☀️ Mode Siang';
    const global = document.getElementById('globalThemeToggle');
    if (global) global.textContent = theme === 'light' ? '🌙 Mode Malam' : '☀️ Mode Siang';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#fff8dc' : '#11111b';
  };
  const toggle = () => apply(root.dataset.theme === 'light' ? 'dark' : 'light');
  apply(read());
  document.addEventListener('DOMContentLoaded', () => {
    const existingGlobal = document.getElementById('globalThemeToggle');
    if (existingGlobal) existingGlobal.addEventListener('click', e => { e.preventDefault(); toggle(); });
    if (!document.getElementById('themeToggle') && !existingGlobal) {
      const b = document.createElement('button');
      b.type = 'button'; b.id = 'globalThemeToggle'; b.className = 'globalThemeToggle';
      b.addEventListener('click', toggle);
      document.body.appendChild(b); apply(root.dataset.theme);
    }
  });
})();
