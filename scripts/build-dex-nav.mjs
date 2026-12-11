import {readFile,writeFile,mkdir,rm,readdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import {sections,initial,reduce} from './dex-content.mjs';

const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const hash=v=>createHash('sha256').update(v).digest('hex').slice(0,24);
const manifest=JSON.parse(await readFile('dex-assets/manifest.json','utf8'));
const canonical=s=>({...s,item:s.mode==='menu'?0:s.item,page:s.mode==='detail'?s.page:0});
const key=s=>[s.mode[0],s.section,s.item,s.page,s.power?'on':'off',s.open?'open':'closed'].join('-');
const base={...initial(),open:true};
const states=[];
for(const [section,sec] of sections.entries()){
  for(const power of [true,false])for(const open of [true,false]){
    states.push({...base,section,power,open});
    for(const [item] of sec.items.entries()){
      states.push({...base,section,item,mode:'list',power,open});
      for(const page of [0,1])states.push({...base,section,item,mode:'detail',page,power,open});
    }
  }
}
const stateKeys=new Set(states.map(key));
function next(s,action){
  if(action==='toggle')return {...s,open:!s.open};
  if(action==='reset')return base;
  if(!s.open)return s;
  if(action.startsWith('row:')&&s.power){
    const n=Number(action.slice(4));
    if(s.mode==='menu'&&n<sections.length)return canonical({...s,section:n,item:0,mode:'list',page:0});
    if(s.mode==='list'&&n<sections[s.section].items.length)return canonical({...s,item:n,mode:'detail',page:0});
    return s;
  }
  return canonical({...reduce(s,action),open:s.open});
}
const files=new Map();
const output=(path,content)=>{const prior=files.get(path);if(prior!==undefined){assert.ok(Buffer.isBuffer(prior)&&Buffer.isBuffer(content)?prior.equals(content):prior===content,'hash collision '+path);return path;}files.set(path,content);return path;};
const art=(svg)=>output('dex-play/art/'+hash(svg)+'.svg',svg);
const svg=(box,body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+box.w+'" height="'+box.h+'" viewBox="'+[box.x,box.y,box.w,box.h].join(' ')+'">'+body+'</svg>';
// Paint the complete canonical SVG once in a real browser, at 2x density.
 // Never render independent SVG viewports: Safari can shift/clamp their painted content
 // even when the surrounding DOM rectangles match perfectly.
const rasterScale=2,rasterCache=new Map(),rawCropCache=new Map();
let rasterBrowser,rasterPage;
const boxKey=b=>[b.x,b.y,b.w,b.h].join('-');
async function rasterMaster(d,whole,rows){
  if(rasterCache.has(whole))return rasterCache.get(whole);
  if(!rasterPage){
    rasterBrowser=await chromium.launch({headless:true,...(process.env.DEX_CHROMIUM_EXECUTABLE?{executablePath:process.env.DEX_CHROMIUM_EXECUTABLE}:{})});
    rasterPage=await rasterBrowser.newPage();
  }
  const canonicalSvg=files.get(whole);
  assert.equal(typeof canonicalSvg,'string');
  const width=d.width*rasterScale,height=d.height*rasterScale;
  const hiDpi=canonicalSvg.replace(/^<svg\b[^>]*>/,tag=>tag.replace(/\bwidth="[^"]+"/,'width="'+width+'"').replace(/\bheight="[^"]+"/,'height="'+height+'"'));
  const encoded=await rasterPage.evaluate(async ({svg,width,height})=>{
    const image=new Image();
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    await image.decode();
    if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error('incorrect canonical render size '+image.naturalWidth+'×'+image.naturalHeight);
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,width,height);
    return canvas.toDataURL('image/png').split(',')[1];
  },{svg:hiDpi,width,height});
  const bytes=Buffer.from(encoded,'base64'),master=PNG.sync.read(bytes);
  assert.equal(master.width,width);assert.equal(master.height,height);
  const masterPath=output('dex-play/raster/'+hash(bytes)+'.png',bytes),tiles=new Map();
  for(const b of rows.flat()){
    const x=b.x*rasterScale,y=b.y*rasterScale,w=b.w*rasterScale,h=b.h*rasterScale;
    const crop=new PNG({width:w,height:h});
    for(let row=0;row<h;row++){
      const offset=((y+row)*width+x)*4;
      master.data.copy(crop.data,row*w*4,offset,offset+w*4);
    }
    const pixelKey=hash(crop.data)+'-'+boxKey(b);
    let path=rawCropCache.get(pixelKey);
    if(!path){
      const png=PNG.sync.write(crop,{colorType:6,inputColorType:6,inputHasAlpha:true,deflateLevel:9});
      path=output('dex-play/tiles/'+hash(png)+'-'+boxKey(b)+'.png',png);
      rawCropCache.set(pixelKey,path);
    }
    tiles.set(boxKey(b),path);
  }
  const result={masterPath,tiles};
  rasterCache.set(whole,result);
  return result;
}
const text=(x,y,v,size,fill='#d9f3df')=>'<text x="'+x+'" y="'+y+'" font-family="monospace" font-size="'+size+'" fill="'+fill+'">'+esc(v)+'</text>';
const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const within=(a,b)=>a.x>=b.x-1e-6&&a.x+a.w<=b.x+b.w+1e-6&&a.y>=b.y-1e-6&&a.y+a.h<=b.y+b.h+1e-6;
function screenRegions(d){
  const s=d.screens.find(v=>v.role==='main'),unit=s.h/7;
  const regions=[{x:s.x,y:s.y,w:s.w,h:unit,kind:'head'}];
  for(let i=0;i<5;i++)regions.push({x:s.x,y:s.y+unit*(i+1),w:s.w,h:unit,kind:'row',i});
  for(let i=0;i<2;i++)regions.push({x:s.x+s.w*i/2,y:s.y+unit*6,w:s.w/2,h:s.h-unit*6,kind:'nav',i});
  return regions;
}
function layout(d){
  // Integer boundaries and mobile-safe bands. Artwork and hit regions are independent:
  // every crop is cut from the same master composition, never repainted.
  const min=24,main=d.screens.find(s=>s.role==='main');
  const screen=screenRegions(d),hardware=d.controls.map(c=>({...c,kind:'hardware'}));
  const cy=c=>c.y+c.h/2,cx=c=>c.x+c.w/2;
  const overlapX=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w;
  const screenY=Array.from({length:8},(_,i)=>Math.round(main.y+main.h*i/7));
  function outside(lo,hi){
    if(hi<=lo)return [];
    const list=hardware.filter(c=>cy(c)>=lo&&cy(c)<hi).sort((a,b)=>cy(a)-cy(b));
    const groups=[];
    for(const c of list){
      const g=groups.at(-1);
      if(!g||cy(c)-cy(g[0])>30||g.some(a=>overlapX(a,c)))groups.push([c]);else g.push(c);
    }
    const cuts=[lo,hi];
    for(let i=1;i<groups.length;i++){
      const left=groups[i-1],right=groups[i],l=Math.max(...left.map(cy)),r=Math.min(...right.map(cy));
      const conflicts=left.flatMap(a=>right.filter(b=>overlapX(a,b)).map(b=>[a.y+a.h,b.y]));
      let cut=(l+r)/2;
      if(conflicts.length){
        const lower=Math.max(l,...conflicts.map(p=>p[0])),upper=Math.min(r,...conflicts.map(p=>p[1]));
        if(lower<=upper)cut=(lower+upper)/2;
      }
      cuts.push(Math.round(cut));
    }
    if(list.length){
      const first=Math.round(Math.min(...groups[0].map(c=>c.y)));
      const last=Math.round(Math.max(...groups.at(-1).map(c=>c.y+c.h)));
      if(first-lo>=min&&cy(list[0])-first>=min/2)cuts.push(first);
      if(hi-last>=min&&last-cy(list.at(-1))>=min/2)cuts.push(last);
    }
    return [...new Set(cuts)].sort((a,b)=>a-b);
  }
  const ys=[...new Set([...outside(0,screenY[0]),...screenY,...outside(screenY[7],d.height)])].sort((a,b)=>a-b);
  const rows=[];
  for(let i=0;i<ys.length-1;i++){
    const y=ys[i],h=ys[i+1]-y;
    const active=screen.filter(z=>cy(z)>=y&&cy(z)<y+h);
    const candidates=hardware.filter(z=>z.y<y+h&&z.y+z.h>y).sort((a,b)=>Number(cy(b)>=y&&cy(b)<y+h)-Number(cy(a)>=y&&cy(a)<y+h)||Math.abs(cy(a)-(y+h/2))-Math.abs(cy(b)-(y+h/2)));
    for(const z of candidates)if(!active.some(a=>overlapX(a,z)))active.push(z);
    active.sort((a,b)=>cx(a)-cx(b));
    const intervals=active.map(z=>({z,l:Math.max(0,Math.round(z.x)),r:Math.min(d.width,Math.round(z.x+z.w))}));
    for(let j=0;j<intervals.length;j++){
      const a=intervals[j];
      if(a.r-a.l<min){const add=min-(a.r-a.l);a.l=Math.max(0,a.l-Math.floor(add/2));a.r=Math.min(d.width,a.r+Math.ceil(add/2));}
      if(j){const p=intervals[j-1];if(a.l-p.r<min){const cut=Math.round((p.r+a.l)/2);p.r=cut;a.l=cut;}}
    }
    if(intervals.length){if(intervals[0].l<min)intervals[0].l=0;if(d.width-intervals.at(-1).r<min)intervals.at(-1).r=d.width;}
    const row=[];let x=0;
    for(const a of intervals){if(a.l>x)row.push({x,y,w:a.l-x,h});row.push({x:a.l,y,w:a.r-a.l,h,z:a.z});x=a.r;}
    if(x<d.width)row.push({x,y,w:d.width-x,h});
    assert.ok(row.every(b=>Number.isInteger(b.x)&&Number.isInteger(b.y)&&Number.isInteger(b.w)&&Number.isInteger(b.h)&&b.w>=min&&b.h>=23),'thin or invalid crop '+d.id+' '+y);
    assert.equal(row.reduce((sum,b)=>sum+b.w,0),d.width);
    rows.push(row);
  }
  const cells=rows.flat();
  const at=(x,y)=>cells.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)?.z;
  for(const c of hardware){
    for(const fx of [.1,.5,.9])for(const fy of [.1,.5,.9])assert.equal(at(c.x+c.w*fx,c.y+c.h*fy)?.id,c.id,'misassigned hardware '+d.id+' '+c.id+' '+fx+','+fy);
  }
  for(const z of screen){
    for(const fx of [.1,.5,.9])for(const fy of [.1,.5,.9]){const got=at(z.x+z.w*fx,z.y+z.h*fy);assert.equal(got?.kind,z.kind,'misassigned screen '+d.id);assert.equal(got?.i,z.i,'misassigned screen row '+d.id);}
  }
  assert.equal(rows.reduce((n,row)=>n+row[0].h,0),d.height);
  return rows;
}
function wrap(v,n){
  const out=[];let s=String(v);
  while(s.length>n){let cut=s.lastIndexOf(' ',n);if(cut<1)cut=n;out.push(s.slice(0,cut));s=s.slice(cut).trimStart();}
  out.push(s);return out;
}
function screen(s,d){
  const main=d.screens.find(v=>v.role==='main'),sec=sections[s.section],item=sec.items[s.item];
  const size=Math.min(20,main.h/9,main.w/19),cap=Math.max(10,Math.floor((main.w-12)/(size*.62)));
  const rowLabels=[],rowActions=[];
  const title=s.mode==='menu'?'MAIN MENU':s.mode==='list'?sec.name+' '+(s.item+1)+'/'+sec.items.length:sec.name;
  if(s.mode==='menu'){for(const [i,v] of sections.entries()){rowLabels.push((i===s.section?'› ':'  ')+v.name);rowActions.push('row:'+i);}}
  else if(s.mode==='list'){
    const start=Math.max(0,Math.min(s.item-2,sec.items.length-5));
    for(const [i,v] of sec.items.slice(start,start+5).entries()){rowLabels.push((i+start===s.item?'› ':'  ')+v.name);rowActions.push('row:'+(i+start));}
  }else{
    const lines=[...wrap(item.name,cap),...wrap(item.tag,cap),...(s.page?item.facts:[item.copy]).flatMap(v=>wrap(v,cap))];
    rowLabels.push(...lines.slice(0,5));
    if(lines.length>5)rowLabels[4]=rowLabels[4].slice(0,Math.max(1,cap-1))+'…';
  }
  return {size,cap,title,rowLabels,rowActions};
}
function screenRegion(d,s,z){
  const enabled=s.open&&s.power,info=screen(s,d);
  let label='',action=null;
  if(enabled){
    if(z.kind==='head'){label=info.title;action='menu';}
    if(z.kind==='row'){label=info.rowLabels[z.i]||'';action=info.rowActions[z.i]||null;}
    if(z.kind==='nav'){label=z.i===0?'‹ BACK':s.mode==='detail'?'PAGE ›':'MENU';action=z.i===0?'back':s.mode==='detail'?'right':'menu';}
  }else if(z.kind==='head')label=s.open?'POWERED OFF':'LOCKED';
  const cap=Math.max(5,Math.floor((z.w-10)/(info.size*.62)));
  if(label.length>cap)label=label.slice(0,cap-1)+'…';
  const body=rect(z.x,z.y,z.w,z.h,z.kind==='head'&&enabled?'#192b2e':'#0c151a')+(label?text(z.x+5,z.y+z.h*.69,label,info.size):'');
  return {body,action,label:label.trim()};
}
function pagePath(d,s){return 'dex-play/pages/'+d.id+'/'+key(s)+'.md';}
function relative(path,root){return root?path:path.replace(/^dex-play\//,'../../');}
function makeLink(d,s,root){assert.ok(stateKeys.has(key(s)),'missing state '+key(s));return relative(pagePath(d,s),root);}
const descriptions={
  up:'Select the previous item; wrap from the first to the last.',
  down:'Select the next item; wrap from the last to the first.',
  left:'Previous section in menus; switch detail pages inside an entry.',
  right:'Next section in menus; switch detail pages inside an entry.',
  page:'Switch between the description and facts pages; otherwise select the next section.',
  confirm:'Open the selected section or entry.',
  back:'Return from an entry to its list, or from a list to the main menu.',
  menu:'Return to the five-section main menu.',
  power:'Turn the screen on or off without losing the selected entry.',
  toggle:'Close or lock the device; reopen it to resume the selected entry.',
  reset:'Return this generation to its initial menu, open and powered on.',
  'section-0':'Open Profile: biography and numbers.',
  'section-1':'Open Moves: software projects.',
  'section-2':'Open Encounters: work experience.',
  'section-3':'Open Ribbons: achievements.',
  'section-4':'Open Dex: developer entries.'
};
function explain(action,s){
  if(action?.startsWith('row:'))return s.mode==='menu'?'Open this portfolio section.':'Open this entry and read its description.';
  if(action==='power')return s.power?'Turn the screen off; keep the current selection.':'Turn the screen back on; restore the current selection.';
  if(action==='toggle')return s.open?'Close or lock the device; keep the selection.':'Open or unlock the device; restore the selection.';
  if(action==='confirm')return s.mode==='menu'?'Open the selected section.':s.mode==='list'?'Open the selected entry.':'Return to the first detail page.';
  return descriptions[action]||'Stay on the current device state.';
}
function annotatedGuide(d,original){
  // Non-destructive guide: original art and native control coordinates, with
  // separated number badges linked by leaders when neighboring controls crowd.
  const main=d.screens.find(v=>v.role==='main'),radius=14;
  const points=[{x:main.x+main.w/2,y:main.y+main.h/2},...d.controls.map(c=>({x:c.x+c.w/2,y:c.y+c.h/2}))];
  const placed=[];
  const markup=points.map((p,i)=>{
    let loc=null;
    for(const distance of [0,24,40,56,72,96,120,150]){
      for(let a=0;a<16;a++){
        const x=Math.max(radius+2,Math.min(d.width-radius-2,p.x+Math.cos(a*Math.PI/8)*distance));
        const y=Math.max(radius+2,Math.min(d.height-radius-2,p.y+Math.sin(a*Math.PI/8)*distance));
        if(placed.every(q=>Math.hypot(x-q.x,y-q.y)>=radius*2+5)){loc={x,y};break;}
      }
      if(loc)break;
    }
    assert.ok(loc,'annotation layout '+d.id+' '+i);
    placed.push(loc);
    const {x,y}=loc;
    return '<path d="M'+p.x+' '+p.y+' L'+x+' '+y+'" stroke="#facc15" stroke-width="2.5" fill="none"/><circle cx="'+x+'" cy="'+y+'" r="'+radius+'" fill="#0b1220" stroke="#facc15" stroke-width="2.5"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="bold" fill="#fff">'+(i+1)+'</text>';
  }).join('');
  return art(svg({x:0,y:0,w:d.width,h:d.height},original+screenRegions(d).map(z=>screenRegion(d,base,z).body).join('')+markup));
}
async function devicePage(d,s,root,rows,original,guide){
  const link=(label,action)=>'['+label+']('+makeLink(d,next(s,action),root)+' "'+explain(action,s)+'")';
  const gen=manifest.devices.map(g=>g.id===d.id?'**'+g.generation+'**':'['+g.generation+']('+makeLink(g,s,root)+')').join(' · ');
  const lines=[];
  const master=original+screenRegions(d).map(z=>screenRegion(d,s,z).body).join('');
  const whole=art(!s.open&&closedImages.has(d.id)?closedImages.get(d.id):svg({x:0,y:0,w:d.width,h:d.height},master));
  const raster=s.open?await rasterMaster(d,whole,rows):null;
  const wholeImage='<img src="'+relative(whole,root)+'" width="100%" alt="'+esc(d.region+' '+d.games+' Pokédex — complete device view')+'">';
  const primaryAction=!s.open?'toggle':!s.power?'power':s.mode==='detail'?'right':'confirm';
  const primaryLabel=!s.open?'Unlock device':!s.power?'Power on':s.mode==='detail'?'Next detail page':'Open selected entry';
  const primaryImage='<a href="'+makeLink(d,next(s,primaryAction),root)+'" title="'+esc(primaryLabel+': '+explain(primaryAction,s))+'">'+wholeImage+'</a>';
  if(s.open)for(const row of rows){
    const images=[];
    for(const box of row){
      const z=box.z;let action=null,label='';
      if(z&&z.kind!=='hardware'){const v=screenRegion(d,s,z);action=v.action;label=v.label;}
      else if(z?.kind==='hardware'&&s.open&&(s.power||z.action==='power')){action=z.action;label=z.label;}
      const path=raster.tiles.get(boxKey(box));assert.ok(path,'missing master crop '+d.id+' '+boxKey(box));
      const tip=action?label+': '+explain(action,s):'';
      const image='<img src="'+relative(path,root)+'" width="'+(box.w/d.width*97).toFixed(7)+'%" align="top" alt="Dex tile: '+esc(action?(z.kind==='hardware'?'Hardware '+z.id+' '+label:'Screen '+action+' '+label):'Decorative')+'"'+(tip?' title="'+esc(tip)+'"':'')+'>';
      images.push('<a href="'+makeLink(d,action?next(s,action):s,root)+'"'+(tip?' title="'+esc(tip)+'"':'')+'>'+image+'</a>');
    }
    lines.push(images.join(''));
  }
  // GitHub preserves sub and div; the inner block inherits zero line-height.
  // This removes the browser's minimum 24px line strut without custom CSS.
  // Adjacent images share the same source-space scale; 3% slack absorbs mobile integer rounding; block rows prevent wrap drift.
  const assembly='<div>'+'<sub><sub><sup>'.repeat(6)+'<div align="center">'+lines.map(row=>'<div align="center">'+row+'</div>').join('')+'</div>'+'</sup></sub></sub>'.repeat(6)+'</div>';
  const menu='**'+d.region+' · '+d.games+'**';
  const info=screen(s,d);
  const friendly=['About me','Projects','Work experience','Achievements','Developer Dex'];
  const screenLinks=s.open&&s.power&&s.mode==='menu'?friendly.map((label,i)=>link(label,'row:'+i)).join(' · '):'';
  const entries=s.open&&s.power&&s.mode==='list'?sections[s.section].items.map((item,i)=>'- '+(i===s.item?'**Selected:** ':'')+link(item.name,'row:'+i)).join('\n'):'';
  const navigation=s.open&&s.power?[
    ...(s.mode==='detail'?[link(s.page?'Description':'Facts','right'),link('Back to entries','back')]:[]),
    ...(s.mode==='list'?[link('Back to menu','back')]:[]),
    ...(s.mode!=='menu'?[link('Main menu','menu')]:[])
  ].join(' · '):'';
  const position=!s.open?'Closed':!s.power?'Powered off':s.mode==='menu'?'Main menu':friendly[s.section]+(s.mode==='detail'?' / '+sections[s.section].items[s.item].name:'');
  const reader=s.open&&s.power&&s.mode==='detail'?sections[s.section].items[s.item]:null;
  const guideImage='<img src="'+relative(guide,root)+'" width="100%" alt="Numbered diagram of '+esc(d.region)+' Pokédex: 1 is the screen; '+d.controls.map((c,i)=>(i+2)+' is '+esc(c.label)).join('; ')+'">';
  const guideRows=['| # | Control | What it does |','| --- | --- | --- |','| 1 | Screen | Use the linked menu or entry list; use Back or Page to navigate. |',...d.controls.map((c,i)=>'| '+(i+2)+' | '+(s.open&&(s.power||c.action==='power')?link(esc(c.label),c.action):esc(c.label))+' | '+descriptions[c.action]+' |')];
  return [...(root?['**Switch device:**  ',gen,'']:['**Choose a generation:** '+gen,'']),menu+' · '+position,'',
    ...(root&&screenLinks?['Choose a section or use the controls below. Each action opens another GitHub page.','',screenLinks,'']:[]),
    ...(s.open?['<!-- DEX-REFERENCE: '+whole+' -->','<!-- DEX-RASTER-REFERENCE: '+raster.masterPath+' -->',assembly,'']:['<p align="center">'+primaryImage+'</p>','']),
    ...(!s.open?['This device is closed. Tap the artwork or '+link('Open / unlock','toggle')+' to resume.','']:!s.power?['The screen is off. '+link('Power on','power')+' to resume.','']:[]),
    ...(screenLinks&&!root?[screenLinks,'']:[]),
    ...(entries?['**'+friendly[s.section]+' — choose an entry**','', 'Selected '+(s.item+1)+' of '+sections[s.section].items.length+'. Previous / Next moves the five-row viewport; every entry is linked below.','',entries,'']:[]),
    ...(reader?['**'+reader.name+'**','',s.page?reader.facts.map(v=>'- '+v).join('\n'):reader.copy,'']:[]),
    ...(navigation?[navigation,'']:[]),
    ...(s.open&&s.power&&s.mode!=='detail'?['**Controls:** '+[link('↑ Previous','up'),link('↓ Next','down'),link('Open selected','confirm'),link('Reset','reset')].join(' · '),'']:[]),
    ...(!root?[[link(s.open?'Close / lock':'Open / unlock','toggle'),...(s.open?[link(s.power?'Power off':'Power on','power')]:[]),...(!s.open||!s.power||s.mode==='detail'?[link('Reset','reset')]:[])].join(' · '),'']:[]),
    ...(!root?['[Return to GitHub profile](../../../README.md#sms-dex)','']:[]),
    '<details>','<summary><strong>Button guide</strong></summary>','',...(root?['**Device buttons:** '+[link('Close / lock','toggle'),link('Power off','power')].join(' · '),'','Use the numbered controls to navigate the device.','']:[]),guideImage,'',...guideRows,'',
    '**Open / close:** Use the lock link or tap the closed artwork. **Power:** Turn the screen on or off. **Reset:** Return to the initial menu.','',
    'Each press opens a new GitHub page.','',
    ...(s.open&&s.power?['**Directional controls:** '+['up','down','left','right','confirm','back','menu'].map(a=>link(({up:'↑ Previous item',down:'↓ Next item',left:'← Previous section / page',right:'→ Next section / page',confirm:'Open selected',back:'Back',menu:'Main menu'})[a],a)).join(' · '),'']:[]),
    '</details>'
  ].join('\n');
}
const sources=new Map();
const closedImages=new Map();
for(const d of manifest.devices){
  try{
    const png=await readFile('dex-assets/closed/'+d.id+'.png');
    closedImages.set(d.id,svg({x:0,y:0,w:d.width,h:d.height},'<image x="0" y="0" width="'+d.width+'" height="'+d.height+'" href="data:image/png;base64,'+png.toString('base64')+'"/>'));
  }catch(e){if(e.code!=='ENOENT')throw e;}
}
for(const d of manifest.devices){
  const raw=(await readFile('dex-assets/'+d.open,'utf8')).trim();
  assert.ok(raw.startsWith('<svg')&&raw.endsWith('</svg>'));
  const inner=raw.replace(/^<svg\b/,'<svg x="0" y="0" width="'+d.width+'" height="'+d.height+'"');
  const backing=d.screens.filter(v=>v.role!=='main').map(v=>rect(v.x,v.y,v.w,v.h,'#0c151a')).join('');
  const original=backing+inner;
  sources.set(d.id,{original,rows:layout(d),guide:annotatedGuide(d,original)});
}
let gallery;
try{
  for(const d of manifest.devices){
    const {rows,original,guide}=sources.get(d.id);
    for(const s of states){
      const path=pagePath(d,s);
      output(path,'# SM’S DEX\n\n'+await devicePage(d,s,false,rows,original,guide)+'\n');
    }
    console.log('Rendered '+d.id+' — '+rasterCache.size+' unique master images so far');
  }
  const rootD=manifest.devices[0],rootSource=sources.get(rootD.id);
  gallery='<!-- DEX-GALLERY:START -->\n'+await devicePage(rootD,base,true,rootSource.rows,rootSource.original,rootSource.guide)+'\n<!-- DEX-GALLERY:END -->';
}finally{await rasterBrowser?.close();}
const readme=await readFile('README.md','utf8');
const pattern=/<!-- DEX-GALLERY:START -->[\s\S]*?<!-- DEX-GALLERY:END -->/;
assert.ok(pattern.test(readme));
const nextReadme=readme.replace(/\[Play the interactive Pokédex on my portfolio\]\(https:\/\/shivammahajan\.com\/\)\n\nTap the device to open the interactive portfolio\. GitHub section links also work without leaving GitHub\.\n\n/,'').replace(pattern,()=>gallery);
const summary={devices:manifest.devices.length,closedPoses:closedImages.size,hardware:manifest.devices.reduce((n,d)=>n+d.controls.length,0),statesPerDevice:states.length,pages:manifest.devices.length*states.length,art:files.size-manifest.devices.length*states.length,rasterMasters:rasterCache.size,rasterTiles:rawCropCache.size};
const verifyInternal=(body,path)=>{
  assert.ok(body.includes('Button guide'),'missing human guide '+path);
  assert.ok(body.includes('Numbered diagram of '),'missing annotated artwork '+path);
  assert.ok(!/(?:https?:\/\/|\/issues\/new|href="\/\/)/i.test(body),'unexpected external navigation '+path);
  for(const m of body.matchAll(/href="([^"]+)"/g))assert.ok(/^(?:dex-play\/pages\/|\.\.\/\.\.\/pages\/)[a-z0-9-]+\/[a-z0-9-]+\.md$/.test(m[1]),'invalid artwork link '+m[1]);
};
verifyInternal(gallery,'README gallery');
for(const match of gallery.matchAll(/(?:src|href)="(dex-play\/[^"]+)"/g))assert.ok(files.has(match[1]),'missing root target '+match[1]);
assert.ok(!gallery.includes('/blob/main/'),'root navigation must preserve the viewing ref');
for(const [path,body] of files){
  if(!path.endsWith('.md'))continue;
  verifyInternal(body,path);
  for(const match of body.matchAll(/(?:src|href)="(\.\.\/\.\.\/[^"]+)"/g)){
    const target=match[1].replace(/^\.\.\/\.\.\//,'dex-play/');assert.ok(files.has(target),'missing '+target);
  }
}
assert.equal(summary.hardware,47);
const check=process.argv.includes('--check');
if(check){
  assert.equal(readme,nextReadme,'README stale');
  for(const [path,body] of files){if(Buffer.isBuffer(body))assert.ok((await readFile(path)).equals(body),'stale binary '+path);else assert.equal(await readFile(path,'utf8'),body,'stale '+path);}
}else{
  await rm('dex-play',{recursive:true,force:true});
  for(const [path,body] of files){await mkdir(dirname(path),{recursive:true});await writeFile(path,body);}
  await writeFile('README.md',nextReadme);
}
console.log(JSON.stringify(summary));
