import {chromium,firefox,webkit} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const engine=process.env.DEX_ENGINE||'chromium',mobile=process.env.DEX_VIEWPORT==='mobile';
const base='https://github.com/smresponsibilities/smresponsibilities/blob/'+(process.env.DEX_BRANCH||'fix/profile-spacing-project-logos');
const out='.scratch/dex-compact/'+engine+'/'+(mobile?'mobile':'desktop');
await mkdir(out,{recursive:true});
const browser=await ({chromium,firefox,webkit}[engine]).launch();
const context=await browser.newContext({viewport:{width:mobile?390:1280,height:mobile?844:900},hasTouch:mobile,...(mobile&&engine!=='firefox'?{isMobile:true,deviceScaleFactor:2}:{})});
const page=await context.newPage(),result={engine,mobile,variants:[]};
const url=base+'/docs/dex-compact-probe.md';
const names=['Zero strut, compact anchors','Zero strut, middle alignment','Zero strut, deepest compact anchors'];
const target=base+'/dex-play/pages/red/l-3-0-0-on-open.md';
async function getGeometry(name){
 return await (await page.waitForFunction(async name=>{
  const h=[...document.querySelectorAll('article.markdown-body h2')].find(x=>x.textContent.trim()===name&&x.getBoundingClientRect().width);
  if(!h)return false;
  const wrapper=h.parentElement.classList.contains('markdown-heading')?h.parentElement:h;
  const group=wrapper.nextElementSibling;
  if(!group)return false;
  const imgs=[...group.querySelectorAll('img')];if(imgs.length!==188)return false;
  imgs.forEach(i=>i.loading='eager');await Promise.all(imgs.map(i=>i.decode().catch(()=>{})));
  if(imgs.some(i=>!i.isConnected||!i.naturalWidth))return false;
  const top=imgs[0].getBoundingClientRect().top+window.scrollY;
  window.scrollTo(0,Math.max(0,top-28));
  const tiles=imgs.map((im,index)=>{const r=im.getBoundingClientRect(),s=getComputedStyle(im.parentElement);const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {index,x:r.x,y:r.y,w:r.width,h:r.height,src:im.getAttribute('src'),alt:im.alt,href:im.closest('a')?.href,hit:hit?.closest('a')?.href||null,line:s.lineHeight,font:s.fontSize,visible:r.y>=0&&r.y+r.height<=innerHeight};});
  return {tiles,viewport:innerWidth,height:innerHeight,html:group.outerHTML.slice(0,180)};
 },name,{timeout:45000})).jsonValue();
}
try{
 for(const [vi,name] of names.entries()){
  const rec={name,status:'fail'};result.variants.push(rec);
  try{
   const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});assert.ok(r&&(r.ok()||r.status()===304),'HTTP '+r?.status());
   let g=await getGeometry(name);rec.geometry=g;
   const specs=await Promise.all(g.tiles.map(async t=>{const source=await readFile('dex-play/art/'+t.src.split('/').at(-1),'utf8');return source.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number)}));
   const first=g.tiles[0],scale=first.w/specs[0][2];let maxGap=0,maxOverlap=0,maxError=0,row=null;
   const mismatches=[];
   for(const [i,t] of g.tiles.entries()){
    const [x,y,w,h]=specs[i];
    maxError=Math.max(maxError,Math.abs(t.x-first.x-x*scale),Math.abs(t.y-first.y-y*scale),Math.abs(t.w-w*scale),Math.abs(t.h-h*scale));
    if(!row||row.y!==y){if(row){const gap=t.y-row.bottom;maxGap=Math.max(maxGap,gap);maxOverlap=Math.max(maxOverlap,-gap);}row={y,bottom:t.y+t.h,last:null};}
    if(row.last){const gap=t.x-row.last.x-row.last.w;maxGap=Math.max(maxGap,gap);maxOverlap=Math.max(maxOverlap,-gap);}
    row.bottom=Math.max(row.bottom,t.y+t.h);row.last=t;
    if(t.alt&&t.visible&&t.hit!==t.href)mismatches.push({alt:t.alt,h:t.h,index:i,hit:t.hit,href:t.href});
   }
   rec.metrics={maxGap,maxOverlap,maxError,mismatches,visible:g.tiles.filter(t=>t.visible).length,font:first.font,line:first.line};
   await page.screenshot({path:out+'/'+vi+'-art.png'});
   for(const prefix of ['RIBBONS:','Ribbons:']){
    g=await getGeometry(name);
    const tile=g.tiles.filter(t=>t.alt.startsWith(prefix)).sort((a,b)=>b.w*b.h-a.w*a.h)[0];
    assert.ok(tile,'missing '+prefix);const x=tile.x+tile.w/2,y=tile.y+tile.h/2;
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    await page.waitForURL(u=>u.origin==='https://github.com'&&u.pathname===new URL(target).pathname,{timeout:12000});
    await page.getByText('Achievements — choose an entry',{exact:true}).first().waitFor();
    rec[prefix]={actual:page.url(),x,y};
    await page.screenshot({path:out+'/'+vi+'-'+(prefix==='RIBBONS:'?'screen':'hardware')+'.png'});
    const response=await page.goto(url,{waitUntil:'domcontentloaded'});assert.ok(response&&(response.ok()||response.status()===304));
   }
   rec.status=maxGap<=1.5&&maxOverlap<=1.5&&maxError<=2&&first.line==='0px'?'pass':'visual-fail';
  }catch(e){rec.error=String(e);rec.actual=page.url();}
  finally{await writeFile(out+'/results.json',JSON.stringify(result,null,2));console.log(JSON.stringify({name,status:rec.status,error:rec.error,metrics:rec.metrics&&{...rec.metrics,mismatches:rec.metrics.mismatches.slice(0,10)},screen:rec['RIBBONS:'],hardware:rec['Ribbons:']}));}
 }
}finally{await browser.close();}
assert.ok(result.variants.some(v=>v.status==='pass'),'No compact native layout passed both real Ribbons taps and geometry');
