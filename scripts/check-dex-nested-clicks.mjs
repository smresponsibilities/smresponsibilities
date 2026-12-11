import {chromium,firefox,webkit} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {sections} from './dex-content.mjs';
import {devices,friendly,initial,pathFor,key,transition,sliceSpecs} from './dex-nav-oracle.mjs';
const branch=process.env.DEX_BRANCH||'main',engineName=process.env.DEX_ENGINE||'chromium',mobile=process.env.DEX_VIEWPORT==='mobile';
const d=devices.find(x=>x.id===process.env.DEX_DEVICE);
assert.ok(d,'select DEX_DEVICE');
const repo='https://github.com/smresponsibilities/smresponsibilities', url=(dev,s)=>repo+'/blob/'+branch+'/'+pathFor(dev,s);
const engine={chromium,firefox,webkit}[engineName];
const browser=await engine.launch(),context=await browser.newContext({viewport:{width:mobile?390:1280,height:mobile?844:900},hasTouch:mobile,...(mobile&&engineName!=='firefox'?{isMobile:true,deviceScaleFactor:2}:{})});
const page=await context.newPage(),out='.scratch/dex-nested',results=[];
await mkdir(out,{recursive:true});
const surface='img[alt^="Dex tile:"], img[alt*="complete device view"]';
const article=()=>page.locator('article.markdown-body:visible').filter({has:page.locator(surface)}).first();
const tile=spec=>article().locator('div > sub > div img[alt^="Dex tile:"]').nth(spec.index);
const text=label=>article().getByRole('link',{name:label,exact:true}).first();
const normalize=u=>decodeURI(new URL(u).pathname)+new URL(u).hash;
const cache=new Map();
async function specs(dev,s,file=pathFor(dev,s)){
 if(!cache.has(file))cache.set(file,await sliceSpecs(await readFile(file,'utf8'),file,dev,s));
 return cache.get(file);
}
async function visit(start){
 const r=await page.goto(start,{waitUntil:'domcontentloaded',timeout:60000});
 assert.ok(r&&(r.ok()||r.status()===304),'start HTTP '+r?.status());
 await article().waitFor({timeout:30000});
}
async function verify(dev,s){
 // Independent semantic check. A URL alone is insufficient, especially when Turbo is still rendering.
 const marker=!s.open?'This device is closed.':!s.power?'The screen is off.':s.mode==='m'?dev.region+' · '+dev.games+' · Main menu':s.mode==='l'?friendly[s.section]+' — choose an entry':s.page?sections[s.section].items[s.item].facts[0]:sections[s.section].items[s.item].copy;
 const result=await (await page.waitForFunction(async ({marker,open,device})=>{
  for(const a of document.querySelectorAll('article.markdown-body')){
   if(!a.innerText.includes(marker)||!a.innerText.includes(device))continue;
   const images=open?[...a.querySelectorAll('div > sub > div img[alt^="Dex tile:"]')]:[...a.querySelectorAll('img[alt*="complete device view"]')];
   if(!images.length||images.some(i=>!i.isConnected||!i.getBoundingClientRect().width))continue;
   const first=images.find(i=>i.title)||images[0];
   first.scrollIntoView({block:'center',inline:'nearest'});
   try{await first.decode();}catch{continue;}
   if(!first.isConnected||!first.naturalWidth)continue;
   return {marker,tiles:images.length,art:first.getAttribute('src'),excerpt:a.innerText.slice(0,500)};
  }
  return false;
 },{marker,open:s.open,device:dev.region+' · '+dev.games},{timeout:30000})).jsonValue();
 return {...result,key:key(s),device:dev.id};
}
async function execute(start,label,locator,expected,check){
 const record={startURL:start,label,expectedURL:expected,engine:engineName,mobile,device:d.id,status:'fail'};
 results.push(record);
 const responses=[];
 const listen=r=>{if(new URL(r.url()).origin==='https://github.com')responses.push({url:r.url(),status:r.status()});};
 try{
  await visit(start);page.on('response',listen);
  const loc=await locator();
  await loc.waitFor({state:'visible',timeout:15000});
  await loc.scrollIntoViewIfNeeded();
  // Click the actual image center, and ensure a different link/overlay does not receive the pointer.
  record.targetBox=await loc.boundingBox();
  assert.ok(record.targetBox?.width>0&&record.targetBox?.height>0,'zero-size control');
  if(mobile)await loc.tap({timeout:15000});else await loc.click({timeout:15000});
  await page.waitForURL(u=>normalize(u.href)===normalize(expected),{timeout:30000});
  record.renderedState=await check();
  assert.equal(normalize(page.url()),normalize(expected));
  record.status='pass';
 }catch(e){record.error=String(e);}
 finally{
  page.off('response',listen);
  record.actualURL=page.url();
  const relevant=responses.filter(r=>decodeURI(new URL(r.url).pathname)===decodeURI(new URL(expected).pathname));
  record.httpStatus=relevant.at(-1)?.status??null;
  if(relevant.some(r=>r.status>=400))record.status='fail';
  const name=String(results.length).padStart(5,'0')+'.png';
  try{await page.screenshot({path:out+'/'+name,timeout:10000});record.screenshot=name;}catch(e){record.error=(record.error||'')+' screenshot '+e;record.status='fail';}
  await writeFile(out+'/results.json',JSON.stringify(results,null,2));
 }
}
const go=(start,label,locator,dev,s)=>execute(start,label,locator,url(dev,s),()=>verify(dev,s));
const action=(dev,s,a,label,locator)=>go(url(dev,s),label,locator,dev,transition(s,a));
async function clickTile(dev,s,sp,start=url(dev,s)){
 return go(start,'art tile '+sp.index+' '+sp.action+' hardware='+sp.control,()=>tile(sp),dev,transition(s,sp.action));
}
async function testTiles(dev,s,filter,start=url(dev,s),file=pathFor(dev,s)){
 const list=(await specs(dev,s,file)).filter(sp=>sp.action&&filter(sp));
 for(const sp of list)await clickTile(dev,s,sp,start);
 return list.length;
}
async function requiredRow(dev,s,a){
 const list=(await specs(dev,s)).filter(sp=>sp.action===a&&sp.control===null);
 assert.ok(list.length,'missing actual screen row '+dev.id+' '+key(s)+' '+a);
 for(const sp of list)await clickTile(dev,s,sp);
}
const representatives=[];
try{
 // Exact regression: all five rows on the first rendered branch README, not the fallback text.
 if(d.id==='red'){
  const first=(await specs(d,initial,'README.md')).filter(sp=>sp.action?.startsWith('row:'));
  assert.equal(new Set(first.map(sp=>sp.action)).size,5,'missing README section hotspot');
  for(const start of [repo+'/tree/'+branch,repo+'/blob/'+branch+'/README.md'])
   for(const sp of first)await clickTile(d,initial,sp,start);
 }
 // Every actual screen/hardware slice in the initial menu of this generation.
 await testTiles(d,initial,()=>true);
 for(let i=0;i<sections.length;i++){
  const menu={...initial,section:i},list=transition(menu,'row:'+i);
  await requiredRow(d,menu,'row:'+i);
  // Every entry is opened through its screen hotspot with the correct scrolling window,
  // then both detail pages and back navigation are tested.
  for(let j=0;j<sections[i].items.length;j++){
   const selected={...list,item:j},detail=transition(selected,'row:'+j),facts=transition(detail,'right');
   await requiredRow(d,selected,'row:'+j);
   await action(d,detail,'right','Facts '+i+'/'+j,()=>text('Facts'));
   await action(d,facts,'right','Description '+i+'/'+j,()=>text('Description'));
   await action(d,detail,'back','Back to entries '+i+'/'+j,()=>text('Back to entries'));
   // Detail screen bottom row itself performs PAGE and BACK, not a generic confirm.
   await testTiles(d,detail,sp=>sp.control===null&&['right','back'].includes(sp.action));
   await action(d,selected,'down','Next selection '+i+'/'+j,()=>text('↓ Next'));
   await action(d,selected,'up','Previous selection '+i+'/'+j,()=>text('↑ Previous'));
  }
  // Every hardware hotspot in one list and both detail page modes for each section.
  const detail=transition(list,'confirm');
  for(const s of [list,detail,transition(detail,'right')]){
   representatives.push(s);
   await testTiles(d,s,sp=>sp.control!==null);
  }
  await action(d,list,'back','Back to menu '+i,()=>text('Back to menu'));
  const locked=transition(detail,'toggle'),off=transition(detail,'power');
  await action(d,detail,'toggle','Lock nested '+i,()=>text('Close / lock'));
  await action(d,locked,'toggle','Unlock nested artwork '+i,()=>article().locator('img[alt*="complete device view"]').first());
  await action(d,detail,'power','Power off nested '+i,()=>text('Power off'));
  await action(d,off,'power','Power on nested '+i,()=>text('Power on'));
  await testTiles(d,off,sp=>sp.control!==null);
  await action(d,locked,'reset','Reset locked '+i,()=>text('Reset'));
  await action(d,off,'reset','Reset off '+i,()=>text('Reset'));
 }
 // Every ordered cross-generation edge for menu and all five nested section states,
 // including description, facts, lock and power (selection preserved).
 const sample=[initial,...representatives,...[...Array(5)].flatMap((_,i)=>{
  const s={...initial,section:i,mode:'d'};
  return [transition(s,'toggle'),transition(s,'power')];
 })];
 for(const s of sample)for(const target of devices.filter(x=>x.id!==d.id))
  await go(url(d,s),'Switch '+d.generation+' → '+target.generation+' '+key(s),()=>text(target.generation),target,s);
 // Return link tested from a nested detail.
 await execute(url(d,{...initial,mode:'d',section:3}),'Return to GitHub profile',()=>text('Return to GitHub profile'),repo+'/blob/'+branch+'/README.md#sms-dex',async()=>{
  await article().getByRole('heading',{name:"SM'S DEX",exact:true}).waitFor();
  return {heading:'SM’S DEX',hash:new URL(page.url()).hash};
 });
}finally{await browser.close();await writeFile(out+'/results.json',JSON.stringify(results,null,2));}
const failed=results.filter(x=>x.status!=='pass');
console.log(JSON.stringify({device:d.id,engine:engineName,mobile,total:results.length,failed:failed.length,examples:failed.slice(0,5)},null,2));
assert.ok(results.length>0);
assert.equal(failed.length,0,'nested actual clicks failed');
