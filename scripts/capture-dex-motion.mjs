import {chromium} from 'playwright';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const manifest=JSON.parse(await readFile('dex-assets/manifest.json','utf8'));
const out='.scratch/dex-motion';
await mkdir(out+'/frames',{recursive:true});
await mkdir('dex-assets/closed',{recursive:true});
const browser=await chromium.launch();
let count=0,frame=0;
const results=[];
const base='http://127.0.0.1:4173/generation-device/';
const errors=[];
const page=await browser.newPage({viewport:{width:960,height:1000},deviceScaleFactor:1,reducedMotion:'no-preference'});
page.on('pageerror',e=>errors.push(e.message));
const stage=page.locator('#stage');
async function ready(open){
  await page.waitForFunction(v=>document.documentElement.classList.contains('dex-ready')&&document.body.dataset.open===String(v)&&Number(document.querySelector('#stage').dataset.progress)===(v?1:0),open,{timeout:10000});
}
async function go(d,open=true){
  const url=new URL(base);
  url.search=new URLSearchParams({pokedexgen:d.id,open:open?'1':'0',...(d.generation==='IV-r'?{dexRemake:'1'}:{})});
  await page.goto(url.href);
  await ready(open);
  await page.evaluate(()=>document.fonts.ready);
}
async function snap(){
  await page.screenshot({path:out+'/frames/'+String(frame++).padStart(4,'0')+'.png',animations:'allow'});
}
async function slide(to,record=false){
  const handle=page.locator('#slide-handle');
  await handle.scrollIntoViewIfNeeded();
  const h=await handle.boundingBox(),t=await page.locator('#slide-track').boundingBox();
  assert.ok(h&&t,'slider not visible');
  const x=h.x+h.width/2,y=h.y+h.height/2;
  const end=to?t.x+t.width-h.width/2-5:t.x+h.width/2+5;
  await page.mouse.move(x,y);await page.mouse.down();
  for(let i=1;i<=8;i++){
    await page.mouse.move(x+(end-x)*i/8,y);
    await page.waitForTimeout(35);
    if(record)await snap();
  }
  await page.mouse.up();
  await ready(to);
}
try{
  for(const d of manifest.devices){
    await go(d,false);
    await stage.screenshot({path:'dex-assets/closed/'+d.id+'.png'});
    await snap();await snap();
    await slide(true,true);
    await snap();await snap();
    await stage.screenshot({path:out+'/'+d.id+'-open.png'});
    assert.equal(await page.locator('.hardware').count(),d.controls.length);
    await page.locator('#power').click();
    assert.equal(await page.locator('#power').textContent(),'Power on');
    await page.locator('#power').click();
    assert.equal(await page.locator('#power').textContent(),'Power off');
    await page.locator('#reader-toggle').click();
    await page.locator('#reader-content [data-row="1"]').click();
    assert.match(await page.locator('#reader-content').textContent(),/PRODUCTIVITY CALLER/);
    await page.locator('#reader-content [data-row="0"]').click();
    assert.match(await page.locator('#reader-content').textContent(),/PRODUCTIVITY CALLER/);
    await page.locator('#reader-controls [data-action="right"]').click();
    assert.match(await page.locator('#reader-content').textContent(),/25,000/);
    await page.locator('#reader-toggle').click();
    await snap();
    await slide(false,true);
    await snap();
    await page.locator('#toggle').click();await ready(true);
    await page.locator('#toggle').click();await ready(false);
    // A drag shorter than the threshold must leave the device closed.
    const handle=page.locator('#slide-handle');await handle.scrollIntoViewIfNeeded();
    const q=await handle.boundingBox(),x=q.x+q.width/2,y=q.y+q.height/2;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+8,y);await page.mouse.up();
    await ready(false);
    // Cancel a deliberate partial drag via the actual Escape handler.
    const q2=await handle.boundingBox(),cx=q2.x+q2.width/2,cy=q2.y+q2.height/2;
    await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+90,cy,{steps:5});
    await page.keyboard.press('Escape');await page.mouse.up();await ready(false);
    // The slider is also keyboard-operable.
    await handle.press('End');await ready(true);
    await handle.press('Home');await ready(false);
    for(const c of d.controls){
      await go(d,true);
      const btn=page.locator('[data-control="'+c.id+'"]');
      await btn.click();
      assert.equal(await stage.getAttribute('data-actions'),'1',d.id+' '+c.id);
      assert.equal(await stage.getAttribute('data-last-action'),c.id);
      count++;
    }
    results.push({id:d.id,controls:d.controls.length,dragOpen:true,dragClose:true,toggleRoundTrip:true,shortDrag:true,escapeCancellation:true,keyboardSlider:true,powerRoundTrip:true,screenNavigation:true});
    await writeFile(out+'/results.json',JSON.stringify({results,controls:count,frames:frame,errors},null,2));
  }
  assert.equal(count,47);assert.deepEqual(errors,[]);
  console.log('PASS: '+count+' actual physical clicks, ten drag/open/close, short drag, keyboard slider, power and screen-navigation journeys; '+frame+' original-renderer frames');
}finally{await browser.close();}
