// createSite receives the immutable asset table produced by scripts/build.mjs.
const KEEP_SECONDS=24*60*60;
const ACTIVE_SECONDS=120;
const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const commonHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
function json(data,status=200){
  return Response.json(data,{status,headers:commonHeaders});
}
function validCountry(value){
  return typeof value==='string' && /^[A-Z]{2}$/.test(value) && !['XX','T1'].includes(value);
}
function countryName(code){
  return new Intl.DisplayNames(['en'],{type:'region'}).of(code)||code;
}
function networkLocation(request){
  const geo=request.cf??{};
  const city=typeof geo.city==='string'?geo.city.trim().slice(0,85):'';
  const region=typeof geo.region==='string'?geo.region.trim().slice(0,85):'';
  const country=validCountry(geo.country)?geo.country:'';
  if(city)return {place:country?city+', '+country:city,source:'city'};
  if(region)return {place:country?region+', '+country:region,source:'region'};
  if(country)return {place:countryName(country),source:'country'};
  return {place:null,source:'unknown'};
}
async function presence(request,env,cities){
  const method=request.method;
  if(method!=='POST'&&method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET, POST'}});
  const now=Math.floor(Date.now()/1000);
  const query=sql=>env.DB.prepare(sql);
  const batch=[];
  let mine=null,session=null;
  if(method==='POST'){
    const origin=request.headers.get('origin');
    if(origin&&origin!==new URL(request.url).origin)return json({error:'Origin mismatch'},403);
    if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Send JSON'},415);
    const body=await request.text();
    if(body.length>256)return json({error:'Request is too long'},413);
    let input;try{input=JSON.parse(body);}catch{return json({error:'Invalid JSON'},400);}
    if(!input||typeof input.session!=='string'||!uuid.test(input.session))return json({error:'Invalid session'},400);
    session=input.session;
    mine=networkLocation(request);
    if(mine.source!=='city'&&input.network){
      const {city,region,country}=input.network;
      const invalid=value=>value!==undefined&&(typeof value!=='string'||!value.trim()||value.length>85||/[\u0000-\u001f<>]/u.test(value));
      if(!validCountry(country)||invalid(city)||invalid(region))return json({error:'Invalid network estimate'},400);
      const hostCountry=request.cf?.country;
      if(!validCountry(hostCountry)||hostCountry===country){
        if(city)mine={place:city.trim()+', '+country,source:'network'};
        else if(region&&mine.source!=='region')mine={place:region.trim()+', '+country,source:'region'};
        else if(mine.source==='unknown')mine={place:countryName(country),source:'country'};
      }
    }
    if(input.city!==undefined){
      if(!Number.isInteger(input.city)||input.city<0||input.city>=cities.length)return json({error:'Unknown city'},400);
      const [name,country]=cities[input.city];
      mine={place:name+', '+country,source:'nearby'};
    }
    if(input.chosen!==undefined){
      const {city,country}=input.chosen??{};
      if(typeof city!=='string'||city.length>70||!/^\p{L}[\p{L}\p{M} .’'()-]*$/u.test(city)||typeof country!=='string'||!/^[A-Z]{2}$/.test(country))return json({error:'Invalid city or country code'},400);
      mine={place:city.trim()+', '+country,source:'chosen'};
    }
    if(input.hide===true)mine={place:null,source:'hidden'};
    batch.push(query('DELETE FROM visits WHERE last_seen < ?').bind(now-KEEP_SECONDS));
    batch.push(query(`INSERT INTO visits (session, place, source, arrived, last_seen) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(session) DO UPDATE SET
        arrived=CASE WHEN visits.last_seen < excluded.last_seen-1800 THEN excluded.arrived ELSE visits.arrived END,
        place=excluded.place, source=excluded.source, last_seen=excluded.last_seen
      WHERE excluded.last_seen >= visits.last_seen`).bind(input.session,mine.place,mine.source,now,now));
  }
  batch.push(query('SELECT COUNT(*) AS active FROM visits WHERE last_seen >= ?').bind(now-ACTIVE_SECONDS));
  batch.push(query('SELECT place, source, arrived, last_seen, session = ? AS is_mine FROM visits WHERE last_seen >= ? AND arrived >= ? AND place IS NOT NULL ORDER BY arrived DESC, last_seen DESC, place LIMIT 6').bind(session,now-KEEP_SECONDS,now-KEEP_SECONDS));
  const result=await env.DB.batch(batch);
  return json({active:result.at(-2).results[0].active,recent:result.at(-1).results,mine:mine?.source??null,ownPlace:mine?.place??null,now});
}

export async function visitorActivity(request,env,cities){
  try{return await presence(request,env,cities);}
  catch{return json({error:'Visitor activity is temporarily unavailable'},503);}
}

// Each line may carry the place explicitly included at signing. Browser IDs stay private.
export async function guestbook(request, env) {
  if (!['GET', 'POST'].includes(request.method)) {
    return new Response(null, {status:405, headers:{Allow:'GET, POST'}});
  }
  const now = Math.floor(Date.now() / 1000);
  const recent = env.DB.prepare(
    'SELECT name, message, place, created FROM guest_lines ORDER BY created DESC, rowid DESC LIMIT 3'
  ).bind();
  try {
    if (request.method === 'GET') {
      const [list] = await env.DB.batch([recent]);
      return json({lines:list.results, now});
    }
    if (request.headers.get('origin') !== new URL(request.url).origin) return json({error:'Origin mismatch'},403);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return json({error:'Send JSON'},415);
    const raw = await request.text();
    if (raw.length > 2400) return json({error:'This note is too long.'},413);
    let input;
    try { input = JSON.parse(raw); } catch { return json({error:'Invalid note.'},400); }
    if (!input || typeof input.id !== 'string' || !uuid.test(input.id) ||
        typeof input.writer !== 'string' || !uuid.test(input.writer) ||
        typeof input.message !== 'string' || typeof input.name !== 'string') {
      return json({error:'Invalid note.'},400);
    }
    const clean = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ');
    const message = clean(input.message), name = clean(input.name);
    if (!message || message.length > 160 || name.length > 32 || /[\u0000-\u001f\u007f]/u.test(name + message)) {
      return json({error:'Use up to 160 characters for the line and 32 for the name.'},400);
    }

    const includePlace = input.visit !== undefined || input.place !== undefined;
    if (includePlace && (typeof input.visit !== 'string' || !uuid.test(input.visit) ||
        typeof input.place !== 'string' || input.place.length > 120)) {
      return json({error:'Invalid visit location.'},400);
    }
    // Copy only the matching public place on the signing visitor's recent visit.
    // One transaction handles simultaneous submissions and repeat clicks.
    const insert = env.DB.prepare(`INSERT INTO guest_lines (id, writer, name, message, created, place)
      SELECT ?, ?, ?, ?, ?, (SELECT place FROM visits
        WHERE session = ? AND place = ? AND source != 'hidden' AND last_seen >= ?)
      WHERE NOT EXISTS (SELECT 1 FROM guest_lines WHERE writer = ? AND created > ?)
        AND (SELECT COUNT(*) FROM guest_lines WHERE created > ?) < 30
      ON CONFLICT(id) DO NOTHING`).bind(input.id, input.writer, name, message, now, input.visit ?? null, input.place ?? null,
        now - ACTIVE_SECONDS, input.writer, now - 600, now - 60);
    const receipt = env.DB.prepare('SELECT name, message FROM guest_lines WHERE id = ? AND writer = ?').bind(input.id, input.writer);
    const [, saved, list] = await env.DB.batch([insert, receipt, recent]);
    if (!saved.results.length) return json({error:'Give it a little time before posting another line. Try again in ten minutes.'},429);
    if (saved.results[0].message !== message || saved.results[0].name !== name) return json({error:'Please submit this as a new note.'},409);
    return json({lines:list.results, now},200);
  } catch {
    return json({error:'The guestbook is unavailable. Please try again.'},503);
  }
}

// Decode only the base64 blocks touched by the browser's byte-range request.
function audioResponse(asset,request,headers){
  const size=asset.size;
  let start=0,end=size-1,status=200;
  headers['Accept-Ranges']='bytes';
  const range=request.headers.get('Range');
  if(range&&(!request.headers.has('if-range')||request.headers.get('if-range')===asset.etag)){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(match&&(match[1]||match[2])){
      if(match[1]){
        start=Number(match[1]);
        if(match[2])end=Math.min(end,Number(match[2]));
      }else start=Math.max(0,size-Number(match[2]));
      if(start>end||start>=size)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+size}});
      status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    }
  }
  headers['Content-Length']=String(end-start+1);
  if(request.method==='HEAD')return new Response(null,{status,headers});
  const block=Math.floor(start/3);
  const encoded=asset.body.slice(block*4,Math.ceil((end+1)/3)*4);
  let bytes;
  if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(encoded);
  else{
    const binary=atob(encoded);bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  }
  const offset=start-block*3;
  return new Response(bytes.subarray(offset,offset+end-start+1),{status,headers});
}

export function createSite(assets){
  let cities;
  return {
    async fetch(request,env){
      const path=new URL(request.url).pathname;
      if(path==='/api/guestbook')return guestbook(request,env);
      if(path==='/api/visits'){
        cities??=JSON.parse(assets['/assets/cities.json'].body);
        return visitorActivity(request,env,cities);
      }
      if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
      const asset=Object.hasOwn(assets,path==='/'?'/index.html':path)?assets[path==='/'?'/index.html':path]:null;
      if(!asset)return new Response('Page not found',{status:404,headers:commonHeaders});
      const headers={'Content-Type':asset.type,'Cache-Control':'no-cache',ETag:asset.etag,'X-Content-Type-Options':'nosniff'};
      if(request.headers.get('if-none-match')===asset.etag)return new Response(null,{status:304,headers});
      if(asset.type==='audio/mp4')return audioResponse(asset,request,headers);
      if(request.method==='HEAD')return new Response(null,{headers});
      const body=asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;
      return new Response(body,{headers});
    }
  };
}
