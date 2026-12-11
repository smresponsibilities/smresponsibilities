import {chromium,firefox,webkit} from 'playwright';
import {mkdir,readFile,writeFile,appendFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {devices,friendly,initial,pathFor,key,transition,sliceSpecs,counts} from './dex-nav-oracle.mjs';
import {sections} from './dex-content.mjs';

// Live GitHub only. No route interception, fixture renderer, forced click, JS click,
// destination goto after the action, or external navigation. Source page reloads
// isolate test cases. Plan and append-only receipts expose unattempted work.
const repo='https://github.com/smresponsibilities/smresponsibilities';
const branch=process.env.DEX_BRANCH||'fix/profile-spacing-project-logos';
const engineName=process.env.DEX_ENGINE||'chromium';
const mobile=process.env.DEX_VIEWPORT==='mobile';
const width=Number(process.env.DEX_WIDTH||(mobile?390:1280));
const shard=process.env.DEX_SHARD||'root';
const sha=process.env.DEX_TEST_SHA||'unrecorded';
const out='.scratch/dex-all-clicks/'+engineName+'/'+width+'/'+shard;
await mkdir(out,{recursive:true});
const engine={chromium,firefox,webkit}[engineName];assert.ok(engine);
const stateURL=(d,s)=>repo+'/blob/'+branch+'/'+pathFor(d,s);
const normalized=u=>{const p=new URL(u);return p.origin+decodeURI(p.pathname)+p.hash;};
const same=(a,b)=>!!a&&!!b&&normalized(a)===normalized(b);
const local=u=>{try{const p=new URL(u);return p.origin==='https://github.com'&&p.pathname.startsWith('/smresponsibilities/smresponsibilities/')&&/(?:\/dex-play\/pages\/[^/]+\/[^/]+\.md|\/README\.md)$/.test(p.pathname);}catch{return false;}};
const cache=new Map(),plan=[];
async function source(d,s,file=pathFor(d,s)){
 if(!cache.has(file)){
  const md=await readFile(file,'utf8');
  const specs=await sliceSpecs(md,file,d,s);
  const names=s.open?specs.map(sp=>sp.src.split('/').at(-1)):[md.match(/<img src="([^"]+)"[^>]*alt="[^"]*complete device view"/)?.[1]?.split('/').at(-1)];
  assert.ok(names.length&&names.every(Boolean),'missing source art '+file);
  cache.set(file,{specs,names});
 }
 return cache.get(file);
}
function zones(d,s){
 const m=d.screens.find(z=>z.role==='main'),unit=m.h/7,z=[];
 const rowAction=i=>{if(i===0)return 'menu';if(s.mode==='m')return 'row:'+(i-1);if(s.mode==='l'){const n=Math.max(0,Math.min(s.item-2,counts[s.section]-5))+i-1;return n<counts[s.section]?'row:'+n:null;}return null;};
 for(let i=0;i<6;i++)z.push({id:'screen-'+i,x:m.x,y:m.y+unit*i,w:m.w,h:unit,action:s.power?rowAction(i):null});
 for(let i=0;i<2;i++)z.push({id:'screen-nav-'+i,x:m.x+m.w*i/2,y:m.y+unit*6,w:m.w/2,h:unit,action:s.power?(i===0?'back':s.mode==='d'?'right':'menu'):null});
 for(const c of d.controls)z.push({...c,action:s.power||c.action==='power'?c.action:null});
 return z;
}
const targetState=(s,a)=>a?transition(s,a):s;
const sourceFor=(d,s,root)=>root||stateURL(d,s);
function add(d,s,label,selector,targetDevice,target,root,kind='action'){
 const expected=target==='profile'?repo+'/blob/'+branch+'/README.md#sms-dex':stateURL(targetDevice,target);
 const file=root?'README.md':pathFor(d,s);
 plan.push({id:String(plan.length+1).padStart(5,'0'),device:d.id,state:key(s),source:sourceFor(d,s,root),file,label,kind,selector,expected,targetDevice:targetDevice.id,target});
}
async function point(d,s,z,fx=.5,fy=.5,root){
 const {specs}=await source(d,s,root?'README.md':pathFor(d,s));
 const x=z.x+z.w*fx,y=z.y+z.h*fy;
 const sp=specs.find(({box:b})=>x>=b[0]&&x<b[0]+b[2]&&y>=b[1]&&y<b[1]+b[3]);
 assert.ok(sp&&sp.action===z.action,'source mapping mismatch '+d.id+' '+z.id+' '+key(s));
 add(d,s,z.id+' @ '+fx+','+fy,{type:'tile',index:sp.index,fx:(x-sp.box[0])/sp.box[2],fy:(y-sp.box[1])/sp.box[3]},d,targetState(s,z.action),root,'physical');
}
async function tiles(d,s,root,all=false){
 for(const sp of (await source(d,s,root?'README.md':pathFor(d,s))).specs){
  if(!all&&!sp.action)continue;
  add(d,s,'tile '+sp.index+' '+(sp.action||'inactive'),{type:'tile',index:sp.index,fx:.5,fy:.5},d,targetState(s,sp.action),root,'slice');
 }
}
function text(d,s,label,a,root,guide=false){
 add(d,s,label,{type:'text',label,guide},d,transition(s,a),root,'text');
}
function gen(d,s,root){
 for(const g of devices)if(g.id!==d.id)add(d,s,'generation '+d.generation+' → '+g.generation,{type:'text',label:g.generation},g,s,root,'generation');
}
function mainText(d,s,root){
 for(const [i,n] of friendly.entries())text(d,s,n,'row:'+i,root);
 for(const [n,a] of [['↑ Previous','up'],['↓ Next','down'],['Open selected','confirm'],['Reset','reset']])text(d,s,n,a,root);
 text(d,s,'Close / lock','toggle',root,!!root);text(d,s,'Power off','power',root,!!root);
}
async function rootPlan(){
 const d=devices[0],s=initial;
 const roots=branch==='main'?['https://github.com/smresponsibilities',repo,repo+'/blob/main/README.md']:[repo+'/tree/'+branch,repo+'/blob/'+branch+'/README.md'];
 for(const root of roots){
  // Every single slice, including decorative ones; every physical control center;
  // both Ribbons hotspots additionally tested at nine interior points.
  for(const z of zones(d,s).sort((a,b)=>Number(b.action==='row:3'||b.action==='section-3')-Number(a.action==='row:3'||a.action==='section-3'))){
   await point(d,s,z,.5,.5,root);
   if(z.action==='row:3'||z.action==='section-3')for(const fx of [.1,.5,.9])for(const fy of [.1,.5,.9])if(fx!==.5||fy!==.5)await point(d,s,z,fx,fy,root);
  }
  await tiles(d,s,root,true);
  mainText(d,s,root);gen(d,s,root);
  for(const c of d.controls)text(d,s,c.label,c.action,root,true);
 }
}
async function devicePlan(d){
 for(const z of zones(d,initial).sort((a,b)=>Number(b.action==='row:3'||b.action==='section-3')-Number(a.action==='row:3'||a.action==='section-3')))await point(d,initial,z);
 await tiles(d,initial,undefined,true);
 mainText(d,initial);gen(d,initial);
 for(let i=0;i<sections.length;i++){
  const menu={...initial,section:i},list=transition(menu,'row:'+i);
  await point(d,menu,zones(d,menu).find(z=>z.action==='row:'+i&&z.id.startsWith('screen-')));
  text(d,menu,'↑ Previous','up');text(d,menu,'↓ Next','down');text(d,menu,'Open selected','confirm');text(d,menu,'Reset','reset');
  for(let j=0;j<counts[i];j++){
   const selected={...list,item:j},detail=transition(selected,'row:'+j),facts=transition(detail,'right');
   const row=zones(d,selected).find(z=>z.id.startsWith('screen-')&&z.action==='row:'+j);
   assert.ok(row,'missing selected row '+d.id+' '+i+'/'+j);
   await point(d,selected,row);
   text(d,selected,sections[i].items[j].name,'row:'+j);
   for(const [s,a] of [[detail,'right'],[facts,'right'],[detail,'back'],[facts,'back']]){
    await point(d,s,zones(d,s).find(z=>z.id.startsWith('screen-nav-')&&z.action===a));
   }
   text(d,detail,'Facts','right');text(d,facts,'Description','right');text(d,detail,'Back to entries','back');text(d,facts,'Back to entries','back');
   text(d,selected,'↑ Previous','up');text(d,selected,'↓ Next','down');text(d,selected,'Open selected','confirm');
  }
  const detail=transition(list,'confirm'),facts=transition(detail,'right');
  // Every active slice in all three representative nested modes, including
  // all pieces of each hardware control, not only its largest crop.
  for(const s of [list,detail,facts]){
   await tiles(d,s);
   for(const z of zones(d,s).filter(z=>z.action))await point(d,s,z);
   for(const c of d.controls)text(d,s,c.label,c.action,undefined,true);
   text(d,s,'Main menu','menu');
  }
  text(d,list,'Back to menu','back');text(d,list,'Reset','reset');
  const locked=transition(detail,'toggle'),off=transition(detail,'power');
  text(d,detail,'Close / lock','toggle');
  add(d,locked,'unlock closed device artwork',{type:'closed',fx:.5,fy:.5},d,detail,undefined,'physical');
  text(d,locked,'Open / unlock','toggle');text(d,locked,'Reset','reset');
  text(d,detail,'Power off','power');text(d,off,'Power on','power');text(d,off,'Reset','reset');
  // Test all disabled and enabled physical regions while powered off.
  for(const z of zones(d,off))await point(d,off,z);
  await tiles(d,off);
  // All ordered generation edges at each state category. Across five sections
  // these also verify that non-zero section/item/page/power/lock are retained.
  if(i===3){
   const selected={...detail,item:Math.min(1,counts[i]-1)};
   for(const s of [{...list,item:selected.item},selected,{...selected,page:1},{...selected,open:false},{...selected,power:false}])gen(d,s);
  }
 }
 add(d,{...initial,mode:'d',section:3},'Return to GitHub profile',{type:'text',label:'Return to GitHub profile'},d,'profile',undefined,'return');
}
if(shard==='root')await rootPlan();
else{
 const i=Number(shard);assert.ok(Number.isInteger(i)&&i>=0&&i<devices.length);
 await devicePlan(devices[i]);
}
assert.ok(plan.length,'empty planned coverage');
await writeFile(out+'/plan.json',JSON.stringify({sha,branch,engine:engineName,mobile,width,shard,planned:plan.length,cases:plan},null,2));
console.log('PLAN '+JSON.stringify({sha,engine:engineName,width,shard,planned:plan.length,kinds:Object.fromEntries([...new Set(plan.map(c=>c.kind))].map(k=>[k,plan.filter(c=>c.kind===k).length]))}));
if(process.env.DEX_PLAN_ONLY==='1')process.exit(0);

const browser=await engine.launch();
const context=await browser.newContext({viewport:{width,height:mobile?844:900},hasTouch:mobile,colorScheme:'dark',...(mobile&&engineName!=='firefox'?{isMobile:true,deviceScaleFactor:2}:{})});
const page=await context.newPage(),receipts=[],seenScreens=new Set();
let blocked=null;
let clickEvents=[];
await page.exposeBinding('__dexClickReceipt',(_,event)=>{clickEvents.push(event);});
await page.addInitScript(()=>{
 document.addEventListener('click',e=>{
  const a=e.target instanceof Element?e.target.closest('a'):null;
  if(a&&a.closest('article.markdown-body'))void window.__dexClickReceipt({href:a.href,trusted:e.isTrusted,x:e.clientX,y:e.clientY,tag:e.target.tagName});
 },true);
});
const article=()=>page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt^="Dex tile:"], img[alt*="complete device view"]')}).first();
function parseState(str){
 const [mode,section,item,p,power,open]=str.split('-');
 return {mode,section:+section,item:+item,page:+p,power:power==='on',open:open==='open'};
}
async function waitArtwork(d,s,file=pathFor(d,s)){
 const {names}=await source(d,s,file);
 const marker=!s.open?'This device is closed.':!s.power?'The screen is off.':s.mode==='m'?d.region+' · '+d.games+' · Main menu':s.mode==='l'?friendly[s.section]+' — choose an entry':s.page?sections[s.section].items[s.item].facts[0]:sections[s.section].items[s.item].copy;
 return await (await page.waitForFunction(({names,marker,open,region})=>{
  for(const a of document.querySelectorAll('article.markdown-body')){
   if(!a.getBoundingClientRect().width||!a.innerText.includes(marker)||!a.innerText.includes(region))continue;
   const images=[...a.querySelectorAll(open?'img[alt^="Dex tile:"]':'img[alt*="complete device view"]')];
   if(images.length!==names.length||images.some((im,i)=>!im.getAttribute('src')?.endsWith(names[i])))continue;
   images.forEach(i=>i.loading='eager');
   if(images.some(i=>!i.complete||!i.naturalWidth||!i.getBoundingClientRect().width))continue;
   return {marker,tiles:images.length,first:images[0].getAttribute('src')};
  }
  return false;
 },{names,marker,open:s.open,region:d.region+' · '+d.games},{timeout:35000})).jsonValue();
}
async function visit(c,d,s){
 const response=await page.goto(c.source,{waitUntil:'domcontentloaded',timeout:45000});
 const status=response?.status();
 if(status===403||status===429){const headers=await response.allHeaders();blocked={status,url:c.source,retryAfter:headers['retry-after']||null};throw Error('GitHub access blocked HTTP '+status);}
 assert.ok(response&&(response.ok()||status===304),'source HTTP '+status);
 await waitArtwork(d,s,c.file);
}
async function ensureGuide(){
 const summary=article().locator('details > summary').filter({hasText:'Button guide'}).first();
 await summary.waitFor({timeout:10000});
 if(!await summary.evaluate(e=>e.parentElement.open)){
  await summary.scrollIntoViewIfNeeded();
  if(mobile)await summary.tap({timeout:10000});else await summary.click({timeout:10000});
 }
 assert.ok(await summary.evaluate(e=>e.parentElement.open),'guide did not open');
}
async function locate(c){
 const sel=c.selector;
 if(sel.type==='tile')return article().locator('img[alt^="Dex tile:"]').nth(sel.index);
 if(sel.type==='closed')return article().locator('img[alt*="complete device view"]').first();
 if(sel.guide){
  await ensureGuide();
  return article().locator('details[open]').getByRole('link',{name:sel.label,exact:true}).first();
 }
 return article().getByRole('link',{name:sel.label,exact:true}).first();
}
// Scroll the specific target on EACH case. Never wait for a desired href:
// that would hide an actual intercepted hit. Return real measured ownership.
async function coordinate(c){
 const loc=await locate(c),fx=c.selector.fx??.5,fy=c.selector.fy??.5;
 await loc.waitFor({state:'visible',timeout:15000});
 for(let n=0;n<4;n++){
  try{
   const p=await loc.evaluate(async (el,{fx,fy,isText})=>{
    el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    if(!el.isConnected)return null;
    // A multiline link's union bounding box can contain blank, non-clickable space.
    // Use an actual rendered line fragment for text only; never move artwork test points.
    const fragments=[...el.getClientRects()].filter(r=>r.width>0&&r.height>0);
    const b=isText?fragments.sort((a,b)=>b.width*b.height-a.width*a.height)[0]:el.getBoundingClientRect();
    if(!b)return null;
    const x=b.left+b.width*fx,y=b.top+b.height*fy;
    if(b.width<=0||b.height<=0||x<0||y<0||x>=innerWidth||y>=innerHeight)return null;
    const hit=document.elementFromPoint(x,y),a=hit?.closest('a');
    return {x,y,hit:a?.href||null,tag:hit?.tagName||null,insideArticle:!!a?.closest('article.markdown-body'),own:el.closest('a')?.href||null,viewport:{w:innerWidth,h:innerHeight},box:b.toJSON()};
   },{fx,fy,isText:c.selector.type==='text'},{timeout:10000});
   if(p)return p;
  }catch(e){if(n===3)throw e;}
 }
 throw Error('target could not be placed inside viewport');
}
async function capture(c,stage,force=false){
 const k=stage+' '+page.url();
 if(!force&&seenScreens.has(k))return null;
 const name=c.id+'-'+stage+'.png';
 try{await page.screenshot({path:out+'/'+name,timeout:10000});seenScreens.add(k);return name;}
 catch(e){return 'screenshot error: '+String(e);}
}
async function execute(c){
 const d=devices.find(x=>x.id===c.device),s=parseState(c.state),target=devices.find(x=>x.id===c.targetDevice);
 const r={id:c.id,device:c.device,state:c.state,label:c.label,kind:c.kind,source:c.source,expected:c.expected,status:'fail',pressed:false};
 const events=[],listen=resp=>{const u=resp.url(),req=resp.request();if(u.startsWith(repo+'/')&&req.isNavigationRequest()&&req.frame()===page.mainFrame())events.push({url:u,status:resp.status()});};
 const started=Date.now();
 try{
  await visit(c,d,s);r.phase='source-ready';
  const p=await coordinate(c);r.point=p;r.phase='hit-tested';
  r.before=await capture(c,'before');
  // Capture may have scrolled/reflowed the document; measure again immediately before the real pointer.
  const q=await coordinate(c);r.point=q;
  if(!q.insideArticle||!local(q.hit)){
   r.classification='no-safe-native-hit';throw Error('point is not a native device link: '+JSON.stringify(q));
  }
  clickEvents=[];page.on('response',listen);
  if(mobile)await page.touchscreen.tap(q.x,q.y);else await page.mouse.click(q.x,q.y);
  r.pressed=true;r.phase='pressed';
  // Wait for the trusted pointer event even if the target is the current URL.
  for(let i=0;i<25&&!clickEvents.length;i++)await new Promise(resolve=>setTimeout(resolve,80));
  r.clickEvents=[...clickEvents];
  const clicked=clickEvents.find(e=>e.trusted);
  if(!same(q.hit,c.expected)||!clicked||!same(clicked.href,c.expected)){
   r.classification='wrong-hit-or-click-event';
   if(clicked&&local(clicked.href))await page.waitForURL(u=>same(u.href,clicked.href),{waitUntil:'domcontentloaded',timeout:10000}).catch(()=>{});
   throw Error('expected native hit '+c.expected+' but hit '+q.hit+' and clicked '+clicked?.href);
  }
  await page.waitForURL(u=>same(u.href,c.expected),{waitUntil:'domcontentloaded',timeout:20000});
  r.phase='destination-url';
  if(c.target==='profile'){
   await article().getByRole('heading',{name:"SM'S DEX",exact:true}).waitFor({timeout:20000});
   r.rendered={heading:'SM’S DEX'};
  }else r.rendered=await waitArtwork(target,c.target);
  assert.ok(same(page.url(),c.expected),'redirected after rendering');
  r.after=await capture(c,'after');r.status='pass';r.classification='verified';
 }catch(e){
  r.error=String(e);r.classification??=blocked?'github-access-blocked':'source-or-render-or-navigation';
  r.failureScreenshot=await capture(c,'failure',true);
 }finally{
  page.off('response',listen);r.actual=page.url();r.responses=events.filter(e=>e.status>=400||same(e.url,c.expected));r.elapsedMs=Date.now()-started;
  const denied=r.responses.find(e=>e.status===403||e.status===429);
  if(denied)blocked={status:denied.status,url:denied.url,retryAfter:null};
  if(r.responses.some(e=>same(e.url,c.expected)&&e.status>=400)){r.status='fail';r.httpFailure=true;if(!r.classification||r.classification==='verified'||r.classification==='source-or-render-or-navigation')r.classification=denied?'github-access-blocked':'destination-http-error';}
  receipts.push(r);
  await appendFile(out+'/receipts.jsonl',JSON.stringify(r)+'\n');
  console.log('CASE '+JSON.stringify({id:r.id,device:r.device,state:r.state,label:r.label,kind:r.kind,status:r.status,pressed:r.pressed,classification:r.classification,expected:r.expected,actual:r.actual,error:r.error?.slice(0,500)}));
 }
}
try{
 for(const c of plan){
  if(blocked){console.error('ACCESS BLOCKED: '+JSON.stringify(blocked)+'; remaining cases stay unattempted.');break;}
  await execute(c);
  await new Promise(resolve=>setTimeout(resolve,750));
 }
}finally{
 await browser.close();
 const summary={sha,branch,engine:engineName,width,shard,planned:plan.length,attempted:receipts.length,actualPresses:receipts.filter(r=>r.pressed).length,passed:receipts.filter(r=>r.status==='pass').length,failed:receipts.filter(r=>r.status!=='pass').length,unattempted:plan.length-receipts.length,blocked,failures:receipts.filter(r=>r.status!=='pass').map(({id,device,state,label,classification,actual,expected,error})=>({id,device,state,label,classification,actual,expected,error}))};
 await writeFile(out+'/summary.json',JSON.stringify(summary,null,2));console.log('SUMMARY '+JSON.stringify({...summary,failures:summary.failures.slice(0,5)}));
}
assert.equal(receipts.length,plan.length,'unattempted cases');
assert.equal(receipts.filter(r=>r.status!=='pass').length,0,'actual native click failures');
