import {chromium,firefox,webkit} from 'playwright';
import {PNG} from 'pngjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {devices,initial,sliceSpecs,transition,pathFor} from './dex-nav-oracle.mjs';
const engine=process.env.DEX_ENGINE||'chromium',branch=process.env.DEX_BRANCH||'fix/profile-spacing-project-logos';
const repo='https://github.com/smresponsibilities/smresponsibilities',base=repo+'/blob/'+branch+'/',source=base+'docs/dex-hitbox-alignment.md';
const d=devices[0],specs=await sliceSpecs(await readFile('README.md','utf8'),'README.md',d,initial);
const names=specs.map(s=>s.src.split('/').at(-1));
const variants=['Current top alignment','Baseline alignment','Bottom alignment','Middle alignment','Default alignment'];
const main=d.screens.find(s=>s.role==='main'),unit=main.h/7,physical=[{id:'Ribbons screen',x:main.x,y:main.y+4*unit,w:main.w,h:unit},...d.controls.filter(c=>c.action==='section-3')];
const target=base+pathFor(d,transition(initial,'row:3'));
const browser=await ({chromium,firefox,webkit}[engine]).launch();
const out='.scratch/dex-hitbox-alignment/'+engine;
await mkdir(out,{recursive:true});
const report=[];
function compare(a,b){
 const x=PNG.sync.read(a),y=PNG.sync.read(b);
 // Wrapper clips can round outward by one device pixel. Compare only a single
 // global translation; never independently shift or align individual rows.
 const sizeDelta=[x.width-y.width,x.height-y.height];
 if(sizeDelta.some(v=>Math.abs(v)>2))return {sameSize:false,sizeDelta,actual:[x.width,x.height],baseline:[y.width,y.height]};
 let best=null;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  let diff=0,bad=0,n=0;
  for(let i=0;i<x.height;i++)for(let j=0;j<x.width;j++){
   const yy=i+dy,xx=j+dx;
   if(xx<0||yy<0||xx>=y.width||yy>=y.height)continue;
   const p=(i*x.width+j)*4,q=(yy*y.width+xx)*4;
   let m=0;for(let c=0;c<3;c++){const v=Math.abs(x.data[p+c]-y.data[q+c]);diff+=v;m=Math.max(m,v);}if(m>35)bad++;n++;
  }
  const rec={sameSize:true,exactSize:sizeDelta.every(v=>!v),sizeDelta,dx,dy,mean:diff/(n*3),badRatio:bad/n,coverage:n/Math.max(x.width*x.height,y.width*y.height)};
  if(!best||rec.mean<best.mean)best=rec;
 }
 return best;
}
async function save(){await writeFile(out+'/results.json',JSON.stringify(report,null,2));}
try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:{width:mobile?390:1280,height:mobile?844:900},hasTouch:mobile,colorScheme:'dark',...(mobile&&engine!=='firefox'?{isMobile:true,deviceScaleFactor:2}:{})});
  const page=await context.newPage();
  async function visit(){
   const r=await page.goto(source,{waitUntil:'domcontentloaded',timeout:45000});
   assert.ok(r&&(r.ok()||r.status()===304),'source HTTP '+r?.status());
  }
  function group(name){return page.getByRole('heading',{name,exact:true}).locator('xpath=../following-sibling::div[1]');}
  async function ready(name){
   await page.waitForFunction(({name,names})=>{
    const h=[...document.querySelectorAll('article.markdown-body h2')].find(h=>h.textContent.trim()===name&&h.getBoundingClientRect().width);
    if(!h)return false;
    const root=(h.parentElement.classList.contains('markdown-heading')?h.parentElement:h).nextElementSibling;
    if(!root)return false;
    const imgs=[...root.querySelectorAll('img')];
    if(imgs.length!==names.length||imgs.some((im,i)=>!im.getAttribute('src')?.endsWith(names[i])))return false;
    imgs.forEach(im=>im.loading='eager');
    return imgs.every(im=>im.complete&&im.naturalWidth&&im.getBoundingClientRect().width);
   },{name,names},{timeout:45000});
   return group(name);
  }
  let baseline;
  try{
   await visit();
   for(const name of variants){
    const rec={engine,mobile,name,status:'fail',presses:[]};report.push(rec);
    try{
     let root,data;
     for(let attempt=0;attempt<3;attempt++){
     try{
     root=await ready(name);
     data=await root.evaluate(async (root,specs)=>{
      const images=[...root.querySelectorAll('img')],frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const first=images[0].getBoundingClientRect(),scale=first.width/specs[0].box[2];
      let maxEdge=0,maxGap=0,maxOverlap=0,last=null,row=null;
      const geometry=images.map((im,i)=>{
       const r=im.getBoundingClientRect(),[x,y,w,h]=specs[i].box;
       maxEdge=Math.max(maxEdge,Math.abs(r.x-first.x-x*scale),Math.abs(r.y-first.y-y*scale),Math.abs(r.width-w*scale),Math.abs(r.height-h*scale));
       if(!row||row.y!==y){if(row){const gap=r.y-row.bottom;maxGap=Math.max(maxGap,gap);maxOverlap=Math.max(maxOverlap,-gap);}row={y,bottom:r.bottom};last=null;}
       if(last){const gap=r.x-last.right;maxGap=Math.max(maxGap,gap);maxOverlap=Math.max(maxOverlap,-gap);}
       row.bottom=Math.max(row.bottom,r.bottom);last=r;
       const a=im.closest('a'),cs=getComputedStyle(a),ci=getComputedStyle(im);
       return {index:i,box:r.toJSON(),anchor:a.getBoundingClientRect().toJSON(),font:cs.fontSize,line:cs.lineHeight,align:ci.verticalAlign,href:a.href};
      });
      const hits=[];
      for(const [i,im] of images.entries()){
       im.scrollIntoView({block:'center',inline:'center',behavior:'instant'});await frames();
       if(!im.isConnected)throw Error('DOM replaced during sample');
       const r=im.getBoundingClientRect(),a=im.closest('a');
       for(const fx of [.1,.5,.9])for(const fy of [.1,.5,.9]){
        const x=r.x+r.width*fx,y=r.y+r.height*fy;
        const el=document.elementFromPoint(x,y),hit=el?.closest('a')?.href||null;
        hits.push({index:i,fx,fy,x,y,expected:a.href,actual:hit,tag:el?.tagName||null,within:x>=0&&y>=0&&x<innerWidth&&y<innerHeight});
       }
      }
      return {maxEdge,maxGap,maxOverlap,scale,geometry,hits};
     },specs);
     break;
     }catch(e){if(attempt===2||!String(e).match(/DOM replaced|detached|execution context|not attached/i))throw e;}
     }
     rec.geometry={maxEdge:data.maxEdge,maxGap:data.maxGap,maxOverlap:data.maxOverlap,scale:data.scale};
     rec.samples=data.hits.length;rec.wrong=data.hits.filter(h=>!h.within||h.actual!==h.expected);rec.boxes=data.geometry;
     const img=await (await ready(name)).screenshot({path:out+'/'+(mobile?'mobile':'desktop')+'-'+variants.indexOf(name)+'.png',scale:'device',timeout:20000});
     if(name===variants[0])baseline=img;
     rec.visual=baseline?compare(img,baseline):null;
     rec.status=rec.wrong.length===0&&data.maxEdge<=2&&data.maxGap<=1.5&&data.maxOverlap<=1.5&&rec.visual?.sameSize&&rec.visual.coverage>=.98&&rec.visual.mean<=1&&rec.visual.badRatio<=.01?'candidate-pass':'fail';
    }catch(e){rec.error=String(e);}
    await save();console.log('PROBE '+JSON.stringify({engine,mobile,name,status:rec.status,samples:rec.samples,wrong:rec.wrong?.length,examples:rec.wrong?.slice(0,3),visual:rec.visual,geometry:rec.geometry,error:rec.error}));
   }
   // Real pointer tests on the unchanged baseline and the best viable candidate;
   // no mass navigation or retries against a rate-limited host.
   const current=report.filter(r=>r.mobile===mobile&&r.samples);
   // Even variants failing screenshot parity or generic tile probes need actual
   // physical edge receipts. Never skip a mobile candidate on wrapper rounding.
   // These tests do not change or bypass the existing final acceptance gate.
   for(const rec of current){
    for(const z of physical)for(const fy of [.5,.9]){
     const press={id:z.id,fy,expected:target,status:'fail'};rec.presses.push(press);
     try{
      await visit();const root=await ready(rec.name);
      const x=z.x+z.w/2,y=z.y+z.h*fy;
      const sp=specs.find(({box:b})=>x>=b[0]&&x<b[0]+b[2]&&y>=b[1]&&y<b[1]+b[3]);
      assert.ok(sp,'source point missing');
      const p=await root.locator('img').nth(sp.index).evaluate(async (im,{fx,fy})=>{
       im.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
       let last=null;
       for(let i=0;i<12;i++){
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        if(!im.isConnected)throw Error('article replaced before physical click');
        const b=im.getBoundingClientRect(),x=b.x+b.width*fx,y=b.y+b.height*fy;
        const p={x,y,hit:document.elementFromPoint(x,y)?.closest('a')?.href||null,box:b.toJSON()};
        if(last&&Math.abs(last.x-x)<.05&&Math.abs(last.y-y)<.05&&last.hit===p.hit&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight)return p;
        last=p;
       }
       throw Error('physical point did not stabilize');
      },{fx:(x-sp.box[0])/sp.box[2],fy:(y-sp.box[1])/sp.box[3]});
      press.point=p;
      assert.ok(p.hit?.startsWith(base+'dex-play/pages/'),'non-native hit');
      if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
      await page.waitForURL(p.hit,{waitUntil:'domcontentloaded',timeout:15000});
      press.actual=page.url();
      if(p.hit===target){await page.getByText('Achievements — choose an entry',{exact:true}).first().waitFor({timeout:15000});press.status='pass';}
      else press.error='wrong native destination';
     }catch(e){press.actual=page.url();press.error=String(e);}
     await save();console.log('PRESS '+JSON.stringify({engine,mobile,name:rec.name,...press}));
     if(press.error?.includes('HTTP 403')||press.error?.includes('HTTP 429'))throw Error('GitHub access denied; remaining probe presses are uncertified');
    }
   }
  }catch(e){report.push({engine,mobile,status:'blocked',error:String(e)});await save();}
  finally{await context.close();}
 }
}finally{await browser.close();await save();}
for(const mobile of [false,true])assert.ok(report.some(r=>r.mobile===mobile&&r.status==='candidate-pass'&&r.presses.length===physical.length*2&&r.presses.every(p=>p.status==='pass')),'no fully certified non-regressing alignment on '+(mobile?'mobile':'desktop'));
