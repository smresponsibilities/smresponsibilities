import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {sections} from './dex-content.mjs';

// This suite never intercepts GitHub requests or uses href as its oracle.
// The public profile serves main, whereas a branch tree or blob must keep that ref.
const owner='smresponsibilities', origin='https://github.com';
const repo=origin+'/'+owner+'/'+owner;
const branch=process.env.DEX_BRANCH||'main';
const engineName=process.env.DEX_ENGINE||'chromium';
const engine={chromium,firefox,webkit}[engineName];
assert.ok(engine,'unknown engine');
const scope=process.env.DEX_LIVE_SCOPE||'smoke';
assert.ok(['smoke','full'].includes(scope));
const surface=process.env.DEX_SURFACE||'candidate';
assert.ok(['candidate','public'].includes(surface));
const mobile=process.env.DEX_VIEWPORT==='mobile';
const out='.scratch/dex-profile-live/'+surface+'/'+engineName+'/'+(mobile?'mobile':'desktop');
await mkdir(out,{recursive:true});
const manifest=JSON.parse(await readFile('dex-assets/manifest.json','utf8'));
const devices=manifest.devices;
const friendly=['About me','Projects','Work experience','Achievements','Developer Dex'];
const counts=sections.map(s=>s.items.length);
const start={mode:'m',section:0,item:0,page:0,power:true,open:true};
const stateKey=s=>[s.mode,s.section,s.item,s.page,s.power?'on':'off',s.open?'open':'closed'].join('-');
const stateURL=(ref,d,s)=>repo+'/blob/'+ref+'/dex-play/pages/'+d.id+'/'+stateKey(s)+'.md';
const normalize=u=>decodeURI(new URL(u).pathname)+new URL(u).hash;
const wrap=(n,k)=>(n+k)%k;
// Independent transition oracle: deliberately does not import the generator or reduce().
function expected(s,a){
 const t={...s};
 if(a==='reset')return {...start};
 if(a==='toggle')return {...t,open:!t.open};
 if(!t.open)return t;
 if(a==='power')return {...t,power:!t.power};
 if(!t.power)return t;
 if(a.startsWith('section-'))return {...t,mode:'l',section:Number(a.slice(8)),item:0,page:0};
 if(a.startsWith('row:'))return t.mode==='m'?{...t,mode:'l',section:Number(a.slice(4)),item:0,page:0}:t.mode==='l'?{...t,mode:'d',item:Number(a.slice(4)),page:0}:t;
 if(a==='menu')return {...t,mode:'m',item:0,page:0};
 if(a==='back')return t.mode==='d'?{...t,mode:'l',page:0}:{...t,mode:'m',item:0,page:0};
 if(a==='confirm')return {...t,mode:t.mode==='m'?'l':'d',page:0};
 if(a==='up'||a==='down'){
  const delta=a==='up'?-1:1;
  return t.mode==='m'?{...t,section:wrap(t.section+delta,5),item:0}:{...t,item:wrap(t.item+delta,counts[t.section])};
 }
 if(['left','right','page'].includes(a))return t.mode==='d'?{...t,page:1-t.page}:{...t,section:wrap(t.section+(a==='left'?-1:1),5),item:0};
 throw Error('unknown action '+a);
}
const browser=await engine.launch();
const context=await browser.newContext({viewport:{width:mobile?390:1280,height:mobile?844:900},hasTouch:mobile,...(mobile&&engineName!=='firefox'?{isMobile:true,deviceScaleFactor:2}:{})});
const page=await context.newPage();
const results=[];
const article=()=>page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt*="complete device view"]')}).first();
const link=label=>article().getByRole('link',{name:label,exact:true}).first();
const guide=async()=>{const summary=article().getByText('Button guide',{exact:true}).first();if(!await summary.evaluate(e=>e.closest('details').open))await summary.click();};
async function visit(url){
 const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 assert.ok(r&&(r.ok()||r.status()===304),'start HTTP '+r?.status()+' '+url);
 await article().waitFor({timeout:30000});
}
async function intact(d,open=true){
 const result=await (await page.waitForFunction(async ({region,games,width,height,open})=>{
  for(const a of document.querySelectorAll('article.markdown-body')){
   const imgs=[...a.querySelectorAll('img[alt*="complete device view"]')].filter(i=>i.isConnected&&i.getBoundingClientRect().width>0);
   const img=imgs.find(i=>i.alt.includes(region+' '+games));
   if(!img)continue;
   img.scrollIntoView({block:'center',inline:'nearest'});
   try{await img.decode()}catch{continue}
   if(!img.isConnected||!img.naturalWidth)continue;
   const r=img.getBoundingClientRect(),parent=img.closest('p'),pr=parent?.getBoundingClientRect(),outer=a.getBoundingClientRect();
   return {images:imgs.length,slices:a.querySelectorAll('table img[title][alt]').length,table:!!img.closest('table'),width:r.width,height:r.height,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,parentWidth:pr?.width??0,articleWidth:outer.width,viewport:innerWidth,left:r.left,right:r.right,src:img.getAttribute('src')};
  }
  return false;
 },{region:d.region,games:d.games,width:d.width,height:d.height,open},{timeout:30000})).jsonValue();
 assert.equal(result.images,1,'exactly one primary device image required');
 assert.equal(result.slices,0,'sliced device regression');
 assert.equal(result.table,false,'device artwork inside bordered table');
 assert.ok(result.width>0&&result.height>0,'empty artwork');
 assert.ok(Math.abs(result.width/result.height-result.naturalWidth/result.naturalHeight)<.025,'distorted artwork');
 assert.ok(Math.abs(result.naturalWidth/result.naturalHeight-d.width/d.height)<.025,'incorrect artwork aspect ratio');
 assert.ok(result.left>=-2&&result.right<=result.viewport+2,'artwork exceeds viewport');
 assert.ok(result.width>=Math.min(result.parentWidth,result.articleWidth)*.85,'artwork unexpectedly narrow');
 return result;
}
async function verify(d,s){
 const a=article();
 await a.waitFor({timeout:30000});
 if(!s.open)await a.getByText('This device is closed.',{exact:false}).first().waitFor();
 else if(!s.power)await a.getByText('The screen is off.',{exact:false}).first().waitFor();
 else if(s.mode==='m')await a.getByText(d.region+' · '+d.games+' · Main menu',{exact:true}).first().waitFor();
 else if(s.mode==='l')await a.getByText(friendly[s.section]+' — choose an entry',{exact:true}).first().waitFor();
 else{
  const item=sections[s.section].items[s.item];
  await a.getByText(item.name,{exact:true}).first().waitFor();
  await a.getByText(s.page?item.facts[0]:item.copy,{exact:true}).first().waitFor();
 }
 // Turbo may replace the old article after history changes. Resolve a fresh,
 // connected image only after the intended textual state has appeared.
 const art=await (await page.waitForFunction(async ({region,games})=>{
  for(const a of document.querySelectorAll('article.markdown-body')){
   const img=[...a.querySelectorAll('img[alt*="complete device view"]')].find(e=>e.isConnected&&e.alt.includes(region+' '+games)&&e.getBoundingClientRect().width>0);
   if(!img)continue;
   try{await img.decode();}catch{continue;}
   if(img.isConnected&&img.naturalWidth>0)return {src:img.getAttribute('src'),excerpt:a.innerText.slice(0,900)};
  }
  return false;
 },{region:d.region,games:d.games},{timeout:30000})).jsonValue();
 const geometry=await intact(d,s.open);
 return {key:stateKey(s),device:d.id,art:art.src,excerpt:art.excerpt,geometry};
}
async function click(label,locator,target,check){
 const record={surface,engine:engineName,mobile,label,startURL:page.url(),expectedURL:target,status:'fail'};
 results.push(record);
 const responses=[];
 const observe=r=>{if(new URL(r.url()).origin===origin)responses.push({url:r.url(),status:r.status()});};
 page.on('response',observe);
 try{
  await locator.waitFor({state:'visible',timeout:15000});
  // No force, JS click, or destination goto: the pointer must hit the rendered anchor.
  if(mobile)await locator.tap({timeout:15000});else await locator.click({timeout:15000});
  await page.waitForURL(u=>normalize(u.href)===normalize(target),{timeout:30000});
  record.renderedState=await check();
  assert.equal(normalize(page.url()),normalize(target),'redirected after render');
  const match=responses.filter(r=>decodeURI(new URL(r.url).pathname)===decodeURI(new URL(target).pathname));
  record.httpStatus=match.at(-1)?.status??null;
  assert.ok(match.every(r=>r.status<400),'destination network error');
  // Same-document fragments and cached navigations may not emit a response.
  // Never invent 200: absence of a response is explicitly recorded.
  if(record.httpStatus===null)record.httpObservation='No matching network response observed';
  record.status='pass';
 }catch(e){record.error=String(e);}
 finally{
  page.off('response',observe);
  record.actualURL=page.url();
  record.httpStatus=responses.filter(r=>decodeURI(new URL(r.url).pathname)===decodeURI(new URL(target).pathname)).at(-1)?.status??null;
  record.responses=responses.filter(r=>r.status>=400||decodeURI(new URL(r.url).pathname)===decodeURI(new URL(target).pathname));
  const name=String(results.length).padStart(5,'0')+'.png';
  try{await page.screenshot({path:out+'/'+name,timeout:10000});record.screenshot=name;}catch(e){record.screenshotError=String(e);record.status='fail';}
  await writeFile(out+'/results.json',JSON.stringify(results,null,2));
 }
 if(record.status!=='pass')throw Error(JSON.stringify(record));
}
const stateClick=(ref,d,s,label,loc=link(label))=>click(label,loc,stateURL(ref,d,s),()=>verify(d,s));
async function from(url,fn){await visit(url);await fn();}
async function rootSuite(url,ref){
 const red=devices[0];
 // The current intact preview is NOT a multi-hotspot implementation.
 // Test the independently linked original graphics, rather than accepting any external launch.
 for(const [i,name] of friendly.entries()){
  await from(url,()=>stateClick(ref,red,expected(start,'row:'+i),'illustrated screen '+name,article().locator('img[alt^="Dex control: Screen row:'+i+' "]').first()));
 }
 for(const [i,name] of friendly.entries())await from(url,()=>stateClick(ref,red,expected(start,'row:'+i),name));
 for(const d of devices.slice(1))await from(url,()=>stateClick(ref,d,start,d.generation));
 for(const [label,a] of [['↑ Previous','up'],['↓ Next','down'],['Open selected','confirm'],['Reset','reset']])
  await from(url,()=>stateClick(ref,red,expected(start,a),label));
 for(const [label,a] of [['Close / lock','toggle'],['Power off','power']])
  await from(url,async()=>{await guide();await stateClick(ref,red,expected(start,a),label);});
 await from(url,async()=>{
  const record={surface,engine:engineName,mobile,label:'README intact artwork geometry',startURL:url,status:'fail'};
  results.push(record);
  try{record.geometry=await intact(red);record.status='pass';}
  catch(e){record.error=String(e);throw e;}
  finally{record.actualURL=page.url();record.screenshot='root-geometry-'+results.length+'.png';await page.screenshot({path:out+'/'+record.screenshot});await writeFile(out+'/results.json',JSON.stringify(results,null,2));}
 });
 await from(url,async()=>click('See my projects',link('See my projects'),url+'#projects',async()=>{
  const h=article().getByRole('heading',{name:'Projects',exact:true,level:3});
  await h.waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('article.markdown-body h3')].some(e=>e.textContent.trim()==='Projects'&&e.getBoundingClientRect().bottom>0&&e.getBoundingClientRect().top<innerHeight));
  return {heading:'Projects',fragment:new URL(page.url()).hash};
 }));
}
async function deviceSuite(ref,d){
 const root=stateURL(ref,d,start);
 for(const [i,name] of friendly.entries()){
  const list=expected(start,'row:'+i);
  await from(root,()=>stateClick(ref,d,list,'illustrated screen '+name,article().locator('img[alt^="Dex control: Screen row:'+i+' "]').first()));
  for(const [j,item] of sections[i].items.entries()){
   if(scope==='smoke'&&j>0)break;
   const detail=expected(list,'row:'+j), facts=expected(detail,'right');
   await from(stateURL(ref,d,list),()=>stateClick(ref,d,detail,'illustrated entry '+item.name,article().locator('img[alt^="Dex control: Screen row:'+j+' "]').first()));
   await stateClick(ref,d,facts,'illustrated facts',article().locator('img[alt^="Dex control: Screen right "]').first());
   await stateClick(ref,d,detail,'illustrated description',article().locator('img[alt^="Dex control: Screen right "]').first());
   await stateClick(ref,d,expected(detail,'back'),'illustrated back',article().locator('img[alt^="Dex control: Screen back "]').first());
  }
 }
 for(const target of devices){
  if(target.id===d.id)continue;
  if(scope==='smoke'&&target.id!==devices[(devices.indexOf(d)+1)%devices.length].id)continue;
  await from(root,()=>stateClick(ref,target,start,target.generation));
 }
 // Test every numbered hardware button from a rendered menu, not the tooltip.
 for(const [i,c] of d.controls.entries()){
  await from(root,async()=>{
   const image=article().locator('img[alt="Dex control: '+c.label+'"]').first();
   await stateClick(ref,d,expected(start,c.action),'illustrated hardware '+(i+2)+' '+c.label,image);
  });
 }
 const closed=expected(start,'toggle'),off=expected(start,'power');
 await from(root,()=>stateClick(ref,d,closed,'Close / lock'));
 await stateClick(ref,d,start,'Open / unlock',article().locator('img[alt*="complete device view"]').first());
 await stateClick(ref,d,off,'Power off');
 await stateClick(ref,d,start,'Power on');
 await from(stateURL(ref,d,closed),()=>stateClick(ref,d,start,'Reset'));
 await from(stateURL(ref,d,off),()=>stateClick(ref,d,start,'Reset'));
 await from(root,()=>click('Return to GitHub profile',link('Return to GitHub profile'),repo+'/blob/'+ref+'/README.md#sms-dex',async()=>{
  await article().getByRole('heading',{name:"SM'S DEX",exact:true}).waitFor();
  return {returnSurface:'branch README',fragment:new URL(page.url()).hash};
 }));
}
async function strictHotspot(url,ref,d){
 const expectedURL=stateURL(ref,d,expected(start,'row:3'));
 const record={surface,engine:engineName,mobile,label:'STRICT: Ribbons on complete device artwork',startURL:url,expectedURL,status:'fail'};
 results.push(record);
 try{
  await visit(url);
  const image=article().locator('img[alt*="complete device view"]').first();
  await image.scrollIntoViewIfNeeded();
  const box=await image.boundingBox();
  assert.ok(box);
  const screen=d.screens.find(x=>x.role==='main');
  const position={x:(screen.x+screen.w/2)*box.width/d.width,y:(screen.y+screen.h*4.5/7)*box.height/d.height};
  record.position=position;
  if(mobile)await image.tap({position});else await image.click({position});
  await page.waitForURL(u=>u.origin===origin&&normalize(u.href)===normalize(expectedURL),{timeout:15000});
  record.renderedState=await verify(d,expected(start,'row:3'));
  record.status='pass';
 }catch(e){record.error=String(e);}
 finally{record.actualURL=page.url();record.screenshot='strict-artwork-'+results.length+'.png';await page.screenshot({path:out+'/'+record.screenshot}).catch(e=>{record.screenshotError=String(e)});await writeFile(out+'/results.json',JSON.stringify(results,null,2));}
 return record;
}
try{
 if(process.env.DEX_STRICT_ARTWORK==='1'){
  const ref=surface==='public'?'main':branch;
  const urls=surface==='public'?[origin+'/'+owner,repo]:[repo+'/tree/'+ref,repo+'/blob/'+ref+'/README.md',stateURL(ref,devices[0],start)];
  for(const url of urls)await strictHotspot(url,ref,devices[0]);
  assert.ok(results.every(x=>x.status==='pass'),'Actual full-artwork Ribbons hotspot not certified');
 }else if(surface==='public'){
  await rootSuite(origin+'/'+owner,'main');
  await rootSuite(repo,'main');
 }else{
  await rootSuite(repo+'/tree/'+branch,branch);
  await rootSuite(repo+'/blob/'+branch+'/README.md',branch);
  for(const d of devices)await deviceSuite(branch,d);
 }
}finally{
 await browser.close();
 await writeFile(out+'/results.json',JSON.stringify(results,null,2));
}
assert.ok(results.length>0,'zero click coverage');
// A separate strict coordinate test must remain red until the complete device is interactive.
// Passing this suite certifies only the separate illustrated control alternative.
console.log('PASS: '+results.length+' actual GitHub clicks; '+results.filter(r=>r.httpStatus===null).length+' without observable HTTP response; '+surface+' '+scope+' '+engineName);
