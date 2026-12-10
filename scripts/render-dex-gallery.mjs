function renderDex(manifest){
  const generic=[['menu','Menu'],['up','Previous item'],['down','Next item'],['left','Previous page'],['right','Next page'],['confirm','Open entry'],['back','Back'],['power','Power'],...['Profile','Moves','Encounters','Ribbons','Dex'].map((label,i)=>['section-'+i,label])];
  const effects={'x':[['device-effect','Scan again']],'sun-moon':[['device-effect','Flip'],['rotom-react','Wave'],['rotom-curious','Curious'],['rotom-surprised','Surprise'],['pause-motion','Pause motion']],'sword-shield':[['device-effect','Flip']],'scarlet-violet':[['device-effect','Flip']]};
  const url=(d,extra={})=>'https://shivammahajan.com/generation-device/?'+Object.entries({pokedexgen:d.id,open:'1',...(d.generation==='IV-r'?{dexRemake:'1'}:{}),...extra}).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');
  const link=(d,label,extra)=>'['+label+']('+url(d,extra)+')';
  return [
    '<!-- DEX-GALLERY:START -->',
    'Choose a generation below. Expand a device here on GitHub, or open its original interactive renderer on my portfolio. The linked hardware actions demonstrate a starting screen; subsequent presses, dragging and touchscreen input work on the website.',
    '',
    ...manifest.devices.flatMap(d=>[
      '<details>',
      '<summary><strong>Gen '+d.generation+' · '+d.region+' — '+d.games+'</strong> · '+d.controls.length+' physical controls</summary>',
      '',
      '<a href="'+url(d).replaceAll('&','&amp;')+'"><img src="dex-assets/'+d.open+'" width="560" alt="'+d.region+' '+d.games+' original open device artwork; open interactive device"></a>',
      '',
      [link(d,'Open interactive device',{}),link(d,'Closed / locked view',{open:'0'}),link(d,'Readable view',{dexReader:'1'}),'[Original hardware reference]('+d.reference+')'].join(' · '),
      '',
      ...(d.controls.length?['<details>','<summary>Physical controls ('+d.controls.length+')</summary>','',...d.controls.map(c=>'- '+link(d,c.label+' · '+c.id,{dexControl:c.id})),'','</details>','']:['Navigation uses the real touchscreen/reader controls; no invented hardware buttons.','']),
      '<details>','<summary>Screen navigation and section shortcuts</summary>','',
      generic.map(([action,label])=>link(d,label,{dexAction:action,dexReader:'1'})).join(' · '),
      '',
      ...(effects[d.id]?[effects[d.id].map(([effect,label])=>link(d,label,{dexEffect:effect})).join(' · '),'']:[]),
      '</details>','','</details>',''
    ]),
    'The drawings are my existing authored portfolio assets, based on the linked game-art references. Hidden mechanical details are interpretations. GitHub itself cannot execute the device JavaScript.',
    '<!-- DEX-GALLERY:END -->'
  ].join('\n');
}
import {readFile,writeFile} from 'node:fs/promises';
const manifest=JSON.parse(await readFile(new URL('../dex-assets/manifest.json',import.meta.url),'utf8'));
const path=new URL('../README.md',import.meta.url);
const old=await readFile(path,'utf8');
const pattern=/<!-- DEX-GALLERY:START -->[\s\S]*?<!-- DEX-GALLERY:END -->/;
if(!pattern.test(old))throw new Error('README markers missing');
const next=old.replace(pattern,renderDex(manifest));
if(process.argv.includes('--check')){if(next!==old)throw new Error('Generated gallery is stale');console.log('PASS: generated gallery matches source manifest');}else await writeFile(path,next);
