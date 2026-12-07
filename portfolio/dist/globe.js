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
  const turnSeconds = 32;
  let assembling = false;
  let entered=0,transition=null;
  const lens={x:0,y:0,tx:0,ty:0,strength:0,active:false};
  const probe=document.createElement('canvas');
  probe.width=probe.height=65;
  const probeContext=probe.getContext('2d',{willReadFrequently:true});
  const sampler=document.createElement('canvas');
  sampler.width=W/2;sampler.height=H/2;
  const sampleContext=sampler.getContext('2d',{willReadFrequently:true});
  const elapsed=()=>motion?Math.max(0,clock-entered):20;
  const clamp=t=>Math.min(1,Math.max(0,t));
  const smooth=t=>t*t*(3-2*t);
  function signal(x,depth){
    const ridge=96*Math.exp(-((x-.15+depth*.48)**2/.105+(depth-.59)**2/.14));
    const ripple=12*Math.sin(8*x+depth*5)*Math.exp(-2*x*x);
    return [cx+x*158+(depth-.5)*80,cy+28+(depth-.5)*116+x*11-ridge-ripple];
  }
  const dark = {
    sea:['#34494b','#476366','#597b7c','#719795','#88aba4','#a8c4b8','#c2d7c9'],
    land:['#63766b','#90a58c','#abc39e','#c6d4a7','#d8d9b0','#e7dfbf','#f4edd3'],
    coast:'#e5ddb5',ring:'#a8cbb2',pale:'#a5bcae',gold:'#e6bc82',star:'#e3ead9',mid:'#78978c'
  };
  const day = {
    sea:['#a1a793','#959e8d','#899685','#7a8b7b','#70836f','#667b68','#5a705f'],
    land:['#586b52','#4a6048','#40583f','#354e38','#2d4733','#233e2d','#1c3527'],
    coast:'#3c523d',ring:'#65765d',pale:'#66785e',gold:'#805b3e',star:'#55674d',mid:'#778670'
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
      cells.push({x:cx+x,y:cy+y,lon,lat,light,grain:hash(x,y),edge:r2>.97,entry:(nx+ny*.32+1.09)/2.18});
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
    a.textAlign='center';a.textBaseline='middle';
    glyphIds=Object.fromEntries(glyphs.map((v,i)=>[v,i]));
    colors.forEach((color,row)=>{
      // The day map uses a heavier land glyph so the coastlines read at phone sizes.
      const isLand=row>=palette.sea.length && row<palette.sea.length+palette.land.length;
      a.font=palette===day && isLand?'bold 11px monospace':'600 9px monospace';
      a.fillStyle=color;
      glyphs.forEach((g,col)=>a.fillText(g,col*sw+sw/2,row*sh+sh/2));
    });
  }
  function drawGlyph(x,y,char,row){
    context.drawImage(atlas,glyphIds[char]*sw,row*sh,sw,sh,x-2.15,y-3.1,4.3,6.2);
  }
  function earth(withOrbit=true){
    // A diagonal band of loose glyphs settles onto the leading meridian.
    const arrival=assembling ? clamp(performance.now()/1300) : 1;
    if(arrival>=1)assembling=false;
    const forming=arrival<1;
    const front=arrival*1.52;
    if(withOrbit)orbit(false);
    // The far arc disappears behind the unlit side of the sphere.
    if(palette===day){
      const surface=context.createRadialGradient(cx-67,cy-75,14,cx-35,cy-39,radius+61);
      surface.addColorStop(0,'#d3d0c1');
      surface.addColorStop(.6,'#c9cbbb');
      surface.addColorStop(1,'#bcc1b0');
      context.fillStyle=surface;
    }else context.fillStyle='#111b1b';
    context.globalAlpha=forming?smooth(arrival):1;
    context.beginPath();context.arc(cx,cy,radius,0,tau);context.fill();
    context.globalAlpha=1;
    for (const p of cells){
      const settle=forming?clamp((front-p.entry-p.grain*.16)/.31):1;
      if(settle===0)continue;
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
      if(settle<1){
        const drift=1-smooth(settle);
        context.globalAlpha=.18+.82*settle;
        drawGlyph(p.x+drift*(19+24*p.grain),p.y-drift*(8+16*p.grain),
          settle<.45?':':char,settle<.22?13:row);
        context.globalAlpha=1;
      }else drawGlyph(p.x,p.y,char,row);
    }
    if(withOrbit){
      orbit(true);
      const phase=-.44+clock*tau/41;
      const [x,y]=projectOrbit(phase);
      if(Math.sin(phase)>=0||Math.hypot(x-cx,y-cy)>radius)spark(x,y,7,palette.gold);
    }
  }

  // Fixed geometry gets rasterized into type once for each theme.
  const illustrations=new Map();
  function illustration(kind){
    const key=kind+document.documentElement.dataset.theme;
    if(illustrations.has(key))return illustrations.get(key);
    const stencil=document.createElement('canvas');
    stencil.width=W;stencil.height=H;
    const s=stencil.getContext('2d');
    s.strokeStyle='#fff';s.lineWidth=2.5;
    function path(points){
      s.beginPath();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.stroke();
    }
    if(kind==='projects'){
      // Families of traces separate into ridges like successive sensor readings.
      for(let trace=0;trace<34;trace++){
        const depth=trace/33,points=[];
        for(let x=-1;x<=1.005;x+=.016){
          points.push(signal(x,depth));
        }
        path(points);
      }
    }else if(kind==='ink'){
      s.fillStyle='#fff';s.font='italic 29px Georgia,serif';s.fillText('Prithvi',303,191);
      s.lineWidth=2.3;
      for(let i=0;i<5;i++){
        const y=215+i*14;
        s.beginPath();s.moveTo(304,y+2);
        s.bezierCurveTo(327,y-4,354,y-2,i===4?366:393,y-8);s.stroke();
      }
    }else if(kind==='resume'){
      // Two sheets of an open field notebook with a gently curved spine.
      function page(side){
        s.beginPath();s.moveTo(cx,167);
        s.bezierCurveTo(cx+24*side,138,cx+94*side,150,cx+128*side,132);
        s.lineTo(cx+128*side,302);
        s.bezierCurveTo(cx+100*side,323,cx+33*side,303,cx,337);s.closePath();s.stroke();
        if(side>0)return;
        for(let i=0;i<11;i++){
          const y=174+i*11,span=(i%4===2?72:101);
          s.beginPath();s.moveTo(cx+13*side,y);
          s.bezierCurveTo(cx+35*side,y-14,cx+74*side,y-8,cx+span*side,y-18);s.stroke();
        }
      }
      page(-1);page(1);path([[cx-132,146],[cx-137,310],[cx-44,328],[cx,342],[cx+40,328],[cx+133,311],[cx+133,147]]);
    }else{
      // A receiving dish, from concentric parabolic ribs and a triangulated mount.
      const dish=(u,v)=>{
        const r=u*u+v*v,h=53*r+37*v;
        return [297+.84*109*u-.54*h,249-.54*109*u-.84*h];
      };
      for(let ring=1;ring<=9;ring++){
        const points=[];for(let i=0;i<=104;i++)points.push(dish(ring/9*Math.cos(i*tau/104),ring/9*Math.sin(i*tau/104)));
        path(points);
      }
      for(let j=0;j<23;j++){
        const points=[];for(let i=0;i<=22;i++)points.push(dish(i/22*Math.cos(j*tau/23),i/22*Math.sin(j*tau/23)));
        path(points);
      }
      path([dish(-1,0),[243,155],dish(.92,-.3)]);path([[243,155],[239,148]]);
      path([[295,249],[279,320],[316,320],[298,255],[314,285],[286,300],[310,313]]);
      path([[257,323],[331,323]]);path([[266,328],[335,328]]);
    }
    const pixels=s.getImageData(0,0,W,H).data;
    const result=document.createElement('canvas');result.width=W*2;result.height=H*2;
    const out=result.getContext('2d');out.scale(2,2);out.font='bold 4.7px monospace';
    out.textAlign='center';out.textBaseline='middle';
    for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=2.6){
      const alpha=pixels[(y*W+Math.floor(x))*4+3];if(alpha<15)continue;
      const n=hash(x,y);
      out.fillStyle=n>.95?palette.gold:palette.land[Math.min(6,Math.floor(n*4+alpha/100))];
      out.fillText('.,:+x#@'[Math.min(6,Math.floor((alpha/255*.65+n*.35)*7))],x,y);
    }
    illustrations.set(key,result);return result;
  }
  function earthrise(){
    const rise=33*(1-smooth(clamp(elapsed()/1.9)));
    context.save();context.translate(126,52+rise);context.scale(.54,.54);earth(false);context.restore();
    const horizon=x=>245+(x-288)**2*.00076;
    context.save();
    if(palette===day)context.globalCompositeOperation='destination-out';
    context.fillStyle='#0b100f';
    context.beginPath();context.moveTo(55,431);
    for(let x=55;x<=525;x+=3)context.lineTo(x,horizon(x));
    context.lineTo(525,431);context.fill();context.restore();
    for(let line=0;line<18;line++)for(let x=56;x<525;x+=3.35){
      const n=hash(x,line),fade=Math.sin(Math.PI*(x-55)/471);
      if(n>fade*(1-line/19))continue;
      const y=horizon(x)+line*2.5+Math.sin(x*.041+line*.38)*line*.53;
      drawGlyph(x,y,line<2?'+':'.',line<2?12:Math.floor(1+n*4));
    }
    spark(163,124,3,palette.star);spark(393,82,3,palette.gold);
  }
  function writeNotebook(){
    const ink=illustration('ink');
    const rows=[[161,38,76],[202,17,94],[216,17,94],[230,17,94],[244,17,94],[258,22,67]];
    const position=clamp((elapsed()-.55)/4)*rows.length;
    let penX=390,penY=283;
    context.save();context.beginPath();
    rows.forEach(([y,h,w],i)=>{
      const amount=clamp(position-i);
      context.rect(301,y,w*amount,h);
      if(position>=i&&position<i+1){
        penX=303+w*amount;penY=y+h*.72-4*Math.sin(amount*Math.PI*4);
      }
    });
    context.clip();context.drawImage(ink,0,0,W,H);context.restore();
    // An oblique three-sided nib ends at the next character to be drawn.
    for(let i=0;i<17;i++){
      const x=penX+i*.95,y=penY-i*1.16;
      drawGlyph(x,y,i%3===0?'+':':',i<3?13:9);
      if(i>3)drawGlyph(x+2.5,y+1.3,':',8);
    }
  }
  function drawScene(){
    context.clearRect(0,0,W,H);
    if(mode==='earth'){earth();spark(89,101,4,palette.star);spark(496,272,3,palette.pale);return;}
    if(mode==='about'){earthrise();return;}
    context.drawImage(illustration(mode),0,0,W,H);
    if(mode==='resume'){writeNotebook();return;}
    if(mode==='hello'){
      const travel=(elapsed()*.42)%1;
      for(let j=0;j<3;j++){
        const t=(travel+j/3)%1,r=12+80*t;
        for(let i=0;i<36;i++){
          const theta=-2.71+i*.032;
          drawGlyph(239+Math.cos(theta)*r,148+Math.sin(theta)*r,t<.65?'+':'.',Math.floor(7*(1-t)));
        }
      }
      return;
    }
    const scan=-1+2*((elapsed()*.22)%1);
    for(let i=0;i<25;i++){
      const x=scan-i*.012;
      if(x< -1)break;
      const [px,py]=signal(x,.58);
      drawGlyph(px,py,i<10?'+':'.',i<8?13:10);
      if(!i)spark(px,py,4,palette.gold);
    }
  }
  function isInk(p,k,day){
    if(p[k+3]<25)return false;
    const light=(p[k]+p[k+1]+p[k+2])/3;
    // Sample the printed marks, excluding the day sphere’s shaded surface.
    return day?light<176:light>36;
  }
  function sampleScene(source){
    sampleContext.clearRect(0,0,W/2,H/2);
    sampleContext.drawImage(source,0,0,W/2,H/2);
    const p=sampleContext.getImageData(0,0,W/2,H/2).data,points=[];
    const day=document.documentElement.dataset.theme==='day';
    for(let y=1;y<H/2;y+=2)for(let x=1;x<W/2;x+=2){
      const k=(y*(W/2)+x)*4;if(!isInk(p,k,day))continue;
      const dx=x*2-cx,dy=y*2-cy;
      points.push({x:x*2,y:y*2,order:Math.floor((Math.atan2(dy,dx)+Math.PI)*19)*1000+Math.hypot(dx,dy)});
    }
    return points.sort((a,b)=>a.order-b.order);
  }
  function snapshot(){
    const copy=document.createElement('canvas');
    copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);
    return copy;
  }
  function rearrange(){
    const {from,to,previous,at}=transition,t=clamp((clock-at)/.92);
    if(t===1){transition=null;return;}
    const ease=smooth(t),arc=Math.sin(Math.PI*t);
    // Leave the complete target underneath, then bring it in as the grains settle.
    context.save();context.globalCompositeOperation='destination-in';
    context.fillStyle='rgba(0,0,0,'+clamp((t-.55)/.45)+')';context.fillRect(0,0,W,H);context.restore();
    if(t<.32){
      context.globalAlpha=1-t/.32;context.drawImage(previous,0,0,W,H);context.globalAlpha=1;
    }
    const count=Math.min(1450,Math.max(from.length,to.length));
    context.globalAlpha=clamp(t/.15)*clamp((1-t)/.23);
    for(let i=0;i<count;i++){
      const a=from[Math.floor(i*from.length/count)],b=to[Math.floor(i*to.length/count)];
      const x=a.x+(b.x-a.x)*ease+arc*(Math.sin(i*5.17)*12-(b.y-a.y)*.12);
      const y=a.y+(b.y-a.y)*ease+arc*(Math.cos(i*3.23)*11+(b.x-a.x)*.12);
      drawGlyph(x,y,i%8===0?'+':':',i%7+6);
    }
    context.globalAlpha=1;
  }
  function disturbInk(){
    // Sample just the fingertip-sized area. Preserve the colors of the grains
    // that travel out to the rim, including on a partially assembled scene.
    if(mode==='earth'||lens.strength<.018)return;
    const r=53,diameter=r*2,left=lens.x-r,top=lens.y-r,scale=canvas.width/W,sy=canvas.height/H;
    probeContext.clearRect(0,0,65,65);
    probeContext.drawImage(canvas,left*scale,top*sy,diameter*scale,diameter*sy,0,0,65,65);
    const pixels=probeContext.getImageData(0,0,65,65).data,day=document.documentElement.dataset.theme==='day';
    context.save();
    const mask=context.createRadialGradient(lens.x,lens.y,r*.77,lens.x,lens.y,r);
    mask.addColorStop(0,'rgba(0,0,0,'+(.89*lens.strength)+')');mask.addColorStop(1,'rgba(0,0,0,0)');
    context.globalCompositeOperation='destination-out';context.fillStyle=mask;
    context.fillRect(left,top,diameter,diameter);context.restore();
    for(let y=1;y<65;y+=2)for(let x=1;x<65;x+=2){
      const dx=(x-32)*diameter/65,dy=(y-32)*diameter/65,d=Math.hypot(dx,dy);
      const k=(y*65+x)*4;if(d>=r||!isInk(pixels,k,day))continue;
      const force=(1-d/r)*lens.strength,angle=Math.atan2(dy,dx)+force*.29;
      const reach=d+force*(r-4+9*Math.sin(x*1.3+y*.66));
      const shine=(pixels[k]+pixels[k+1]+pixels[k+2])/3;
      const color=day?clamp((225-shine)/140):clamp(shine/160);
      const px=lens.x+Math.cos(angle)*reach,py=lens.y+Math.sin(angle)*reach;
      context.fillStyle=(x+y)%17===0?palette.gold:palette.land[Math.min(6,Math.floor(2+color*4))];
      context.globalAlpha=lens.strength*(.38+color*.55);
      context.fillRect(px,py,(x+y)%7===0?2.2:1.3,1.4);
    }
    context.globalAlpha=1;
  }
  function paint(){
    if(!map)return;
    drawScene();if(transition)rearrange();disturbInk();
  }
  function resize(){
    const scale=Math.max(1,Math.min(2.5,devicePixelRatio || 1)*Math.min(1.7,frame.clientWidth/W));
    canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
    context.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);paint();
  }
  function animate(now){
    raf=0;
    if(!motion || !visible || document.hidden || !map){lastTime=null;return;}
    if(lastTime===null)lastTime=now;
    if(now-lastTime>=58){
      const delta=Math.min(.25,(now-lastTime)/1000);
      clock+=delta;
      const follow=1-Math.exp(-16*delta);
      lens.x+=(lens.tx-lens.x)*follow;lens.y+=(lens.ty-lens.y)*follow;
      lens.strength+=((lens.active?1:0)-lens.strength)*follow;
      if(!dragging)angle=(angle+tau*delta/turnSeconds)%tau;
      lastTime=now;paint();
    }
    raf=requestAnimationFrame(animate);
  }
  function wake(){
    if(!raf && map && visible && !document.hidden && motion)raf=requestAnimationFrame(animate);
  }
  const captions={projects:'signal traces',resume:'field notes',hello:'listening',about:'earthrise'};
  function label(){caption.textContent=captions[mode] || (motion?'earth, slowly turning':'earth, at rest');}
  function setMode(next){
    next||='earth';if(next===mode)return;
    const previous=map&&motion?snapshot():null;
    assembling=false;transition=null;mode=next;entered=clock;label();
    if(mode==='earth'){lens.strength=0;lens.active=false;}
    if(previous){
      const from=sampleScene(previous);
      drawScene();const to=sampleScene(canvas);
      if(from.length&&to.length)transition={from,to,previous,at:clock};
    }
    paint();wake();
  }
  function trackPointer(e){
    if(!motion||mode==='earth')return;
    const bounds=frame.getBoundingClientRect();
    lens.tx=(e.clientX-bounds.left)*W/bounds.width;lens.ty=(e.clientY-bounds.top)*H/bounds.height;
    if(!lens.active&&lens.strength<.05){lens.x=lens.tx;lens.y=lens.ty;}
    lens.active=true;
  }
  frame.addEventListener('pointerleave',()=>{lens.active=false;});
  frame.addEventListener('pointerdown',e=>{
    trackPointer(e);
    if(mode!=='earth'||e.button!==0)return;
    assembling=false;dragging={id:e.pointerId,x:e.clientX,start:angle};frame.setPointerCapture(e.pointerId);
  });
  frame.addEventListener('pointermove',e=>{
    trackPointer(e);
    if(dragging?.id!==e.pointerId)return;
    angle=dragging.start-(e.clientX-dragging.x)/Math.max(1,frame.clientWidth)*tau;paint();
  });
  function release(e){dragging=null;if(e.pointerType!=='mouse')lens.active=false;wake();}
  frame.addEventListener('pointerup',release);frame.addEventListener('pointercancel',release);
  frame.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();assembling=false;angle+=(e.key==='ArrowLeft'?-1:1)*.16;paint();
  });
  document.addEventListener('visibilitychange',()=>{lastTime=null;wake();});
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;wake();}).observe(frame);
  new ResizeObserver(resize).observe(frame);
  document.addEventListener('portfolio-card',e=>setMode(e.detail));
  document.addEventListener('portfolio-settings',()=>{
    motion=document.documentElement.dataset.motion==='on';transition=null;
    if(!motion){assembling=false;lens.strength=0;lens.active=false;}
    updatePalette();buildAtlas();label();paint();wake();
  });
  updatePalette();buildAtlas();label();
  const image=new Image();
  image.onload=()=>{
    const m=document.createElement('canvas');m.width=mapWidth=image.width;m.height=mapHeight=image.height;
    const c=m.getContext('2d');c.drawImage(image,0,0);map=c.getImageData(0,0,mapWidth,mapHeight).data;
    assembling=motion&&mode==='earth'&&document.documentElement.dataset.arrival==='on'&&performance.now()<850;
    resize();frame.classList.add('ready');wake();
  };
  image.src='./assets/land.png';
})();
