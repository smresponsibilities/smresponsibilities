import {chromium,firefox,webkit} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const engine=process.env.DEX_ENGINE||'chromium', mobile=process.env.DEX_VIEWPORT==='mobile';
const base='https://github.com/smresponsibilities/smresponsibilities/blob/'+(process.env.DEX_BRANCH||'fix/profile-spacing-project-logos');
const out='.scratch/dex-float/'+engine+'/'+(mobile?'mobile':'desktop');
await mkdir(out,{recursive:true});
const browser=await ({chromium,firefox,webkit}[engine]).launch();
const context=await browser.newContext({viewport:{width:mobile?390:1280,height:mobile?844:900},hasTouch:mobile,...(mobile&&engine!=='firefox'?{isMobile:true,deviceScaleFactor:2}:{})});
const page=await context.newPage();
const result={engine,mobile,variants:[]};
const variants=['Float left','Float left uppercase','Float left block rows','Float right reverse','Nested sub inline','Font size zero','Sub block zero line height','Sup block zero line height','Sub separate blocks'];
const url=base+'/docs/dex-float-probe.md';
const article=()=>page.locator('article.markdown-body:visible').filter({has:page.getByRole('heading',{name:'Native slice line-box experiments',exact:true})}).first();
try{
 for(const name of variants){
  const rec={name,status:'fail'};result.variants.push(rec);
  try{
   const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});assert.ok(r?.ok(),'HTTP '+r?.status());
   await article().getByRole('heading',{name,exact:true}).waitFor();
   const data=await page.waitForFunction(async name=>{
    const h=[...document.querySelectorAll('article.markdown-body h2')].find(x=>x.textContent.trim()===name&&x.getBoundingClientRect().width);
    if(!h)return false;
    const wrapper=h.parentElement.classList.contains('markdown-heading')?h.parentElement:h;
    const group=wrapper.nextElementSibling;
    if(!group)return false;
    const imgs=[...group.querySelectorAll('img')];if(imgs.length!==188)return false;
    for(const img of imgs)img.loading='eager';
    await Promise.all(imgs.map(img=>img.decode().catch(()=>{})));
    if(!group.isConnected||imgs.some(im=>!im.isConnected||!im.naturalWidth))return false;
    const records=imgs.map(im=>{const r=im.getBoundingClientRect(),s=getComputedStyle(im),p=getComputedStyle(im.parentElement);return {x:r.x,y:r.y,w:r.width,h:r.height,nw:im.naturalWidth,nh:im.naturalHeight,alt:im.alt,href:im.closest('a')?.href,align:im.getAttribute('align'),float:s.cssFloat,padding:[s.paddingLeft,s.paddingRight],line:p.lineHeight,display:s.display};});
    const sorted=[...records].sort((a,b)=>a.y-b.y||a.x-b.x);
    const rows=[];for(const item of sorted){let row=rows.find(r=>Math.abs(r[0].y-item.y)<1);if(!row){row=[];rows.push(row)}row.push(item);}
    const gaps=[],widths=[];for(const [i,row] of rows.entries()){row.sort((a,b)=>a.x-b.x);widths.push(row.at(-1).x+row.at(-1).w-row[0].x);for(let j=1;j<row.length;j++)gaps.push(row[j].x-row[j-1].x-row[j-1].w);if(i)gaps.push(Math.min(...row.map(x=>x.y))-Math.max(...rows[i-1].map(x=>x.y+x.h)));}
    const distortion=records.filter(x=>Math.abs(x.w/x.h-x.nw/x.nh)>.06).length;
    return {count:imgs.length,rows:rows.length,minGap:Math.min(...gaps),maxGap:Math.max(...gaps),widthSpread:Math.max(...widths)-Math.min(...widths),distortion,first:records.slice(0,3),rowCounts:rows.map(r=>r.length),records,groupHTML:group.outerHTML.slice(0,700),bounds:group.getBoundingClientRect().toJSON()};
   },name,{timeout:45000});
   rec.geometry=await data.jsonValue();
   const index=rec.geometry.records.findIndex(r=>/ribbons/i.test(r.alt)&&r.href?.includes('l-3-0-0-on-open.md'));assert.ok(index>=0,'missing Ribbons');
   const heading=article().getByRole('heading',{name,exact:true});
   const section=heading.locator('xpath=../following-sibling::div[1]');
   const group=await section.count()?section:heading.locator('xpath=following-sibling::div[1]');
   const image=group.locator('img').nth(index);
   await image.scrollIntoViewIfNeeded();
   await page.screenshot({path:out+'/'+variants.indexOf(name)+'-art.png'});
   if(mobile)await image.tap();else await image.click();
   await page.waitForURL(u=>u.origin==='https://github.com'&&u.pathname===new URL(base+'/dex-play/pages/red/l-3-0-0-on-open.md').pathname,{timeout:15000});
   await page.getByText('Achievements — choose an entry',{exact:true}).first().waitFor();
   rec.actual=page.url();rec.click='pass';
   const m=rec.geometry;
   rec.status=m.rows===31&&m.maxGap<=1.5&&m.minGap>=-1.5&&m.widthSpread<=2&&m.distortion===0?'pass':'visual-fail';
   await page.screenshot({path:out+'/'+variants.indexOf(name)+'-destination.png'});
  }catch(e){rec.error=String(e);rec.actual=page.url();}
  finally{await writeFile(out+'/results.json',JSON.stringify(result,null,2));console.log(JSON.stringify({name,status:rec.status,error:rec.error,click:rec.click,geometry:rec.geometry&&{rows:rec.geometry.rows,minGap:rec.geometry.minGap,maxGap:rec.geometry.maxGap,widthSpread:rec.geometry.widthSpread,distortion:rec.geometry.distortion,first:rec.geometry.first,groupHTML:rec.geometry.groupHTML}}));}
 }
}finally{await browser.close();}
assert.ok(result.variants.some(v=>v.status==='pass'),'No seamless floated layout passed');
