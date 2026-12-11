import {readFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {chromium,webkit} from 'playwright';
const manifest=JSON.parse(await readFile('dex-assets/manifest.json','utf8'));
await mkdir('.scratch/dex-responsive',{recursive:true});
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});
  try{
    const page=await browser.newPage();
    await page.route('https://dex.test/**',async route=>{
      const path=new URL(route.request().url()).pathname.slice(1);
      try{await route.fulfill({body:await readFile(path),contentType:path.endsWith('.svg')?'image/svg+xml':'text/html'});}
      catch{await route.fulfill({status:404,body:'Not found'});}
    });
    for(const d of manifest.devices){
      const path='dex-play/pages/'+d.id+'/m-0-0-0-on-open.md';
      const md=await readFile(path,'utf8');
      const primary=md.match(/<p align="center"><a href="([^"]+)" title="[^"]+">(<img [^>]+>)<\/a><\/p>/);
      assert.ok(primary,'missing linked complete device '+d.id);
      assert.ok(primary[1].startsWith('../../pages/'),'external primary action');
      const image=primary[2];
      assert.ok(!md.includes('https://'),'external state link');
      const target=resolve(dirname(path),primary[1]);
      await readFile(target);
      assert.ok(image,'missing full device '+d.id);
      const absolute=image.replace('src="../../','src="https://dex.test/dex-play/');
      for(const width of [320,375,390,430,768,1024]){
        await page.setViewportSize({width,height:1000});
        await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}article{margin:0 auto;box-sizing:border-box;max-width:960px;padding:16px;line-height:1.5;font-size:16px}img{max-width:100%;box-sizing:content-box}p{margin:0 0 16px}</style><article class="markdown-body"><p align="center">'+absolute+'</p></article>');
        const img=page.locator('img');
        await img.evaluate(el=>el.decode());
        const box=await img.boundingBox(),frame=await page.locator('article').boundingBox();
        assert.ok(box.x>=frame.x&&box.x+box.width<=frame.x+frame.width+1,d.id+' horizontal clipping at '+width);
        assert.ok(Math.abs(box.height/box.width-d.height/d.width)<0.005,d.id+' aspect ratio at '+width);
        assert.ok(await img.evaluate(el=>el.naturalWidth>0&&el.naturalHeight>0));
        if(width===390||width===1024)await page.screenshot({path:'.scratch/dex-responsive/'+name+'-'+d.id+'-'+width+'.png'});
      }
    }
  }finally{await browser.close();}
}
console.log('PASS: 120 complete device-view checks across Chromium/WebKit and six viewport widths; direct sliced mode is experimental.');
