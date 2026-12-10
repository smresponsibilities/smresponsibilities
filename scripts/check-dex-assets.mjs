import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const read=p=>readFile(new URL('../'+p,import.meta.url));
const lock=JSON.parse(await read('dex-assets/source-lock.json'));
const manifest=JSON.parse(await read('dex-assets/manifest.json'));
const gitSha=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
assert.equal(gitSha(await read('dex-assets/manifest.json')),lock.manifest.sha);
assert.equal(manifest.devices.length,10);assert.equal(lock.assets.length,10);
const readme=(await read('README.md')).toString();
let count=0;
for(const d of manifest.devices){
  const item=lock.assets.find(a=>a.id===d.id);
  assert.ok(item);assert.equal(gitSha(await read(item.destination)),item.blob);
  assert.ok(readme.includes('src="'+item.destination+'"'));
  assert.equal(new Set(d.controls.map(c=>c.id)).size,d.controls.length);
  count+=d.controls.length;
}
assert.equal(count,47);
assert.ok(!readme.includes('/issues/new'));
assert.ok(!readme.includes('DEX-LIVE:'));
const gallery=readme.match(/<!-- DEX-GALLERY:START -->([\s\S]*?)<!-- DEX-GALLERY:END -->/)[1];
assert.equal((gallery.match(/<details(?: open)?>/g)||[]).length,(gallery.match(/<\/details>/g)||[]).length);
assert.equal((gallery.match(/<summary>/g)||[]).length,(gallery.match(/<\/summary>/g)||[]).length);
assert.equal((gallery.match(/<summary>PROFILE<\/summary>/g)||[]).length,10);
assert.equal((gallery.match(/<summary>PRODUCTIVITY CALLER<\/summary>/g)||[]).length,10);
assert.equal((gallery.match(/<summary>Facts<\/summary>/g)||[]).length,sectionsCount());
function sectionsCount(){return 10*25;}
console.log('PASS: original asset hashes, native entry controls, balanced disclosures, no issue links');
