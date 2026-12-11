import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {PNG} from 'pngjs';
import {devices,states,pathFor,key,sliceSpecs} from './dex-nav-oracle.mjs';
import {identity,optimize,validate,coalesceInactive} from './dex-section-optimizer.mjs';

const out='.scratch/dex-section-optimizer';await mkdir(out,{recursive:true});
const report={states:0,openStates:0,closedStates:0,originalTiles:0,candidateTiles:0,protectedArea:0,expandedArea:0,masterChecks:0,devices:[],failures:[]};
const layouts=new Map(),masters=new Set();
function fromSpecs(d,specs){
 const rows=[];
 for(const sp of specs){
  const [x,y,w,h]=sp.box;
  const z=!sp.action?undefined:sp.control===null?{kind:'screen',i:sp.action}:{kind:'hardware',id:d.controls[sp.control].id};
  if(!rows.length||rows.at(-1)[0].y!==y)rows.push([]);
  rows.at(-1).push({x,y,w,h,z});
 }
 return rows;
}
function signature(d,rows){return d.id+JSON.stringify(rows.map(r=>r.map(b=>[b.x,b.y,b.w,b.h,identity(b.z)])));}
function solve(d,base){
 const id=signature(d,base);
 if(layouts.has(id))return layouts.get(id);
 const inactive=coalesceInactive(base,()=>true);
 const candidates=[base,inactive,...[0,24,36,48,64].map(maxGap=>optimize(d,inactive,{maxGap,maxExtend:24}).rows)];
 const ranked=candidates.map(rows=>({rows,...validate(d,base,rows)}))
  // At most 1% of the device can become newly clickable. Original active
  // rectangles are still preserved exactly, including all their boundaries.
  .filter(c=>c.expandedFraction<=.01)
  .sort((a,b)=>a.rows.flat().length-b.rows.flat().length||a.expandedArea-b.expandedArea);
 const best=ranked[0];assert.ok(best,'no valid candidate');layouts.set(id,best);return best;
}
async function verifyMaster(d,s,md,rows){
 const path=md.match(/<!-- DEX-RASTER-REFERENCE: ([^ ]+) -->/)?.[1];assert.ok(path);
 const id=path+signature(d,rows);if(masters.has(id))return;
 const master=PNG.sync.read(await readFile(path));
 assert.equal(master.width,d.width*2);assert.equal(master.height,d.height*2);
 const reconstructed=Buffer.alloc(master.data.length);
 for(const b of rows.flat()){
  const [x,y,w,h]=[b.x,b.y,b.w,b.h].map(v=>v*2);
  const tile=new PNG({width:w,height:h});
  for(let j=0;j<h;j++){const off=((y+j)*master.width+x)*4;master.data.copy(tile.data,j*w*4,off,off+w*4);}
  const encoded=PNG.sync.write(tile),decoded=PNG.sync.read(encoded);
  assert.equal(decoded.width,w);assert.equal(decoded.height,h);
  for(let j=0;j<h;j++)decoded.data.copy(reconstructed,((y+j)*master.width+x)*4,j*w*4,(j+1)*w*4);
 }
 assert.ok(reconstructed.equals(master.data),'reconstructed artwork changed '+d.id+' '+key(s));
 masters.add(id);report.masterChecks++;
}
const mode=process.env.DEX_OPT_MODE||'all';
for(const d of devices){
 const result={id:d.id,states:0,openStates:0,originalTiles:0,candidateTiles:0,maxExpansion:0,examples:[]};report.devices.push(result);
 for(const s of states()){
  if(mode==='sample'&&!(s.section===0||s.section===3))continue;
  const file=pathFor(d,s);report.states++;result.states++;
  try{
   const md=await readFile(file,'utf8'),specs=await sliceSpecs(md,file,d,s);
   if(!s.open){report.closedStates++;assert.equal(specs.length,0);continue;}
   report.openStates++;result.openStates++;
   const base=fromSpecs(d,specs),best=solve(d,base),original=specs.length,candidate=best.rows.flat().length;
   report.originalTiles+=original;report.candidateTiles+=candidate;result.originalTiles+=original;result.candidateTiles+=candidate;
   report.protectedArea+=best.protectedArea;report.expandedArea+=best.expandedArea;result.maxExpansion=Math.max(result.maxExpansion,best.expandedFraction);
   // Reconstruct each distinct (master, optimized partition) once. This checks
   // actual encoded/decoded tile pixels, not just idealized source rectangles.
   await verifyMaster(d,s,md,best.rows);
   if(s.item===0&&s.section===0&&s.page===0)result.examples.push({state:key(s),original,candidate,expansion:best.expandedFraction});
  }catch(e){report.failures.push({file,error:String(e)});}
 }
 console.log('DEVICE '+JSON.stringify(result));
 await writeFile(out+'/report.json',JSON.stringify(report,null,2));
}
report.uniqueLayouts=layouts.size;
report.reduction=1-report.candidateTiles/Math.max(report.originalTiles,1);
await writeFile(out+'/report.json',JSON.stringify(report,null,2));
console.log('OPTIMIZER '+JSON.stringify({...report,devices:undefined,failures:report.failures.slice(0,10)}));
assert.equal(report.failures.length,0);
if(mode==='all')assert.equal(report.states,3200);
assert.ok(report.masterChecks>0&&report.candidateTiles<report.originalTiles,'no verified optimization');
