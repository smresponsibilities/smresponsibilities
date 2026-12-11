import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {basename} from 'node:path';
import {devices,states,initial,key,pathFor,transition,counts} from './dex-nav-oracle.mjs';
import {sections} from './dex-content.mjs';
import assert from 'node:assert/strict';
const out='.scratch/dex-player';
await mkdir(out+'/art',{recursive:true});
const model={devices:[],sections,states:{}}, copied=new Set();
for(const d of devices){
 model.devices.push({id:d.id,generation:d.generation,region:d.region,games:d.games,width:d.width,height:d.height,controls:d.controls});
 model.states[d.id]={};
 for(const s of states()){
  const md=await readFile(pathFor(d,s),'utf8');
  const src=s.open?md.match(/<!-- DEX-REFERENCE: ([^ ]+) -->/)?.[1]:md.match(/<p align="center">(?:<a [^>]+>)?<img src="([^"]+)"/)?.[1];
  assert.ok(src,'missing intact art '+pathFor(d,s));
  const filename=basename(src);
  if(!copied.has(filename)){await copyFile('dex-play/art/'+filename,out+'/art/'+filename);copied.add(filename)}
  const zones=[],add=(box,action,label,kind)=>zones.push({x:box.x,y:box.y,w:box.w,h:box.h,action,label,kind,target:key(transition(s,action))});
  if(!s.open)add({x:0,y:0,w:d.width,h:d.height},'toggle','Open / unlock','closed');
  if(s.open&&s.power){
   const b=d.screens.find(x=>x.role==='main'),h=b.h/7;
   add({...b,h},'menu','Main menu','screen');
   for(let row=0;row<5;row++){
    const n=s.mode==='m'?row:Math.max(0,Math.min(s.item-2,counts[s.section]-5))+row;
    if(s.mode==='m'||s.mode==='l'&&n<counts[s.section])
     add({...b,y:b.y+(row+1)*h,h},'row:'+n,s.mode==='m'?sections[n].name:sections[s.section].items[n].name,'screen');
   }
   add({...b,y:b.y+6*h,w:b.w/2,h},'back','Back','screen');
   add({...b,x:b.x+b.w/2,y:b.y+6*h,w:b.w/2,h},s.mode==='d'?'right':'menu',s.mode==='d'?'Page':'Menu','screen');
  }
  if(s.open)for(const c of d.controls)if(s.power||c.action==='power')add(c,c.action,c.label,'hardware');
  const commands={};for(const a of ['reset','toggle','power','up','down','left','right','confirm','back','menu'])commands[a]=key(transition(s,a));
  if(s.open&&s.power&&s.mode!=='d')for(let i=0;i<(s.mode==='m'?5:counts[s.section]);i++)commands['row:'+i]=key(transition(s,'row:'+i));
  model.states[d.id][key(s)]={src:'art/'+filename,zones,commands};
 }
}
const template=await readFile('scripts/dex-player-template.html','utf8');
await writeFile(out+'/index.html',template.replace('/*MODEL*/',()=>JSON.stringify(model).replaceAll('<','\\u003c')));
console.log('Player generated: '+Object.values(model.states).reduce((n,x)=>n+Object.keys(x).length,0)+' states, '+copied.size+' intact artwork assets');
