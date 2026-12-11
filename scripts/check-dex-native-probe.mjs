import {chromium,firefox,webkit} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const engine=process.env.DEX_ENGINE||'chromium', mobile=process.env.DEX_VIEWPORT==='mobile';
const ref=process.env.DEX_BRANCH||'fix/profile-spacing-project-logos';
const base='https://github.com/smresponsibilities/smresponsibilities/blob/'+ref;
const out='.scratch/dex-native-probe/'+engine+'/'+(mobile?'mobile':'desktop');
await mkdir(out,{recursive:true});
const browser=await ({chromium,firefox,webkit}[engine]).launch();
const context=await browser.newContext({viewport:{width:mobile?390:1280,height:mobile?844:900},hasTouch:mobile,...(mobile&&engine!=='firefox'?{isMobile:true,deviceScaleFactor:2}:{})});
const page=await context.newPage(), evidence={engine,mobile,ref,variants:[]};
const article=()=>page.locator('article.markdown-body').first();
async function visit(file){
 const r=await page.goto(base+'/'+file,{waitUntil:'domcontentloaded',timeout:60000});
 assert.ok(r?.ok(),'HTTP '+r?.status()+' '+file);
 await article().waitFor();
}
function region(heading){
 return article().getByRole('heading',{name:heading,exact:true});
}
try{
 await visit('docs/dex-native-probe.md');
 evidence.sanitization=await article().evaluate(a=>({
  map:a.querySelectorAll('map').length,area:a.querySelectorAll('area').length,
  usemap:a.querySelector('img[alt="map probe"]')?.getAttribute('usemap'),
  inlineSvg:a.querySelectorAll('svg[viewBox="0 0 200 60"]').length,
  object:a.querySelectorAll('object').length,
  styleProbe:[...a.querySelectorAll('span')].find(e=>e.textContent==='style probe')?.getAttribute('style')??null,
  mapImageHTML:a.querySelector('img[alt="map probe"]')?.parentElement.outerHTML.slice(0,2000)
 }));
 await page.screenshot({path:out+'/sanitizer.png',fullPage:true});
 const variants=['Inline top rows (94 percent)','Inline div rows (100 percent)','Inline top rows (100 percent)','Single-cell table baseline'];
 for(const [i,name] of variants.entries()){
  await visit('docs/dex-native-slices.md');
  const heading=region(name);
  await heading.scrollIntoViewIfNeeded();
  // GitHub may wrap headings in a markdown-heading div. Select only the following section.
  const group=await heading.evaluateHandle(h=>{
   let n=(h.parentElement.classList.contains('markdown-heading')?h.parentElement:h).nextElementSibling;
   const nodes=[];
   while(n&&!n.matches('h2,.markdown-heading')&&!n.querySelector('h2')){nodes.push(n);n=n.nextElementSibling;}
   return nodes;
  });
  const rec={name,source:page.url(),status:'fail'};evidence.variants.push(rec);
  try{
   const m=await page.evaluate(async nodes=>{
    const imgs=nodes.flatMap(n=>[...n.querySelectorAll('img')]);
    for(const im of imgs){im.loading='eager';await im.decode().catch(()=>{});}
    const rows=[];let row=[];
    for(const n of nodes){
     const walker=document.createTreeWalker(n,NodeFilter.SHOW_ELEMENT);
     while(walker.nextNode()){
      const el=walker.currentNode;
      if(el.tagName==='BR'){if(row.length)rows.push(row);row=[];}
      if(el.tagName==='IMG'){
       const r=el.getBoundingClientRect();
       row.push({x:r.x,y:r.y,w:r.width,h:r.height,nw:el.naturalWidth,nh:el.naturalHeight,alt:el.alt,href:el.closest('a')?.href});
      }
     }
     if(row.length){rows.push(row);row=[];}
    }
    const gaps=[],wraps=[],distortion=[],widths=[];
    for(const [i,r] of rows.entries()){
     widths.push(Math.max(...r.map(x=>x.x+x.w))-Math.min(...r.map(x=>x.x)));
     for(const [j,x] of r.entries()){
      if(!x.nw||!x.nh||Math.abs(x.w/x.h-x.nw/x.nh)>0.06)distortion.push({i,j});
      if(j){const prev=r[j-1];gaps.push(x.x-prev.x-prev.w);if(Math.abs(x.y-prev.y)>1.5)wraps.push({i,j});}
     }
     if(i){const prev=rows[i-1];gaps.push(Math.min(...r.map(x=>x.y))-Math.max(...prev.map(x=>x.y+x.h)));}
    }
    return {count:imgs.length,rows:rows.length,maxGap:Math.max(...gaps),minGap:Math.min(...gaps),wraps,distortion,widthSpread:Math.max(...widths)-Math.min(...widths),viewport:innerWidth,table:nodes.some(n=>n.matches('table')||n.querySelector('table')),tableBorders:nodes.flatMap(n=>[...n.querySelectorAll('td')]).map(e=>getComputedStyle(e).borderTopWidth),rowMetrics:rows};
   },group);
   rec.geometry=m;
   await page.screenshot({path:out+'/variant-'+i+'.png',fullPage:true});
   const target=await page.evaluateHandle(nodes=>nodes.flatMap(n=>[...n.querySelectorAll('img')]).find(im=>/ribbons/i.test(im.alt)&&im.closest('a')?.getAttribute('href')?.includes('l-3-0-0-on-open.md')),group);
   const el=target.asElement();assert.ok(el,'no rendered Ribbons image');
   await el.scrollIntoViewIfNeeded();
   if(mobile)await el.tap();else await el.click();
   await page.waitForURL(u=>u.origin==='https://github.com'&&decodeURI(u.pathname)===new URL(base+'/dex-play/pages/red/l-3-0-0-on-open.md').pathname,{timeout:20000});
   await article().getByText('Achievements — choose an entry',{exact:true}).first().waitFor();
   rec.click='pass';
   rec.actual=page.url();
   await page.screenshot({path:out+'/destination-'+i+'.png'});
   rec.status=m.rows===31&&m.maxGap<=1.5&&m.minGap>=-1.5&&m.wraps.length===0&&m.distortion.length===0&&m.widthSpread<=2&&!m.table?'pass':'visual-fail';
  }catch(e){rec.error=String(e);rec.actual=page.url();}
  finally{await writeFile(out+'/results.json',JSON.stringify(evidence,null,2));}
 }
}finally{await browser.close();await writeFile(out+'/results.json',JSON.stringify(evidence,null,2));}
assert.ok(evidence.variants.some(v=>v.status==='pass'),'No seamless native slice candidate passed actual GitHub geometry and pointer/touch checks');
