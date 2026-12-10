import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fresh,step,renderNative,renderScreen,sections} from './dex-live-engine.mjs';
const m=JSON.parse(await readFile('dex-assets/manifest.json','utf8'));
test('all original devices and 47 hardware controls resolve',()=>{
 let count=0;
 for(const d of m.devices){const s=step(fresh(),'Dex: 0 gen:'+d.id,m);assert.equal(s.device,d.id);for(const c of d.controls){assert.ok(step(s,'Dex: 1 control:'+c.id,m));count++;}}
 assert.equal(count,47);
});
test('stateful row, back, power, lock, stale and invalid actions',()=>{
 let s=fresh();for(const cmd of ['row:1','row:0','action:right','action:back','action:power','action:power','toggle','toggle']){s=step(s,'Dex: '+s.revision+' '+cmd,m);assert.ok(s);}
 assert.equal(s.screen.mode,'list');assert.equal(s.revision,8);
 for(const t of ['Dex: 0 action:up','Dex: 8 action:constructor','Dex: 8 row:999','Dex: 8 gen:fake','Dex: 8 action:up;echo hi'])assert.equal(step(s,t,m),null);
 assert.equal(step(s,'Dex: 8 reset',m).device,'red');
});
test('all original artworks support screen overlays and native issue links',async()=>{
 for(const d of m.devices){const s=step(fresh(),'Dex: 0 gen:'+d.id,m);const svg=await readFile('dex-assets/'+d.open,'utf8');assert.ok(renderScreen(svg,d,s).includes('MAIN MENU'));assert.ok(renderNative(s,m).includes('/issues/new?title='));}
});
