(() => {
  const sky=document.getElementById('sky');
  const ctx=sky.getContext('2d');
  if(!ctx)return;
  // The points form a small, loose star cluster in the upper corner.
  const bright=[[.06,.46],[.14,.63],[.23,.44],[.33,.50],[.45,.31],[.55,.39],[.68,.17],[.79,.23]];
  const stars=[],dust=[];
  const intro=document.querySelector('.intro');
  const meteors=[];
  let nextMeteor=.35, lane=Math.floor(Math.random()*5), clusterWidth=0, clusterHeight=0;
  const arriving=document.documentElement.dataset.arrival==='on';
  let seed=17431,frame=0,last=0,time=0,lastBurst=-5,width=0,height=0,mouse=null;
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<124;i++){
    const x=random(),y=.66-.65*x+(random()+random()-1)*.40;
    stars.push({x,y,size:.4+random()*1.1,phase:random()*6.28,rate:.38+random()*.6});
  }
  bright.forEach(([x,y],i)=>stars.push({x,y,size:2.1+(i%3)*.65,phase:i*.8,rate:.52}));
  function resize(){
    const r=sky.getBoundingClientRect(),scale=Math.min(2,devicePixelRatio||1);
    width=r.width;height=r.height;sky.width=Math.round(width*scale);sky.height=Math.round(height*scale);
    clusterWidth=width<=760?Math.min(width*.95,470):Math.min(width*.54,690);
    clusterHeight=Math.min(height,width<=760?160:330);
    meteors.length=0;
    ctx.setTransform(scale,0,0,scale,0,0);draw();
  }
  function moving(){return document.documentElement.dataset.motion==='on'&&!document.hidden;}
  function glow(x,y,r,day){
    const g=ctx.createRadialGradient(x,y,0,x,y,5*r);
    const tone=day?'128,90,62':'223,192,141';
    g.addColorStop(0,'rgba('+tone+',.30)');g.addColorStop(1,'rgba('+tone+',0)');
    ctx.fillStyle=g;ctx.fillRect(x-5*r,y-5*r,10*r,10*r);
  }
  function launchMeteor(){
    const clearHeight=Math.min(height,intro.getBoundingClientRect().top-sky.getBoundingClientRect().top-10);
    if(clearHeight<26||width<64){nextMeteor=time+.6;return;}
    // Advance across the sky between launches so consecutive trails don't bunch up.
    lane=(lane+(Math.random()<.5?2:3))%5;
    const centerX=width*(lane+.2+Math.random()*.6)/5;
    const reach=Math.min(54+Math.random()*110,width*.26,centerX*1.8,(width-centerX)*1.8);
    const travelX=reach*(Math.random()<.48?-1:1);
    const travelY=Math.min(reach*(.19+Math.random()*.41),clearHeight*.56);
    const startY=4+Math.random()*Math.max(0,clearHeight-travelY-10);
    meteors.push({startX:centerX-travelX/2,startY,travelX,travelY,born:time,
      life:2.05+Math.random()*.7,brightness:.48+Math.random()*.35});
    nextMeteor=time+1.1+Math.random()*.5;
  }
  function drawMeteor(meteor,day){
    const progress=(time-meteor.born)/meteor.life;
    const {startX,startY,travelX,travelY}=meteor;
    const x=startX+travelX*progress,y=startY+travelY*progress;
    // Fade both ends of the flight. A few discrete grains follow the fine tail.
    const trail=Math.min(progress,.20);
    const ink=day?'86,99,84':'212,224,196';
    const tail=ctx.createLinearGradient(x-travelX*trail,y-travelY*trail,x+.01,y+.01);
    tail.addColorStop(0,'rgba('+ink+',0)');
    tail.addColorStop(1,'rgba('+ink+',.63)');
    ctx.save();
    ctx.globalAlpha=meteor.brightness*Math.sin(progress*Math.PI)**.85;
    ctx.strokeStyle=tail;ctx.lineWidth=.9;
    ctx.beginPath();ctx.moveTo(x-travelX*trail,y-travelY*trail);ctx.lineTo(x,y);ctx.stroke();
    ctx.fillStyle=day?'#775638':'#ecd5a6';
    ctx.fillRect(x-.9,y-.6,2,1.5);
    for(let grain=1;grain<=3;grain++){
      const lag=trail+grain*.027;
      if(lag>=progress)break;
      ctx.globalAlpha*=.62;
      ctx.fillRect(x-travelX*lag,y-travelY*lag+grain%2,1,1);
    }
    ctx.restore();
  }
  function draw(){
    ctx.clearRect(0,0,width,height);
    const day=document.documentElement.dataset.theme==='day';
    const accent=day?'#596b55':'#c2ddc9',gold=day?'#845f46':'#f0d19d';
    for(const s of stars){
      const homeX=s.x*clusterWidth,homeY=s.y*clusterHeight;
      const dx=mouse?homeX-mouse.x:0,dy=mouse?homeY-mouse.y:0;
      const distance=Math.hypot(dx,dy),near=mouse?Math.max(0,1-distance/94):0;
      const scatter=near*near*23/Math.max(1,distance);
      s.offsetX=moving()?(s.offsetX||0)*.81+dx*scatter*.19:0;
      s.offsetY=moving()?(s.offsetY||0)*.81+dy*scatter*.19:0;
      const x=homeX+s.offsetX,y=homeY+s.offsetY;
      const pulse=.56+.24*Math.sin(s.phase+time*s.rate);
      // Larger stars light up in sequence along the diagonal on first arrival.
      const beat=arriving&&moving()?Math.max(0,1-Math.abs(time-.20-s.x*.80)/.30):0;
      ctx.globalAlpha=Math.min(1,pulse+near*.6+beat*.32);
      const size=s.size*(1+near*.65+beat*.48);
      if(s.size>=2)glow(x,y,size,day);
      ctx.fillStyle=s.size>=2?gold:accent;
      ctx.fillRect(x-size/2,y-size/2,size,size);
      if(s.size>=2){ctx.fillRect(x-size*1.55,y-.45,size*3.1,.9);ctx.fillRect(x-.45,y-size*1.55,.9,size*3.1);}
    }
    ctx.globalAlpha=1;
    for(const meteor of meteors)drawMeteor(meteor,day);
    for(const p of dust){
      const age=time-p.born,t=age/p.life;
      const x=p.x+p.vx*age,y=p.y+p.vy*age+7*age*age;
      ctx.globalAlpha=Math.max(0,Math.sin(Math.PI*t)*.83);
      ctx.strokeStyle=gold;ctx.lineWidth=.8;
      ctx.beginPath();ctx.moveTo(x-p.vx*.12,y-(p.vy+14*age)*.12);ctx.lineTo(x,y);ctx.stroke();
      ctx.fillStyle=accent;ctx.fillRect(x,y,1.45,1.45);
    }
    ctx.globalAlpha=1;
  }
  function tick(now){
    frame=0;
    if(!moving()){last=0;draw();return;}
    if(!last)last=now;
    if(now-last>=40){
      time+=Math.min((now-last)/1000,.15);last=now;
      for(let i=dust.length-1;i>=0;i--)if(time-dust[i].born>=dust[i].life)dust.splice(i,1);
      for(let i=meteors.length-1;i>=0;i--)if(time-meteors[i].born>=meteors[i].life)meteors.splice(i,1);
      if(time>=nextMeteor)launchMeteor();
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function wake(){
    if(!moving()){if(frame)cancelAnimationFrame(frame);frame=0;last=0;dust.length=0;mouse=null;meteors.length=0;nextMeteor=time+.35;draw();}
    else if(!frame){last=0;frame=requestAnimationFrame(tick);}
  }
  function interact(e){
    if(!moving())return;
    const r=sky.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(x<0||y<0||x>width||y>height){mouse=null;return;}
    mouse={x,y};
    if(time-lastBurst<.32 || dust.length>24)return;
    lastBurst=time;
    const nearby=stars.filter(s=>Math.hypot(s.x*clusterWidth-x,s.y*clusterHeight-y)<95);
    for(let i=0;i<Math.min(4,nearby.length);i++){
      const star=nearby[Math.floor(random()*nearby.length)];
      dust.push({x:star.x*clusterWidth,y:star.y*clusterHeight,vx:8+random()*20,vy:5+random()*10,life:1.5+random()*1.2,born:time});
    }
  }
  window.addEventListener('pointermove',interact,{passive:true});
  window.addEventListener('pointerdown',interact,{passive:true});
  document.addEventListener('pointerleave',()=>{mouse=null;});
  document.addEventListener('portfolio-settings',wake);
  document.addEventListener('visibilitychange',wake);
  new ResizeObserver(resize).observe(sky);resize();wake();
})();
