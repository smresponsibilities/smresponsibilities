// Separate, fully navigable review copy; production README and dex-play untouched.
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {dirname,relative,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import {devices,states,initial,pathFor,key,transition,sliceSpecs} from './dex-nav-oracle.mjs';
import {identity,optimize,validate,coalesceInactive} from './dex-section-optimizer.mjs';
const root='dex-review',hash=b=>createHash('sha256').update(b).digest('hex').slice(0,24);
const layouts=new Map(),tiles=new Map(),masters=new Map(),pages=new Map();
const stats={states:0,openStates:0,before:0,after:0,newTiles:0,reusedTiles:0,devices:[]};
const write=async(p,b)=>{await mkdir(dirname(p),{recursive:true});await writeFile(p,b);};
const rel=(file,dest)=>relative(dirname(file),dest).replaceAll('\\','/');
const target=(d,s)=>root+'/optimized/'+d.id+'/'+key(s)+'.md';
function select(d,base){
 const sig=d.id+JSON.stringify(base.map(r=>r.map(b=>[b.x,b.y,b.w,b.h,identity(b.z)])));
 if(layouts.has(sig))return layouts.get(sig);
 const c=coalesceInactive(base,()=>true);
 const best=[base,c,...[0,24,36,48,64].map(maxGap=>optimize(d,c,{maxGap,maxExtend:24}).rows)]
 .map(rows=>({rows,...validate(d,base,rows)})).filter(x=>x.expandedFraction<=.01)
 .sort((a,b)=>a.rows.flat().length-b.rows.flat().length||a.expandedArea-b.expandedArea)[0];
 assert.ok(best);layouts.set(sig,best);return best;
}
function rowsFor(d,specs){
 const rows=[];
 for(const sp of specs){
  const [x,y,w,h]=sp.box,z=!sp.action?undefined:sp.control===null?{kind:'screen',i:sp.action}:{kind:'hardware',id:d.controls[sp.control].id};
  if(!rows.length||rows.at(-1)[0].y!==y)rows.push([]);
  rows.at(-1).push({x,y,w,h,z});
 }
 return rows;
}
function rewrite(md,src,dst){
 // Existing generated state links and image references are relative. Preserve
 // all non-state assets, and route every state link into the review tree.
 function convert(v){
  if(/^(https?:|#|mailto:)/i.test(v))return v;
  const [p,...frag]=v.split('#');
  if(!p)return v;
  const abs=resolve(dirname(src),p),r=relative(process.cwd(),abs).replaceAll('\\','/');
  const dest=r.startsWith('dex-play/pages/')?r.replace('dex-play/pages/',root+'/optimized/'):r;
  return rel(dst,dest)+(frag.length?'#'+frag.join('#'):'');
 }
 return md.replace(/\b(href|src)="([^"]+)"/g,(_,k,v)=>k+'="'+convert(v)+'"')
 .replace(/(\]\()([^)\s]+)(?=[\s)])/g,(_,a,v)=>a+convert(v));
}
const assemblyRe=/<div>(?:<sub><sub><sup>){6}<div align="center">[\s\S]*?<\/div>(?:<\/sup><\/sub><\/sub>){6}<\/div>/;
function escape(v){return v.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');}
async function crop(masterPath,b,master,existing){
 const k=masterPath+'|'+[b.x,b.y,b.w,b.h].join('-');
 if(tiles.has(k))return tiles.get(k);
 const old=existing.find(sp=>sp.box.every((n,i)=>n===[b.x,b.y,b.w,b.h][i]));
 if(old){const v=old.abs;tiles.set(k,v);stats.reusedTiles++;return v;}
 const [x,y,w,h]=[b.x,b.y,b.w,b.h].map(v=>v*2),p=new PNG({width:w,height:h});
 for(let j=0;j<h;j++){const off=((y+j)*master.width+x)*4;master.data.copy(p.data,j*w*4,off,off+w*4);}
 const raw=PNG.sync.write(p,{colorType:6,inputColorType:6,inputHasAlpha:true,deflateLevel:9});
 const name=hash(raw)+'-'+[b.x,b.y,b.w,b.h].join('-')+'.png',dest=root+'/tiles/'+name;
 if(!masters.has(dest)){await write(dest,raw);masters.set(dest,true);stats.newTiles++;}
 tiles.set(k,dest);return dest;
}
for(const d of devices){
 const ds={id:d.id,before:0,after:0,states:0};stats.devices.push(ds);
 for(const s of states()){
  const src=pathFor(d,s),dst=target(d,s),md=await readFile(src,'utf8');
  let body=rewrite(md,src,dst);let before=0,after=0;
  if(s.open){
   const specs=await sliceSpecs(md,src,d,s),base=rowsFor(d,specs),best=select(d,base),rows=best.rows;
   before=specs.length;after=rows.flat().length;stats.openStates++;
   const masterPath=md.match(/<!-- DEX-RASTER-REFERENCE: ([^ ]+) -->/)?.[1];assert.ok(masterPath);
   const master=PNG.sync.read(await readFile(masterPath));
   assert.equal(master.width,d.width*2);assert.equal(master.height,d.height*2);
   const originals=[...md.matchAll(/<a href="([^"]+)"[^>]*><img src="([^"]+)"[^>]*alt="([^"]+)"[^>]*>/g)].filter(m=>m[3].startsWith('Dex tile:'));
   assert.equal(originals.length,specs.length);
   const existing=specs.map((sp,i)=>({...sp,abs:relative(process.cwd(),resolve(dirname(src),sp.src)),alt:originals[i][3]}));
   const lines=[];
   for(const row of rows){
    const cells=[];
    for(const b of row){
     const owner=identity(b.z),sp=existing.find(x=>x.action&&(x.control===null?'screen:'+x.action:'hw:'+d.controls[x.control].id)===owner);
     const action=sp?.action||null;
     assert.ok(!b.z||action,'missing candidate action');
     const dest=target(d,action?transition(s,action):s),img=await crop(masterPath,b,master,existing);
     const alt=sp?.alt||'Dex tile: Decorative';
     cells.push('<a href="'+rel(dst,dest)+'"><img src="'+rel(dst,img)+'" width="'+(b.w/d.width*97).toFixed(7)+'%" align="bottom" alt="'+alt+'"></a>');
    }
    lines.push('<div align="center">'+cells.join('')+'</div>');
   }
   const assembly='<div>'+'<sub><sub><sup>'.repeat(6)+'<div align="center">'+lines.join('')+'</div>'+'</sup></sub></sub>'.repeat(6)+'</div>';
   assert.ok(assemblyRe.test(body));body=body.replace(assemblyRe,()=>assembly);
  }
  const nav='[Compare versions]('+rel(dst,root+'/README.md')+') · [Same state in original]('+rel(dst,src)+')';
  body=body.replace(/^# SM’S DEX\n/,'# SM’S DEX — optimized review\n\n'+nav+'\n\nExperimental candidate; '+(s.open?before+' → '+after+' pieces.':'closed device.')+' Browser acceptance remains pending.\n');
  await write(dst,body);pages.set(dst,true);stats.states++;ds.states++;stats.before+=before;stats.after+=after;ds.before+=before;ds.after+=after;
 }
 console.log('REVIEW DEVICE '+JSON.stringify(ds));
}
assert.equal(stats.states,3200);
const index=['# SM’S DEX — manual comparison','','Both versions use the same original artwork. All device controls navigate within GitHub. The optimized review version is experimental, not release-certified.','','| Device | Original | Optimized | Original pieces / optimized across all states |','| --- | --- | --- | --- |',...devices.map((d,i)=>'| '+d.generation+' · '+d.region+' | [Original]('+rel(root+'/README.md',pathFor(d,initial))+') | [Optimized]('+rel(root+'/README.md',target(d,initial))+') | '+stats.devices[i].before+' / '+stats.devices[i].after+' |'),'','## Quick Kanto comparisons','','| State | Original | Optimized |','| --- | --- | --- |',...[['Main menu',initial],['Profile list',{...initial,mode:'l'}],['Profile detail',{...initial,mode:'d'}],['Facts',{...initial,mode:'d',page:1}],['Achievements',{...initial,mode:'l',section:3}],['Powered off',{...initial,power:false}],['Closed',{...initial,open:false}]].map(([n,s])=>'| '+n+' | [Original]('+rel(root+'/README.md',pathFor(devices[0],s))+') | [Optimized]('+rel(root+'/README.md',target(devices[0],s))+') |'),'','Original README: [Profile](../README.md#sms-dex). The production README and original generated states were not modified.','','Total optimized review states: '+stats.states+'; open-state tiles: '+stats.before+' → '+stats.after+'.','','Review alignment: bottom. This is a comparison candidate only; known browser hitbox and pixel-quality findings are not waived.',''].join('\n');
await write(root+'/README.md',index);await write(root+'/report.json',JSON.stringify(stats,null,2)+'\n');
for(const [file] of pages){
 const md=await readFile(file,'utf8');
 for(const m of [...md.matchAll(/\b(?:href|src)="([^"]+)"/g),...md.matchAll(/\]\(([^)\s]+)(?=[\s)])/g)]){
  const v=m[1];assert.ok(!/^https?:/i.test(v),'external URL '+file+' '+v);
  if(v.startsWith('#'))continue;
  const dest=resolve(dirname(file),v.split('#')[0]);await access(dest);
  if(dest.endsWith('.md')&&dest.includes('/dex-play/pages/')){const line=md.split('\n').find(l=>l.includes('Same state in original'));assert.ok(line&&line.includes(']('+v+')'),'unexpected navigation to original state '+file+' '+v);}
  if(v.endsWith('#sms-dex'))assert.equal(dest,resolve('README.md'),'profile return must point to production README');
  if(dest.endsWith('.md')&&dest.includes('/dex-review/optimized/'))assert.ok(pages.has(relative(process.cwd(),dest).replaceAll('\\','/')),'missing review state');
 }
}
console.log('REVIEW '+JSON.stringify(stats));
