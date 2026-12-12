import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {devices,states,initial,pathFor,transition} from './dex-nav-oracle.mjs';
const labels={red:['Open side cover','Close side cover'],gold:['Unfold device','Fold device'],ruby:['Open side cover','Close side cover'],diamond:['Open top cover','Close top cover'],heartgold:['Open top cover','Close top cover'],black:['Extend screen tray','Retract screen tray'],x:['Separate display halves','Close display halves'],'sun-moon':['Flip to front','Flip to rear'],'sword-shield':['Flip to front','Flip to rear'],'scarlet-violet':['Flip to front','Flip to rear']};
let checked=0;
async function audit(d,s,file,body,root=false){
 const found=[...body.matchAll(/^\*\*Device controls:\*\* {2}\n(.+)$/gm)];
 assert.equal(found.length,1,file+' one visible movement control row');
 const match=found[0],expected=labels[d.id][s.open?1:0];
 const artIndex=s.open?body.indexOf('<!-- DEX-REFERENCE:'):body.indexOf('<p align="center">');
 assert.ok(artIndex>match.index,file+' movement controls must precede artwork');
 const links=[...match[1].matchAll(/\[([^\]]+)\]\(([^ ]+) "[^"]+"\)/g)];
 const want=[[expected,'toggle'],...(s.open?[[s.power?'Power off':'Power on','power']]:[]),...(!root&&(!s.open||!s.power||s.mode==='d')?[['Reset','reset']]:[])];
 assert.equal(links.length,want.length,file);
 for(let i=0;i<want.length;i++){
   assert.equal(links[i][1],want[i][0],file);
   const destination=resolve(dirname(file),links[i][2]);
   assert.equal(destination,resolve(pathFor(d,transition(s,want[i][1]))),file);
   await access(destination);
 }
 const t=transition(s,'toggle');
 assert.deepEqual({...t,open:s.open},s,file+' preserve selected state');
 assert.deepEqual(transition(t,'toggle'),s,file+' reversible movement');
 checked++;
}
for(const d of devices){
 assert.equal(Boolean(d.rear),!d.layers.some(l=>l.motion),d.id);
 for(const s of states()){const file=pathFor(d,s);await audit(d,s,file,await readFile(file,'utf8'));}
}
const root=(await readFile('README.md','utf8')).match(/<!-- DEX-GALLERY:START -->([\s\S]*?)<!-- DEX-GALLERY:END -->/)[1];
await audit(devices[0],initial,'README.md',root,true);
console.log(JSON.stringify({pages:checked,devices:devices.length,closureDevices:7,flipDevices:3}));
