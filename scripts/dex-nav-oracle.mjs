import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sections} from './dex-content.mjs';
export const devices=JSON.parse(await readFile('dex-assets/manifest.json','utf8')).devices;
export const friendly=['About me','Projects','Work experience','Achievements','Developer Dex'];
export const counts=sections.map(s=>s.items.length);
export const initial={mode:'m',section:0,item:0,page:0,power:true,open:true};
export const key=s=>[s.mode,s.section,s.item,s.page,s.power?'on':'off',s.open?'open':'closed'].join('-');
export const pathFor=(d,s)=>'dex-play/pages/'+d.id+'/'+key(s)+'.md';
const mod=(n,k)=>(n+k)%k;
// Separate state oracle, not the production reducer or generator.
export function transition(s,a){
 if(a==='reset')return {...initial};
 if(a==='toggle')return {...s,open:!s.open};
 if(!s.open)return {...s};
 if(a==='power')return {...s,power:!s.power};
 if(!s.power)return {...s};
 if(a.startsWith('section-'))return {...s,mode:'l',section:Number(a.slice(8)),item:0,page:0};
 if(a.startsWith('row:'))return s.mode==='m'?{...s,mode:'l',section:Number(a.slice(4)),item:0,page:0}:s.mode==='l'?{...s,mode:'d',item:Number(a.slice(4)),page:0}:{...s};
 if(a==='menu')return {...s,mode:'m',item:0,page:0};
 if(a==='back')return s.mode==='d'?{...s,mode:'l',page:0}:{...s,mode:'m',item:0,page:0};
 if(a==='confirm')return {...s,mode:s.mode==='m'?'l':'d',page:0};
 if(a==='up'||a==='down'){
  const delta=a==='up'?-1:1;
  return s.mode==='m'?{...s,section:mod(s.section+delta,5),item:0}:{...s,item:mod(s.item+delta,counts[s.section])};
 }
 if(['left','right','page'].includes(a))return s.mode==='d'?{...s,page:1-s.page}:{...s,section:mod(s.section+(a==='left'?-1:1),5),item:0};
 throw Error('Unknown action '+a);
}
export function* states(){
 for(let section=0;section<counts.length;section++)
  for(const power of [true,false])for(const open of [true,false]){
   yield {...initial,section,power,open};
   for(let item=0;item<counts[section];item++){
    yield {...initial,section,item,power,open,mode:'l'};
    for(const page of [0,1])yield {...initial,section,item,page,power,open,mode:'d'};
   }
  }
}
const cache=new Map();
async function viewbox(file){
 if(!cache.has(file)){
  const name=file.split(/[\\/]/).at(-1);
  const match=name.match(/^([a-f0-9]{24})-(\d+)-(\d+)-(\d+)-(\d+)\.png$/);
  assert.ok(match,'expected a lossless master PNG crop '+file);
  const png=await readFile(file);
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a','invalid PNG '+file);
  assert.equal(createHash('sha256').update(png).digest('hex').slice(0,24),match[1],'crop content hash mismatch '+file);
  const v=match.slice(2).map(Number);
  assert.equal(png.readUInt32BE(16),v[2]*2,'crop intrinsic width '+file);
  assert.equal(png.readUInt32BE(20),v[3]*2,'crop intrinsic height '+file);
  cache.set(file,v);
 }
 return cache.get(file);
}
const inside=(x,y,b)=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h;
export async function sliceSpecs(markdown,file,d,s){
 const table=markdown.match(/<div>(?:<sub><sub><sup>){6}<div align="center">([\s\S]*?)<\/div>(?:<\/sup><\/sub><\/sub>){6}<\/div>/)?.[1];
 if(!table){assert.ok(!s.open,'missing primary interactive artwork '+file);return [];}
 assert.ok(s.open,'closed device must use unlock artwork');
 const matches=[...table.matchAll(/<a href="([^"]+)"[^>]*><img src="([^"]+)"[^>]*alt="([^"]+)"[^>]*>/g)];
 const main=d.screens.find(b=>b.role==='main'),unit=main.h/7;
 const zones=[];
 const rowAction=i=>{if(i===0)return 'menu';if(i===6)return null;if(s.mode==='m')return 'row:'+(i-1);if(s.mode==='l'){const first=Math.max(0,Math.min(s.item-2,counts[s.section]-5)),n=first+i-1;return n<counts[s.section]?'row:'+n:null;}return null;};
 for(let i=0;i<6;i++)zones.push({x:main.x,y:main.y+unit*i,w:main.w,h:unit,action:s.power?rowAction(i):null,control:null});
 for(let i=0;i<2;i++)zones.push({x:main.x+main.w*i/2,y:main.y+6*unit,w:main.w/2,h:unit,action:s.power?(i===0?'back':s.mode==='d'?'right':'menu'):null,control:null});
 for(const [i,c] of d.controls.entries())zones.push({...c,action:s.power||c.action==='power'?c.action:null,control:i});
 const intersects=(a,b)=>a[0]<b.x+b.w&&a[0]+a[2]>b.x&&a[1]<b.y+b.h&&a[1]+a[3]>b.y;
 const result=[];
 for(const [index,m] of matches.entries()){
  const box=await viewbox(resolve(dirname(file),m[2]));
  assert.ok(box.every(Number.isInteger)&&box[2]>=24&&box[3]>=23,'fractional or thin crop '+file);
  let action=null,control=null;
  const hardware=m[3].match(/^Dex tile: Hardware ([^ ]+) /),screen=m[3].match(/^Dex tile: Screen ([^ ]+) /);
  if(hardware){
   control=d.controls.findIndex(c=>c.id===hardware[1]);
   assert.ok(control>=0,'unknown hardware '+hardware[1]);
   const zone=zones.find(z=>z.control===control);
   assert.ok(zone.action&&intersects(box,zone),'hardware not within physical region '+file+' '+hardware[1]);action=zone.action;
  }else if(screen){
   action=screen[1];
   assert.ok(zones.some(z=>z.control===null&&z.action===action&&intersects(box,z)),'screen action outside physical region '+file+' '+action);
  }else assert.equal(m[3],'Dex tile: Decorative','unknown tile markup '+file);
  result.push({index,action,control,src:m[2],target:m[1],box});
 }
 assert.ok(result.length>0,'slice artwork has zero anchors '+file);
 for(const z of zones){
  for(const fx of [.1,.5,.9])for(const fy of [.1,.5,.9]){
   const x=z.x+z.w*fx,y=z.y+z.h*fy;
   const hit=result.find(({box:b})=>x>=b[0]&&x<b[0]+b[2]&&y>=b[1]&&y<b[1]+b[3]);
   assert.ok(hit,'uncovered control point '+file);
   assert.equal(hit.action,z.action,'wrong action at physical point '+file+' '+x+','+y);
   if(z.action&&z.control!==null)assert.equal(hit.control,z.control,'wrong hardware identity '+file);
  }
 }
 return result;
}
export function expectedLinks(d,s,root=false,slices=[]){
 const out=[];
 const add=a=>out.push(pathFor(d,transition(s,a)));
 for(const g of devices)if(g.id!==d.id)out.push(pathFor(g,s));
 const menu=s.open&&s.power&&s.mode==='m';
 const rows=()=>{for(let i=0;i<5;i++)add('row:'+i);};
 if(root&&menu)rows();
 if(s.open){for(const sp of slices)out.push(pathFor(d,sp.action?transition(s,sp.action):s));}else add('toggle');
 if(!s.open)add('toggle');else if(!s.power)add('power');
 if(menu&&!root)rows();
 if(s.open&&s.power&&s.mode==='l')for(let i=0;i<counts[s.section];i++)add('row:'+i);
 if(s.open&&s.power){
  if(s.mode==='d'){add('right');add('back');}
  if(s.mode==='l')add('back');
  if(s.mode!=='m')add('menu');
  if(s.mode!=='d')for(const a of ['up','down','confirm','reset'])add(a);
 }
 if(!root){
  add('toggle');
  if(s.open)add('power');
  if(!s.open||!s.power||s.mode==='d')add('reset');
  out.push('README.md#sms-dex');
 }else{add('toggle');add('power');}
 for(const c of d.controls)if(s.open&&(s.power||c.action==='power'))add(c.action);
 if(s.open&&s.power)for(const a of ['up','down','left','right','confirm','back','menu'])add(a);
 return out;
}
