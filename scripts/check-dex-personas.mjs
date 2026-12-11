import { chromium, firefox, webkit } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const engineName=process.env.DEX_ENGINE||'chromium';
const engine={chromium,firefox,webkit}[engineName];
assert.ok(engine,'unknown browser');
const baseline='720130b94560d07c4b6acc3963aca2d02ce1e552';
const candidate=process.env.DEX_REF;
assert.ok(candidate,'immutable candidate ref required');
const repo='https://github.com/smresponsibilities/smresponsibilities/blob/';
const out='.scratch/dex-personas/'+engineName;
await mkdir(out,{recursive:true});
const personas=[
 ['technical-recruiter','Projects',1024,15],
 ['hiring-manager','Work experience',1280,60],
 ['nontechnical-hr','About me',1024,15],
 ['senior-engineer','Projects',1280,60],
 ['pokemon-fan','IX',1024,60],
 ['casual-visitor','Projects',1024,30],
 ['impatient-mobile','Projects',390,10],
 ['accessibility','Projects',1024,60],
 ['new-github-user','About me',1024,30],
 ['collaborator','Developer Dex',1024,60],
 ['ai-skeptical-developer','Projects',1280,60]
];
const evidence=[];
const browser=await engine.launch();
const readme=page=>page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt*="complete device view"]')}).first();
async function measure(el){return await el.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,inViewport:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}});}
try{
 for(const [version,ref] of [['before',baseline],['after',candidate]]){
  for(const [id,goal,width,budget] of personas){
   const context=await browser.newContext({viewport:{width,height:width<500?844:900},hasTouch:width<500,reducedMotion:id==='accessibility'?'reduce':'no-preference'});
   const page=await context.newPage();
   const record={version,ref,id,goal,width,budgetSeconds:budget,clicks:0};
   const start=Date.now();
   try{
    const response=await page.goto(repo+ref+'/README.md',{waitUntil:'domcontentloaded',timeout:60000});
    assert.ok(response?.ok(),'HTTP '+response?.status());
    const article=readme(page);
    await article.waitFor({timeout:30000});
    const image=article.locator('img[alt*="complete device view"]').first();
    await image.waitFor({state:'visible',timeout:30000});
    record.readyMs=Date.now()-start;
    record.firstViewport=await page.locator('body').evaluate(()=>({height:innerHeight,width:innerWidth,scrollHeight:document.documentElement.scrollHeight}));
    record.device=await measure(image);
    record.professionalProjects=await (await page.waitForFunction(()=>{for(const h of document.querySelectorAll('article.markdown-body h3')){if(h.textContent.trim()!=='Projects')continue;const r=h.getBoundingClientRect();if(h.isConnected&&r.width>0&&r.height>0)return {x:r.x,y:r.y,width:r.width,height:r.height,inViewport:r.top>=0&&r.bottom<=innerHeight};}return false;},null,{timeout:30000})).jsonValue();
    const generation=article.getByRole('link',{name:'IX',exact:true}).first();
    const guide=article.getByText(version==='before'?'How to use this device — annotated controls':'Button guide',{exact:true}).first();
    record.generationInitiallyVisible=await generation.isVisible();
    record.guideInitiallyOpen=await guide.evaluate(e=>e.closest('details')?.open);
    assert.equal(record.guideInitiallyOpen,false);
    if(version==='after'){
     assert.ok(record.professionalProjects.y>record.device.y,'Pokédex must precede the full projects section');
     const shortcut=article.getByRole('link',{name:'See my projects',exact:true});
     record.shortcut=await measure(shortcut);
     assert.ok(record.shortcut.y<record.device.y,'project shortcut must precede the Pokédex');
     assert.ok((await shortcut.getAttribute('href')).endsWith('#projects'),'shortcut must target the same-page projects heading');
     const beforeUrl=new URL(page.url());
     await shortcut.click();
     await page.waitForURL(u=>u.pathname===beforeUrl.pathname&&u.hash.endsWith('projects'));
     await page.waitForFunction(()=>{const h=[...document.querySelectorAll('article.markdown-body h3')].find(e=>e.textContent.trim()==='Projects');if(!h)return false;const r=h.getBoundingClientRect();return r.top>=0&&r.top<innerHeight;});
     record.projectShortcutVerified=true;
     await page.evaluate(()=>window.scrollTo(0,0));
     for(const name of ['↑ Previous','↓ Next','Open selected','Reset']){
      const button=article.getByRole('link',{name,exact:true}).first();
      assert.ok(await button.isVisible(),'missing visible quick action '+name);
      assert.ok(await button.getAttribute('title'),'missing action hint '+name);
     }
     assert.equal(record.generationInitiallyVisible,false,'generation menu exposed initially');
     const gif=article.locator('img[alt="Original animated Pokédex preview — nine generations"]').first();
     assert.equal(await gif.evaluate(e=>e.closest('details')===null),true,'original motion must not be in a disclosure');
     assert.ok(await gif.isVisible(),'motion must be visible without interaction');
     await gif.scrollIntoViewIfNeeded();
     await page.waitForFunction(()=>[...document.querySelectorAll('article.markdown-body img[alt="Original animated Pokédex preview — nine generations"]')].some(e=>e.isConnected&&e.complete&&e.naturalWidth>0&&e.getBoundingClientRect().width>0),null,{timeout:30000});
     record.motion=await gif.evaluate(e=>({src:e.currentSrc,width:e.getBoundingClientRect().width,naturalWidth:e.naturalWidth}));
     assert.ok(record.motion.width<=481,'motion preview exceeds secondary visual size');
     if(id!=='accessibility')assert.ok(/dex-preview\.svg/.test(record.motion.src),'original animated SVG not displayed '+record.motion.src);
     if(id==='accessibility')assert.ok(/dex-preview\.png/.test(record.motion.src),'reduced-motion fallback missing '+record.motion.src);
     if(id==='ai-skeptical-developer'){
      const body=await article.innerText();
      assert.ok(body.includes('Each action opens another GitHub page.'),'navigation limitation missing');
      assert.ok(!/passionate about|cutting-edge|innovative solutions|seamlessly|tech enthusiast|skillicons/i.test(body),'generic marketing copy');
      for(const [name,slug] of [['Clickless','clickless'],['DIYPets','diypets'],['OmniScrobbler','omniscrobbler']]){
       const link=article.getByRole('link',{name,exact:true});
       assert.ok(await link.isVisible(),'missing source '+name);
       assert.equal(await link.getAttribute('href'),'https://github.com/smresponsibilities/'+slug);
      }
      record.sourceLinksVerified=true;
     }
     await page.evaluate(()=>window.scrollTo(0,0));
    }
    await page.screenshot({path:out+'/'+version+'-'+id+'-initial.png'});
    const target=article.getByRole('link',{name:goal,exact:true}).first();
    if(goal==='IX'&&!(await target.isVisible())){
     await article.getByText('Switch device (10 designs)',{exact:true}).click();record.clicks++;
    }
    record.target=await measure(target);
    const href=await target.getAttribute('href');assert.ok(href);
    const expected=new URL(href,page.url());
    assert.ok(expected.href.startsWith(repo+ref+'/dex-play/pages/'),'non-GitHub state target '+expected.href);
    if(id==='accessibility'){await target.focus();await page.keyboard.press('Enter');}
    else await target.click();
    record.clicks++;
    await page.waitForURL(u=>u.pathname===expected.pathname,{timeout:30000});
    const next=readme(page);
    await next.waitFor({timeout:30000});
    record.firstStateMs=Date.now()-start;
    record.finalUrl=page.url();
    await page.screenshot({path:out+'/'+version+'-'+id+'-result.png'});
    record.status='pass';
   }catch(error){record.status='fail';record.error=String(error);record.finalUrl=page.url();await page.screenshot({path:out+'/'+version+'-'+id+'-failure.png',fullPage:true}).catch(()=>{});}
   finally{evidence.push(record);await writeFile(out+'/results.json',JSON.stringify(evidence,null,2));await context.close();}
  }
 }
}finally{await browser.close();}
assert.equal(evidence.filter(x=>x.status!=='pass').length,0,JSON.stringify(evidence.filter(x=>x.status!=='pass')));
console.log('PASS: 22 fresh browser contexts; machine timings are not human usability timings');
