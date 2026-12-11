import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {devices,initial,pathFor} from './dex-nav-oracle.mjs';
const output='.scratch/dex-guide/screenshots';await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true});
const receipts=[];
try{
 for(const width of [390,960]){
  const page=await browser.newPage({viewport:{width,height:1100},deviceScaleFactor:width===390?2:1});
  for(const d of devices){
   const path=pathFor(d,initial),body=await readFile(path,'utf8');
   const detail=body.match(/<details>\s*<summary><strong>Button guide<\/strong><\/summary>([\s\S]*?)<\/details>/)?.[1];
   const guide=detail?.match(/<img src="([^"]+)"[^>]*alt="Button guide diagram of /)?.[1];
   assert.ok(guide,'missing actual generated guide '+d.id);
   const svg=await readFile(resolve(dirname(path),guide),'utf8');
   // Render actual generated diagram in an isolated browser, not a live GitHub page.
   await page.setContent('<html><body style="margin:12px;background:white"><img style="display:block;width:100%;height:auto" src="data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+'"></body></html>');
   const img=page.locator('img');await img.evaluate(i=>i.decode());
   const dim=await img.evaluate(i=>({width:i.naturalWidth,height:i.naturalHeight,clientWidth:i.clientWidth,clientHeight:i.clientHeight}));
   assert.equal(dim.width,d.width);assert.equal(dim.height,d.height);assert.ok(dim.clientWidth<=width);
   const file=output+'/'+d.id+'-'+width+'.png';await img.screenshot({path:file,animations:'disabled'});
   receipts.push({device:d.id,viewport:width,file,dim,scope:'local Chromium actual generated SVG'});
  }
  await page.close();
 }
}finally{await browser.close();}
assert.equal(receipts.length,devices.length*2);await writeFile(output+'/receipts.json',JSON.stringify(receipts,null,2));
console.log(JSON.stringify({screenshots:receipts.length,liveGitHub:false}));
