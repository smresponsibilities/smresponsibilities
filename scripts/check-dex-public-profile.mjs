import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const root='https://github.com/smresponsibilities';
const prefix='/smresponsibilities/smresponsibilities/blob/main/dex-play/pages/';
const out='.scratch/dex-profile-live';
await mkdir(out,{recursive:true});
const results=[];
for(const [name,engine,width] of [['chromium',chromium,1280],['webkit',webkit,390]]){
 const browser=await engine.launch();
 const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<500});
 const page=await context.newPage();
 try{
  for(const [label,target,section] of [
   ['Developer Dex','red/l-4-0-0-on-open.md','Developer Dex — choose an entry'],
   ['Projects','red/l-1-0-0-on-open.md','Projects — choose an entry'],
   ['IX','scarlet-violet/m-0-0-0-on-open.md','Main menu'],
   ['↑ Previous','red/m-4-0-0-on-open.md','Main menu'],
   ['Open selected','red/l-0-0-0-on-open.md','About me — choose an entry']]){
   const record={name,label,target};results.push(record);
   try{
    const response=await page.goto(root,{waitUntil:'domcontentloaded',timeout:60000});
    assert.ok(response?.ok(),'profile HTTP '+response?.status());
    const article=page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt*="complete device view"]')}).first();
    await article.waitFor({timeout:30000});
    const link=article.getByRole('link',{name:label,exact:true}).first();
    assert.equal(new URL(await link.getAttribute('href'),page.url()).pathname,prefix+target);
    await link.click();
    await page.waitForURL(u=>u.origin==='https://github.com'&&u.pathname===prefix+target,{timeout:30000});
    const state=page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt*="complete device view"]')}).first();
    await state.waitFor({timeout:30000});
    await state.getByText(section,{exact:section!=='Main menu'}).first().waitFor({state:'visible',timeout:30000});
    const image=state.locator('img[alt*="complete device view"]').first();
    await image.scrollIntoViewIfNeeded();await image.evaluate(el=>el.decode());
    assert.ok(await image.evaluate(el=>el.naturalWidth>0));
    assert.equal(new URL(page.url()).pathname,prefix+target);
    record.status='pass';
   }catch(e){record.status='fail';record.error=String(e);}
   finally{record.finalUrl=page.url();await page.screenshot({path:out+'/'+name+'-'+results.length+'.png'}).catch(()=>{});await writeFile(out+'/results.json',JSON.stringify(results,null,2));}
  }
 }finally{await browser.close();}
}
assert.equal(results.filter(r=>r.status!=='pass').length,0,JSON.stringify(results));
console.log('PASS: 10 actual public GitHub profile click-to-state checks');
