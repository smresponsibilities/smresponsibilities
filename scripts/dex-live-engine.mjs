import {sections,initial,reduce} from './dex-content.mjs';
export {sections};
export const fresh=()=>({revision:0,device:'red',open:true,screen:initial()});
export function step(state,title,manifest){
  const match=/^Dex: (\d+) ([a-z0-9-]+)(?::([a-z0-9-]+))?$/.exec(title);
  if(!match)return null;
  if(Number(match[1])!==state.revision)return null;
  const [, ,verb,arg]=match;
  const d=manifest.devices.find(x=>x.id===state.device);
  if(!d)return null;
  let next={...state,screen:{...state.screen}};
  if(verb==='gen'&&manifest.devices.some(x=>x.id===arg)){next.device=arg;next.open=true;}
  else if(verb==='reset'&&!arg){next={...fresh()};}
  else if(verb==='toggle'&&!arg){next.open=!state.open;}
  else if(state.open){
    let action;
    if(verb==='control')action=d.controls.find(c=>c.id===arg)?.action;
    if(verb==='action'&&['up','down','left','right','confirm','back','menu','power','page',...sections.map((_,i)=>'section-'+i)].includes(arg))action=arg;
    if(action){if(!state.screen.power&&action!=='power')return null;next.screen=reduce(state.screen,action);}
    else if(verb==='row'&&state.screen.power&&/^\d+$/.test(arg||'')){
      const n=Number(arg),s=state.screen;
      if(s.mode==='menu'&&n<sections.length)next.screen={...s,section:n,item:0,mode:'list',page:0};
      else if(s.mode==='list'&&n<sections[s.section].items.length)next.screen={...s,item:n,mode:'detail',page:0};
      else return null;
    }else return null;
  }else return null;
  next.revision=state.revision+1;return next;
}
const xml=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function screenLines(s){
  if(!s.power)return ['POWER OFF'];
  const section=sections[s.section],item=section.items[s.item];
  if(s.mode==='menu')return ['MAIN MENU',...sections.map((v,i)=>(i===s.section?'› ':'  ')+v.name)];
  if(s.mode==='list')return [section.name,...section.items.slice(Math.max(0,s.item-2),Math.max(0,s.item-2)+5).map((v,i)=>(i+Math.max(0,s.item-2)===s.item?'› ':'  ')+v.name)];
  return [item.name,item.tag,...(s.page?item.facts:[item.copy])];
}
export function renderScreen(svg,device,state){
  const box=device.screens.find(x=>x.role==='main');if(!box)throw Error('missing screen');
  const {x,y,w,h}=box;const size=Math.max(10,Math.min(20,Math.floor(w/19),Math.floor(h/9)));const cap=Math.floor((w-16)/(size*.63));
  const lines=[];for(const line of screenLines(state.screen)){
    let rest=line;while(rest.length>cap){let cut=rest.lastIndexOf(' ',cap);if(cut<1)cut=cap;lines.push(rest.slice(0,cut));rest=rest.slice(cut).trimStart();}lines.push(rest);
  }
  const max=Math.floor((h-12)/(size*1.35));const shown=lines.slice(0,max);if(lines.length>max)shown[max-1]=shown[max-1].slice(0,Math.max(1,cap-1))+'…';
  const fill=state.open&&state.screen.power?'#0c151a':'#111619';
  const overlay='<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="3" fill="'+fill+'"/>'+(state.open?shown.map((l,i)=>'<text x="'+(x+8)+'" y="'+(y+size+5+i*size*1.35)+'" font-size="'+size+'" font-family="monospace" fill="#d9f3df">'+xml(l)+'</text>').join(''):'')+'</g>';
  if(!svg.endsWith('</svg>'))svg=svg.trimEnd();if(!svg.endsWith('</svg>'))throw Error('invalid source svg');
  return svg.slice(0,-6)+overlay+'</svg>';
}
export function renderNative(state,manifest){
  const d=manifest.devices.find(x=>x.id===state.device),s=state.screen;
  const link=(label,cmd)=>'['+label+'](https://github.com/smresponsibilities/smresponsibilities/issues/new?title='+encodeURIComponent('Dex: '+state.revision+' '+cmd)+'&body='+encodeURIComponent('Press this Pokédex control. Submit the issue, then return to the profile.')+')';
  const gen=manifest.devices.map(x=>x.id===d.id?'**'+x.generation+'**':link(x.generation,'gen:'+x.id)).join(' · ');
  const rows=s.mode==='menu'?sections:s.mode==='list'?sections[s.section].items:[];
  const buttons=state.open?d.controls.map(c=>link(c.label+' ('+c.id+')','control:'+c.id)).join(' · '):'';
  const reader=state.open?['up','down','left','right','confirm','back','menu','power'].map(a=>link(a==='confirm'?'Open entry':a,'action:'+a)).join(' · '):'';
  const detail=state.open&&s.power&&s.mode==='detail'?sections[s.section].items[s.item]:null;
  return ['<!-- DEX-LIVE:START -->','**'+d.region+' · '+d.games+'**','',gen,'','<img src="dex-assets/live-device.svg" width="560" alt="Current Pokédex screen and original device artwork">','',link(state.open?'Lock screen':'Unlock screen','toggle')+' · '+link('Reset','reset'),'',...(buttons?['<details>','<summary>Physical controls</summary>','',buttons,'','</details>','']:[]),reader,'',...(state.open&&s.power?rows.map((v,i)=>'- '+link(v.name,'row:'+i)):[]),...(detail?['','**'+detail.name+'**','',...(s.page?detail.facts.map(x=>'- '+x):[detail.copy])]:[]),'','Press a control, submit its prefilled GitHub issue, and refresh this profile after the action completes. This is one shared Pokédex.','<!-- DEX-LIVE:END -->'].join('\n');
}
