import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import assert from 'node:assert/strict';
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
  const svg=await readFile(file,'utf8');
  const v=svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/)?.[1]?.split(/\s+/).map(Number);
  assert.ok(v?.length===4&&v.every(Number.isFinite),'invalid slice '+file);
  cache.set(file,v);
 }
 return cache.get(file);
}
const inside=(x,y,b)=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h;
export async function sliceSpecs(markdown,file,d,s){
 const table=markdown.match(/<table width="100%"><tbody><tr><td align="center">([\s\S]*?)<\/td><\/tr><\/tbody><\/table>/)?.[1];
 if(!table){assert.ok(!s.open,'missing primary interactive artwork '+file);return [];}
 assert.ok(s.open,'closed device must use unlock artwork');
 const matches=[...table.matchAll(/<a href="([^"]+)"[^>]*><img src="([^"]+)"[^>]*>/g)];
 const main=d.screens.find(b=>b.role==='main');
 const result=[];
 for(const [index,m] of matches.entries()){
  const [x,y,w,h]=await viewbox(resolve(dirname(file),m[2]));
  const cx=x+w/2,cy=y+h/2;
  let action=null,control=null;
  if(inside(cx,cy,main)){
   if(s.power){
    const row=Math.min(6,Math.floor((cy-main.y)/(main.h/7)));
    if(row===0)action='menu';
    else if(row===6)action=cx<main.x+main.w/2?'back':s.mode==='d'?'right':'menu';
    else if(s.mode==='m')action='row:'+(row-1);
    else if(s.mode==='l'){
     const first=Math.max(0,Math.min(s.item-2,counts[s.section]-5)),i=first+row-1;
     if(i<counts[s.section])action='row:'+i;
    }
   }
  }else{
   const i=d.controls.findIndex(b=>inside(cx,cy,b)),c=d.controls[i];
   if(c&&(s.power||c.action==='power')){action=c.action;control=i;}
  }
  result.push({index,action,control,src:m[2],target:m[1],box:[x,y,w,h]});
 }
 assert.ok(matches.length>0,'slice table has zero anchors '+file);
 return result;
}
export function expectedLinks(d,s,root=false,slices=[]){
 const out=[];
 const add=a=>out.push(pathFor(d,transition(s,a)));
 for(const g of devices)if(g.id!==d.id)out.push(pathFor(g,s));
 const menu=s.open&&s.power&&s.mode==='m';
 const rows=()=>{for(let i=0;i<5;i++)add('row:'+i);};
 if(root&&menu)rows();
 if(!s.open)add('toggle');else if(!s.power)add('power');else out.push(pathFor(d,s));
 if(s.open&&s.power){
  add('menu');
  if(s.mode==='m')for(let i=0;i<5;i++)add('row:'+i);
  else if(s.mode==='l'){
   const first=Math.max(0,Math.min(s.item-2,counts[s.section]-5));
   for(let i=first;i<Math.min(first+5,counts[s.section]);i++)add('row:'+i);
  }
  add('back');add(s.mode==='d'?'right':'menu');
 }
 if(s.open)for(const c of d.controls)if(s.power||c.action==='power')add(c.action);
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
