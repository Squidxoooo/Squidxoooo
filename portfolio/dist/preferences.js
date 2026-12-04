(() => {
  function read(key) {
    try { return localStorage.getItem('prithvi.' + key); } catch { return null; }
  }
  const root = document.documentElement;
  root.dataset.theme = read('theme') === 'day' ? 'day' : 'night';
  const savedMotion = read('motion');
  root.dataset.motion = savedMotion ?? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on');
})();
