import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const replace=async(file,a,b)=>{let s=await readFile(file,'utf8');assert.ok(s.includes(a),'expected source fragment missing: '+file+' '+a);await writeFile(file,s.replace(a,b));};
// Run only in the isolated temporary build checkout; leave production files untouched.
await replace('scripts/build-dex-review.mjs','assert.equal(stats.states,3200);','assert.equal(stats.states,devices.length*[...states()].length);');
await replace('scripts/check-dex-review-graph.mjs','assert.equal(report.expected,3200);','assert.equal(report.expected,devices.length*[...states()].length);');
await replace('scripts/check-dex-review-graph.mjs','assert.equal(report.attempted,3200);','assert.equal(report.attempted,report.expected);');
await replace('scripts/check-dex-review-graph.mjs','assert.equal(report.passed,3200);','assert.equal(report.passed,report.expected);');
await replace('scripts/check-dex-section-optimizer.mjs',"if(mode==='all')assert.equal(report.states,3200);","if(mode==='all')assert.equal(report.states,devices.length*[...states()].length);");
await replace('scripts/build-dex-nav.mjs',"const title=s.mode==='menu'?'MAIN MENU':sec.name;","const title=s.mode==='menu'?'MAIN MENU':s.mode==='list'?sec.name+' '+(s.item+1)+'/'+sec.items.length:sec.name;");
await replace('scripts/build-dex-nav.mjs',"const entries=s.open&&s.power&&s.mode==='list'?sections[s.section].items.map((item,i)=>'- '+link(item.name,'row:'+i)).join('\\n'):'';","const entries=s.open&&s.power&&s.mode==='list'?sections[s.section].items.map((item,i)=>'- '+(i===s.item?'**Selected:** ':'')+link(item.name,'row:'+i)).join('\\n'):'';");
await replace('scripts/build-dex-nav.mjs',"friendly[s.section]+' — choose an entry**','',entries","friendly[s.section]+' — choose an entry**','', 'Selected '+(s.item+1)+' of '+sections[s.section].items.length+'. Previous / Next moves the five-row viewport; every entry is linked below.','',entries");
await replace('scripts/build-dex-nav.mjs',"s.page?reader.facts.map(v=>'- '+v).join('\\n'):reader.copy","s.page?reader.facts.map(v=>'- '+v).join('\\n'):reader.copy");
