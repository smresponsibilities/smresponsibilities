import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const paths=['src/data/roster.json','src/data/me.json','src/data/dsa-stats.json','src/pages/projects/index.astro'];
const source=process.argv[2];
assert.ok(source,'portfolio checkout required');
let raw;
try{raw=await readFile('.github/dex-sync/portfolio.json','utf8');}
catch(e){if(e.code!=='ENOENT')throw e;console.log('No portfolio notification yet; existing manual/engineering build uses approved main.');process.exit(0);}
const signal=JSON.parse(raw);
assert.equal(signal.schema,1);
assert.equal(signal.repository,'smresponsibilities/smresponsibilities.github.io');
assert.equal(signal.ref,'refs/heads/main');
assert.match(signal.sourceCommit,/^[a-f0-9]{40}$/);
const git=(...args)=>execFileSync('git',['-C',source,...args]);
git('merge-base','--is-ancestor',signal.sourceCommit,'HEAD');
const files=Object.fromEntries(paths.map(p=>[p,git('show',signal.sourceCommit+':'+p)]));
const hashes=Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(files[p]).digest('hex')]));
assert.deepEqual(signal.hashes,hashes,'notification source file hash mismatch');
const roster=JSON.parse(files[paths[0]].toString('utf8'));
assert.deepEqual(signal.roster,roster,'notification roster differs from approved main history');
assert.equal(signal.rosterCount,roster.length);
const fingerprint=createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
assert.equal(signal.fingerprint,fingerprint);
console.log(JSON.stringify({notificationCommit:signal.sourceCommit,rosterCount:roster.length,fingerprint,buildSource:git('rev-parse','HEAD').toString().trim()}));
