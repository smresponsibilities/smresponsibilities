import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {sections,initial,reduce} from './dex-content.mjs';
import {devices,states,transition,key,counts} from './dex-nav-oracle.mjs';
const report=JSON.parse(await readFile('.scratch/dex-expanded/crosswalk.json','utf8'));
const roster=JSON.parse(await readFile(resolve(process.argv[2],'src/data/roster.json'),'utf8'));
assert.equal(sections[4].items.length,roster.length+2);
for(let i=0;i<roster.length;i++){
 const x=roster[i],item=sections[4].items[i+1];
 assert.equal(item.copy,x.entry);
 for(const field of ['GitHub: @'+x.github,'Name: '+x.name,'Species: '+x.species,'Types: '+x.types.join(' / '),'Status: '+x.status,'Company: '+(x.company??'Not provided'),'Trivia: '+(x.fact??'Not provided'),'Shiny: '+(x.shiny?'Yes':'No'),'Approved issue: #'+x.issue,'Portfolio roster number: '+x.dexNo])assert.ok(item.facts.includes(field),'missing source field '+x.github+' '+field);
}
assert.equal(sections[4].items.at(-1).facts.length,roster.length+1);
assert.equal(sections.reduce((n,s)=>n+s.items.length,0),report.entryCount);
const stateList=[...states()],known=new Set(stateList.map(key));
assert.equal(known.size,report.statesPerDevice);
let checks=0;
for(let section=0;section<counts.length;section++){
 const menu={mode:'m',section,item:0,page:0,power:true,open:true};
 let s=transition(menu,'row:'+section),seen=new Set();
 for(let i=0;i<counts[section];i++){
  seen.add(s.item);
  const start=Math.max(0,Math.min(s.item-2,counts[section]-5));
  assert.ok(s.item>=start&&s.item<start+5,'selected item hidden');
  const detail=transition(s,'row:'+s.item),facts=transition(detail,'right');
  assert.equal(detail.item,s.item);assert.equal(facts.page,1);assert.equal(transition(facts,'right').page,0);
  assert.equal(transition(facts,'back').item,s.item);
  assert.ok(known.has(key(detail))&&known.has(key(facts)));
  const prod={section:s.section,item:s.item,mode:'list',page:0,power:true};
  assert.equal(reduce(prod,'down').item,transition(s,'down').item);
  assert.equal(reduce(prod,'up').item,transition(s,'up').item);
  s=transition(s,'down');checks++;
 }
 assert.equal(seen.size,counts[section]);assert.equal(s.item,0);
}
for(const s of stateList)for(const action of ['toggle','reset','power','menu','back','confirm','up','down','left','right','page',...counts.map((_,i)=>'section-'+i)]){
 const t=transition(s,action);assert.ok(known.has(key(t)),'missing transition '+key(s)+' '+action);checks++;
}
console.log(JSON.stringify({entries:report.entryCount,devices:devices.length,states:stateList.length*devices.length,checks,sourceFields:'exact',nativeBrowserCertification:false}));
