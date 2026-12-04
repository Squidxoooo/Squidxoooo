import { readdir, readFile, writeFile, mkdir, cp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=join(root,'dist');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.woff':'font/woff','.png':'image/png','.pdf':'application/pdf','.m4a':'audio/mp4'};
const assets={};
async function collect(directory,route=''){
  for(const entry of await readdir(directory,{withFileTypes:true})){
    if(entry.name.startsWith('.')||entry.name==='server')continue;
    const path=join(directory,entry.name),key=route+'/'+entry.name;
    if(entry.isDirectory()){await collect(path,key);continue;}
    const ext=extname(path),type=mime[ext];
    if(!type)throw new Error('Unsupported asset: '+key);
    const buffer=await readFile(path),binary=['.woff','.png','.pdf','.m4a'].includes(ext);
    assets[key]={type,binary,size:buffer.length,etag:'"'+createHash('sha256').update(buffer).digest('hex').slice(0,24)+'"',body:buffer.toString(binary?'base64':'utf8')};
  }
}
await collect(dist);
const server=join(dist,'server','index.js');
await mkdir(dirname(server),{recursive:true});
const worker=await readFile(join(root,'worker/site.mjs'),'utf8');
await writeFile(server,worker+'\nexport default createSite('+JSON.stringify(assets)+');\n');
await mkdir(join(dist,'.openai'),{recursive:true});
await cp(join(root,'.openai/hosting.json'),join(dist,'.openai/hosting.json'));
await cp(join(root,'drizzle'),join(dist,'.openai/drizzle'),{recursive:true});
console.log('Built Worker with '+Object.keys(assets).length+' site assets and the visitor database migration.');
