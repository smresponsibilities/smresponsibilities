import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {devices,states,pathFor} from './dex-nav-oracle.mjs';
import {formatDexSpacing} from './dex-spacing.mjs';
const base=process.argv[2];
assert.match(base||'',/^[a-f0-9]{40}$/,'provide the pre-spacing commit');
const norm=s=>s.replace(/\s+/g,' ').trim();
const paths=['README.md',...devices.flatMap(d=>[...states()].map(s=>pathFor(d,s)))];
for(const path of paths){
 const before=execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:4*1024*1024});
 const after=await readFile(path,'utf8');
 assert.equal(norm(after),norm(before),path+' non-whitespace content changed');
 assert.equal(formatDexSpacing(after),after,path+' spacing not applied');
 if(path!=='README.md')assert.equal(after,formatDexSpacing(before),path+' unexpected change');
}
console.log(JSON.stringify({pages:paths.length,contentRemoved:0,linksChanged:0,scope:'formatting only'}));
