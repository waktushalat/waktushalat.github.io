(function () {
  const THEME_KEY = 'theme';
  const root = document.documentElement;
  const select = document.getElementById('tema');
  const dialog = document.getElementById('pengaturan');
  const openButton = document.getElementById('buka-pengaturan');
  const closeButton = document.getElementById('tutup-pengaturan');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const media = window.matchMedia('(prefers-color-scheme: dark)');

  function applyTheme(value) {
    if (value === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', value);

    const dark = value === 'dark' ||
      (value === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    themeColor?.setAttribute('content', dark ? '#0b1413' : '#fbf6f0');
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: value } }));
  }

  function saveTheme(value) {
    try {
      localStorage.setItem(THEME_KEY, value);
    } catch {}
    applyTheme(value);
  }

  let savedTheme = 'system';
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || 'system';
  } catch {}

  if (!['system', 'light', 'dark'].includes(savedTheme)) savedTheme = 'system';
  if (select) select.value = savedTheme;
  applyTheme(savedTheme);

  select?.addEventListener('change', () => saveTheme(select.value));
  const onSystemThemeChange = () => {
    if (select?.value === 'system') applyTheme('system');
  };
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onSystemThemeChange);
  } else {
    media.addListener(onSystemThemeChange);
  }

  openButton?.addEventListener('click', () => {
    if (typeof dialog?.showModal === 'function') dialog.showModal();
    else if (dialog) dialog.setAttribute('open', '');
  });

  closeButton?.addEventListener('click', () => {
    if (typeof dialog?.close === 'function') dialog.close();
    else dialog?.removeAttribute('open');
  });

  dialog?.addEventListener('click', event => {
    if (event.target === dialog) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  });
})();
