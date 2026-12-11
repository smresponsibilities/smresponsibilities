import {readFile,readdir,mkdir,writeFile,access} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import assert from 'node:assert/strict';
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
async function audit(file,body,d,s,root=false){
 const slices=[];
 const expected=expectedLinks(d,s,root,slices);
 const actual=[...body.matchAll(/href="([^"]+)"|\]\(([^ )]+)(?:\s+"[^"]*")?\)/g)].map(m=>local(file,m[1]??m[2]));
 assert.equal(actual.length,expected.length,'anchor count '+file);
 for(let i=0;i<expected.length;i++){
  assert.equal(actual[i],expected[i],file+' anchor '+i);
  assert.ok(known.has(actual[i])||actual[i]==='README.md#sms-dex','missing logical target '+actual[i]);
 }
 // Primary art cannot be nested in a collapsed guide, or point everywhere to Profile.
 if(s.open){
  assert.ok(!body.includes('<table width="100%">'),'sliced artwork regression '+file);
  assert.match(body,/<p align="center"><a href="[^" ]+"[^>]*><img [^>]*alt="[^"]*complete device view"[^>]*><\/a><\/p>/,'intact GitHub-linked preview required '+file);
  assert.ok(body.includes('alt="Dex control:'),'missing illustrated controls '+file);
  assert.ok(!body.includes('shivammahajan.com'),'external device navigation '+file);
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
const report={expectedStates:known.size,attempted:checked.size,totals,failures};
await writeFile(out+'/results.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,failures:failures.slice(0,20)},null,2));
assert.equal(failures.length,0,'nested state/anchor failures');
assert.equal(checked.size,known.size);
