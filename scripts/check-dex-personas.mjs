import { chromium, firefox, webkit } from 'playwright';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import MarkdownIt from 'markdown-it';
import assert from 'node:assert/strict';
const engineName=process.env.DEX_ENGINE||'chromium';
const engine={chromium,firefox,webkit}[engineName];
assert.ok(engine,'unknown browser');
const baseline='720130b94560d07c4b6acc3963aca2d02ce1e552';
const candidate=process.env.DEX_REF;
assert.ok(candidate,'immutable candidate ref required');
// Run deterministic browser regression against exact Git snapshots by default.
 // Live mode is separate: GitHub can reject concurrent anonymous requests.
const mode=process.env.DEX_PERSONA_MODE||'local';
assert.ok(['local','live'].includes(mode),'invalid persona rendering mode');
assert.match(candidate,/^[a-f0-9]{40}$/,'candidate must be a commit SHA');
const repo=mode==='live'?'https://github.com/smresponsibilities/smresponsibilities/blob/':'https://dex.test/blob/';
const md=new MarkdownIt({html:true,linkify:true});
md.renderer.rules.heading_open=(tokens,i,options,env,self)=>{
 const slug=tokens[i+1].content.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s/g,'-');
 tokens[i].attrSet('id',slug);
 return self.renderToken(tokens,i,options);
};
const css=mode==='local'?await readFile('node_modules/github-markdown-css/github-markdown.css','utf8'):'';
const cache=new Map();
const allowedRefs=new Set([baseline,candidate]);
function snapshot(ref,path){
 const key=ref+':'+path;
 if(!cache.has(key))cache.set(key,execFileSync('git',['show',key],{maxBuffer:32*1024*1024}));
 return cache.get(key);
}
if(mode==='local')for(const ref of allowedRefs)snapshot(ref,'README.md');
async function installFixture(context){
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());
  // No third-party requests, including profile-hit counters, in local tests.
  if(u.origin!=='https://dex.test')return route.abort('blockedbyclient');
  const match=u.pathname.match(/^\/blob\/([a-f0-9]{40})\/(.+)$/);
  const canonical=u.pathname.match(/^\/smresponsibilities\/smresponsibilities\/blob\/main\/(.+)$/);
  const rootAssets=u.pathname.match(/^\/(dex-[\w./-]+|(?:profile-assets|tech-assets)\/[\w.-]+)$/);
  const profile=u.pathname==='/smresponsibilities';
  if(!profile&&!canonical&&!rootAssets&&(!match||!allowedRefs.has(match[1])))return route.fulfill({status:404,body:'Invalid snapshot'});
  if(canonical||profile||rootAssets)return route.fulfill({status:404,body:'Branchless route forbidden in immutable snapshot tests'});
  const ref=match[1];
  const encoded=profile?'README.md':canonical?canonical[1]:rootAssets?rootAssets[1]:match[2];
  const path=decodeURIComponent(encoded);
  if(path.split('/').some(x=>x==='..'||x==='.')||! /^(README\.md|dex-[\w./-]+|(?:profile-assets|tech-assets)\/[\w.-]+)$/.test(path))return route.fulfill({status:404,body:'Invalid path'});
  let data;
  try{data=snapshot(ref,path);}catch{return route.fulfill({status:404,body:'Missing snapshot file'});}
  if(path.endsWith('.md')){
   const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'\nbody{margin:0} .markdown-body{box-sizing:border-box;max-width:960px;margin:0 auto;padding:32px} @media(max-width:600px){.markdown-body{padding:16px}} img{max-width:100%;height:auto} h1[id],h2[id],h3[id]{scroll-margin-top:16px}</style></head><body><article class="markdown-body">'+md.render(data.toString('utf8'))+'</article></body></html>';
   return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
  }
  const types={svg:'image/svg+xml',png:'image/png',gif:'image/gif',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg'};
  return route.fulfill({contentType:types[path.split('.').at(-1)]||'application/octet-stream',body:data});
 });
}
const out='.scratch/dex-personas/'+mode+'/'+engineName;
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
const surfaceSelector='table:has(img[title][alt]), img[alt*="complete device view"]';
const readme=page=>page.locator('article.markdown-body:visible').filter({has:page.locator(surfaceSelector)}).first();
const artOf=article=>article.locator('table:has(img[title][alt]) img, img[alt*="complete device view"]').first();
const deviceOf=article=>article.locator(surfaceSelector).first();
async function measure(el){return await el.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,inViewport:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}});}
try{
 for(const [version,ref] of [['before',baseline],['after',candidate]]){
  for(const [id,goal,width,budget] of personas){
   const context=await browser.newContext({viewport:{width,height:width<500?844:900},hasTouch:width<500,reducedMotion:id==='accessibility'?'reduce':'no-preference'});
   if(mode==='local')await installFixture(context);
   const page=await context.newPage();
   const record={version,ref,id,goal,width,budgetSeconds:budget,clicks:0,rendering:mode};
   const start=Date.now();
   try{
    const root=repo+ref+'/README.md';
    const response=await page.goto(root,{waitUntil:'domcontentloaded',timeout:60000});
    assert.ok(response?.ok(),'HTTP '+response?.status());
    const article=readme(page);
    await article.waitFor({timeout:30000});
    const image=artOf(article);
    await image.waitFor({state:'visible',timeout:30000});
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(el=>el.decode());
    assert.ok(await image.evaluate(el=>el.naturalWidth>0),'device art did not load');
    await page.evaluate(()=>window.scrollTo(0,0));
    record.readyMs=Date.now()-start;
    record.firstViewport=await page.locator('body').evaluate(()=>({height:innerHeight,width:innerWidth,scrollHeight:document.documentElement.scrollHeight}));
    record.device=await measure(deviceOf(article));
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
     // Stabilize visible artwork before measuring fragment navigation; delayed image
     // decoding above the target can otherwise move it after the browser scrolls.
     if(mode==='local'){
      await article.evaluate(async el=>{
       const images=[...el.querySelectorAll('img')].filter(img=>img.getClientRects().length&&new URL(img.currentSrc||img.src).origin===location.origin);
       await Promise.all(images.map(img=>img.decode()));
       await document.fonts.ready;
       await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      });
     }
     const beforeUrl=new URL(page.url());
     await shortcut.click();
     await page.waitForURL(u=>u.pathname===beforeUrl.pathname&&u.hash.endsWith('projects'));
     const projectHeading=article.getByRole('heading',{name:'Projects',exact:true,level:3});
     await projectHeading.waitFor({state:'visible'});
     if(mode==='local')assert.equal(await projectHeading.getAttribute('id'),'projects','local fragment must identify the Projects heading');
     try{
      await page.waitForFunction(()=>{
       const h=[...document.querySelectorAll('article.markdown-body h3')].find(e=>e.textContent.trim()==='Projects'&&e.getBoundingClientRect().height>0);
       if(!h)return false;
       const r=h.getBoundingClientRect();
       return r.bottom>0&&r.top<innerHeight;
      },null,{timeout:10000});
     }finally{
      record.shortcutDestination=await projectHeading.evaluate(h=>{const r=h.getBoundingClientRect();return {id:h.id,top:r.top,bottom:r.bottom,viewport:innerHeight,scrollY:window.scrollY,hash:location.hash};}).catch(()=>null);
     }
     record.projectShortcutVerified=true;
     await page.evaluate(()=>window.scrollTo(0,0));
     for(const name of ['↑ Previous','↓ Next','Open selected','Reset']){
      const button=article.getByRole('link',{name,exact:true}).first();
      assert.ok(await button.isVisible(),'missing visible quick action '+name);
      assert.ok(await button.getAttribute('title'),'missing action hint '+name);
     }
     assert.equal(record.generationInitiallyVisible,true,'generation menu must be visible initially');
     const rootTargets={'About me':'red/l-0-0-0-on-open.md','Projects':'red/l-1-0-0-on-open.md','Work experience':'red/l-2-0-0-on-open.md','Achievements':'red/l-3-0-0-on-open.md','Developer Dex':'red/l-4-0-0-on-open.md','↑ Previous':'red/m-4-0-0-on-open.md','↓ Next':'red/m-1-0-0-on-open.md','Open selected':'red/l-0-0-0-on-open.md','Reset':'red/m-0-0-0-on-open.md','II':'gold/m-0-0-0-on-open.md','III':'ruby/m-0-0-0-on-open.md','IV':'diamond/m-0-0-0-on-open.md','IV-r':'heartgold/m-0-0-0-on-open.md','V':'black/m-0-0-0-on-open.md','VI':'x/m-0-0-0-on-open.md','VII':'sun-moon/m-0-0-0-on-open.md','VIII':'sword-shield/m-0-0-0-on-open.md','IX':'scarlet-violet/m-0-0-0-on-open.md','Close / lock':'red/m-0-0-0-on-closed.md','Power off':'red/m-0-0-0-off-open.md','Dex':'red/l-4-0-0-on-open.md'};
     for(const [label,dest] of Object.entries(rootTargets)){
      const target=article.getByRole('link',{name:label,exact:true,includeHidden:true}).first();
      assert.equal(new URL(await target.getAttribute('href'),page.url()).pathname,new URL(repo+ref+'/dex-play/pages/'+dest).pathname,'incorrect button target '+label);
     }
     const profileTile=article.locator('table img[alt^="› PROFILE: Open this portfolio section"]').first();
     assert.equal(new URL(await profileTile.locator('..').getAttribute('href'),page.url()).pathname,new URL(repo+ref+'/dex-play/pages/red/l-0-0-0-on-open.md').pathname,'incorrect Profile screen tile');
     // Actually click every named root destination on desktop and mobile, including
     // controls inside the guide. Do not count inspecting href/title as navigation.
     if(mode==='local'&&['technical-recruiter','impatient-mobile'].includes(id)){
      record.rootClickProof=[];
      const probe=await context.newPage();
      const cases=[...Object.entries(rootTargets),['Profile screen tile','red/l-0-0-0-on-open.md'],['Ribbons screen tile','red/l-3-0-0-on-open.md']];
      try{
       for(const [label,dest] of cases){
        const res=await probe.goto(root,{waitUntil:'domcontentloaded'});
        assert.ok(res?.ok(),'profile fixture unavailable');
        const profileArticle=readme(probe);
        const control=label==='Profile screen tile'?profileArticle.locator('table img[alt^="› PROFILE: Open this portfolio section"]').first():label==='Ribbons screen tile'?profileArticle.locator('table img[alt^="RIBBONS: Open this portfolio section"]').first():profileArticle.getByRole('link',{name:label,exact:true}).first();
        if(['Close / lock','Power off','Dex'].includes(label))await profileArticle.getByText('Button guide',{exact:true}).first().click();
        await control.waitFor({state:'visible'});
        const expectedPath=new URL(repo+ref+'/dex-play/pages/'+dest).pathname;
        const href=await (label.endsWith('screen tile')?control.locator('..'):control).getAttribute('href');
        assert.equal(new URL(href,probe.url()).pathname,expectedPath);
        await control.click();
        await probe.waitForURL(u=>u.pathname===expectedPath,{timeout:15000});
        const state=readme(probe);
        await state.waitFor({timeout:15000});
        const art=artOf(state);
        await art.scrollIntoViewIfNeeded();
        await art.evaluate(el=>el.decode());
        assert.ok(await art.evaluate(el=>el.naturalWidth>0));
        assert.equal(new URL(probe.url()).pathname,expectedPath,'state redirected after loading');
        const expectedMd=snapshot(candidate,'dex-play/pages/'+dest).toString('utf8');
        const expectedArt=expectedMd.match(/<table width="100%"><tbody><tr><td align="center"><a [^>]+><img src="([^"]+)"/)?.[1]??expectedMd.match(/<p align="center"><a [^>]+><img src="([^"]+)"/)?.[1];
        assert.ok(expectedArt,'missing destination artwork in committed state');
        assert.equal(await art.getAttribute('src'),expectedArt,'wrong artwork after button click');
        record.rootClickProof.push({label,dest,finalUrl:probe.url(),art:expectedArt});
       }
      }finally{await probe.close();}
      assert.equal(record.rootClickProof.length,cases.length);
     }
     const dexHeading=article.getByRole('heading',{name:"SM'S DEX (Interactive)",exact:true});
     const headingBox=await measure(dexHeading);
     const switchBox=await measure(generation);
     assert.ok(switchBox.y>=headingBox.y&&switchBox.y<record.device.y,'device selector must precede artwork and follow heading');
     for(const label of ['II','III','IV','IV-r','V','VI','VII','VIII','IX']){
      const deviceLink=article.getByRole('link',{name:label,exact:true}).first();
      assert.ok(await deviceLink.isVisible(),'hidden generation '+label);
     }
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
      assert.ok(!/passionate about|cutting-edge|innovative solutions|seamlessly|tech enthusiast/i.test(body),'generic marketing copy');
      if(mode==='local'){
       assert.ok(await article.locator('img[alt^="Python, Java, Kotlin, Rust"]').count(),'requested tech stack icons missing');
       const hit=article.locator('img[alt="Profile hits"]');
       assert.equal(await hit.count(),1,'one accurately labeled hit counter required');
       assert.ok(!(await hit.getAttribute('src')).includes('extraCount'),'manual count offset must not return');
       assert.equal(await article.locator('h1 img[alt="Profile hits"]').count(),1,'hit counter must be inline with the name');
       const logos=article.locator('img[src^="profile-assets/"]');
       assert.equal(await logos.count(),5,'five verified project logos required');
       for(const logo of await logos.all()){
        await logo.evaluate(el=>el.decode());
        assert.ok(await logo.evaluate(el=>el.naturalWidth>0),'project logo must load');
       }
      }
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
    if(goal==='IX')assert.ok(await target.isVisible(),'generation IX must require no disclosure click');
    record.target=await measure(target);
    const href=await target.getAttribute('href');assert.ok(href);
    const expected=new URL(href,page.url());
    const expectedPrefix=repo+ref+'/dex-play/pages/';
    assert.ok(expected.href.startsWith(expectedPrefix),'non-GitHub state target '+expected.href);
    const stateByGoal={'About me':'red/l-0-0-0-on-open.md','Projects':'red/l-1-0-0-on-open.md','Work experience':'red/l-2-0-0-on-open.md','Achievements':'red/l-3-0-0-on-open.md','Developer Dex':'red/l-4-0-0-on-open.md','IX':'scarlet-violet/m-0-0-0-on-open.md'};
    assert.equal(expected.href,expectedPrefix+stateByGoal[goal],'incorrect semantic destination for '+goal);
    if(id==='accessibility'){await target.focus();await page.keyboard.press('Enter');}
    else await target.click();
    record.clicks++;
    await page.waitForURL(u=>u.pathname===expected.pathname,{timeout:30000});
    const next=readme(page);
    await next.waitFor({timeout:30000});
    assert.equal(new URL(page.url()).pathname,expected.pathname,'redirected away from intended state');
    if(goal!=='IX')assert.ok(await next.getByText(goal+' — choose an entry',{exact:true}).isVisible(),'wrong destination section '+goal);
    const nextImage=artOf(next);
    await nextImage.scrollIntoViewIfNeeded();
    await nextImage.evaluate(el=>el.decode());
    assert.ok(await nextImage.evaluate(el=>el.naturalWidth>0),'destination artwork did not load');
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
console.log('PASS: 22 fresh browser contexts in '+mode+' rendering mode; machine timings are not human usability timings');
