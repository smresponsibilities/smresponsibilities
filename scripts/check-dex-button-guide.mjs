import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {devices,states,initial,pathFor,transition} from './dex-nav-oracle.mjs';
import {controlName,actionDescription,screenDescription,guidePoints} from './dex-button-guide.mjs';
const read=p=>readFile(p,'utf8'),cache=new Map();
let pages=0,rows=0,links=0;
const report=[];
async function audit(d,s,file,body){
 const guide=body.match(/<details>\s*<summary><strong>Button guide<\/strong><\/summary>([\s\S]*?)<\/details>/)?.[1];
 assert.ok(guide,'missing guide '+file);
 assert.ok(guide.includes('Open reference diagram (not a live view).'));
 const path=guide.match(/<img src="([^"]+)"[^>]*alt="Numbered diagram of /)?.[1];
 assert.ok(path,'missing diagram '+file);
 const absolute=resolve(dirname(file),path);
 if(!cache.has(absolute)){
  const svg=await read(absolute),pts=guidePoints(d);
  assert.deepEqual([...svg.matchAll(/data-guide-target="([^"]+)"/g)].map(m=>m[1]),pts.map(p=>p.id));
  assert.deepEqual([...svg.matchAll(/data-guide-number="(\d+)"/g)].map(m=>Number(m[1])),pts.map((p,i)=>i+1));
  for(const p of pts)assert.ok(svg.includes('M'+p.tx+' '+p.ty+' L'+p.x+' '+p.y),'wrong leader '+d.id+' '+p.id);
  cache.set(absolute,d.id);
 }
 assert.equal(cache.get(absolute),d.id,'wrong device diagram '+file);
 const table=[...guide.matchAll(/^\| (\d+) \| (.*?) \| (.*?) \|$/gm)];
 assert.equal(table.length,d.controls.length+1,'wrong row count '+file);
 assert.equal(table[0][1],'1');assert.equal(table[0][3],screenDescription(s));
 for(const [i,c] of d.controls.entries()){
  const row=table[i+1],active=s.open&&(s.power||c.action==='power');
  assert.equal(Number(row[1]),i+2);
  assert.equal(row[3],actionDescription(c.action,s));
  if(active){
   const m=row[2].match(/^\[([^\]]+)\]\(([^ ]+) "[^"]+"\)$/);
   assert.ok(m,'missing active hardware link '+file+' '+c.id);assert.equal(m[1],controlName(d,c));
   assert.equal(relative(process.cwd(),resolve(dirname(file),m[2])),pathFor(d,transition(s,c.action)),'wrong guide destination '+file+' '+c.id);links++;
  }else assert.equal(row[2],controlName(d,c),'inactive physical control linked '+file+' '+c.id);
  rows++;
 }
 if(!d.controls.length)assert.ok(guide.includes('no mapped physical navigation buttons'));
 if(d.screens.some(x=>x.role!=='main'))assert.ok(guide.includes('secondary display is decorative'));
 pages++;
}
for(const d of devices){
 const original=await read('dex-assets/'+d.open);
 for(const c of d.controls)assert.ok(original.includes('id="export-'+d.id+'-'+c.id+'"'),'missing source hardware '+c.id);
 const start=pages;
 for(const s of states()){const file=pathFor(d,s);await audit(d,s,file,await read(file));}
 report.push({device:d.id,mappedHardware:d.controls.length,pages:pages-start});
}
await audit(devices[0],initial,'README.md',(await read('README.md')).match(/<!-- DEX-GALLERY:START -->([\s\S]*?)<!-- DEX-GALLERY:END -->/)[1]);
assert.equal(pages,devices.length*[...states()].length+1);assert.equal(cache.size,devices.length);
await mkdir('.scratch/dex-guide',{recursive:true});
const result={pages,diagrams:cache.size,hardwareRows:rows,activeHardwareLinks:links,devices:report,nativeVisualCertification:false};
await writeFile('.scratch/dex-guide/report.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
