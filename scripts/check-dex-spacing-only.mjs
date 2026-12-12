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
function approvedRoundTwo(body,deviceId){
 const rear=['sun-moon','sword-shield','scarlet-violet'].includes(deviceId);
 return body.replace(/^Choose a section or use the controls below\. Each action opens another GitHub page\.$/gm,'Tap a section or device button. Each action opens another GitHub page.')
 .replace(/^\*\*Choose a generation:\*\*/gm,'**Switch device:**')
 .replace(/^The screen is off\. \[Power on\]\([^ \n]+ "[^"\n]+"\) to resume\.\n\n/gm,'')
 .replace(/^Find the buttons\.\n\n/gm,'')
 .replace(/^Open reference diagram \(not a live view\)\. Numbers mark physical buttons only\.$/gm,'Numbers identify physical buttons.')
 .replaceAll('The secondary display is decorative in this native GitHub version.','Secondary display is decorative.')
 .replaceAll('Show the main menu with the current section selected.','Open menu; keep selection.')
 .replaceAll('Power off the screen; preserve the current selection.','Power off; keep selection.')
 .replaceAll('Return to this section’s list with the current entry selected.','Back to list; keep selection.')
 .replaceAll('GitHub switches between static views, without animation.','Static views on GitHub.')
 .replaceAll('Use the numbered power control or the text link.','Use the power button or link.')
 .replaceAll('Inactive while locked; use the unlock link or closed artwork.',rear?'Flip to front first.':'Open the device first.')
 .replaceAll('Tap the device to return to the front.','Tap to flip back.');
}
const base=process.argv[2];
assert.match(base||'',/^[a-f0-9]{40}$/,'provide the pre-spacing commit');
const paths=['README.md',...devices.flatMap(d=>[...states()].map(s=>pathFor(d,s)))];
const oldPreview="<p align=\"center\"><picture><source media=\"(prefers-reduced-motion: reduce)\" srcset=\"dex-preview.png\"><img src=\"dex-preview.svg\" width=\"480\" alt=\"Original animated Pokédex preview — nine generations\"></picture></p>",newPreview="<p align=\"center\"><a href=\"https://shivammahajan.com/\"><picture><source media=\"(prefers-reduced-motion: reduce)\" srcset=\"dex-preview.png\"><img src=\"dex-preview.svg\" width=\"480\" alt=\"Original animated Pokédex preview — nine generations\"></picture></a></p>\n\n<p align=\"center\"><a href=\"https://shivammahajan.com/\"><strong>See my portfolio</strong></a></p>";
for(const path of paths){
 const before=execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:4*1024*1024});
 const after=await readFile(path,'utf8');
 const expected=path==='README.md'?before.replace(/<!-- DEX-GALLERY:START -->[\s\S]*?<!-- DEX-GALLERY:END -->/,body=>formatDexSpacing(approvedEdits(body))).replace(oldPreview,newPreview):formatDexSpacing(approvedEdits(before));
 const revised=path==='README.md'?expected.replace(/<!-- DEX-GALLERY:START -->[\s\S]*?<!-- DEX-GALLERY:END -->/,body=>approvedRoundTwo(body,'red')):approvedRoundTwo(expected,path.split('/')[2]);
 assert.equal(after,revised,path+' unapproved content change');
 assert.equal(formatDexSpacing(after),after,path+' spacing not applied');
}
console.log(JSON.stringify({pages:paths.length,scope:'approved changes 2,3,5,6,7 and B,C,D,I,L,O,R,T,V,W,Y,Z; homepage caption preserved; no other text changes'}));
