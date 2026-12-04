(() => {
  function read(key) {
    try { return localStorage.getItem('prithvi.' + key); } catch { return null; }
  }
  const root = document.documentElement;
  root.dataset.theme = read('theme') === 'day' ? 'day' : 'night';
  const savedMotion = read('motion');
  root.dataset.motion = savedMotion ?? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on');
  // Play the arrival once per tab. Return visits land on the settled scene.
  if (root.dataset.motion === 'on') {
    try {
      if (!sessionStorage.getItem('prithvi.arrived')) {
        sessionStorage.setItem('prithvi.arrived', 'yes');
        root.dataset.arrival = 'on';
        setTimeout(() => { delete root.dataset.arrival; }, 1600);
      }
    } catch { /* The complete scene also works without session storage. */ }
  }
})();
