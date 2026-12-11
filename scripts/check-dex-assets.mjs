import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const lock=JSON.parse(await readFile('dex-assets/source-lock.json','utf8'));
const manifest=JSON.parse(await readFile('dex-assets/manifest.json','utf8'));
const gitSha=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
assert.equal(gitSha(await readFile('dex-assets/manifest.json')),lock.manifest.sha);
assert.equal(manifest.devices.length,10);
assert.equal(lock.assets.length,10);
for(const item of lock.assets)assert.equal(gitSha(await readFile(item.destination)),item.blob);
assert.equal(manifest.devices.reduce((n,d)=>n+d.controls.length,0),47);
assert.ok(!(await readFile('README.md','utf8')).includes('/issues/new'));
console.log('PASS: original asset and manifest hashes; no issue controls');

// The original profile animation is a locked asset, not the generated capture GIF.
assert.equal(gitSha(await readFile('dex-preview.svg')), '78e87af3ec0970059a544ba3e6d25465442813d5');
assert.equal(gitSha(await readFile('dex-preview.png')), '880f9389cd420cc73c0cfa9a62baeded0b292ed9');
const profile=await readFile('README.md','utf8');
const motion=profile.match(/<!-- DEX-MOTION:START -->([\s\S]*?)<!-- DEX-MOTION:END -->/)?.[1];
assert.ok(motion && !/<details\b|dex-motion\.gif/i.test(motion) && /src="dex-preview\.svg"/.test(motion) && /prefers-reduced-motion: reduce/.test(motion) && /srcset="dex-preview\.png"/.test(motion),'original animation must be inline with reduced-motion fallback');
