(() => {
  const sky=document.getElementById('sky');
  const ctx=sky.getContext('2d');
  if(!ctx)return;
  // The points form a small, loose star cluster above the wordmark.
  const bright=[[.06,.46],[.14,.63],[.23,.44],[.33,.50],[.45,.31],[.55,.39],[.68,.17],[.79,.23]];
  const stars=[],dust=[];
  const arriving=document.documentElement.dataset.arrival==='on';
  let seed=17431,frame=0,last=0,time=0,lastBurst=-5,lastFall=0,width=0,height=0,mouse=null;
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<124;i++){
    const x=random(),y=.66-.65*x+(random()+random()-1)*.40;
    stars.push({x,y,size:.4+random()*1.1,phase:random()*6.28,rate:.38+random()*.6});
  }
  bright.forEach(([x,y],i)=>stars.push({x,y,size:2.1+(i%3)*.65,phase:i*.8,rate:.52}));
  function resize(){
    const r=sky.getBoundingClientRect(),scale=Math.min(2,devicePixelRatio||1);
    width=r.width;height=r.height;sky.width=Math.round(width*scale);sky.height=Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0);draw();
  }
  function moving(){return document.documentElement.dataset.motion==='on'&&!document.hidden;}
  function glow(x,y,r){
    const g=ctx.createRadialGradient(x,y,0,x,y,5*r);
    g.addColorStop(0,'rgba(223,192,141,.30)');g.addColorStop(1,'rgba(223,192,141,0)');
    ctx.fillStyle=g;ctx.fillRect(x-5*r,y-5*r,10*r,10*r);
  }
  function draw(){
    ctx.clearRect(0,0,width,height);
    const day=document.documentElement.dataset.theme==='day';
    const accent=day?'#507660':'#c2ddc9',gold=day?'#9b723c':'#f0d19d';
    for(const s of stars){
      const homeX=s.x*width,homeY=s.y*height;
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
      if(s.size>=2)glow(x,y,size);
      ctx.fillStyle=s.size>=2?gold:accent;
      ctx.fillRect(x-size/2,y-size/2,size,size);
      if(s.size>=2){ctx.fillRect(x-size*1.55,y-.45,size*3.1,.9);ctx.fillRect(x-.45,y-size*1.55,.9,size*3.1);}
    }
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
      if(time-lastFall>6.8){
        const source=stars[Math.floor(random()*stars.length)];
        dust.push({x:source.x*width,y:source.y*height,vx:9+random()*12,vy:4,life:2.6,born:time});
        lastFall=time;
      }
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function wake(){
    if(!moving()){if(frame)cancelAnimationFrame(frame);frame=0;last=0;dust.length=0;mouse=null;draw();}
    else if(!frame){last=0;frame=requestAnimationFrame(tick);}
  }
  function interact(e){
    if(!moving())return;
    const r=sky.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(x<0||y<0||x>width||y>height){mouse=null;return;}
    mouse={x,y};
    if(time-lastBurst<.32 || dust.length>24)return;
    lastBurst=time;
    const nearby=stars.filter(s=>Math.hypot(s.x*width-x,s.y*height-y)<95);
    for(let i=0;i<Math.min(4,nearby.length);i++){
      const star=nearby[Math.floor(random()*nearby.length)];
      dust.push({x:star.x*width,y:star.y*height,vx:8+random()*20,vy:5+random()*10,life:1.5+random()*1.2,born:time});
    }
  }
  window.addEventListener('pointermove',interact,{passive:true});
  window.addEventListener('pointerdown',interact,{passive:true});
  document.addEventListener('pointerleave',()=>{mouse=null;});
  document.addEventListener('portfolio-settings',wake);
  document.addEventListener('visibilitychange',wake);
  new ResizeObserver(resize).observe(sky);resize();wake();
})();
