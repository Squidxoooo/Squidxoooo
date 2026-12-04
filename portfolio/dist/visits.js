(() => {
  const details=document.getElementById('visits');
  const summary=document.getElementById('visit-summary');
  const list=document.getElementById('visit-list');
  const note=document.getElementById('visit-note');
  const share=document.getElementById('share-city');
  const hide=document.getElementById('hide-city');
  const load=key=>{try{return sessionStorage.getItem('visits.'+key);}catch{return null;}};
  const save=(key,value)=>{try{sessionStorage.setItem('visits.'+key,value);}catch{}};
  const session=load('session') || crypto.randomUUID();
  save('session',session);
  let selection=load('place') || 'auto',lastAttempt=0,pending=false,again=false,busy=false;
  let locationMessage='';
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
      name.textContent=item.place?(item.source==='nearby'?'Near ':'')+item.place:'Location unlisted';
      time.dateTime=new Date(item.arrived*1000).toISOString();time.textContent=age(data.now-item.arrived);
      row.append(name,time);list.append(row);
    }
    note.textContent=locationMessage || (data.recent.length?'':'No visits in the past day.');
    note.hidden=!note.textContent;
    share.hidden=!navigator.geolocation || data.mine==='nearby' || data.mine==='city';
    hide.hidden=data.mine==='hidden'||data.mine==='unknown';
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
      const response=await fetch('./api/visits',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(9500)});
      if(!response.ok)throw new Error('Visit service unavailable');
      render(await response.json());
    }catch{
      summary.textContent='Recent visits';details.dataset.live='false';list.replaceChildren();
      note.hidden=false;note.textContent='Visitor activity is temporarily unavailable.';share.hidden=hide.hidden=true;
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
      else{selection=String(index);save('place',selection);locationMessage='';}
    }catch{locationMessage='City sharing is unavailable. You can still browse.';}
    finally{busy=false;share.disabled=false;refresh(true);}
  };
  hide.onclick=()=>{selection='hidden';save('place',selection);locationMessage='Your location is hidden.';refresh(true);};
  details.addEventListener('toggle',()=>{if(details.open)refresh();});
  document.addEventListener('pointerdown',e=>{if(!details.contains(e.target))details.open=false;});
  details.addEventListener('keydown',e=>{if(e.key==='Escape'){details.open=false;details.querySelector('summary').focus();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  window.addEventListener('pageshow',()=>refresh());
  setInterval(refresh,50000);refresh();
})();
