// createSite receives the immutable asset table produced by scripts/build.mjs.
const KEEP_SECONDS=24*60*60;
const ACTIVE_SECONDS=120;
const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const commonHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
function json(data,status=200){
  return Response.json(data,{status,headers:commonHeaders});
}
function networkLocation(request){
  const geo=request.cf??{};
  const city=typeof geo.city==='string'?geo.city.trim().slice(0,85):'';
  const country=/^[A-Z]{2}$/.test(geo.country)&&!['XX','T1'].includes(geo.country)?geo.country:'';
  if(city)return {place:country?city+', '+country:city,source:'city'};
  if(country){
    const region=new Intl.DisplayNames(['en'],{type:'region'});
    return {place:region.of(country)||country,source:'country'};
  }
  return {place:null,source:'unknown'};
}
async function presence(request,env,cities){
  const method=request.method;
  if(method!=='POST'&&method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET, POST'}});
  const now=Math.floor(Date.now()/1000);
  const query=sql=>env.DB.prepare(sql);
  const batch=[];
  let mine=null;
  if(method==='POST'){
    const origin=request.headers.get('origin');
    if(origin&&origin!==new URL(request.url).origin)return json({error:'Origin mismatch'},403);
    if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Send JSON'},415);
    const body=await request.text();
    if(body.length>256)return json({error:'Request is too long'},413);
    let input;try{input=JSON.parse(body);}catch{return json({error:'Invalid JSON'},400);}
    if(!input||typeof input.session!=='string'||!uuid.test(input.session))return json({error:'Invalid session'},400);
    mine=networkLocation(request);
    if(input.city!==undefined){
      if(!Number.isInteger(input.city)||input.city<0||input.city>=cities.length)return json({error:'Unknown city'},400);
      const [name,country]=cities[input.city];
      mine={place:name+', '+country,source:'nearby'};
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
  batch.push(query('SELECT place, source, arrived FROM visits WHERE last_seen >= ? ORDER BY arrived DESC LIMIT 5').bind(now-KEEP_SECONDS));
  const result=await env.DB.batch(batch);
  return json({active:result.at(-2).results[0].active,recent:result.at(-1).results,mine:mine?.source??null,now});
}

export function createSite(assets){
  let cities;
  return {
    async fetch(request,env){
      const path=new URL(request.url).pathname;
      if(path==='/api/visits'){
        try{
          cities??=JSON.parse(assets['/assets/cities.json'].body);
          return await presence(request,env,cities);
        }catch{return json({error:'Visitor activity is temporarily unavailable'},503);}
      }
      if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
      const asset=Object.hasOwn(assets,path==='/'?'/index.html':path)?assets[path==='/'?'/index.html':path]:null;
      if(!asset)return new Response('Page not found',{status:404,headers:commonHeaders});
      const headers={'Content-Type':asset.type,'Cache-Control':'no-cache',ETag:asset.etag,'X-Content-Type-Options':'nosniff'};
      if(request.headers.get('if-none-match')===asset.etag)return new Response(null,{status:304,headers});
      if(request.method==='HEAD')return new Response(null,{headers});
      const body=asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;
      return new Response(body,{headers});
    }
  };
}
