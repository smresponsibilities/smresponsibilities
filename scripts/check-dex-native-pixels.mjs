import {chromium,firefox,webkit} from 'playwright';
import {PNG} from 'pngjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import assert from 'node:assert/strict';
import {devices,friendly,initial,pathFor,key,transition,sliceSpecs} from './dex-nav-oracle.mjs';
import {sections} from './dex-content.mjs';

const engineName=process.env.DEX_ENGINE||'chromium',mobile=process.env.DEX_VIEWPORT==='mobile';
const branch=process.env.DEX_BRANCH||'fix/profile-spacing-project-logos';
const scope=process.env.DEX_NATIVE_SCOPE||'full',surface=process.env.DEX_SURFACE||'candidate';
const repo='https://github.com/smresponsibilities/smresponsibilities';
const url=(d,s)=>repo+'/blob/'+branch+'/'+pathFor(d,s);
const normalize=u=>decodeURI(new URL(u).pathname)+new URL(u).hash;
const browser=await ({chromium,firefox,webkit}[engineName]).launch();
const out='.scratch/dex-native-pixels/'+scope+'/'+surface+'/'+engineName+'/'+(mobile?'mobile':'desktop');
await mkdir(out,{recursive:true});
const records=[],cache=new Map();
let context,page,refPage,serial=0;
const article=()=>page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt^="Dex tile:"], img[alt*="complete device view"]')}).first();
const tileLocator=i=>article().locator('img[alt^="Dex tile:"]').nth(i);
const tag=(d,s)=>d.id+'-'+key(s);
async function source(d,s){
 const file=pathFor(d,s);
 if(!cache.has(file)){
  const body=await readFile(file,'utf8');
  const specs=await sliceSpecs(body,file,d,s);
  const reference=s.open?body.match(/<!-- DEX-REFERENCE: ([^ ]+) -->/)?.[1]:resolve(dirname(file),body.match(/<img src="([^"]+)"[^>]*alt="[^"]*complete device view"/)?.[1]||'');
  assert.ok(reference,'missing intact reference '+file);
  const svg=await readFile(reference);
  const rasterPath=s.open?body.match(/<!-- DEX-RASTER-REFERENCE: ([^ ]+) -->/)?.[1]:null;
  if(s.open)assert.ok(rasterPath,'missing intact raster master '+file);
  const raster=rasterPath?await readFile(rasterPath):null;
  cache.set(file,{specs,svg,reference,raster,rasterPath});
 }
 return cache.get(file);
}
async function visit(u,d,s){
 const response=await page.goto(u,{waitUntil:'domcontentloaded',timeout:60000});
 assert.ok(response&&(response.ok()||response.status()===304),'HTTP '+response?.status()+' '+u);
 const a=article();await a.waitFor({timeout:30000});
 const marker=!s.open?'This device is closed.':!s.power?'The screen is off.':s.mode==='m'?d.region+' · '+d.games+' · Main menu':s.mode==='l'?friendly[s.section]+' — choose an entry':s.page?sections[s.section].items[s.item].facts[0]:sections[s.section].items[s.item].copy;
 await a.getByText(marker,{exact:false}).first().waitFor({timeout:30000});
 return await geometry(d,s);
}
async function geometry(d,s){
 const {specs,reference}=await source(d,s);
 const names=s.open?specs.map(sp=>sp.src.split('/').at(-1)):[reference.split('/').at(-1)];
 const result=await (await page.waitForFunction(({count,open,names})=>{
  for(const a of document.querySelectorAll('article.markdown-body')){
   const imgs=[...a.querySelectorAll(open?'img[alt^="Dex tile:"]':'img[alt*="complete device view"]')];
   if(imgs.length!==count||!imgs[0]?.getBoundingClientRect().width||imgs.some((im,i)=>!im.getAttribute('src')?.endsWith(names[i])))continue;
   imgs.forEach(i=>i.loading='eager');
   if(imgs.some(i=>!i.isConnected||!i.complete||!i.naturalWidth))continue;
   const root=open?imgs[0].closest('div')?.parentElement:imgs[0];
   if(!root||imgs.some(i=>!root.contains(i)))continue;
   const box=root.getBoundingClientRect();
   let bg='transparent';
   for(let e=root;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;if(c!=='transparent'&&c!=='rgba(0, 0, 0, 0)'){bg=c;break;}}
   return {box:box.toJSON(),bg,viewport:{w:innerWidth,h:innerHeight},tiles:imgs.map(i=>({box:i.getBoundingClientRect().toJSON(),src:i.getAttribute('src'),href:i.closest('a')?.href,line:getComputedStyle(i.parentElement).lineHeight,table:!!i.closest('table')}))};
  }
  return false;
 },{count:s.open?specs.length:1,open:s.open,names},{timeout:45000})).jsonValue();
 const first=result.tiles[0].box;
 if(!s.open){assert.ok(Math.abs(first.width/first.height-d.width/d.height)<.025,'closed pose ratio');return {...result,scale:first.width/d.width,maxGap:0,maxOverlap:0,maxEdge:0};}
 const scale=first.width/specs[0].box[2];let maxGap=0,maxOverlap=0,maxEdge=0,row=null;
 for(const [i,sp] of specs.entries()){
  const t=result.tiles[i],b=t.box,[x,y,w,h]=sp.box;
  assert.ok(t.src?.endsWith(sp.src.split('/').at(-1)),'stale or wrong tile '+i);
  assert.equal(t.table,false,'table inserted');
  assert.equal(t.line,'0px','line-height regression');
  assert.ok(b.width>0&&b.height>0&&b.left>=-1&&b.right<=result.viewport.w+1,'tile outside viewport '+i);
  assert.equal(new URL(t.href).origin,'https://github.com','external anchor '+i);
  assert.equal(normalize(t.href),normalize(url(d,sp.action?transition(s,sp.action):s)),'wrong rendered anchor '+i);
  maxEdge=Math.max(maxEdge,Math.abs(b.x-first.x-x*scale),Math.abs(b.y-first.y-y*scale),Math.abs(b.width-w*scale),Math.abs(b.height-h*scale));
  if(!row||row.y!==y){
   if(row){const gap=b.y-row.bottom;maxGap=Math.max(maxGap,gap);maxOverlap=Math.max(maxOverlap,-gap);}
   row={y,bottom:b.bottom,last:null};
  }
  if(row.last){const gap=b.x-row.last.right;maxGap=Math.max(maxGap,gap);maxOverlap=Math.max(maxOverlap,-gap);}
  row.bottom=Math.max(row.bottom,b.bottom);row.last=b;
 }
 assert.ok(maxGap<=1.5&&maxOverlap<=1.5&&maxEdge<=2,'seam/wrap/scale regression '+JSON.stringify({maxGap,maxOverlap,maxEdge}));
 return {...result,scale,maxGap,maxOverlap,maxEdge};
}
const rootLocator=s=>s.open?tileLocator(0).locator('xpath=ancestor::div[2]'):article().locator('img[alt*="complete device view"]').first();
async function centerArtwork(s){
 await page.waitForFunction(async open=>{
  const im=[...document.querySelectorAll('article.markdown-body img')].find(i=>i.alt.startsWith(open?'Dex tile:':'')&&(open||i.alt.includes('complete device view'))&&i.getBoundingClientRect().width>0);
  if(!im)return false;const root=open?im.closest('div')?.parentElement:im;if(!root)return false;
  root.scrollIntoView({block:'center',inline:'center'});
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  return root.isConnected;
 },s.open,{timeout:15000});
 return rootLocator(s);
}
// A single global subpixel translation is allowed for screenshot clip rounding.
// No row-by-row image alignment, inpainting, cropping away seams or image rewriting.
function compare(actual,expected){
 const a=PNG.sync.read(actual),e=PNG.sync.read(expected);
 assert.ok(Math.abs(a.width-e.width)<=3&&Math.abs(a.height-e.height)<=3,'reference screenshot dimensions differ');
 let best={score:Infinity,dx:0,dy:0};
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  let sum=0,n=0;
  for(let y=2;y<Math.min(a.height,e.height)-2;y+=3)for(let x=2;x<Math.min(a.width,e.width)-2;x+=3){
   const i=(y*a.width+x)*4,j=((y+dy)*e.width+x+dx)*4;
   sum+=Math.abs(a.data[i]-e.data[j])+Math.abs(a.data[i+1]-e.data[j+1])+Math.abs(a.data[i+2]-e.data[j+2]);n+=3;
  }
  const score=sum/Math.max(n,1);if(score<best.score)best={score,dx,dy};
 }
 const {dx,dy}=best,bg=[e.data[0],e.data[1],e.data[2]],diff=new PNG({width:a.width,height:a.height});
 let n=0,sum=0,bad=0,ink=0,missing=0,worstRowMissing=0,worstColMissing=0,interior=0,interiorMissing=0,worstInteriorRowMissing=0,worstInteriorColMissing=0;
 const colInk=new Uint32Array(a.width),colMissing=new Uint32Array(a.width),colInterior=new Uint32Array(a.width),colInteriorMissing=new Uint32Array(a.width);
 const foreground=j=>Math.max(Math.abs(e.data[j]-bg[0]),Math.abs(e.data[j+1]-bg[1]),Math.abs(e.data[j+2]-bg[2]))>=30;
 for(let y=0;y<a.height;y++){
  let rowInk=0,rowMissing=0,rowInterior=0,rowInteriorMissing=0;
  for(let x=0;x<a.width;x++){
   const i=(y*a.width+x)*4,xx=x+dx,yy=y+dy;
   if(xx<0||yy<0||xx>=e.width||yy>=e.height){diff.data.set([0,0,0,255],i);continue;}
   const j=(yy*e.width+xx)*4;
   const d0=Math.abs(a.data[i]-e.data[j]),d1=Math.abs(a.data[i+1]-e.data[j+1]),d2=Math.abs(a.data[i+2]-e.data[j+2]),delta=Math.max(d0,d1,d2);
   n++;sum+=d0+d1+d2;if(delta>=45)bad++;
   const fg=foreground(j);
   const gone=Math.max(Math.abs(a.data[i]-bg[0]),Math.abs(a.data[i+1]-bg[1]),Math.abs(a.data[i+2]-bg[2]))<=12;
   const inner=fg&&xx>=2&&xx<e.width-2&&yy>=2&&yy<e.height-2&&foreground(j-8)&&foreground(j+8)&&foreground(j-2*e.width*4)&&foreground(j+2*e.width*4);
   if(inner){interior++;rowInterior++;colInterior[x]++;if(gone){interiorMissing++;rowInteriorMissing++;colInteriorMissing[x]++;}}
   if(fg){ink++;rowInk++;colInk[x]++;if(gone){missing++;rowMissing++;colMissing[x]++;}}
   const grey=Math.round((e.data[j]+e.data[j+1]+e.data[j+2])/3*.55);
   diff.data.set(delta>=45?[255,45,45,255]:[grey,grey,grey,255],i);
  }
  if(rowInk>=a.width*.12)worstRowMissing=Math.max(worstRowMissing,rowMissing/rowInk);
  if(rowInterior>=a.width*.12)worstInteriorRowMissing=Math.max(worstInteriorRowMissing,rowInteriorMissing/rowInterior);
 }
 for(let x=0;x<a.width;x++){if(colInk[x]>=a.height*.12)worstColMissing=Math.max(worstColMissing,colMissing[x]/colInk[x]);if(colInterior[x]>=a.height*.12)worstInteriorColMissing=Math.max(worstInteriorColMissing,colInteriorMissing[x]/colInterior[x]);}
 return {metrics:{width:a.width,height:a.height,dx,dy,mean:sum/(3*Math.max(n,1)),badRatio:bad/Math.max(n,1),missingInk:missing/Math.max(ink,1),worstRowMissing,worstColMissing,interiorMissing:interiorMissing/Math.max(interior,1),worstInteriorRowMissing,worstInteriorColMissing},diff:PNG.sync.write(diff)};
}
async function pixels(d,s,label){
 const root=await centerArtwork(s);
 const g=await geometry(d,s),{svg,raster}=await source(d,s);
 const name=String(++serial).padStart(4,'0')+'-'+label+'-'+tag(d,s);
 let actual;
 for(let attempt=0;attempt<3;attempt++){
  try{actual=await root.screenshot({path:out+'/'+name+'-actual.png',scale:'device',animations:'disabled',timeout:15000});break;}
  catch(e){if(attempt===2)throw e;await centerArtwork(s);}
 }
 const current=await geometry(d,s);
 const first=current.tiles[0].box,b=current.box;
 assert.ok(Math.abs(b.width-g.box.width)<=1&&Math.abs(b.height-g.box.height)<=1,'artwork moved during capture');
 const decoded=PNG.sync.read(actual),bg=current.bg==='transparent'?'rgb('+[decoded.data[0],decoded.data[1],decoded.data[2]].join(',')+')':current.bg;
 const left=first.x-b.x,top=first.y-b.y,w=first.width,h=s.open?w*d.height/d.width:first.height;
 await refPage.setViewportSize({width:Math.ceil(b.width)+2,height:Math.ceil(b.height)+2});
 async function reference(bytes,mime,suffix){
  await refPage.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0}</style><div id="ref" style="position:relative;overflow:hidden;width:'+b.width+'px;height:'+b.height+'px;background:'+bg+'"><img style="position:absolute;display:block;left:'+left+'px;top:'+top+'px;width:'+w+'px;height:'+h+'px" src="data:'+mime+';base64,'+bytes.toString('base64')+'"></div>');
  await refPage.locator('img').evaluate(i=>i.decode());
  return await refPage.locator('#ref').screenshot({path:out+'/'+name+'-'+suffix+'.png',scale:'device',animations:'disabled'});
 }
 const expected=await reference(raster||svg,raster?'image/png':'image/svg+xml','reference');
 const {metrics,diff}=compare(actual,expected);await writeFile(out+'/'+name+'-diff.png',diff);
 const original=raster?await reference(svg,'image/svg+xml','original-svg'):expected;
 const parity=compare(expected,original);
 await writeFile(out+'/'+name+'-source-diff.png',parity.diff);
 const rec={type:'pixels',label,device:d.id,state:key(s),url:page.url(),geometry:{maxGap:current.maxGap,maxOverlap:current.maxOverlap,maxEdge:current.maxEdge,tiles:current.tiles.length},metrics,sourceParity:parity.metrics,screenshots:[name+'-actual.png',name+'-reference.png',name+'-diff.png',...(raster?[name+'-original-svg.png',name+'-source-diff.png']:[])],status:'fail'};
 records.push(rec);await save();
 const acceptable=(m,mean,bad,missing,seam)=>m.mean<=mean&&m.badRatio<=bad&&m.interiorMissing<=missing&&m.worstInteriorRowMissing<=seam&&m.worstInteriorColMissing<=seam;
 assert.ok(acceptable(metrics,3,.025,.0015,.12),'actual artwork differs from complete raster master '+JSON.stringify(metrics));
 assert.ok(acceptable(parity.metrics,4,.04,.003,.18),'raster master differs from original SVG '+JSON.stringify(parity.metrics));
 rec.status='pass';await save();return current;
}
function physicalZones(d,s){
 const m=d.screens.find(x=>x.role==='main'),unit=m.h/7,z=[];
 const rowAction=i=>{if(i===0)return 'menu';if(s.mode==='m')return 'row:'+(i-1);if(s.mode==='l'){const count=sections[s.section].items.length,start=Math.max(0,Math.min(s.item-2,count-5)),n=start+i-1;return n<count?'row:'+n:null;}return null;};
 for(let i=0;i<6;i++)z.push({id:'screen-'+i,x:m.x,y:m.y+unit*i,w:m.w,h:unit,action:s.power?rowAction(i):null});
 for(let i=0;i<2;i++)z.push({id:'screen-nav-'+i,x:m.x+m.w*i/2,y:m.y+unit*6,w:m.w/2,h:unit,action:s.power?(i===0?'back':s.mode==='d'?'right':'menu'):null});
 for(const c of d.controls)z.push({...c,action:s.power||c.action==='power'?c.action:null});
 return z;
}
function at(specs,x,y){return specs.find(({box:b})=>x>=b[0]&&x<b[0]+b[2]&&y>=b[1]&&y<b[1]+b[3]);}
async function hitAudit(d,s,label){
 if(!s.open)return;
 await centerArtwork(s);
 const {specs}=await source(d,s),g=await geometry(d,s),points=[];
 for(const sp of specs){
  const b=sp.box;points.push({id:'tile-'+sp.index,index:sp.index,fx:.5,fy:.5,expected:url(d,sp.action?transition(s,sp.action):s)});
 }
 for(const z of physicalZones(d,s))for(const fx of [.1,.5,.9])for(const fy of [.1,.5,.9]){
  const x=z.x+z.w*fx,y=z.y+z.h*fy,sp=at(specs,x,y);
  assert.ok(sp,'uncovered point '+z.id);
  points.push({id:z.id+'@'+fx+','+fy,index:sp.index,fx:(x-sp.box[0])/sp.box[2],fy:(y-sp.box[1])/sp.box[3],expected:url(d,z.action?transition(s,z.action):s)});
 }
 // Inspect each group of points in its own actual viewport. The whole device
 // need not fit into a short browser window. Retry only transient DOM replacement.
 const observed=[];
 const groups=new Map();
 for(const p of points){if(!groups.has(p.index))groups.set(p.index,[]);groups.get(p.index).push(p);}
 for(const [index,group] of groups){
  const name=specs[index].src.split('/').at(-1);
  const rows=await (await page.waitForFunction(async ({index,name,group})=>{
   for(const a of document.querySelectorAll('article.markdown-body')){
    const im=a.querySelectorAll('img[alt^="Dex tile:"]')[index];
    if(!im||!im.getAttribute('src')?.endsWith(name)||!im.complete||!im.naturalWidth||!im.getBoundingClientRect().width)continue;
    im.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    if(!im.isConnected)continue;
    const r=im.getBoundingClientRect();
    const samples=group.map(p=>{
     const x=r.x+p.fx*r.width,y=r.y+p.fy*r.height,hit=document.elementFromPoint(x,y);
     return {...p,x,y,actual:hit?.closest('a')?.href||null,hitTag:hit?.tagName||null,visible:x>=0&&y>=0&&x<innerWidth&&y<innerHeight};
    });
    if(samples.every(p=>p.visible))return samples;
   }
   return false;
  },{index,name,group},{timeout:15000})).jsonValue();
  observed.push(...rows);
 }
 const wrong=observed.filter(p=>!p.actual||new URL(p.actual).origin!=='https://github.com'||normalize(p.actual)!==normalize(p.expected));
 const rec={type:'hit-audit',label,device:d.id,state:key(s),url:page.url(),points:observed.length,wrong,observed,status:wrong.length?'fail':'pass'};
 records.push(rec);await save();
 assert.equal(wrong.length,0,'wrong hit targets '+JSON.stringify(wrong.slice(0,5)));
}
async function press(u,d,s,z){
 const rec={type:'physical-press',device:d.id,state:key(s),id:z.id,action:z.action,start:u,expected:url(d,transition(s,z.action)),status:'fail'};
 records.push(rec);await save();
 try{
  await visit(u,d,s);const {specs}=await source(d,s),x=z.x+z.w/2,y=z.y+z.h/2,sp=at(specs,x,y);
  assert.ok(sp&&sp.action===z.action,'wrong source hotspot '+z.id);
  const point=await (await page.waitForFunction(async ({index,filename,fx,fy,expected})=>{
   for(const a of document.querySelectorAll('article.markdown-body')){
    const im=a.querySelectorAll('img[alt^="Dex tile:"]')[index];
    if(!im||!im.getAttribute('src')?.endsWith(filename)||!im.complete||!im.naturalWidth)continue;
    im.scrollIntoView({block:'center',inline:'center'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    if(!im.isConnected)continue;
    const b=im.getBoundingClientRect(),px=b.x+fx*b.width,py=b.y+fy*b.height,hit=document.elementFromPoint(px,py)?.closest('a')?.href||null;
    if(px>=0&&py>=0&&px<innerWidth&&py<innerHeight)return {px,py,hit};
   }
   return false;
  },{index:sp.index,filename:sp.src.split('/').at(-1),fx:(x-sp.box[0])/sp.box[2],fy:(y-sp.box[1])/sp.box[3],expected:rec.expected},{timeout:15000})).jsonValue();
  const {px,py,hit}=point;rec.point={px,py,source:{x,y}};rec.hit=hit;
  assert.ok(hit&&new URL(hit).origin==='https://github.com'&&new URL(hit).pathname.startsWith('/smresponsibilities/smresponsibilities/blob/'+branch+'/dex-play/pages/'),'non-native or missing physical hit');
  const stem=String(++serial).padStart(4,'0')+'-'+d.id+'-'+z.id;
  await page.screenshot({path:out+'/'+stem+'-before.png',scale:'device'});
  if(mobile)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);
  await page.waitForURL(u=>u.origin==='https://github.com'&&normalize(u.href)===normalize(hit),{timeout:15000});
  assert.equal(normalize(page.url()),normalize(rec.expected),'physical click opened wrong state');
  const target=transition(s,z.action),marker=!target.open?'This device is closed.':!target.power?'The screen is off.':target.mode==='m'?d.region+' · '+d.games+' · Main menu':target.mode==='l'?friendly[target.section]+' — choose an entry':target.page?sections[target.section].items[target.item].facts[0]:sections[target.section].items[target.item].copy;
  await article().getByText(marker,{exact:false}).first().waitFor({timeout:30000});
  await geometry(d,target);
  await page.screenshot({path:out+'/'+stem+'-after.png',scale:'device'});
  rec.actual=page.url();rec.screenshots=[stem+'-before.png',stem+'-after.png'];rec.status='pass';
 }catch(e){rec.error=String(e);rec.actual=page.url();}
 finally{await save();}
}
async function save(){await writeFile(out+'/results.json',JSON.stringify(records,null,2));}
async function guarded(label,fn){try{await fn();}catch(e){records.push({type:'failure',label,url:page?.url(),error:String(e),status:'fail'});await save();console.log('FAIL '+label+' '+String(e));}}
const widths=scope==='root'?[mobile?390:1280]:mobile?[320,390,430]:[1280],themes=scope==='root'?['dark']:['dark','light'];
const roots=surface==='public'?['https://github.com/smresponsibilities',repo]:[repo+'/tree/'+branch,repo+'/blob/'+branch+'/README.md'];
try{
 for(const width of widths)for(const theme of themes){
  context=await browser.newContext({viewport:{width,height:mobile?844:900},hasTouch:mobile,colorScheme:theme,...(mobile&&engineName!=='firefox'?{isMobile:true,deviceScaleFactor:3}:{})});
  page=await context.newPage();refPage=await context.newPage();
  const red=devices[0],label=theme+'-'+width;
  try{
   for(const [i,u] of roots.entries()){
    await guarded(label+' root pixels '+i,async()=>{await visit(u,red,initial);await pixels(red,initial,label+'-root-'+i);});
    await guarded(label+' root hits '+i,async()=>{await visit(u,red,initial);await hitAudit(red,initial,label+'-root-'+i);});
    if(scope==='root'||(theme==='dark'&&width===(mobile?390:1280))){
     for(const z of physicalZones(red,initial).filter(z=>z.action==='row:3'||z.action==='section-3'))await press(u,red,initial,z);
    }
   }
   if(scope==='root')continue;
   for(const d of devices){
    const states=[initial,{...initial,mode:'l',section:3},{...initial,mode:'d',section:3},{...initial,mode:'d',section:3,page:1},{...initial,power:false},{...initial,open:false}];
    for(const s of states){await guarded(label+' pixels '+tag(d,s),async()=>{await visit(url(d,s),d,s);await pixels(d,s,label);});await guarded(label+' hits '+tag(d,s),async()=>{await visit(url(d,s),d,s);await hitAudit(d,s,label);});}
    if(theme==='dark'&&width===(mobile?390:1280)){
     for(const z of physicalZones(d,initial).filter(z=>z.action))await press(url(d,initial),d,initial,z);
     const detail={...initial,mode:'d',section:3};
     for(const z of physicalZones(d,detail).filter(z=>z.id.startsWith('screen-nav-')))await press(url(d,detail),d,detail,z);
    }
   }
  }finally{await context.close();}
 }
}finally{await browser.close();await save();}
const failed=records.filter(r=>r.status!=='pass');
console.log(JSON.stringify({engineName,mobile,scope,surface,records:records.length,failed:failed.length,examples:failed.slice(0,5).map(r=>({type:r.type,label:r.label,device:r.device,id:r.id,error:r.error,metrics:r.metrics,wrong:r.wrong?.slice(0,3),actual:r.actual}))},null,2));
assert.ok(records.some(r=>r.type==='pixels'&&r.status==='pass'),'zero pixel matches');
assert.ok(records.some(r=>r.type==='physical-press'&&r.status==='pass'),'zero actual device presses');
assert.equal(failed.length,0,'native pixel / physical interaction acceptance failed');
