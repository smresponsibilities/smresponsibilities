import {readFile,readdir,mkdir,writeFile,access} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import {createHash} from 'node:crypto';
import {devices,states,initial,pathFor,expectedLinks,sliceSpecs} from './dex-nav-oracle.mjs';
const out='.scratch/dex-graph';
await mkdir(out,{recursive:true});
const known=new Set(devices.flatMap(d=>[...states()].map(s=>pathFor(d,s))));
const checked=new Set(),failures=[],totals=[];
const local=(file,link)=>{
 assert.ok(!/^(?:[a-z]+:|\/)/i.test(link),'non-relative navigation '+link);
 const [p,hash]=link.split('#');
 return relative(process.cwd(),resolve(dirname(file),p))+(hash?'#'+hash:'');
};
const checkedCrops=new Set(),checkedMasters=new Set(),pngCache=new Map();
async function loadPng(path){
 if(!pngCache.has(path)){
  if(pngCache.size>=80)pngCache.delete(pngCache.keys().next().value);
  pngCache.set(path,PNG.sync.read(await readFile(path)));
 }
 return pngCache.get(path);
}
async function auditMaster(file,body,d,s,slices){
 const reference=body.match(/<!-- DEX-REFERENCE: ([^ ]+) -->/)?.[1],masterPath=body.match(/<!-- DEX-RASTER-REFERENCE: ([^ ]+) -->/)?.[1];
 assert.ok(reference&&masterPath,'missing master references '+file);
 await access(reference);
 assert.ok(/^dex-play\/raster\/[a-f0-9]{24}\.png$/.test(masterPath),'invalid master path '+file);
 if(!checkedMasters.has(masterPath)){
  const bytes=await readFile(masterPath);
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,24),masterPath.split('/').at(-1).slice(0,24),'master content hash mismatch '+file);
  checkedMasters.add(masterPath);
 }
 const master=await loadPng(masterPath);
 assert.equal(master.width,d.width*2);assert.equal(master.height,d.height*2);
 for(const sp of slices){
  const cropPath=resolve(dirname(file),sp.src),pair=masterPath+' '+cropPath;
  if(checkedCrops.has(pair))continue;
  const crop=await loadPng(cropPath),[x,y,w,h]=sp.box.map(n=>n*2);
  assert.equal(crop.width,w);assert.equal(crop.height,h);
  for(let row=0;row<h;row++){
   const a=((y+row)*master.width+x)*4,b=row*w*4;
   assert.ok(master.data.subarray(a,a+w*4).equals(crop.data.subarray(b,b+w*4)),'crop pixels changed '+file+' '+sp.index+' row '+row);
  }
  checkedCrops.add(pair);
 }
}
async function audit(file,body,d,s,root=false){
 const slices=await sliceSpecs(body,file,d,s);
 const expected=expectedLinks(d,s,root,slices);
 const actual=[...body.matchAll(/href="([^"]+)"|\]\(([^ )]+)(?:\s+"[^"]*")?\)/g)].map(m=>local(file,m[1]??m[2]));
 assert.equal(actual.length,expected.length,'anchor count '+file);
 for(let i=0;i<expected.length;i++){
  assert.equal(actual[i],expected[i],file+' anchor '+i);
  assert.ok(known.has(actual[i])||actual[i]==='README.md#sms-dex','missing logical target '+actual[i]);
 }
 // Require the actual artwork as one seamless assembly, not separate illustrated controls.
 if(s.open){
  assert.ok(slices.length>0,'missing sliced artwork '+file);
  assert.ok(!body.includes('<table width="100%">'),'table layout regression '+file);
  assert.ok(!body.includes('complete device view'),'whole-device link regression '+file);
  assert.ok(!body.includes('shivammahajan.com'),'external device navigation '+file);
  const rows=new Map();
  for(const sp of slices){const [x,y,w,h]=sp.box;const row=rows.get(y)||[];row.push({x,w,h});rows.set(y,row);}
  let y=0;
  for(const [top,row] of rows){assert.ok(Math.abs(top-y)<1e-5,'vertical source gap '+file);let x=0;for(const z of row){assert.ok(Math.abs(z.x-x)<1e-5,'horizontal source gap '+file);x+=z.w;}assert.ok(Math.abs(x-d.width)<1e-5,'row width '+file);y+=row[0].h;}
  assert.ok(Math.abs(y-d.height)<1e-5,'source height '+file);
  await auditMaster(file,body,d,s,slices);
 }
 for(const m of body.matchAll(/<img src="([^"]+)"/g))await access(resolve(dirname(file),m[1]));
 return {links:actual.length,slices:slices.length,active:slices.filter(x=>x.action).length};
}
for(const d of devices){
 const t={device:d.id,states:0,links:0,slices:0,active:0,failed:0};
 for(const s of states()){
  const file=pathFor(d,s);
  checked.add(file);
  try{const a=await audit(file,await readFile(file,'utf8'),d,s);t.states++;t.links+=a.links;t.slices+=a.slices;t.active+=a.active;}
  catch(e){t.failed++;failures.push({file,error:String(e)});}
 }
 const actual=(await readdir('dex-play/pages/'+d.id)).filter(p=>p.endsWith('.md'));
 for(const p of actual)if(!known.has('dex-play/pages/'+d.id+'/'+p))failures.push({file:p,error:'unexpected state file '+d.id});
 totals.push(t);
}
try{
 const file='README.md',md=await readFile(file,'utf8');
 const body=md.match(/<!-- DEX-GALLERY:START -->([\s\S]*?)<!-- DEX-GALLERY:END -->/)[1];
 totals.push({device:'root',states:1,...await audit(file,body,devices[0],initial,true)});
}catch(e){failures.push({file:'README.md',error:String(e)});}
const report={expectedStates:known.size,attempted:checked.size,masterCropPairs:checkedCrops.size,uniqueMasters:checkedMasters.size,totals,failures};
await writeFile(out+'/results.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,failures:failures.slice(0,20)},null,2));
assert.equal(failures.length,0,'nested state/anchor failures');
assert.equal(checked.size,known.size);
