(() => {
  const byId = id => document.getElementById(id);
  const panel = byId('visits'), summary = byId('visit-summary'), list = byId('visit-list');
  const own = byId('my-place'), note = byId('visit-note'), empty = byId('no-visits');
  const device = byId('share-city'), edit = byId('edit-city'), hide = byId('hide-city'), network = byId('network-city');
  const latest = byId('visit-latest'), toggle = panel.querySelector('summary');
  const form = byId('city-form'), cityName = byId('city-name'), countryCode = byId('city-country');

  function load(key) { try { return sessionStorage.getItem('visits.' + key); } catch { return null; } }
  function save(key, value) { try { sessionStorage.setItem('visits.' + key, value); } catch {} }
  function readObject(key) { try { return JSON.parse(load(key)); } catch { return null; } }
  const session = load('session') || crypto.randomUUID();
  save('session', session);
  let selection = load('place') || 'auto', chosen = readObject('chosen');
  let estimate = readObject('estimate'), lookup = false, locating = false, lastVisit = null;
  let generation = 0, preference = 0, lastPost = 0, posting = false, queued = false;
  if (selection === 'chosen' && !chosen) selection = 'auto';
  try { if (localStorage.getItem('visits.hide') === 'yes') selection = 'hidden'; } catch {}
  const labels = {city:'IP estimate', region:'region estimate', country:'country estimate', network:'IP estimate', nearby:'near your device', chosen:'set by you'};
  const cityPattern = /^\p{L}[\p{L}\p{M} .’'()-]*$/u;

  function message(text) {
    note.textContent = text;
    note.hidden = !text;
  }
  function setGuestPlace(place) {
    panel.sharedVisit = place ? {session, place} : null;
    document.dispatchEvent(new Event('portfolio-visit-place'));
  }
  function choose(value) {
    setGuestPlace(null);
    selection = value;
    save('place', value);
    preference++;
    try {
      if (value === 'hidden') localStorage.setItem('visits.hide', 'yes');
      else localStorage.removeItem('visits.hide');
      if (/^\d+$/.test(value)) localStorage.setItem('visits.useDevice', 'yes');
      else localStorage.removeItem('visits.useDevice');
    } catch {}
    message('');
    refresh(true);
  }
  async function edgeCountry() {
    // Cloudflare exposes a country on the portfolio's own origin. Retain only that field.
    try {
      const res = await fetch('./cdn-cgi/trace', {cache:'no-store', signal:AbortSignal.timeout(3000)});
      if (!res.ok || !res.headers.get('content-type')?.startsWith('text/plain')) return null;
      const country = (await res.text()).match(/^loc=([A-Z]{2})\r?$/m)?.[1];
      return country && !['XX','T1'].includes(country) ? {country} : null;
    } catch { return null; }
  }
  async function locateNetwork() {
    if (selection !== 'auto' || lookup || estimate?.nextAttempt > Date.now()) return;
    lookup = true;
    const version = preference;
    displayOwnPlace();
    let place = null;
    try {
      const res = await fetch('https://api.db-ip.com/v2/free/self', {
        credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(5500)
      });
      if (!res.ok) throw new Error();
      const {city, stateProv, countryCode} = await res.json();
      const locality = value => typeof value === 'string' ? value.trim().slice(0,85) : '';
      if (/^[A-Z]{2}$/.test(countryCode) && !['XX','T1'].includes(countryCode)) {
        place = {country:countryCode};
        if (locality(city)) place.city = locality(city);
        else if (locality(stateProv)) place.region = locality(stateProv);
      }
    } catch { /* The same-origin country lookup can still work. */ }
    finally {
      if (!place && selection === 'auto' && preference === version) place = await edgeCountry();
      lookup = false;
      if (selection === 'auto' && preference === version) {
        estimate = {place, nextAttempt:Date.now() + (place?.city || place?.region ? 3600000 : 120000)};
        save('estimate', JSON.stringify(estimate));
        if (place) refresh(true);
        else displayOwnPlace();
      }
    }
  }
  function age(seconds) {
    const minutes = Math.max(0, Math.floor(seconds / 60));
    if (!minutes) return 'just now';
    return minutes < 60 ? minutes + 'm ago' : Math.floor(minutes / 60) + 'h ago';
  }
  function displayOwnPlace() {
    if (!lastVisit) return;
    byId('retry-estimate').hidden = selection !== 'auto' || lookup || !estimate || !!estimate.place || lastVisit.mine !== 'unknown';
    if (lastVisit.ownPlace) own.textContent = lastVisit.ownPlace + ' · ' + labels[lastVisit.mine];
    else if (lastVisit.mine === 'hidden') own.textContent = 'Location hidden';
    else if (lookup) own.textContent = 'Checking network location…';
    else own.textContent = 'No location estimate available';
  }
  function render(data) {
    lastVisit = data;
    setGuestPlace(selection === 'hidden' ? null : data.ownPlace);
    summary.textContent = data.active + ' here';
    panel.dataset.live = String(data.active > 0);
    displayOwnPlace();
    const newest = data.recent[0];
    latest.hidden = !newest;
    latest.textContent = newest ? '· last from ' + newest.place + ', ' + age(data.now - newest.arrived) : '';
    list.replaceChildren();
    for (const item of data.recent.slice(0,3)) {
      const row = document.createElement('li'), name = document.createElement('span'), time = document.createElement('time');
      const area = item.source === 'region' || item.source === 'country' ? ' · ' + item.source : '';
      name.textContent = (item.source === 'nearby' ? 'Near ' : '') + item.place + area + (item.is_mine ? ' · you' : '');
      time.dateTime = new Date(item.arrived * 1000).toISOString();
      time.textContent = age(data.now - item.arrived);
      row.append(name, time); list.append(row);
    }
    empty.hidden = list.children.length > 0;
    edit.hidden = false;
    device.hidden = !navigator.geolocation;
    hide.hidden = selection === 'hidden';
    network.hidden = selection === 'auto';
    if (['unknown', 'country', 'region'].includes(data.mine)) locateNetwork();
  }
  async function refresh(force = false) {
    if (document.hidden) return;
    if (posting) { queued ||= force; return; }
    if (!force && Date.now() - lastPost < 15000) return;
    posting = true;
    lastPost = Date.now();
    const version = preference;
    try {
      const payload = {session};
      if (selection === 'hidden') payload.hide = true;
      else if (selection === 'chosen') payload.chosen = chosen;
      else if (/^\d+$/.test(selection)) payload.city = Number(selection);
      else if (estimate?.place && estimate.nextAttempt > Date.now()) payload.network = estimate.place;
      const response = await fetch('./api/visits', {method:'POST', cache:'no-store',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload), signal:AbortSignal.timeout(9500)});
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (version === preference) render(data);
    } catch {
      if (version === preference) {
        lastVisit = null;
        setGuestPlace(null);
        summary.textContent = 'Recent visits';
        latest.hidden = true;
        panel.dataset.live = 'false';
        own.textContent = 'Visitor service unavailable. Retrying…';
        list.replaceChildren();
        empty.hidden = true;
      }
    } finally {
      posting = false;
      if (queued) { queued = false; refresh(true); }
    }
  }

  // Coordinates are used in this tab to find a nearby town and are never posted.
  function nearestCity(cities, lat, lon) {
    const rad = Math.PI / 180;
    let index = -1, minimum = Infinity;
    cities.forEach(([, ,y,x], i) => {
      const d = Math.sin((lat-y)*rad/2)**2 + Math.cos(lat*rad)*Math.cos(y*rad)*Math.sin((lon-x)*rad/2)**2;
      if (d < minimum) { minimum = d; index = i; }
    });
    return 12742*Math.asin(Math.sqrt(minimum)) <= 25 ? index : -1;
  }
  function stopLocationRequest() {
    generation++;
    locating = false;
    device.disabled = false;
  }
  function setForm(open) {
    form.hidden = !open;
    edit.setAttribute('aria-expanded', String(open));
    cityName.setCustomValidity('');
    if (open) {
      cityName.value = chosen?.city ?? '';
      countryCode.value = chosen?.country ?? estimate?.place?.country ?? '';
      cityName.focus();
    }
  }
  async function useDevice() {
    if (locating) return;
    locating = true;
    device.disabled = true;
    const id = ++generation;
    setForm(false);
    message('Finding a nearby city on your device…');
    try {
      const pos = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject,
        {enableHighAccuracy:true, timeout:15000, maximumAge:60000}));
      if (id !== generation) return;
      if (pos.coords.accuracy > 15000) {
        message('Your device returned a broad area. Use Set city to choose your town.');
        return;
      }
      const res = await fetch('./assets/cities.json', {signal:AbortSignal.timeout(8000)});
      if (!res.ok) throw new Error();
      const index = nearestCity(await res.json(), pos.coords.latitude, pos.coords.longitude);
      if (id !== generation) return;
      if (index < 0) message('No listed city is close to your device. Use Set city to enter yours.');
      else choose(String(index));
    } catch (error) {
      if (id !== generation) return;
      if (error?.code === 1) message('Location access was blocked. Allow location in your browser, or use Set city.');
      else if (error?.code === 3) message('Your device timed out. Try again or use Set city.');
      else message('Your device location is unavailable. Use Set city to enter yours.');
    } finally {
      if (id === generation) { locating = false; device.disabled = false; }
    }
  }
  device.onclick = useDevice;
  async function restoreDeviceChoice() {
    // Recheck a previously shared device location on a new visit without prompting.
    if (selection !== 'auto' || !navigator.geolocation || !navigator.permissions) return;
    const version = generation;
    try {
      if (localStorage.getItem('visits.useDevice') !== 'yes') return;
      const permission = await navigator.permissions.query({name:'geolocation'});
      if (permission.state === 'granted' && version === generation && selection === 'auto') useDevice();
    } catch { /* Permission queries can be unavailable in an embedded browser. */ }
  }
  edit.onclick = () => { stopLocationRequest(); message(''); setForm(form.hidden); };
  byId('cancel-city').onclick = () => { setForm(false); edit.focus(); };
  cityName.oninput = () => cityName.setCustomValidity('');
  form.onsubmit = event => {
    event.preventDefault();
    const city = cityName.value.trim().normalize('NFC'), country = countryCode.value.trim().toUpperCase();
    if (!cityPattern.test(city) || city.length > 70) {
      cityName.setCustomValidity('Enter a city or town name.'); cityName.reportValidity(); return;
    }
    if (!/^[A-Z]{2}$/.test(country)) { countryCode.reportValidity(); return; }
    chosen = {city, country}; save('chosen', JSON.stringify(chosen));
    setForm(false); choose('chosen'); edit.focus();
  };
  hide.onclick = () => {
    stopLocationRequest(); setForm(false);
    chosen = null; save('chosen', 'null');
    estimate = null; save('estimate', 'null');
    choose('hidden');
  };
  byId('retry-estimate').onclick = () => {
    estimate = null; save('estimate', 'null'); locateNetwork();
  };
  network.onclick = () => { stopLocationRequest(); setForm(false); choose('auto'); };
  // Reserve vertical space only when the card shares a column with the artwork or intro.
  const card = byId('visit-card'), stage = document.querySelector('.stage');
  function fitCard() {
    if (!panel.open) { stage.style.removeProperty('--visit-room'); return; }
    const bounds = card.getBoundingClientRect();
    const sharesColumn = [...stage.children].some(child => {
      const item = child.getBoundingClientRect();
      return bounds.left < item.right && bounds.right > item.left;
    });
    stage.style.setProperty('--visit-room', sharesColumn ? Math.ceil(bounds.height + 24) + 'px' : '0px');
  }
  if ('ResizeObserver' in window) new ResizeObserver(fitCard).observe(card);
  window.addEventListener('resize', fitCard);
  // Hover only in the outer gutter. Click, tap and keyboard work at all widths.
  const sideHover = window.matchMedia?.('(min-width: 116rem) and (hover: hover) and (pointer: fine)');
  let hoverOpen = false, leaveTimer;
  panel.addEventListener('pointerenter', e => {
    clearTimeout(leaveTimer);
    if (sideHover?.matches && e.pointerType === 'mouse' && !panel.open) {
      hoverOpen = true; panel.open = true;
    }
  });
  panel.addEventListener('pointerleave', () => {
    if (hoverOpen) leaveTimer = setTimeout(() => {
      if (hoverOpen && !panel.contains(document.activeElement)) panel.open = false;
    }, 180);
  });
  toggle.addEventListener('click', e => {
    if (hoverOpen) { e.preventDefault(); hoverOpen = false; }
  });
  panel.addEventListener('toggle', e => {
    if (e.target !== panel) return;
    fitCard();
    if (panel.open) {
      refresh(true);
      if (!hoverOpen && toggle.getBoundingClientRect().bottom > window.innerHeight) {
        toggle.scrollIntoView?.({block:'nearest'});
      }
    } else hoverOpen = false;
  });
  byId('close-visits').onclick = () => { panel.open = false; toggle.focus(); };
  document.addEventListener('pointerdown', e => { if (!panel.contains(e.target)) panel.open = false; });
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!form.hidden) { setForm(false); edit.focus(); }
      else { panel.open = false; panel.querySelector('summary').focus(); }
    }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.addEventListener('pageshow', () => refresh());
  setInterval(refresh, 50000); refresh(); restoreDeviceChoice();
})();
