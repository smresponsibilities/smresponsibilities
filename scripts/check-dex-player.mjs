import {chromium,firefox,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {devices,initial,key,transition,counts} from './dex-nav-oracle.mjs';
const root=resolve('.scratch/dex-player'),out='.scratch/dex-player-evidence';
await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{try{const f=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);assert.ok(f.startsWith(root+'/'));res.setHeader('Content-Type',extname(f)==='.svg'?'image/svg+xml':'text/html; charset=utf-8');res.end(await readFile(f))}catch{res.statusCode=404;res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const name=process.env.DEX_ENGINE||'chromium',mobile=process.env.DEX_VIEWPORT==='mobile';
const browser=await ({chromium,firefox,webkit}[name]).launch(),context=await browser.newContext({viewport:{width:mobile?390:1280,height:mobile?844:900},hasTouch:mobile,...(mobile&&name!=='firefox'?{isMobile:true}: {})}),page=await context.newPage();
const results=[];let d=devices[0],s={...initial};
const screen=a=>page.locator('#hotspots button[data-kind="screen"][data-action="'+a+'"]');
const control=label=>page.locator('#controls').getByRole('button',{name:label,exact:true});
const gen=dev=>page.locator('#generations').getByRole('button',{name:dev.generation,exact:true});
async function verify(expected,dev){
 await page.waitForFunction(({state,device})=>document.documentElement.dataset.state===state&&document.documentElement.dataset.device===device,{state:key(expected),device:dev.id});
 const box=await page.locator('#art').evaluate(async img=>{await img.decode();const r=img.getBoundingClientRect(),p=img.parentElement.getBoundingClientRect();return {w:r.width,h:r.height,pw:p.width,ph:p.height,ratio:img.naturalWidth/img.naturalHeight}});
 assert.ok(box.w>0&&box.h>0&&Math.abs(box.w/box.h-box.ratio)<.015,'distorted art');
 assert.ok(Math.abs(box.w-box.pw)<1&&Math.abs(box.h-box.ph)<1,'gaps around artwork');
 assert.equal(await page.locator('#device img').count(),1,'sliced image');
 return box;
}
async function click(loc,expected,label,dev=d,screenshot=false){
 const record={device:dev.id,start:key(s),expected:key(expected),label,status:'fail'};results.push(record);
 try{await loc.click();record.geometry=await verify(expected,dev);record.actual=await page.locator('html').getAttribute('data-state');record.status='pass';s=expected;d=dev;if(screenshot){record.screenshot=String(results.length)+'.png';await page.screenshot({path:out+'/'+record.screenshot})}}
 catch(e){record.error=String(e);record.screenshot='failure-'+results.length+'.png';await page.screenshot({path:out+'/'+record.screenshot}).catch(()=>{});throw e}
}
try{
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
 for(const dev of devices){
  await click(gen(dev),{...s},'switch generation',dev);
  for(let i=0;i<counts.length;i++){
   await click(control('Reset'),{...initial},'reset');
   await click(screen('row:'+i),transition(s,'row:'+i),'actual section '+i,dev,i===3);
   for(let j=0;j<counts[i];j++){
    if(j>0)await click(control('Next'),transition(s,'down'),'next entry');
    await click(screen('row:'+j),transition(s,'row:'+j),'actual nested entry '+i+'/'+j,dev,i===3&&j===0);
    await click(screen('right'),transition(s,'right'),'actual page');
    await click(screen('back'),transition(s,'back'),'actual back');
   }
  }
  for(const [i,c] of dev.controls.entries()){
   await click(control('Reset'),{...initial},'reset hardware');
   await click(page.locator('#hotspots button[data-kind="hardware"]').nth(i),transition(s,c.action),'hardware '+c.label);
  }
  await click(control('Reset'),{...initial},'reset');
  await click(control('Close / lock'),transition(s,'toggle'),'lock');
  await click(page.locator('#hotspots button[data-kind="closed"]'),transition(s,'toggle'),'unlock');
  await click(control('Power off'),transition(s,'power'),'power off');
  await click(control('Power on'),transition(s,'power'),'power on');
 }
}finally{await browser.close();await new Promise(r=>server.close(r));await writeFile(out+'/results.json',JSON.stringify(results,null,2))}
assert.ok(results.length>0);assert.equal(results.filter(r=>r.status!=='pass').length,0);console.log('PASS '+results.length+' actual player clicks');
