// Local component test, NOT live GitHub certification. Uses actual PNG masters,
// committed Markdown sizing/wrappers, and the published github-markdown CSS.
// Real trusted pointer/touch events are captured at fixed source-space points.
import {chromium,firefox,webkit} from 'playwright';
import {PNG} from 'pngjs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {devices,initial,pathFor,key,sliceSpecs,counts} from './dex-nav-oracle.mjs';
import {optimize,validate,coalesceInactive,identity} from './dex-section-optimizer.mjs';
const engine=process.env.DEX_ENGINE||'chromium';
const browser=await ({chromium,firefox,webkit}[engine]).launch();
const css=await readFile('node_modules/github-markdown-css/github-markdown.css','utf8');
const out='.scratch/dex-optimized-parts/'+engine;await mkdir(out,{recursive:true});
const report=[];
function rowsFor(d,specs){
 const rows=[];
 for(const sp of specs){
  const [x,y,w,h]=sp.box,z=!sp.action?undefined:sp.control===null?{kind:'screen',i:sp.action}:{kind:'hardware',id:d.controls[sp.control].id};
  if(!rows.length||rows.at(-1)[0].y!==y)rows.push([]);
  rows.at(-1).push({x,y,w,h,z});
 }
 return rows;
}
function select(d,base){
 const c=coalesceInactive(base,()=>true);
 return [base,c,...[0,24,36,48,64].map(maxGap=>optimize(d,c,{maxGap,maxExtend:24}).rows)].map(rows=>({rows,...validate(d,base,rows)})).filter(x=>x.expandedFraction<=.01).sort((a,b)=>a.rows.flat().length-b.rows.flat().length||a.expandedArea-b.expandedArea)[0].rows;
}
function physicalPoints(d,s){
 const m=d.screens.find(z=>z.role==='main'),unit=m.h/7,zones=[];
 const action=i=>{if(!s.power)return null;if(i===0)return 'menu';if(s.mode==='m')return 'row:'+(i-1);if(s.mode==='l'){const j=Math.max(0,Math.min(s.item-2,counts[s.section]-5))+i-1;return j<counts[s.section]?'row:'+j:null;}return null;};
 for(let i=0;i<6;i++){const a=action(i);zones.push({x:m.x,y:m.y+unit*i,w:m.w,h:unit,owner:a?'screen:'+a:'decor'});}
 for(let i=0;i<2;i++)zones.push({x:m.x+m.w*i/2,y:m.y+unit*6,w:m.w/2,h:unit,owner:s.power?'screen:'+(i===0?'back':s.mode==='d'?'right':'menu'):'decor'});
 for(const c of d.controls)zones.push({...c,owner:s.power||c.action==='power'?'hw:'+c.id:'decor'});
 return zones.flatMap((z,zone)=>[.1,.5,.9].flatMap(fx=>[.1,.5,.9].map(fy=>({x:z.x+z.w*fx,y:z.y+z.h*fy,owner:z.owner,zone,center:fx===.5&&fy===.5,required:true}))));
}
function markup(d,rows,master,align){
 const line=row=>'<div align="center">'+row.map(b=>{
  const [x,y,w,h]=[b.x,b.y,b.w,b.h].map(n=>n*2),p=new PNG({width:w,height:h});
  for(let j=0;j<h;j++){const off=((y+j)*master.width+x)*4;master.data.copy(p.data,j*w*4,off,off+w*4);}
  return '<a href="#'+encodeURIComponent(identity(b.z))+'" data-owner="'+identity(b.z)+'"><img src="data:image/png;base64,'+PNG.sync.write(p).toString('base64')+'" width="'+(b.w/d.width*97).toFixed(7)+'%" align="'+align+'" alt="tile"></a>';
 }).join('')+'</div>';
 return '<div id="device">'+'<sub><sub><sup>'.repeat(6)+'<div align="center">'+rows.map(line).join('')+'</div>'+'</sup></sub></sub>'.repeat(6)+'</div>';
}
function compare(a,b){
 const x=PNG.sync.read(a),y=PNG.sync.read(b);let best=null;
 if(Math.abs(x.width-y.width)>2||Math.abs(x.height-y.height)>2)return {geometryMismatch:true};
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  let sum=0,bad=0,n=0;
  for(let yy=0;yy<x.height;yy++)for(let xx=0;xx<x.width;xx++){
   const j=xx+dx,k=yy+dy;if(j<0||k<0||j>=y.width||k>=y.height)continue;
   const p=(yy*x.width+xx)*4,q=(k*y.width+j)*4;let m=0;
   for(let c=0;c<3;c++){const v=Math.abs(x.data[p+c]-y.data[q+c]);sum+=v;m=Math.max(m,v);}
   if(m>35)bad++;n++;
  }
  const v={mean:sum/(3*n),badRatio:bad/n,coverage:n/Math.max(x.width*x.height,y.width*y.height),dx,dy};if(!best||v.mean<best.mean)best=v;
 }
 return best;
}
try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:{width:mobile?390:1280,height:900},hasTouch:mobile,colorScheme:'dark',...(mobile&&engine!=='firefox'?{isMobile:true,deviceScaleFactor:2}:{})});
  const page=await context.newPage();
  try{
   for(const d of devices)for(const s of d.id==='red'?[initial,{...initial,mode:'l'},{...initial,mode:'d'},{...initial,power:false}]:[initial]){
    const file=pathFor(d,s),md=await readFile(file,'utf8'),base=rowsFor(d,await sliceSpecs(md,file,d,s)),candidate=select(d,base);
    const master=PNG.sync.read(await readFile(md.match(/<!-- DEX-RASTER-REFERENCE: ([^ ]+) -->/)[1]));
    // Test original active points across both partitions; do not silently
    // move a point toward the center of an optimized crop.
    const points=physicalPoints(d,s);
    const stress=base.flat().filter(b=>b.z).flatMap(b=>[.1,.5,.9].flatMap(fx=>[.1,.5,.9].map(fy=>({x:b.x+b.w*fx,y:b.y+b.h*fy,owner:identity(b.z),required:false}))));
    let reference;
    const masterSrc='data:image/png;base64,'+PNG.sync.write(master).toString('base64');
    const variants=[['baseline',base,'top'],['optimized-top',candidate,'top'],['optimized-bottom',candidate,'bottom'],['optimized-middle',candidate,'middle']];
    for(const [name,rows,align] of variants){
     const label=d.id+'-'+key(s)+'-'+(mobile?'mobile':'desktop')+'-'+name;
     const rec={label,engine,mobile,device:d.id,state:key(s),variant:name,tiles:rows.flat().length,wrong:[],clicks:[]};report.push(rec);
     try{
      await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'\nhtml,body{margin:0;background:#0d1117;color:#e6edf3}.markdown-body{box-sizing:border-box;max-width:900px;margin:auto;padding:24px}</style><article class="markdown-body">'+markup(d,rows,master,align)+'</article>');
      await page.locator('#device img').evaluateAll(async ims=>{await Promise.all(ims.map(i=>i.decode()));});
      await page.evaluate(()=>{window.presses=[];document.addEventListener('click',e=>{const a=e.target.closest('a');if(a){e.preventDefault();window.presses.push({owner:a.dataset.owner,trusted:e.isTrusted});}},{capture:true});});
      const cells=rows.flat();
      const rendered=await page.locator('#device img').evaluateAll(ims=>ims.map(i=>i.getBoundingClientRect().toJSON()));
      const p=[...points,...stress].map(z=>{const index=cells.findIndex(b=>z.x>=b.x&&z.x<b.x+b.w&&z.y>=b.y&&z.y<b.y+b.h),b=cells[index];assert.ok(b);return {...z,index,fx:(z.x-b.x)/b.w,fy:(z.y-b.y)/b.h};});
      const observed=await page.locator('#device img').evaluateAll(async (ims,p)=>{
       const groups=new Map(),out=[];
       for(const z of p){if(!groups.has(z.index))groups.set(z.index,[]);groups.get(z.index).push(z);}
       for(const [index,points] of groups){
        const im=ims[index];im.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const r=im.getBoundingClientRect();
        for(const z of points){
         const x=r.x+r.width*z.fx,y=r.y+r.height*z.fy,visible=x>=0&&y>=0&&x<innerWidth&&y<innerHeight;
         const hit=visible?document.elementFromPoint(x,y):null;
         out.push({...z,x,y,visible,actual:hit?.closest('a')?.dataset.owner||null});
        }
       }
       return out;
      },p);
      rec.points=points.length;rec.wrong=observed.filter(z=>z.required&&z.actual!==z.owner);rec.stressPoints=stress.length;rec.stressWrong=observed.filter(z=>!z.required&&z.actual!==z.owner);
      // One trusted click/tap for every distinct active control, at an existing
      // protected source coordinate, not at a substitute text link.
      const byOwner=new Map();for(const z of observed)if(z.required&&z.center)byOwner.set(z.zone,z);
      assert.equal(byOwner.size,new Set(points.map(z=>z.zone)).size,'physical control omitted');
      for(const z of byOwner.values()){
       const count=await page.evaluate(()=>window.presses.length);
       const point=await page.locator('#device img').nth(z.index).evaluate(async (im,{fx,fy})=>{
        im.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const b=im.getBoundingClientRect(),x=b.x+b.width*fx,y=b.y+b.height*fy;
        return {x,y,visible:x>=0&&y>=0&&x<innerWidth&&y<innerHeight};
       },z);
       assert.ok(point.visible,'physical point unreachable after scrolling');
       if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
       const event=await page.evaluate(n=>window.presses[n]||null,count);
       rec.clicks.push({expected:z.owner,actual:event?.owner||null,trusted:event?.trusted===true,pass:event?.owner===z.owner&&event?.trusted===true});
      }
      const shot=await page.locator('#device').screenshot({path:out+'/'+label+'.png',scale:'device'});
      // Render the intact master at the exact scale and origin of the assembly.
      // Compare the candidate and the baseline independently to that same art.
      const bounds=await page.locator('#device').boundingBox(),first=await page.locator('#device img').first().boundingBox();
      const w=first.width*d.width/rows[0][0].w,h=w*d.height/d.width;
      await page.locator('#device').evaluate((el,v)=>{el.innerHTML='<div style="position:relative;width:'+v.width+'px;height:'+v.height+'px;overflow:hidden"><img style="position:absolute;display:block;left:'+v.left+'px;top:'+v.top+'px;width:'+v.w+'px;height:'+v.h+'px" src="'+v.src+'"></div>';},{width:bounds.width,height:bounds.height,left:first.x-bounds.x,top:first.y-bounds.y,w,h,src:masterSrc});
      await page.locator('#device img').evaluate(im=>im.decode());
      reference=await page.locator('#device').screenshot({path:out+'/'+label+'-master.png',scale:'device'});
      rec.visual=compare(shot,reference);
      rec.geometry={width:rendered[0]?.width,first:rendered[0],count:rendered.length};
      rec.status=rec.wrong.length===0&&rec.clicks.every(c=>c.pass)&&rec.visual&&!rec.visual.geometryMismatch&&rec.visual.coverage>=.98&&rec.visual.mean<=2&&rec.visual.badRatio<=.025?'pass':'fail';
     }catch(e){rec.status='fail';rec.error=String(e);}
     console.log('PARTS '+JSON.stringify({label,tiles:rec.tiles,points:rec.points,wrong:rec.wrong.length,stressPoints:rec.stressPoints,stressWrong:rec.stressWrong?.length,clicks:rec.clicks.length,failedClicks:rec.clicks.filter(c=>!c.pass).length,visual:rec.visual,status:rec.status,error:rec.error}));
     await writeFile(out+'/report.json',JSON.stringify(report,null,2));
    }
   }
  }finally{await context.close();}
 }
}finally{await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
// Diagnostics are not production acceptance. A candidate is viable only if at
// least one alignment passes every local case in each tested configuration.
const viable=['optimized-top','optimized-bottom','optimized-middle'].filter(v=>{const r=report.filter(x=>x.variant===v);return r.length===26&&r.every(x=>x.status==='pass');});
console.log('PARTS SUMMARY '+JSON.stringify({engine,records:report.length,viable,localOnly:true}));
assert.equal(report.length,104,'component case omitted');
// Candidate exploration is diagnostic: a rejected candidate is not a broken
// test runner. The production native-root gate remains a hard requirement.
// Machine-readable viability is consumed by a separate promotion gate.
await writeFile(out+'/verdict.json',JSON.stringify({engine,viable,eligibleForPromotion:viable.length>0,localOnly:true},null,2));
assert.ok(report.every(r=>r.status==='pass'||(r.status==='fail'&&!r.error&&r.visual&&Number.isInteger(r.points)&&r.clicks.length>0)),'component infrastructure or receipt failure');
