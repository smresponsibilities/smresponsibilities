import {chromium,webkit} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const origin='https://github.com';
const repo='/smresponsibilities/smresponsibilities';
const ref=process.env.DEX_REF||'feat/github-dex-controls-20261211';
const prefix=repo+'/blob/'+ref+'/';
const root=origin+prefix+'README.md';
const out='.scratch/dex-live-github';
await mkdir(out,{recursive:true});
const evidence=[];
function internal(url){const u=new URL(url);return u.origin===origin&&u.pathname.startsWith(prefix+'dex-play/pages/');}
async function rendered(page,url){
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  assert.ok(response?.ok(),'GitHub HTTP '+response?.status()+' '+url);
  const article=page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt*="complete device view"]')}).first();
  await article.waitFor({timeout:30000});
  await stableImage(page,article);
  return article;
}
async function stableImage(page,article){
  const img=article.locator('img[alt*="complete device view"]').first();
  await img.waitFor({state:'visible',timeout:30000});
  await page.waitForFunction(()=>[...document.querySelectorAll('article.markdown-body img[alt*="complete device view"]')].some(el=>el.isConnected&&el.complete&&el.naturalWidth>0&&el.getBoundingClientRect().width>0),null,{timeout:30000});
  return img;
}
async function clickState(page,locator,expected){
  const href=await locator.getAttribute('href');
  assert.ok(href,'missing href');
  const url=new URL(href,page.url()).href;
  assert.ok(internal(url),'external or wrong branch '+url);
  await locator.click();
  await page.waitForURL(u=>u.pathname.endsWith(expected),{timeout:30000});
  assert.ok(internal(page.url()));
  const article=page.locator('article.markdown-body:visible').filter({has:page.locator('img[alt*="complete device view"]')}).first();
  await stableImage(page,article);
  return article;
}
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch();
  try{
    for(const width of [375,430,1024]){
      const page=await browser.newPage({viewport:{width,height:1000},deviceScaleFactor:1,hasTouch:width<500,isMobile:name==='webkit'&&width<500});
      try{
        let article=await rendered(page,root);
        const image=await stableImage(page,article);
        // GitHub can replace the Markdown article during hydration. Take both
        // measurements atomically, from the same connected visible element.
        const geometry=await page.waitForFunction(()=>{
          for(const el of document.querySelectorAll('article.markdown-body img[alt*="complete device view"]')){
            const parent=el.closest('article.markdown-body');
            const b=el.getBoundingClientRect(),p=parent?.getBoundingClientRect();
            if(el.isConnected&&el.complete&&el.naturalWidth>0&&p&&b.width>0&&b.height>0)
              return {x:b.x,width:b.width,height:b.height,parentX:p.x,parentWidth:p.width};
          }
          return false;
        },null,{timeout:30000});
        const g=await geometry.jsonValue();
        assert.ok(g.x>=g.parentX-1&&g.x+g.width<=g.parentX+g.parentWidth+1,'complete view overflow '+JSON.stringify(g));
        await page.screenshot({path:out+'/'+name+'-'+width+'-root.png'});
        for(const name of ['About me','Projects','Work experience','Achievements','Developer Dex'])assert.ok(await article.getByRole('link',{name,exact:true}).first().isVisible(),'missing visible entry '+name);
        assert.ok(await article.getByText('How to use this device — annotated controls',{exact:true}).first().isVisible());
        const guide=article.locator('details').filter({has:article.getByText('How to use this device — annotated controls',{exact:true})}).first();
        assert.equal(await guide.evaluate(el=>el.open),false,'advanced controls should be collapsed initially');
        await guide.locator('summary').first().click();
        await guide.locator('img[alt^="Numbered diagram"]').first().waitFor({state:'visible'});
        await guide.locator('summary').first().click();
        article=await clickState(page,article.getByRole('link',{name:'Projects',exact:true}).first(),'/red/l-1-0-0-on-open.md');
        await article.waitFor();
        article=await clickState(page,article.getByRole('link',{name:'PRODUCTIVITY CALLER',exact:true}).first(),'/red/d-1-0-0-on-open.md');
        await article.waitFor();
        const detail=await stableImage(page,article);
        await page.screenshot({path:out+'/'+name+'-'+width+'-entry.png'});
        article=await clickState(page,detail.locator('..'),'/red/d-1-0-1-on-open.md');
        await article.waitFor();
        article=await clickState(page,article.getByRole('link',{name:'IX',exact:true}).first(),'/scarlet-violet/d-1-0-1-on-open.md');
        await article.waitFor();
        await stableImage(page,article);
        await page.screenshot({path:out+'/'+name+'-'+width+'-gen9.png'});
        article=await clickState(page,article.getByRole('link',{name:'Reset',exact:true}).first(),'/scarlet-violet/m-0-0-0-on-open.md');
        await article.waitFor();
        article=await clickState(page,article.getByRole('link',{name:'Close / lock',exact:true}).first(),'/scarlet-violet/m-0-0-0-on-closed.md');
        const closed=await stableImage(page,article);
        await page.screenshot({path:out+'/'+name+'-'+width+'-closed.png'});
        article=await clickState(page,closed.locator('..'),'/scarlet-violet/m-0-0-0-on-open.md');
        article=await clickState(page,article.getByRole('link',{name:'Power off',exact:true}).first(),'/scarlet-violet/m-0-0-0-off-open.md');
        const off=await stableImage(page,article);
        article=await clickState(page,off.locator('..'),'/scarlet-violet/m-0-0-0-on-open.md');
        evidence.push({engine:name,width,steps:9,final:page.url()});
      }catch(e){
        await page.screenshot({path:out+'/'+name+'-'+width+'-failure.png',fullPage:true}).catch(()=>{});
        evidence.push({engine:name,width,error:String(e),url:page.url()});
      }finally{await page.close();await writeFile(out+'/results.json',JSON.stringify(evidence,null,2));}
    }
  }finally{await browser.close();}
}
assert.equal(evidence.filter(x=>x.error).length,0,JSON.stringify(evidence));
console.log('PASS: actual GitHub page navigation and complete artwork on six engine/viewport combinations');
