import {readFile,writeFile,mkdir,rm,readdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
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
const output=(path,content)=>{const prior=files.get(path);if(prior!==undefined&&prior!==content)throw Error('hash collision '+path);files.set(path,content);return path;};
const art=(svg)=>output('dex-play/art/'+hash(svg)+'.svg',svg);
const svg=(box,body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+box.w+'" height="'+box.h+'" viewBox="'+[box.x,box.y,box.w,box.h].join(' ')+'">'+body+'</svg>';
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
  const screen=screenRegions(d),hardware=d.controls.map(c=>({...c,kind:'hardware'}));
  const zones=[...screen,...hardware];
  const ys=[...new Set([0,d.height,...zones.flatMap(z=>[z.y,z.y+z.h])])].sort((a,b)=>a-b);
  const rows=[];
  for(let i=0;i<ys.length-1;i++){
    const y=ys[i],h=ys[i+1]-y;if(h<1e-6)continue;
    const active=zones.filter(z=>z.y<y+h-1e-6&&z.y+z.h>y+1e-6);
    const xs=[...new Set([0,d.width,...active.flatMap(z=>[z.x,z.x+z.w])])].sort((a,b)=>a-b);
    const row=[];
    for(let j=0;j<xs.length-1;j++){
      const x=xs[j],w=xs[j+1]-x;if(w<1e-6)continue;
      const box={x,y,w,h},z=active.find(z=>within(box,z));
      row.push({...box,z});
    }
    assert.ok(Math.abs(row.reduce((n,b)=>n+b.w,0)-d.width)<1e-5);
    rows.push(row);
  }
  assert.ok(Math.abs(rows.reduce((n,row)=>n+row[0].h,0)-d.height)<1e-5);
  for(const c of d.controls)assert.ok(rows.flat().some(b=>b.z?.id===c.id),'missing hardware '+d.id+' '+c.id);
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
  const title=s.mode==='menu'?'MAIN MENU':sec.name;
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
  }else if(z.kind==='head')label=s.open?'POWER OFF':'LOCKED';
  const cap=Math.max(5,Math.floor((z.w-10)/(info.size*.62)));
  if(label.length>cap)label=label.slice(0,cap-1)+'…';
  const body=rect(z.x,z.y,z.w,z.h,z.kind==='head'&&enabled?'#192b2e':'#0c151a')+(label?text(z.x+5,z.y+z.h*.69,label,info.size):'');
  return {body,action,label:label.trim()};
}
function pagePath(d,s){return 'dex-play/pages/'+d.id+'/'+key(s)+'.md';}
function relative(path,root){return root?path:path.replace(/^dex-play\//,'../../');}
function makeLink(d,s,root){assert.ok(stateKeys.has(key(s)),'missing state '+key(s));return relative(pagePath(d,s),root);}
function devicePage(d,s,root,rows,original){
  const link=(label,action)=>'['+label+']('+makeLink(d,next(s,action),root)+')';
  const gen=manifest.devices.map(g=>g.id===d.id?'**'+g.generation+'**':'['+g.generation+']('+makeLink(g,s,root)+')').join(' · ');
  const lines=[];
  const main=d.screens.find(v=>v.role==='main');
  const whole=art(!s.open&&closedImages.has(d.id)?closedImages.get(d.id):svg({x:0,y:0,w:d.width,h:d.height},original+screenRegions(d).map(z=>screenRegion(d,s,z).body).join('')));
  const wholeImage='<img src="'+relative(whole,root)+'" width="100%" alt="'+esc(d.region+' '+d.games+' Pokédex — complete device view')+'">';
  const primaryAction=!s.open?'toggle':!s.power?'power':s.mode==='detail'?'right':'confirm';
  const primaryLabel=!s.open?'Unlock device':!s.power?'Power on':s.mode==='detail'?'Next detail page':'Open selected entry';
  const primaryImage='<a href="'+makeLink(d,next(s,primaryAction),root)+'" title="'+primaryLabel+'">'+wholeImage+'</a>';
  for(const row of rows){
    const images=[];
    for(const box of row){
      const z=box.z;let body,action=null,label='';
      if(z&&z.kind!=='hardware'){const v=screenRegion(d,s,z);body=v.body;action=v.action;label=v.label;}
      else{body=original;if(z?.kind==='hardware'&&s.open&&(s.power||z.action==='power')){action=z.action;label=z.label;}}
      const path=art(svg(box,body));
      const image='<img src="'+relative(path,root)+'" width="'+(box.w/d.width*94).toFixed(5)+'%" align="top" alt="'+esc(label)+'"'+(label?' title="'+esc(label)+'"':'')+'>';
      images.push('<a href="'+makeLink(d,action?next(s,action):s,root)+'">'+image+'</a>');
    }
    lines.push(images.join(''));
  }
  const menu='**'+d.region+' · '+d.games+'**';
  const info=screen(s,d);
  const screenLinks=s.open&&s.power?info.rowActions.map((a,i)=>link(info.rowLabels[i].replace(/^[›\s]+/,''),a)).join(' · '):'';
  const hardware=s.open?d.controls.filter(c=>s.power||c.action==='power').map(c=>link(c.label,c.action)).join(' · '):'';
  const reader=s.open&&s.power&&s.mode==='detail'?sections[s.section].items[s.item]:null;
  return [gen,'',menu,'','<p align="center">'+primaryImage+'</p>','',
    'Tap the device to '+primaryLabel.toLowerCase()+'.','',
    ...(screenLinks?['**Screen:** '+screenLinks,'']:[]),
    ...(hardware?['**Hardware:** '+hardware,'']:[]),
    ...(s.open?['<details>','<summary>Tap individual buttons on the device (experimental layout)</summary>','',
    '<table width="100%"><tbody><tr><td align="center">'+lines.join('<br>')+'</td></tr></tbody></table>','','</details>','']:[]),
    link(s.open?'Close / lock':'Open / unlock','toggle')+' · '+link(s.power?'Power off':'Power on','power')+' · '+link('Reset','reset'),'',
    s.open&&s.power?['up','down','left','right','confirm','back','menu'].map(a=>link(({up:'↑',down:'↓',left:'←',right:'→',confirm:'A',back:'B',menu:'Menu'})[a],a)).join(' · '):'',
    ...(reader?['','**'+reader.name+'**',s.page?reader.facts.map(v=>'- '+v).join('\n'):reader.copy]:[]),
    '',root?'':'[Return to profile](../../../README.md#sms-dex)'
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
  sources.set(d.id,{original:backing+inner,rows:layout(d)});
}
for(const d of manifest.devices){
  const {rows,original}=sources.get(d.id);
  for(const s of states){
    const path=pagePath(d,s);
    output(path,'# SM’S DEX\n\n'+devicePage(d,s,false,rows,original)+'\n');
  }
}
const rootD=manifest.devices[0],rootSource=sources.get(rootD.id);
const gallery='<!-- DEX-GALLERY:START -->\n'+devicePage(rootD,base,true,rootSource.rows,rootSource.original)+'\n\nAll device controls stay on GitHub. Tap the complete device to advance the selected action, or use the screen and hardware controls. No external website or issue submission.\n<!-- DEX-GALLERY:END -->';
const readme=await readFile('README.md','utf8');
const pattern=/<!-- DEX-GALLERY:START -->[\s\S]*?<!-- DEX-GALLERY:END -->/;
assert.ok(pattern.test(readme));
const nextReadme=readme.replace(pattern,()=>gallery);
const summary={devices:manifest.devices.length,closedPoses:closedImages.size,hardware:manifest.devices.reduce((n,d)=>n+d.controls.length,0),statesPerDevice:states.length,pages:manifest.devices.length*states.length,art:files.size-manifest.devices.length*states.length};
const verifyInternal=(body,path)=>{
  assert.ok(!/(?:https?:\/\/|\/issues\/new|href="\/\/)/i.test(body),'external navigation '+path);
  for(const m of body.matchAll(/href="([^"]+)"/g))assert.ok(/^(?:dex-play\/pages\/|\.\.\/\.\.\/pages\/)[a-z0-9-]+\/[a-z0-9-]+\.md$/.test(m[1]),'invalid artwork link '+m[1]);
};
verifyInternal(gallery,'README gallery');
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
  for(const [path,body] of files)assert.equal(await readFile(path,'utf8'),body,'stale '+path);
}else{
  await rm('dex-play',{recursive:true,force:true});
  for(const [path,body] of files){await mkdir(dirname(path),{recursive:true});await writeFile(path,body);}
  await writeFile('README.md',nextReadme);
}
console.log(JSON.stringify(summary));
