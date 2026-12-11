import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {devices,states,pathFor} from './dex-nav-oracle.mjs';
import {formatDexSpacing} from './dex-spacing.mjs';
function approvedEdits(body){
 return body.replace(/^(Selected \d+ of \d+\.)[ \t]*(?:\n)?Previous \/ Next moves the five-row viewport; every entry is linked below\.$/gm,'$1')
 .replace(/^.+ Tap the artwork or \[[^\]]+\]\([^ \n]+ "[^"\n]+"\) to resume\.$/gm,line=>line.startsWith('This design has no closing lid;')?'Tap the device to return to the front.':'Tap the device to reopen.')
 .replace(/^\[Back to menu\]\([^ \n]+ "[^"\n]+"\) · (?=\[Main menu\])/gm,'')
 .replace(/^Use the guide below to locate mapped hardware\.$/gm,'Find the buttons.')
 .replace(/ GitHub switches between static artwork endpoints; it does not animate the transition\. Use the [^\n]+? link\./g,' GitHub switches between static views, without animation.')
 .replace(/^Mapped controls and text links open the corresponding GitHub state page\. Decorative areas do not change the selection\.\n\n/gm,'');
}
const base=process.argv[2];
assert.match(base||'',/^[a-f0-9]{40}$/,'provide the pre-spacing commit');
const paths=['README.md',...devices.flatMap(d=>[...states()].map(s=>pathFor(d,s)))];
const oldPreview="<p align=\"center\"><picture><source media=\"(prefers-reduced-motion: reduce)\" srcset=\"dex-preview.png\"><img src=\"dex-preview.svg\" width=\"480\" alt=\"Original animated Pokédex preview — nine generations\"></picture></p>",newPreview="<p align=\"center\"><a href=\"https://shivammahajan.com/generation-device/\"><picture><source media=\"(prefers-reduced-motion: reduce)\" srcset=\"dex-preview.png\"><img src=\"dex-preview.svg\" width=\"480\" alt=\"Original animated Pokédex preview — nine generations\"></picture></a></p>\n\n<p align=\"center\"><a href=\"https://shivammahajan.com/generation-device/\"><strong>Play the live demo</strong></a></p>";
for(const path of paths){
 const before=execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:4*1024*1024});
 const after=await readFile(path,'utf8');
 const expected=path==='README.md'?before.replace(/<!-- DEX-GALLERY:START -->[\s\S]*?<!-- DEX-GALLERY:END -->/,body=>formatDexSpacing(approvedEdits(body))).replace(oldPreview,newPreview):formatDexSpacing(approvedEdits(before));
 assert.equal(after,expected,path+' unapproved content change');
 assert.equal(formatDexSpacing(after),after,path+' spacing not applied');
}
console.log(JSON.stringify({pages:paths.length,scope:'approved changes 2,3,5,6,7 plus demo link; no other text changes'}));
