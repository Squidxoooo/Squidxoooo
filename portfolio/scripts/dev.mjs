import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import './build.mjs';

// An in-memory D1-compatible adapter keeps local visits separate from production.
const sqlite=new DatabaseSync(':memory:');
const migrations=JSON.parse(await readFile(new URL('../drizzle/meta/_journal.json',import.meta.url),'utf8'));
for(const {tag} of migrations.entries)sqlite.exec(await readFile(new URL('../drizzle/'+tag+'.sql',import.meta.url),'utf8'));
const DB={
  prepare(sql){return {bind:(...params)=>({sql,params})};},
  async batch(statements){
    sqlite.exec('BEGIN');
    try{
      const rows=statements.map(({sql,params})=>({results:sqlite.prepare(sql).all(...params)}));
      sqlite.exec('COMMIT');return rows;
    }catch(error){sqlite.exec('ROLLBACK');throw error;}
  }
};
const {default:site}=await import('../dist/server/index.js');
const option=(flag,fallback)=>{const i=process.argv.indexOf(flag);return i<0?fallback:process.argv[i+1];};
const host=option('--host','127.0.0.1'),port=Number(option('--port','3000'));
createServer(async(req,res)=>{
  try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const input=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined});
    const response=await site.fetch(input,{DB});res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end('Local preview error');}
}).listen(port,host,()=>console.log('Portfolio listening on '+host+' port '+port));
