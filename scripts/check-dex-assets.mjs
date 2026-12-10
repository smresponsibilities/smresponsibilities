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
  assert.ok(readme.includes('pokedexgen='+d.id+'&'));
  assert.equal(new Set(d.controls.map(c=>c.id)).size,d.controls.length);
  for(const c of d.controls){assert.ok(readme.includes('dexControl='+encodeURIComponent(c.id)));count++;}
}
assert.equal(count,47);
console.log('PASS: ten original asset hashes, manifest hash, 47 physical-control links');

const links=[...readme.matchAll(/\]\((https:\/\/shivammahajan\.com\/generation-device\/\?[^)]+)\)/g)].map(m=>new URL(m[1]));
for(const d of manifest.devices){
  const own=links.filter(u=>u.searchParams.get('pokedexgen')===d.id);
  for(const control of d.controls)assert.equal(own.filter(u=>u.searchParams.get('dexControl')===control.id).length,1);
  for(const section of ['PROFILE','MOVES','ENCOUNTERS','RIBBONS','DEX']){
    assert.ok(own.some(u=>u.searchParams.get('dexSection')===section&&!u.searchParams.has('dexItem')));
  }
  for(const page of [null,'1'])assert.equal(own.filter(u=>u.searchParams.get('dexItem')==='PRODUCTIVITY CALLER'&&u.searchParams.get('dexPage')===page).length,1);
  for(const u of own)assert.equal(u.searchParams.has('dexRemake'),d.generation==='IV-r');
}
console.log('PASS: per-device physical controls, direct section and featured links, remake routing');
