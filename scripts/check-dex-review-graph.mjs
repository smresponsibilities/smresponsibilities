// Independent audit of the actual published candidate, not the optimizer's in-memory rows.
import assert from 'node:assert/strict';
import {readFile, readdir, access, mkdir, writeFile} from 'node:fs/promises';
import {resolve, dirname, relative} from 'node:path';
import {PNG} from 'pngjs';
import {devices, states, key, pathFor, sliceSpecs, expectedLinks} from './dex-nav-oracle.mjs';
const out='.scratch/dex-review-graph';
await mkdir(out,{recursive:true});
const review=p=>p.startsWith('dex-play/pages/')?p.replace('dex-play/pages/','dex-review/optimized/'):p;
const known=new Set(devices.flatMap(d=>[...states()].map(s=>review(pathFor(d,s)))));
const report={expected:known.size,attempted:0,passed:0,tiles:0,links:0,masterCropPairs:0,failures:[],liveGitHubCertification:false};
const checked=new Set(),cache=new Map();
const local=(file,v)=>{
 assert.ok(!/^(?:[a-z]+:|\/)/i.test(v),'external or absolute target '+v);
 const [p,...frag]=v.split('#');
 return relative(process.cwd(),resolve(dirname(file),p)).replaceAll('\\','/')+(frag.length?'#'+frag.join('#'):'');
};
async function png(path){
 if(!cache.has(path)){
  if(cache.size>=48)cache.delete(cache.keys().next().value);
  cache.set(path,PNG.sync.read(await readFile(path)));
 }
 return cache.get(path);
}
async function verify(d,s){
 const original=pathFor(d,s),file=review(original),body=await readFile(file,'utf8'),source=await readFile(original,'utf8');
 const slices=await sliceSpecs(body,file,d,s);
 const expected=['dex-review/README.md',original,...expectedLinks(d,s,false,slices).map(review)];
 const actual=[...body.matchAll(/href="([^"]+)"|\]\(([^ )]+)(?:\s+"[^"]*")?\)/g)].map(m=>local(file,m[1]??m[2]));
 assert.deepEqual(actual,expected,'review navigation mismatch '+file);
 for(const p of actual){
  assert.ok(known.has(p)||p===original||p==='dex-review/README.md'||p==='README.md#sms-dex','unexpected route '+p);
  await access(p.split('#')[0]);
 }
 for(const m of body.matchAll(/<img src="([^"]+)"/g))await access(local(file,m[1]));
 if(s.open){
  const masterPath=body.match(/<!-- DEX-RASTER-REFERENCE: ([^ ]+) -->/)?.[1];
  assert.ok(masterPath&&source.includes('<!-- DEX-RASTER-REFERENCE: '+masterPath+' -->'),'master changed');
  const master=await png(masterPath);
  assert.equal(master.width,d.width*2);assert.equal(master.height,d.height*2);
  let x=0,y=0,h=0;
  for(const sp of slices){
   const [sx,sy,sw,sh]=sp.box;
   if(sy!==y){assert.equal(x,d.width,'row width');assert.equal(sy,y+h,'row gap');x=0;y=sy;h=0;}
   if(!h)h=sh;
   assert.equal(sx,x,'horizontal gap');assert.equal(sh,h,'row height');x+=sw;
   const cropPath=local(file,sp.src),id=masterPath+' '+cropPath;
   if(checked.has(id))continue;
   const crop=await png(cropPath);assert.equal(crop.width,sw*2);assert.equal(crop.height,sh*2);
   for(let j=0;j<sh*2;j++){const offset=((sy*2+j)*master.width+sx*2)*4;assert.ok(master.data.subarray(offset,offset+sw*8).equals(crop.data.subarray(j*sw*8,(j+1)*sw*8)),'crop pixels changed '+cropPath);}
   checked.add(id);
  }
  assert.equal(x,d.width);assert.equal(y+h,d.height);
 }else{
  assert.equal(slices.length,0);
  const closed=md=>md.match(/<img src="([^"]+)"[^>]*alt="[^"]*complete device view"/)?.[1];
  assert.ok(closed(body)&&closed(source),'missing closed artwork');
  assert.equal(local(file,closed(body)),local(original,closed(source)),'closed artwork changed');
 }
 report.tiles+=slices.length;report.links+=actual.length;
}
for(const d of devices){
 for(const s of states()){
  report.attempted++;
  try{await verify(d,s);report.passed++;}catch(e){report.failures.push({device:d.id,state:key(s),error:String(e)});}
 }
 const dir='dex-review/optimized/'+d.id;
 for(const p of await readdir(dir))if(p.endsWith('.md')&&!known.has(dir+'/'+p))report.failures.push({file:dir+'/'+p,error:'unexpected state'});
 console.log('REVIEW GRAPH '+d.id+' '+JSON.stringify({attempted:report.attempted,passed:report.passed,failures:report.failures.length}));
}
report.masterCropPairs=checked.size;
await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,failures:report.failures.slice(0,5)}));
assert.equal(report.expected,3200);
assert.equal(report.attempted,3200);
assert.equal(report.passed,3200);
assert.equal(report.failures.length,0);
