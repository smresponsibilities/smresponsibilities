import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {sections} from './dex-content.mjs';
import {sliceSpecs,pathFor} from './dex-nav-oracle.mjs';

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
const out='.scratch/dex-profile-live/'+surface+'/'+engineName+'/'+(mobile?'mobile':'desktop')+(process.env.DEX_STRICT_ARTWORK==='1'?'/strict':'/navigation');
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
const article=()=>page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt^="Dex tile:"], img[alt*="complete device view"]')}).first();
const link=label=>article().getByRole('link',{name:label,exact:true}).first();
const largestTile=async prefix=>{const imgs=article().locator('img[alt^="'+prefix+'"]');await imgs.first().waitFor();const index=await imgs.evaluateAll(es=>es.map((e,i)=>({i,area:e.getBoundingClientRect().width*e.getBoundingClientRect().height})).sort((a,b)=>b.area-a.area)[0].i);return imgs.nth(index);};
const guide=async()=>{const summary=article().getByText('Button guide',{exact:true}).first();if(!await summary.evaluate(e=>e.closest('details').open))await summary.click();};
async function visit(url){
 const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 assert.ok(r&&(r.ok()||r.status()===304),'start HTTP '+r?.status()+' '+url);
 await article().waitFor({timeout:30000});
}
const specCache=new Map();
async function getSpecs(d,s){
 const file=pathFor(d,s);
 if(!specCache.has(file))specCache.set(file,await sliceSpecs(await readFile(file,'utf8'),file,d,s));
 return specCache.get(file);
}
async function intact(d,open=true,s=start){
 if(!open){
  const im=article().locator('img[alt*="complete device view"]').first();
  await im.waitFor();await im.evaluate(i=>i.decode());
  const box=await im.boundingBox();assert.ok(box?.width&&box?.height);
  assert.ok(Math.abs(box.width/box.height-d.width/d.height)<.03,'closed pose distortion');
  return {closed:true,...box};
 }
 const specs=await getSpecs(d,s);
 const names=specs.map(sp=>sp.src.split('/').at(-1));
 const geometry=await (await page.waitForFunction(({count,names})=>{
  const arts=[...document.querySelectorAll('article.markdown-body')];
  for(const a of arts){
   const imgs=[...a.querySelectorAll('img[alt^="Dex tile:"]')];
   if(imgs.length!==count||!imgs[0]?.getBoundingClientRect().width||imgs.some((i,j)=>!i.getAttribute('src')?.endsWith(names[j])))continue;
   imgs.forEach(i=>i.loading='eager');
   if(imgs.some(i=>!i.isConnected||!i.complete||!i.naturalWidth))continue;
   return {viewport:innerWidth,tiles:imgs.map(i=>({x:i.getBoundingClientRect().x,y:i.getBoundingClientRect().y,w:i.getBoundingClientRect().width,h:i.getBoundingClientRect().height,src:i.getAttribute('src'),line:getComputedStyle(i.parentElement).lineHeight,table:!!i.closest('table')}))};
  }
  return false;
 },{count:specs.length,names},{timeout:45000})).jsonValue();
 const tiles=geometry.tiles,first=tiles[0],scale=first.w/specs[0].box[2];
 let maxEdgeError=0,maxGap=0,maxOverlap=0,lastRow=null,row=null;
 for(const [i,sp] of specs.entries()){
  const [x,y,w,h]=sp.box,t=tiles[i];
  assert.equal(t.table,false,'table artwork');
  assert.equal(t.line,'0px','GitHub zero-line-height lost');
  assert.ok(t.src?.includes(sp.src.split('/').at(-1)),'incorrect image '+i);
  assert.ok(t.x>=-2&&t.x+t.w<=geometry.viewport+2,'tile outside viewport '+i);
  const edgeError=Math.max(Math.abs(t.x-first.x-x*scale),Math.abs(t.y-first.y-y*scale),Math.abs(t.w-w*scale),Math.abs(t.h-h*scale));maxEdgeError=Math.max(maxEdgeError,edgeError);
  if(!row||row.y!==y){
   if(row){lastRow=row;const gap=t.y-lastRow.bottom;maxGap=Math.max(maxGap,gap);maxOverlap=Math.max(maxOverlap,-gap);}
   row={y,bottom:t.y+t.h,last:null};
  }
  if(row.last){const gap=t.x-row.last.x-row.last.w;maxGap=Math.max(maxGap,gap);maxOverlap=Math.max(maxOverlap,-gap);}
  row.bottom=Math.max(row.bottom,t.y+t.h);row.last=t;
 }
 assert.ok(maxGap<=1.5&&maxOverlap<=1.5,'visible seam '+JSON.stringify({maxGap,maxOverlap}));
 assert.ok(maxEdgeError<=2,'artwork distortion or wrap '+maxEdgeError);
 return {count:tiles.length,maxGap,maxOverlap,maxEdgeError,scale,art:first.src};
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
 const geometry=await intact(d,s.open,s);
 return {key:stateKey(s),device:d.id,geometry};
}
async function pointFor(locator,target,fx=.5,fy=.5){
 let last=null;
 for(let i=0;i<10;i++){
  try{
   await locator.waitFor({state:'visible',timeout:5000});
   last=await locator.evaluate(async (el,{fx,fy})=>{
    el.scrollIntoView({block:'center',inline:'center'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    if(!el.isConnected)return null;
    const b=el.getBoundingClientRect(),x=b.x+b.width*fx,y=b.y+b.height*fy;
    return {x,y,hit:document.elementFromPoint(x,y)?.closest('a')?.href||null,expectedAnchor:el.closest('a')?.href||null};
   },{fx,fy});
   if(last?.hit&&new URL(last.hit).origin===origin&&normalize(last.hit)===normalize(target))return last;
  }catch(e){last={error:String(e)};}
 }
 throw Error('Rendered pointer point not owned by expected GitHub anchor: '+JSON.stringify({target,last}));
}
async function click(label,locator,target,check){
 const record={surface,engine:engineName,mobile,label,startURL:page.url(),expectedURL:target,status:'fail'};
 results.push(record);
 const responses=[];
 const observe=r=>{if(new URL(r.url()).origin===origin)responses.push({url:r.url(),status:r.status()});};
 page.on('response',observe);
 try{
  // Reacquire the actual point after GitHub replaces a stale Turbo article.
  const p=await pointFor(locator,target);record.point=p;
  // No force, JS click, or destination goto: use only the real pointer/touch point.
  if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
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
 // Test the actual visible artwork, not separate control links.
 for(const [i,name] of friendly.entries()){
  await from(url,async()=>stateClick(ref,red,expected(start,'row:'+i),'artwork screen '+name,await largestTile('Dex tile: Screen row:'+i+' ')));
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
  await from(root,async()=>stateClick(ref,d,list,'artwork screen '+name,await largestTile('Dex tile: Screen row:'+i+' ')));
  for(const [j,item] of sections[i].items.entries()){
   if(scope==='smoke'&&j>0)break;
   const detail=expected(list,'row:'+j), facts=expected(detail,'right');
   await from(stateURL(ref,d,list),async()=>stateClick(ref,d,detail,'artwork entry '+item.name,await largestTile('Dex tile: Screen row:'+j+' ')));
   await stateClick(ref,d,facts,'artwork facts',await largestTile('Dex tile: Screen right '));
   await stateClick(ref,d,detail,'artwork description',await largestTile('Dex tile: Screen right '));
   await stateClick(ref,d,expected(detail,'back'),'artwork back',await largestTile('Dex tile: Screen back '));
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
   const image=await largestTile('Dex tile: Hardware '+c.id+' ');
   await stateClick(ref,d,expected(start,c.action),'artwork hardware '+(i+2)+' '+c.label,image);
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
async function strictHotspot(url,ref,d,action='row:3'){
 const target=expected(start,action),expectedURL=stateURL(ref,d,target);
 const record={surface,engine:engineName,mobile,label:'STRICT: '+action+' on complete device artwork',startURL:url,expectedURL,status:'fail'};
 results.push(record);
 try{
  await visit(url);record.geometry=await intact(d);
  const specs=await getSpecs(d,start);
  const main=d.screens.find(x=>x.role==='main'),hardware=d.controls.find(x=>x.action===action);
  const point=hardware?{x:hardware.x+hardware.w/2,y:hardware.y+hardware.h/2}:{x:main.x+main.w/2,y:main.y+main.h*4.5/7};
  const spec=specs.find(q=>q.action===action&&point.x>=q.box[0]&&point.x<q.box[0]+q.box[2]&&point.y>=q.box[1]&&point.y<q.box[1]+q.box[3]);
  assert.ok(spec,'actual coordinate lacks expected hotspot');
  const im=article().locator('img[alt^="Dex tile:"]').nth(spec.index);
  const p=await pointFor(im,expectedURL,(point.x-spec.box[0])/spec.box[2],(point.y-spec.box[1])/spec.box[3]);
  const {x,y}=p;record.position={x,y,source:point,hit:p.hit};
  await page.screenshot({path:out+'/strict-before-'+results.length+'.png'});
  if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  await page.waitForURL(u=>u.origin===origin&&normalize(u.href)===normalize(expectedURL),{timeout:15000});
  record.renderedState=await verify(d,target);record.status='pass';
 }catch(e){record.error=String(e);}
 finally{record.actualURL=page.url();record.screenshot='strict-artwork-'+results.length+'.png';await page.screenshot({path:out+'/'+record.screenshot}).catch(e=>{record.screenshotError=String(e)});await writeFile(out+'/strict-results.json',JSON.stringify(results,null,2));}
 return record;
}

try{
 if(process.env.DEX_STRICT_ARTWORK==='1'){
  const ref=surface==='public'?'main':branch;
  const urls=surface==='public'?[origin+'/'+owner,repo]:[repo+'/tree/'+ref,repo+'/blob/'+ref+'/README.md',stateURL(ref,devices[0],start)];
  for(const url of urls)for(const action of ['row:3','section-3'])await strictHotspot(url,ref,devices[0],action);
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
// Both the rendered geometry and real destination are mandatory.
console.log('PASS: '+results.length+' actual GitHub clicks; '+results.filter(r=>r.httpStatus===null).length+' without observable HTTP response; '+surface+' '+scope+' '+engineName);
