(() => {
  const root=document.documentElement;
  const theme=document.getElementById('theme');
  const motion=document.getElementById('motion');
  const sound=document.getElementById('sound');
  const triggers=[...document.querySelectorAll('[data-card]')];
  let anchor=null, panel=null, pinned=false, closeTimer=0, restoring=false;
  const music=document.getElementById('music');
  const playerSlot=document.getElementById('music-frame');
  function setMusic(open){
    // Create the official player during the click so audio has a user gesture.
    playerSlot.replaceChildren();
    music.hidden=!open;
    sound.setAttribute('aria-expanded',String(open));
    sound.setAttribute('aria-label',open?'Stop Solar Eclipse':'Play Solar Eclipse by Drake and Don Toliver');
    sound.querySelector('span').textContent=open?'sound on':'sound off';
    if(!open)return;
    const player=document.createElement('iframe');
    player.title='Solar Eclipse — Drake & Don Toliver';
    player.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.referrerPolicy='strict-origin-when-cross-origin';
    player.src='https://www.youtube-nocookie.com/embed/eJFi2TK5174?autoplay=1&playsinline=1&rel=0';
    playerSlot.append(player);
  }
  sound.onclick=()=>setMusic(music.hidden);
  document.getElementById('stop-music').onclick=()=>{setMusic(false);sound.focus();};
  music.addEventListener('keydown',e=>{if(e.key==='Escape'){setMusic(false);sound.focus();}});
  function store(key,value){
    try{localStorage.setItem('prithvi.'+key,value);}catch{/* Preferences still apply to this visit. */}
  }
  function settings(){
    const day=root.dataset.theme==='day';
    theme.querySelector('span').textContent=day?'day':'night';
    theme.querySelector('path').setAttribute('d',day?'M10 1v2m0 14v2M1 10h2m14 0h2M3.6 3.6 5 5m10 10 1.4 1.4m0-12.8L15 5M5 15l-1.4 1.4M14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z':'M16.5 12.3A7.2 7.2 0 0 1 7.7 3.5a7.1 7.1 0 1 0 8.8 8.8Z');
    theme.setAttribute('aria-pressed',day);
    motion.querySelector('span').textContent='motion '+root.dataset.motion;
    motion.setAttribute('aria-pressed',root.dataset.motion==='on');
    document.querySelector('meta[name="theme-color"]').content=day?'#f1f0e9':'#0b100f';
    document.dispatchEvent(new CustomEvent('portfolio-settings'));
  }
  theme.onclick=()=>{root.dataset.theme=root.dataset.theme==='night'?'day':'night';store('theme',root.dataset.theme);settings();};
  motion.onclick=()=>{root.dataset.motion=root.dataset.motion==='on'?'off':'on';store('motion',root.dataset.motion);settings();};
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{
    let saved=null;try{saved=localStorage.getItem('prithvi.motion');}catch{}
    if(!saved){root.dataset.motion=e.matches?'off':'on';settings();}
  });
  function position(){
    if(!panel||!anchor)return;
    const r=anchor.getBoundingClientRect(),gap=10,pad=12;
    const w=panel.offsetWidth,h=panel.offsetHeight;
    const left=Math.max(pad,Math.min(innerWidth-w-pad,r.left+(r.width-w)/2));
    const top=r.top>=h+gap+pad?r.top-h-gap:Math.min(r.bottom+gap,innerHeight-h-pad);
    panel.style.left=left+'px';panel.style.top=Math.max(pad,top)+'px';
  }
  function close(restore=false,returnToEarth=true){
    clearTimeout(closeTimer);
    if(!panel)return;
    const previous=anchor;
    panel.hidden=true;previous.setAttribute('aria-expanded','false');
    panel=null;anchor=null;pinned=false;
    if(returnToEarth)document.dispatchEvent(new CustomEvent('portfolio-card',{detail:'earth'}));
    if(restore){restoring=true;previous.focus({preventScroll:true});restoring=false;}
  }
  function open(trigger,pin=false){
    clearTimeout(closeTimer);
    if(anchor===trigger){pinned||=pin;return;}
    close(false,false);anchor=trigger;panel=document.getElementById(trigger.dataset.card);
    pinned=pin;panel.hidden=false;anchor.setAttribute('aria-expanded','true');position();
    document.dispatchEvent(new CustomEvent('portfolio-card',{detail:trigger.dataset.card}));
  }
  function scheduleClose(){
    clearTimeout(closeTimer);
    closeTimer=setTimeout(()=>{
      if(!pinned && !panel?.matches(':hover,:focus-within') && !anchor?.matches(':hover,:focus-visible'))close();
    },220);
  }
  triggers.forEach(trigger=>{
    trigger.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!pinned)open(trigger);});
    trigger.addEventListener('pointerleave',scheduleClose);
    trigger.addEventListener('focus',()=>{if(!restoring&&trigger.matches(':focus-visible'))open(trigger);});
    trigger.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      if(anchor===trigger&&pinned)close();else open(trigger,true);
    });
    trigger.addEventListener('keydown',e=>{
      if(e.key==='Tab'&&!e.shiftKey&&anchor===trigger&&panel){
        e.preventDefault();panel.querySelector('a').focus();
      }
    });
  });
  document.querySelectorAll('.card').forEach(card=>{
    card.addEventListener('pointerenter',()=>clearTimeout(closeTimer));
    card.addEventListener('pointerleave',scheduleClose);
    card.querySelector('[data-close]').onclick=()=>close(true);
    card.addEventListener('keydown',e=>{
      if(e.key!=='Tab')return;
      const links=card.querySelectorAll('a');
      if(e.shiftKey && (document.activeElement===links[0]||document.activeElement.matches('[data-close]'))){
        e.preventDefault();close(true);
      }else if(!e.shiftKey&&document.activeElement===links[links.length-1]){
        e.preventDefault();
        const next=triggers[triggers.indexOf(anchor)+1]||document.getElementById('art-frame');
        close();next.focus();
      }
    });
  });
  document.addEventListener('pointerdown',e=>{if(panel&&!panel.contains(e.target)&&!e.target.closest('[data-card]'))close();});
  document.addEventListener('focusin',e=>{if(panel&&!panel.contains(e.target)&&e.target!==anchor)close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel){e.preventDefault();close(true);}});
  window.addEventListener('resize',position);
  window.addEventListener('scroll',position,{passive:true});
  settings();
})();
