import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {devices,states,initial,pathFor,transition} from './dex-nav-oracle.mjs';
import {controlName,actionDescription,screenDescription,guidePoints,movement} from './dex-button-guide.mjs';
function checkGeometry(d,ps){
 const target=p=>({x:p.tx,y:p.ty});
 const orient=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const cross=(p,q)=>orient(p,target(p),q)*orient(p,target(p),target(q))<0&&orient(q,target(q),p)*orient(q,target(q),target(p))<0;
 const distance=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)};
 const assert=(ok,msg)=>{if(!ok)throw Error(d.id+': '+msg)};
 const main=d.screens.find(s=>s.role==='main');
 const targets=d.controls.map(c=>({id:c.id,tx:c.x+c.w/2,ty:c.y+c.h/2}));
 assert(ps.length===targets.length,'marker count');
 for(const [i,p] of ps.entries()){
  const t=targets[i];assert(p.id===t.id&&p.tx===t.tx&&p.ty===t.ty,'incorrect physical target '+p.id);
  assert(p.x>=17&&p.y>=17&&p.x<=d.width-17&&p.y<=d.height-17,'marker clipped '+p.id);
  for(const b of [...d.screens,...d.controls])assert(Math.hypot(p.x-Math.max(b.x,Math.min(p.x,b.x+b.w)),p.y-Math.max(b.y,Math.min(p.y,b.y+b.h)))>=17,'marker obscures physical region '+p.id);
  for(const [j,q] of ps.entries())if(i!==j){
   assert(Math.hypot(p.x-q.x,p.y-q.y)>=34,'overlapping marker '+p.id+' '+q.id);
   assert(distance(q,p,target(p))>=17,'leader obscured by marker '+p.id+' '+q.id);
   assert(distance(target(q),p,target(p))>=8,'leader too close to unrelated target '+p.id+' '+q.id);
   assert(!cross(p,q),'crossed leaders '+p.id+' '+q.id);
  }
 }
 return {markers:ps.length,leaderLength:Math.round(ps.reduce((n,p)=>n+Math.hypot(p.x-p.tx,p.y-p.ty),0))};
}
const read=p=>readFile(p,'utf8'),cache=new Map();
const geometry=[];
let pages=0,rows=0,links=0;
const report=[];
async function audit(d,s,file,body){
 const guide=body.match(/<details>\s*<summary><strong>Button guide<\/strong><\/summary>([\s\S]*?)<\/details>/)?.[1];
 assert.ok(guide,'missing guide '+file);
 assert.ok(guide.includes(d.controls.length?'Numbers identify physical buttons.':'Open reference diagram (not a live view). No numbered callouts: this device uses its screen and text controls.'));
 const path=guide.match(/<img src="([^"]+)"[^>]*alt="Button guide diagram of /)?.[1];
 assert.ok(path,'missing diagram '+file);
 const absolute=resolve(dirname(file),path);
 if(!cache.has(absolute)){
  const svg=await read(absolute),pts=guidePoints(d);
  assert.ok(!svg.includes('data-guide-target="main-screen"'),'screen must not receive a button number');
  assert.deepEqual([...svg.matchAll(/data-guide-target="([^"]+)"/g)].map(m=>m[1]),pts.map(p=>p.id));
  assert.deepEqual([...svg.matchAll(/data-guide-number="(\d+)"/g)].map(m=>Number(m[1])),pts.map((p,i)=>i+1));
  for(const p of pts)assert.ok(svg.includes('M'+p.tx+' '+p.ty+' L'+p.x+' '+p.y),'wrong leader '+d.id+' '+p.id);
  // Read positions from the emitted SVG itself, rather than trusting the generator's layout.
  const emitted=[...svg.matchAll(/<g data-guide-target="([^"]+)"><path d="M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)"/g)].map(m=>({id:m[1],tx:Number(m[2]),ty:Number(m[3]),x:Number(m[4]),y:Number(m[5])}));
  const badges=[...svg.matchAll(/<g data-guide-number="(\d+)"><circle cx="([\d.]+)" cy="([\d.]+)" r="14"[^>]*\/>\s*<text[^>]*>(\d+)<\/text>/g)];
  assert.equal(badges.length,emitted.length);
  for(const [i,b] of badges.entries()){assert.equal(Number(b[1]),i+1);assert.equal(Number(b[2]),emitted[i].x);assert.equal(Number(b[3]),emitted[i].y);assert.equal(b[4],b[1]);}
  geometry.push({device:d.id,...checkGeometry(d,emitted)});
  cache.set(absolute,d.id);
 }
 assert.equal(cache.get(absolute),d.id,'wrong device diagram '+file);
 const table=[...guide.matchAll(/^\| (\d+) \| (.*?) \| (.*?) \|$/gm)];
 assert.equal(table.length,d.controls.length,'wrong row count '+file);
 assert.ok(guide.includes('**How to use this view:**  \n'+screenDescription(s,d)),'wrong display help '+file);
 assert.ok(guide.includes(movement(d).note),'wrong movement guide '+file);
 for(const [i,c] of d.controls.entries()){
  const row=table[i],active=s.open&&(s.power||c.action==='power');
  assert.equal(Number(row[1]),i+1);
  assert.equal(row[3],actionDescription(c.action,s));
  if(active){
   const m=row[2].match(/^\[([^\]]+)\]\(([^ ]+) "[^"]+"\)$/);
   assert.ok(m,'missing active hardware link '+file+' '+c.id);assert.equal(m[1],controlName(d,c));
   assert.equal(relative(process.cwd(),resolve(dirname(file),m[2])),pathFor(d,transition(s,c.action)),'wrong guide destination '+file+' '+c.id);links++;
  }else assert.equal(row[2],controlName(d,c),'inactive physical control linked '+file+' '+c.id);
  rows++;
 }
 if(!d.controls.length){assert.ok(guide.includes('no mapped physical navigation buttons'));assert.ok(guide.includes('No numbered callouts'));}
 if(d.screens.some(x=>x.role!=='main'))assert.ok(guide.includes('Secondary display is decorative.'));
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
assert.equal(geometry.reduce((n,x)=>n+x.markers,0),devices.reduce((n,d)=>n+d.controls.length,0));
await mkdir('.scratch/dex-guide',{recursive:true});
const result={pages,diagrams:cache.size,hardwareRows:rows,activeHardwareLinks:links,devices:report,geometry,markerCount:geometry.reduce((n,g)=>n+g.markers,0),nativeVisualCertification:false};
await writeFile('.scratch/dex-guide/report.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
