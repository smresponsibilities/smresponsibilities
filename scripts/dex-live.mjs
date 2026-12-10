import {readFile,writeFile} from 'node:fs/promises';
import {step,renderNative,renderScreen} from './dex-live-engine.mjs';
const read=p=>readFile(p,'utf8');
const state=JSON.parse(await read('dex-assets/live-state.json')),manifest=JSON.parse(await read('dex-assets/manifest.json'));
const apply=process.argv.includes('--apply'),check=process.argv.includes('--check');
const next=apply?step(state,process.env.DEX_ISSUE_TITLE||'',manifest):state;
if(!next){console.log('Ignored invalid or stale control');process.exit(2);}
const d=manifest.devices.find(x=>x.id===next.device);
const image=renderScreen(await read('dex-assets/'+d.open),d,next);
const old=await read('README.md'),pattern=/<!-- DEX-LIVE:START -->[\s\S]*?<!-- DEX-LIVE:END -->/;
if(!pattern.test(old))throw Error('Missing live markers');
const updated=old.replace(pattern,()=>renderNative(next,manifest));
if(check){if(old!==updated||await read('dex-assets/live-device.svg')!==image)throw Error('Live output stale');}
else{await writeFile('README.md',updated);await writeFile('dex-assets/live-device.svg',image);await writeFile('dex-assets/live-state.json',JSON.stringify(next,null,2)+'\n');}
