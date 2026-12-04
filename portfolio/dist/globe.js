// An orthographic projection sampled on a grid of monospace characters.
// Geographic coverage comes from the public-domain Natural Earth land mask.
(() => {
  const canvas = document.getElementById('planet');
  const frame = document.getElementById('art-frame');
  const caption = document.getElementById('caption');
  const context = canvas.getContext('2d');
  if (!context) return;
  const W = 580, H = 460, cx = 290, cy = 224, radius = 173;
  const tau = 2 * Math.PI;
  const tilt = 14 * Math.PI / 180;
  const roll = -10 * Math.PI / 180;
  const cells = [];
  const landChars = ':-=+*x%#@';
  const seaChars = '..,:;=~+';
  let angle = 32 * Math.PI / 180;
  let mode = 'earth', map, mapWidth, mapHeight, palette;
  let motion = document.documentElement.dataset.motion === 'on';
  let dragging = null, raf = 0, lastTime = null, visible = true, clock = 0;
  const dark = {
    sea: ['#40334f','#59476c','#755e89','#8c749f','#a895b8','#c2b2cd','#dccee2'],
    land:['#716080','#9980aa','#b49ac2','#cfb9d8','#e2cedb','#eee0d9','#f4ebdc'],
    coast:'#e8d1cf', ring:'#ba9bd3', pale:'#beafc6', gold:'#dfb68b', star:'#e6d7ed', mid:'#8e72a1'
  };
  const day = {
    sea:['#b4a6c6','#a18bad','#8d739d','#7d648f','#775b88','#68547c','#5e4c72'],
    land:['#8a7799','#796184','#685076','#61446c','#594366','#543f60','#4d3857'],
    coast:'#614068', ring:'#816290', pale:'#826f91', gold:'#9c633c', star:'#735081', mid:'#a18bb0'
  };
  function hash(x,y) {
    const n = Math.sin(x*93.7 + y*57.3)*43758.5453;
    return n - Math.floor(n);
  }
  for (let y = -radius; y <= radius; y += 4.8) {
    for (let x = -radius; x <= radius; x += 3.35) {
      const nx = x / radius, ny = -y / radius, r2 = nx*nx + ny*ny;
      if (r2 >= 1) continue;
      const nz = Math.sqrt(1-r2);
      const east = nx*Math.cos(roll) + ny*Math.sin(roll);
      const north = -nx*Math.sin(roll) + ny*Math.cos(roll);
      const lat = Math.asin(north*Math.cos(tilt) + nz*Math.sin(tilt));
      const lon = Math.atan2(east,nz*Math.cos(tilt) - north*Math.sin(tilt));
      const light = Math.max(0, -.59*nx + .57*ny + .55*nz);
      cells.push({x:cx+x,y:cy+y,lon,lat,light,grain:hash(x,y),edge:r2>.97});
    }
  }
  function updatePalette() {
    palette = document.documentElement.dataset.theme === 'day' ? day : dark;
  }
  function projectOrbit(t) {
    const ex = 238*Math.cos(t), ey = 57*Math.sin(t), incline = -.32;
    return [cx + ex*Math.cos(incline)-ey*Math.sin(incline),cy+ex*Math.sin(incline)+ey*Math.cos(incline)];
  }
  function orbit(front) {
    const start = front ? 0 : Math.PI;
    context.fillStyle = palette.ring;
    for (let i=0;i<214;i++){
      const t = start + i*Math.PI/214;
      const [x,y] = projectOrbit(t);
      context.globalAlpha = front ? .58 : .41;
      const sz = i%10===0 ? 1.6 : 1;
      context.fillRect(x,y,sz,sz);
    }
    context.globalAlpha=1;
  }
  function spark(x,y,size,color) {
    context.fillStyle=color;
    for (let i=-size;i<=size;i++){
      const length = Math.abs(i) < size*.3 ? 3 : 1;
      context.globalAlpha = 1-Math.abs(i)/(size+1);
      context.fillRect(x+i,y-length/2,1,length); context.fillRect(x-length/2,y+i,length,1);
    }
    context.globalAlpha=1;
  }
  // Glyphs are baked once per palette and reused while the planet rotates.
  let atlas, glyphIds;
  const sw = 9, sh = 12;
  function buildAtlas() {
    const colors = [...palette.sea,...palette.land,palette.coast,palette.pale,palette.mid];
    const glyphs = [...new Set((landChars + seaChars + 'o/|').split(''))];
    atlas=document.createElement('canvas');
    atlas.width=sw*glyphs.length; atlas.height=sh*colors.length;
    const a=atlas.getContext('2d');
    a.font='600 9px monospace';a.textAlign='center';a.textBaseline='middle';
    glyphIds=Object.fromEntries(glyphs.map((v,i)=>[v,i]));
    colors.forEach((color,row)=>{
      a.fillStyle=color;
      glyphs.forEach((g,col)=>a.fillText(g,col*sw+sw/2,row*sh+sh/2));
    });
  }
  function drawGlyph(x,y,char,row){
    context.drawImage(atlas,glyphIds[char]*sw,row*sh,sw,sh,x-2.15,y-3.1,4.3,6.2);
  }
  function earth(){
    orbit(false);
    // The far arc disappears behind the unlit side of the sphere.
    context.fillStyle=document.documentElement.dataset.theme==='day'?'#e9e2f0':'#14111e';
    context.beginPath();context.arc(cx,cy,radius,0,tau);context.fill();
    for (const p of cells){
      const lon = p.lon+angle;
      const u = ((Math.floor((lon/tau+.5)*mapWidth)%mapWidth)+mapWidth)%mapWidth;
      const v = Math.min(mapHeight-1,Math.max(0,Math.floor((.5-p.lat/Math.PI)*mapHeight)));
      const mi=(v*mapWidth+u)*4;
      const land=map[mi]>127;
      const grain=p.grain;
      const relief=Math.sin(lon*29+Math.sin(p.lat*19))*Math.cos(p.lat*26-lon*7);
      let level=Math.min(6,Math.max(0,Math.floor(p.light*5.5 + grain*1.25 + relief*.42)));
      let char, row;
      if(land){
        char=landChars[Math.min(landChars.length-1,Math.floor(2.4+level*.52+grain*2.4+relief*.65))];
        row=7+level;
      }else{
        const latLine=Math.abs(Math.sin(p.lat*12)),lonLine=Math.abs(Math.sin(lon*12));
        const grid = (latLine<.085 || lonLine<.057);
        if(grain < .10 && !grid && !p.edge) continue;
        if(grid){char=latLine<.085?'-':':';row=Math.min(6,level+1);}
        else {char=seaChars[Math.min(7,Math.floor(grain*3.6+level*.37))];row=level;}
      }
      if (p.edge && p.light>.18){row=land?13:5;char='+';}
      drawGlyph(p.x,p.y,char,row);
    }
    orbit(true);
    const [x,y] = projectOrbit(-.44+Math.sin(clock*.018)*.12);
    spark(x,y,7,palette.gold);
    spark(89,101,4,palette.star); spark(496,272,3,palette.pale);
    if(mode==='about'){
      context.fillStyle=palette.gold; context.font='12px monospace'; context.textAlign='center';
      context.fillText('P R I T H V I',cx,cy+radius+47);
    }
  }
  // Draw each illustration as strokes, then sample their ink with ASCII glyphs.
  const illustrations = new Map();
  function illustration(kind){
    const key=kind+document.documentElement.dataset.theme;
    if(illustrations.has(key))return illustrations.get(key);
    const stencil=document.createElement('canvas');stencil.width=W;stencil.height=H;
    const s=stencil.getContext('2d');s.strokeStyle='#fff';s.fillStyle='#fff';s.lineWidth=3.5;
    function path(points,close=false){
      s.beginPath();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));if(close)s.closePath();s.stroke();
    }
    if(kind==='projects'){
      const iso=(x,y,z=0)=>[cx+.94*x-.63*y,cy+.33*x+.48*y-z];
      const face=(coords)=>path(coords.map(p=>iso(...p)),true);
      const line=(...coords)=>path(coords.map(p=>iso(...p)));
      face([[-100,-100,18],[100,-100,18],[100,100,18],[-100,100,18]]);
      face([[-100,100,18],[100,100,18],[100,100,-9],[-100,100,-9]]);
      face([[100,-100,18],[100,100,18],[100,100,-9],[100,-100,-9]]);
      for(let v=-80;v<=80;v+=20){
        line([v,104,0],[v,120,0],[v,126,-14],[v,141,-14]);
        line([104,v,0],[122,v,0],[128,v,-14],[144,v,-14]);
        line([v,-102,6],[v,-125,6]);line([-102,v,7],[-125,v,7]);
      }
      face([[-69,-63,23],[69,-63,23],[69,63,23],[-69,63,23]]);
      line([-56,4,24],[-36,4,24],[-20,-19,24],[-3,31,24],[11,-32,24],[24,6,24],[52,6,24]);
    }else if(kind==='resume'){
      path([[198,76],[329,76],[378,125],[378,370],[198,370]],true);
      path([[329,76],[329,125],[378,125]]);
      s.lineWidth=5;path([[220,153],[301,153]]);s.lineWidth=3;
      for(const [y,w] of [[176,116],[190,94],[224,140],[241,127],[258,136],[295,132],[312,98]])path([[220,y],[220+w,y]]);
    }else{
      path([[131,206],[429,108],[329,333],[264,257],[235,301],[227,235]],true);
      path([[227,235],[429,108],[264,257],[235,301]]);
      s.setLineDash([5,9]);s.lineWidth=2.5;s.beginPath();s.moveTo(228,280);s.bezierCurveTo(147,394,94,290,152,295);s.bezierCurveTo(203,298,111,362,76,327);s.stroke();
    }
    const data=s.getImageData(0,0,W,H).data;
    const result=document.createElement('canvas');result.width=W*2;result.height=H*2;
    const out=result.getContext('2d');out.scale(2,2);
    out.font='bold 5.6px monospace';out.textAlign='center';out.textBaseline='middle';
    for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=3){
      const alpha=data[(y*W+x)*4+3];if(alpha<12)continue;
      const n=hash(x,y);out.fillStyle=n>.78?palette.gold:palette.land[Math.floor(n*6)];
      out.fillText(':+x#@'[Math.min(4,Math.floor(n*5))],x,y);
    }
    illustrations.set(key,result);return result;
  }
  function paint(){
    if (!map) return;
    context.clearRect(0,0,W,H);
    if (mode==='earth'||mode==='about') earth();
    else {
      context.drawImage(illustration(mode),0,0,W,H);
      spark(120,125,4,palette.pale); spark(444,299,5,palette.gold);
    }
  }
  function resize(){
    const scale=Math.max(1,Math.min(2.5,devicePixelRatio || 1)*Math.min(1.7,frame.clientWidth/W));
    canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
    context.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);paint();
  }
  function animate(now){
    raf=0;
    if(!motion || !visible || document.hidden || !map || (mode!=='earth' && mode!=='about')){lastTime=null;return;}
    if(lastTime===null)lastTime=now;
    if(now-lastTime>=85){
      const delta=Math.min(.25,(now-lastTime)/1000);
      if(!dragging){angle+=delta*.043;clock+=delta;}
      lastTime=now;paint();
    }
    raf=requestAnimationFrame(animate);
  }
  function wake(){
    if(!raf && map && visible && !document.hidden && motion)raf=requestAnimationFrame(animate);
  }
  const captions={projects:'a signal in the silicon',resume:'a life, on paper',hello:'a note in flight',about:'prithvi means earth'};
  function label(){caption.textContent=captions[mode] || (motion?'earth, slowly turning':'earth, at rest');}
  function setMode(next){mode=next||'earth';label();paint();wake();}
  frame.addEventListener('pointerdown',e=>{
    if(mode!=='earth'||e.button!==0)return;
    dragging={id:e.pointerId,x:e.clientX,start:angle};frame.setPointerCapture(e.pointerId);
  });
  frame.addEventListener('pointermove',e=>{
    if(dragging?.id!==e.pointerId)return;
    angle=dragging.start-(e.clientX-dragging.x)/Math.max(120,frame.clientWidth)*4.2;paint();
  });
  function release(){dragging=null;wake();}
  frame.addEventListener('pointerup',release);frame.addEventListener('pointercancel',release);
  frame.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();angle+=(e.key==='ArrowLeft'?-1:1)*.16;paint();
  });
  frame.addEventListener('mouseenter',()=>{if(mode==='earth')caption.textContent='drag to rotate';});
  frame.addEventListener('mouseleave',label);
  document.addEventListener('visibilitychange',()=>{lastTime=null;wake();});
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;wake();}).observe(frame);
  new ResizeObserver(resize).observe(frame);
  document.addEventListener('portfolio-card',e=>setMode(e.detail));
  document.addEventListener('portfolio-settings',()=>{
    motion=document.documentElement.dataset.motion==='on';updatePalette();buildAtlas();label();paint();wake();
  });
  updatePalette();buildAtlas();label();
  const image=new Image();
  image.onload=()=>{
    const m=document.createElement('canvas');m.width=mapWidth=image.width;m.height=mapHeight=image.height;
    const c=m.getContext('2d');c.drawImage(image,0,0);map=c.getImageData(0,0,mapWidth,mapHeight).data;
    resize();frame.classList.add('ready');wake();
  };
  image.src='./assets/land.png';
})();
