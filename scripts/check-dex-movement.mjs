import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {devices,states,key,transition,pathFor} from './dex-nav-oracle.mjs';
import {reduce} from './dex-content.mjs';
import {guidePoints,movement} from './dex-button-guide.mjs';
const longMode={m:'menu',l:'list',d:'detail'},shortMode={menu:'m',list:'l',detail:'d'};
let transitions=0,hardware=0;
for(const d of devices){
 const raw=await readFile('dex-assets/'+d.open,'utf8');
 const png=await readFile('dex-assets/closed/'+d.id+'.png');
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 const pts=guidePoints(d);assert.equal(pts.length,d.controls.length);
 assert.ok(pts.every((p,i)=>p.id===d.controls[i].id&&raw.includes('id="export-'+d.id+'-'+p.id+'"')));
 assert.equal(new Set(pts.map(p=>p.id)).size,pts.length);
 assert.ok(movement(d).note.length>0);
 if(!d.layers.some(l=>l.motion))assert.ok(movement(d).close==='Flip to rear');
 for(const s of states()){
  const toggle=transition(s,'toggle');assert.equal(toggle.open,!s.open);assert.equal(key(transition(toggle,'toggle')),key(s));
  assert.equal(toggle.item,s.item);assert.equal(toggle.section,s.section);assert.equal(toggle.page,s.page);assert.equal(toggle.power,s.power);transitions++;
  const actions=[...new Set([...d.controls.map(c=>c.action),'up','down','left','right','confirm','back','menu','power','page',...Array.from({length:5},(_,i)=>'section-'+i)])];
  for(const action of actions){
   const expected=transition(s,action);
   let actual=s;
   if(s.open){const q=reduce({...s,mode:longMode[s.mode]},action);actual={...q,mode:shortMode[q.mode],item:q.mode==='menu'?0:q.item,page:q.mode==='detail'?q.page:0};}
   assert.equal(key(actual),key(expected),d.id+' '+key(s)+' '+action);
   if(!s.open||(!s.power&&action!=='power'))assert.equal(key(expected),key(s));
   transitions++;
  }
 }
 hardware+=d.controls.length;
}
console.log(JSON.stringify({devices:devices.length,hardware,transitions,scope:'state and original artwork identity; GitHub endpoint movement, not animation'}));
