import {readFile,writeFile} from 'node:fs/promises';
import {sections} from './dex-content.mjs';
function renderGallery(manifest,sections){
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const collapse=(label,body,open=false)=>['<details'+(open?' open':'')+'>','<summary>'+label+'</summary>','',...body,'','</details>',''];
 const detail=(item)=>collapse(esc(item.name),['**'+esc(item.tag)+'**','',esc(item.copy),'',...collapse('Facts',item.facts.map(x=>'- '+esc(x))),...(item.links||[]).map(([name,url])=>'['+name+']('+url+')')]);
 const full=d=>'https://shivammahajan.com/?pokedexgen='+d.id+'&open=1'+(d.generation==='IV-r'?'&dexRemake=1':'')+'#device-heading';
 const out=['<!-- DEX-GALLERY:START -->','Choose a generation, then tap a screen section or entry. Everything in this reader opens right here.','',''];
 for(const [i,d] of manifest.devices.entries()){
   const img='<img src="dex-assets/'+d.open+'" width="560" alt="'+esc(d.region+' '+d.games+' original Pokédex')+'">';
   const menu=sections.flatMap((s)=>collapse(esc(s.name),s.items.flatMap(detail)));
   const shell=collapse(img+'<br>Open / close portfolio screen', ['**MAIN MENU**','',...menu],true);
   out.push(...collapse('<strong>'+esc(d.generation+' · '+d.region+' — '+d.games)+'</strong>',[...shell,'[Full motion and physical controls]('+full(d)+')'],i===0));
 }
 return [...out,'<!-- DEX-GALLERY:END -->'].join('\n');
}
const manifest=JSON.parse(await readFile(new URL('../dex-assets/manifest.json',import.meta.url),'utf8'));
const path=new URL('../README.md',import.meta.url);
const old=await readFile(path,'utf8');
const pattern=/<!-- DEX-GALLERY:START -->[\s\S]*?<!-- DEX-GALLERY:END -->/;
if(!pattern.test(old))throw new Error('README markers missing');
const next=old.replace(pattern,()=>renderGallery(manifest,sections));
if(process.argv.includes('--check')){if(next!==old)throw Error('Generated gallery is stale');console.log('PASS: native gallery matches original manifest and content');}else await writeFile(path,next);
export {renderGallery};
