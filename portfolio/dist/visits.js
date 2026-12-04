(() => {
  const details=document.getElementById('visits');
  const summary=document.getElementById('visit-summary');
  const list=document.getElementById('visit-list');
  const note=document.getElementById('visit-note');
  const share=document.getElementById('share-city');
  const hide=document.getElementById('hide-city');
  const network=document.getElementById('network-city');
  const load=key=>{try{return sessionStorage.getItem('visits.'+key);}catch{return null;}};
  const save=(key,value)=>{try{sessionStorage.setItem('visits.'+key,value);}catch{}};
  const session=load('session') || crypto.randomUUID();
  save('session',session);
  let selection=load('place') || 'auto',lastAttempt=0,pending=false,again=false,busy=false;
  let locationMessage='',estimate=null,resolvingNetwork=false;
  try{
    if(localStorage.getItem('visits.hide')==='yes')selection='hidden';
    const cached=JSON.parse(load('estimate')||'null');
    if(cached&&cached.nextAttempt>Date.now())estimate=cached;
  }catch{}
  async function locateNetwork(){
    if(selection!=='auto'||resolvingNetwork||(estimate&&estimate.nextAttempt>Date.now()))return;
    resolvingNetwork=true;
    // The provider sees the browser's connection, instead of the hosting proxy.
    // Keep only a coarse locality, never the address returned by the API.
    let place=null;
    try{
      const res=await fetch('https://api.db-ip.com/v2/free/self',{
        credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5500)
      });
      if(!res.ok)throw new Error('Lookup unavailable');
      const {city,countryCode}=await res.json();
      if(typeof city==='string'&&city.trim()&&/^[A-Z]{2}$/.test(countryCode)){
        place={city:city.trim().slice(0,85),country:countryCode};
      }
    }catch{/* The count and optional browser location work when the provider is unavailable. */}
    finally{
      resolvingNetwork=false;
      if(selection==='auto'){
        estimate={place,nextAttempt:Date.now()+(place?3600000:900000)};
        save('estimate',JSON.stringify(estimate));
        if(place)refresh(true);
      }
    }
  }
  function age(seconds){
    const minutes=Math.max(0,Math.floor(seconds/60));
    if(!minutes)return 'just now';
    return minutes<60?minutes+'m ago':Math.floor(minutes/60)+'h ago';
  }
  function render(data){
    summary.textContent=data.active+' here';
    details.dataset.live=String(data.active>0);
    list.replaceChildren();
    for(const item of data.recent){
      const row=document.createElement('li'),name=document.createElement('span'),time=document.createElement('time');
      name.textContent=(item.source==='nearby'?'Near ':'')+item.place;
      time.dateTime=new Date(item.arrived*1000).toISOString();time.textContent=age(data.now-item.arrived);
      row.append(name,time);list.append(row);
    }
    note.textContent=locationMessage || (data.recent.length?'':'No cities available for recent visits yet.');
    note.hidden=!note.textContent;
    share.hidden=!navigator.geolocation || data.mine==='nearby' || data.mine==='city';
    hide.hidden=selection==='hidden';
    network.hidden=selection!=='hidden';
    if(data.mine==='unknown'||data.mine==='country')locateNetwork();
  }
  async function refresh(force=false){
    if(document.hidden)return;
    if(pending){again||=force;return;}
    if(!force && Date.now()-lastAttempt<15000)return;
    pending=true;lastAttempt=Date.now();
    try{
      const payload={session};
      if(selection==='hidden')payload.hide=true;
      else if(/^\d+$/.test(selection))payload.city=Number(selection);
      else if(estimate?.place&&estimate.nextAttempt>Date.now())payload.network=estimate.place;
      const response=await fetch('./api/visits',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(9500)});
      if(!response.ok)throw new Error('Visit service unavailable');
      render(await response.json());
    }catch{
      summary.textContent='Recent visits';details.dataset.live='false';list.replaceChildren();
      note.hidden=false;note.textContent='Visitor activity is temporarily unavailable.';share.hidden=hide.hidden=network.hidden=true;
    }finally{
      pending=false;if(again){again=false;refresh(true);}
    }
  }
  const rad=Math.PI/180;
  function nearestCity(cities,lat,lon){
    let index=-1,minimum=Infinity;
    cities.forEach(([, ,y,x],i)=>{
      const d=Math.sin((lat-y)*rad/2)**2+Math.cos(lat*rad)*Math.cos(y*rad)*Math.sin((lon-x)*rad/2)**2;
      if(d<minimum){minimum=d;index=i;}
    });
    return 12742*Math.asin(Math.sqrt(minimum))<=75?index:-1;
  }
  share.onclick=async()=>{
    if(busy)return;
    busy=true;share.disabled=true;
    note.hidden=false;note.textContent='Only the nearest city name is shared.';
    try{
      const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:false,timeout:12000,maximumAge:300000}));
      const response=await fetch('./assets/cities.json');if(!response.ok)throw new Error();
      const index=nearestCity(await response.json(),pos.coords.latitude,pos.coords.longitude);
      if(index===-1)locationMessage='No listed city is within 75 km.';
      else{selection=String(index);save('place',selection);try{localStorage.removeItem('visits.hide');}catch{}locationMessage='';}
    }catch{locationMessage='City sharing is unavailable. You can still browse.';}
    finally{busy=false;share.disabled=false;refresh(true);}
  };
  hide.onclick=()=>{
    selection='hidden';save('place',selection);estimate=null;save('estimate','null');
    try{localStorage.setItem('visits.hide','yes');}catch{}
    locationMessage='Your location is hidden.';refresh(true);
  };
  network.onclick=()=>{
    selection='auto';save('place',selection);
    try{localStorage.removeItem('visits.hide');}catch{}
    locationMessage='';refresh(true);
  };
  details.addEventListener('toggle',()=>{if(details.open)refresh();});
  document.addEventListener('pointerdown',e=>{if(!details.contains(e.target))details.open=false;});
  details.addEventListener('keydown',e=>{if(e.key==='Escape'){details.open=false;details.querySelector('summary').focus();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  window.addEventListener('pageshow',()=>refresh());
  setInterval(refresh,50000);refresh();
})();
