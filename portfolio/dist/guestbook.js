(() => {
  const byId = id => document.getElementById(id);
  const panel = byId('visits'), compose = byId('guest-compose'), form = byId('guest-form');
  const message = byId('guest-text'), name = byId('guest-name'), submit = form.querySelector('button');
  const list = byId('guest-lines'), empty = byId('guest-empty'), status = byId('guest-status');
  const includePlace = byId('guest-include-place');
  function showPlace() {
    const place = panel.sharedVisit?.place;
    byId('guest-place-option').hidden = !place;
    byId('guest-place-label').textContent = place ? 'Show ' + place + ' with my line' : '';
  }
  document.addEventListener('portfolio-visit-place', showPlace);
  showPlace();
  let version = 0, writer = null, receipt = null;

  function writerId() {
    if (writer) return writer;
    try { writer = localStorage.getItem('guestbook.writer'); } catch {}
    if (!writer) {
      writer = crypto.randomUUID();
      try { localStorage.setItem('guestbook.writer',writer); } catch {}
    }
    return writer;
  }
  function age(seconds) {
    const minutes = Math.max(0,Math.floor(seconds / 60));
    if (!minutes) return 'just now';
    if (minutes < 60) return minutes + 'm ago';
    if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago';
    return Math.floor(minutes / 1440) + 'd ago';
  }
  function render(data) {
    list.replaceChildren();
    for (const line of data.lines) {
      const row = document.createElement('li'), quote = document.createElement('blockquote');
      const credit = document.createElement('div'), author = document.createElement('span'), when = document.createElement('time');
      quote.textContent = '“' + line.message + '”';
      author.textContent = line.name || 'anonymous';
      when.dateTime = new Date(line.created * 1000).toISOString();
      when.textContent = age(data.now - line.created);
      credit.className = 'attribution';
      credit.append('— ', author);
      if (line.place) credit.append(' · ', line.place);
      credit.append(' · ', when);
      row.append(quote, credit); list.append(row);
    }
    empty.hidden = data.lines.length > 0;
  }
  function updateCount() { byId('guest-count').textContent = message.value.length + ' / 160'; }
  async function read() {
    if (submit.disabled) return;
    const current = ++version;
    try {
      const response = await fetch('./api/guestbook',{cache:'no-store',signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (current === version) { render(data); status.textContent = ''; }
    } catch {
      if (current === version) status.textContent = 'Couldn’t refresh the guestbook.';
    }
  }
  panel.addEventListener('toggle', e => { if (e.target === panel && panel.open) read(); });
  compose.addEventListener('toggle', () => {
    if (compose.open && panel.open) message.focus({preventScroll:true});
  });
  compose.addEventListener('keydown', e => {
    if (e.key === 'Escape' && compose.open) {
      e.stopPropagation();
      compose.open = false;
      compose.querySelector('summary').focus();
    }
  });
  message.addEventListener('input', () => { message.setCustomValidity(''); updateCount(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (!message.value.trim()) {
      message.setCustomValidity('Write a line first.'); message.reportValidity(); return;
    }
    const draft = {name:name.value.trim(), message:message.value.trim()};
    if (includePlace.checked && panel.sharedVisit) {
      draft.visit = panel.sharedVisit.session;
      draft.place = panel.sharedVisit.place;
    }
    const key = JSON.stringify(draft);
    if (receipt?.key !== key) receipt = {key, id:crypto.randomUUID()};
    ++version;
    submit.disabled = includePlace.disabled = true; message.readOnly = name.readOnly = true;
    status.textContent = 'Posting…';
    try {
      const response = await fetch('./api/guestbook',{method:'POST',credentials:'same-origin',
        headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(10000),
        body:JSON.stringify({...draft,writer:writerId(),id:receipt.id})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Couldn’t post your line.');
      render(data); form.reset(); updateCount(); receipt = null;
      compose.open = false;
      if (panel.open && form.contains(document.activeElement)) compose.querySelector('summary').focus();
      status.textContent = 'Your line is in the guestbook.';
    } catch (error) {
      status.textContent = error.name === 'TimeoutError' || error instanceof TypeError
        ? 'Couldn’t reach the guestbook. Your draft is here to retry.' : error.message;
    } finally {
      submit.disabled = includePlace.disabled = false; message.readOnly = name.readOnly = false;
    }
  });
})();
