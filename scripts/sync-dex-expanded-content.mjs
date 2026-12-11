import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {sections as legacy} from './dex-content-baseline.mjs';
import assert from 'node:assert/strict';
const source=resolve(process.argv[2]||'.'),sha=process.argv[3];
assert.match(sha||'',/^[a-f0-9]{40}$/,'source commit required');
function parseCatalog(raw){
 const cards=[...raw.matchAll(/<ProjectCard\s+name=(?:\{"([^"]+)"\}|"([^"]+)")\s+stack="([^"]+)"\s+number="(\d+)"[^>]*>([\s\S]*?)<\/ProjectCard>/g)].map(m=>{
 const summary=m[5].match(/<p class="printed-summary" slot="summary">([^<]+)<\/p>/);
 if(!summary)throw Error("missing project summary "+(m[1]||m[2]));
 const repos=[...m[5].matchAll(/href="https:\/\/github\.com\/smresponsibilities\/([A-Za-z0-9_.-]+)"/g)].map(x=>x[1]);
 return {name:m[1]||m[2],stack:m[3],number:Number(m[4]),summary:summary[1],repository:repos[0]??null};
 });
 const catalog=[...raw.matchAll(/position:\s*(\d+),\s*name:\s*(['"])(.*?)\2,\s*url:/g)].map(m=>({number:Number(m[1]),name:m[3]}));
 if(!cards.length||cards.length!==catalog.length||cards.some((c,i)=>c.number!==catalog[i].number||c.name!==catalog[i].name))throw Error("project card/catalog mismatch");
 return cards;
}
function expand(legacy,roster,me,stats,cards,extras){
 const copy=JSON.parse(JSON.stringify(legacy)),[profile,moves,encounters,ribbons,dex]=copy;
 const check=(v,m)=>{if(!v)throw Error(m)};
 const safe=v=>{check(typeof v==="string"&&!/[\r\n<>]|https?:\/\/|\]\(|\b(?:javascript|data):/i.test(v),"unsupported public text; review required: "+String(v).slice(0,60));return v;};
 check(copy.length===5&&profile.items.length===2&&moves.items.length===4,"unexpected legacy shape");
 check(roster.length&&new Set(roster.map(x=>x.github.toLowerCase())).size===roster.length,"duplicate roster handle");
 check(roster.every((x,i)=>Number.isInteger(x.dexNo)&&x.dexNo===i+1&&x.github&&Array.isArray(x.types)&&x.types.length&&x.types.every(t=>typeof t==="string")&&["CAUGHT","UNCAUGHT","RELEASED"].includes(x.status.toUpperCase())&&typeof x.shiny==="boolean"&&Number.isInteger(x.issue)),"invalid approved roster shape");
 check(stats.totalSolved===stats.leetcode.solved+stats.codeforces.solved&&Number.isInteger(stats.streakDay)&&stats.updatedAt,"invalid statistics");
 const n=v=>Number(v).toLocaleString("en-US"),date=stats.updatedAt.slice(0,10);
 const identityFacts=[`GitHub: @${safe(me.github)}`,`Species: ${safe(me.species)}`,`Types: ${me.types.map(safe).join(" / ")}`,`Status: ${safe(me.status)}`,`Height: ${safe(me.height)}`,`Weight: ${safe(me.weight)}`,`Portfolio number: ${me.dexNo}`];
 profile.items[0].facts=identityFacts;
 profile.items[1].tag="PORTFOLIO STATISTICS";
 profile.items[1].copy=`${n(stats.streakDay)} coding days, ${n(stats.totalSolved)} DSA problems solved, and 5M+ events processed.`;
 profile.items[1].facts=[`Coding day: ${n(stats.streakDay)}`,`Total DSA: ${n(stats.totalSolved)}`,`LeetCode: ${n(stats.leetcode.solved)} (Easy ${n(stats.leetcode.easy)}, Medium ${n(stats.leetcode.medium)}, Hard ${n(stats.leetcode.hard)})`,`Codeforces: ${n(stats.codeforces.solved)}`,`DSA snapshot: ${date}`,"5M+ Kafka events processed","25,000+ lines shipped","425+ test suites"];
 const endurance=ribbons.items.find(x=>x.name==="ENDURANCE"),solver=ribbons.items.find(x=>x.name==="PROBLEM SOLVER");
 endurance.copy=`Co-founded a coding challenge that extended from 1,001 days to 2,002 days. The portfolio records day ${n(stats.streakDay)}.`;
 endurance.facts=["Co-founder","2,002 community days",`Coding day: ${n(stats.streakDay)}`,`Snapshot: ${date}`];
 solver.copy=`Solved ${n(stats.totalSolved)} algorithmic problems: ${n(stats.leetcode.solved)} on LeetCode and ${n(stats.codeforces.solved)} on Codeforces.`;
 solver.facts=[`Total: ${n(stats.totalSolved)}`,`LeetCode: ${n(stats.leetcode.solved)}`,`Codeforces: ${n(stats.codeforces.solved)}`,`Snapshot: ${date}`];
 const oldNames=new Set(moves.items.map(x=>x.name.toLowerCase()));
 const projectRows=[];
 for(const c of cards){
  safe(c.name);safe(c.stack);safe(c.summary);
  const known=moves.items.find(x=>x.name.toLowerCase()===c.name.toLowerCase());
  const fields=[`Portfolio project: ${c.name}`,`Stack: ${c.stack}`,`Portfolio description: ${c.summary}`,...(c.repository?[`Repository: smresponsibilities/${c.repository}`]:[])];
  if(known){known.facts=[...known.facts,...fields];projectRows.push({name:c.name,change:"existing; source description and stack added",...c});}
  else{moves.items.push({name:c.name.toUpperCase(),tag:c.stack,copy:c.summary,facts:fields});projectRows.push({name:c.name,change:"added",...c});}
 }
 for(const e of extras){
  check(!moves.items.some(x=>x.name.toLowerCase()===e.name.toLowerCase()),"duplicate extra project");
  moves.items.push({name:safe(e.name).toUpperCase(),tag:safe(e.stack),copy:safe(e.summary),facts:[`Repository: ${safe(e.repository)}`,...e.facts.map(safe)]});projectRows.push({...e,change:"added from repository"});
 }
 const owner={name:"001 · SHIVAM",tag:"OWNER ENTRY",copy:"Shivam Mahajan is the owner entry in SM’s Dex.",facts:identityFacts};
 const rows=roster.map(x=>{
 const no=String(x.dexNo+1).padStart(3,"0");
 return {name:`${no} · ${safe(x.name).toUpperCase()}`,tag:x.types.map(safe).join(" / ").toUpperCase(),copy:safe(x.entry),facts:[`GitHub: @${safe(x.github)}`,`Name: ${safe(x.name)}`,`Species: ${safe(x.species)}`,`Types: ${x.types.map(safe).join(" / ")}`,`Status: ${safe(x.status)}`,`Company: ${x.company===null?"Not provided":safe(x.company)}`,`Trivia: ${x.fact===null?"Not provided":safe(x.fact)}`,`Shiny: ${x.shiny?"Yes":"No"}`,`Approved issue: #${x.issue}`,`Portfolio roster number: ${x.dexNo}`]};
 });
 dex.items=[owner,...rows,{name:"PUBLIC ROSTER",tag:`${rows.length+1} REGISTERED DEVELOPERS`,copy:"The owner and every approved community entry are listed in this device. Use Previous and Next to scroll, or select a name from the full entry list.",facts:[owner.name,...rows.map(x=>x.name)]}];
 const total=copy.reduce((n,s)=>n+s.items.length,0);
 return {sections:copy,report:{entryCount:total,sectionCounts:copy.map(s=>({section:s.name,count:s.items.length})),statesPerDevice:4*(copy.length+3*total),communityCount:roster.length,roster:roster.map((x,i)=>({source:x,generated:rows[i],change:legacy[4].items.some(y=>y.name.endsWith(x.github.toUpperCase()))?"existing; full approved fields restored":"added"})),projects:projectRows,owner:me,stats}};
}
const extras=[
  {
    "name": "DIYPets",
    "stack": "Rust / Desktop / MCP",
    "summary": "Open-source animated desktop pets. Choose built-in animals, create custom sprites, or connect an optional MCP-compatible agent.",
    "repository": "smresponsibilities/diypets",
    "facts": [
      "Cross-platform desktop mascot engine",
      "Custom sprites and multi-pet mode",
      "Optional Claude Code / Cursor integration; no AI agent required"
    ],
    "readmeBlob": "6fd02d9ec3fedbdc8a425e0f1410ef95871e5861"
  },
  {
    "name": "OmniScrobbler",
    "stack": "Browser extension / Local-first",
    "summary": "Tracks opted-in video playback and reading progress locally and optionally syncs completed items to connected tracking services.",
    "repository": "smresponsibilities/omniscrobbler",
    "facts": [
      "Local history, search, correction, export and import",
      "Optional tracker synchronization",
      "No product telemetry; optional connected features use network operations"
    ],
    "readmeBlob": "e4badf018c5293850fed79447fed8fbc730ee552"
  }
];
const read=p=>readFile(resolve(source,p),'utf8');
const roster=JSON.parse(await read('src/data/roster.json')),me=JSON.parse(await read('src/data/me.json')),stats=JSON.parse(await read('src/data/dsa-stats.json')),cards=parseCatalog(await read('src/pages/projects/index.astro'));
const {sections,report}=expand(legacy,roster,me,stats,cards,extras);
report.sourceCommit=sha;
const original=await readFile('scripts/dex-content.mjs','utf8'),boundary=original.indexOf('export const initial');
assert.ok(boundary>0);
await mkdir('.scratch/dex-expanded',{recursive:true});
await writeFile('.scratch/dex-expanded/crosswalk.json',JSON.stringify(report,null,2)+'\n');
await writeFile('scripts/dex-content.mjs','// Generated from approved portfolio main; commit '+sha+'\nexport const sections = '+JSON.stringify(sections,null,2)+';\n'+original.slice(boundary));
console.log(JSON.stringify({source:sha,entries:report.entryCount,sections:report.sectionCounts,statesPerDevice:report.statesPerDevice,community:report.communityCount}));
