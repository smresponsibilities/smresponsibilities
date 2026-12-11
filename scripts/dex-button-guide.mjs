const names={
  "red": {
    "back": "Black round button",
    "menu": "Red horizontal button",
    "entry": "Blue horizontal button",
    "bezel": "Small red bezel button",
    "up": "D-pad up",
    "left": "D-pad left",
    "right": "D-pad right",
    "down": "D-pad down",
    "key-1": "Cyan keypad top row, column 1",
    "key-2": "Cyan keypad top row, column 2",
    "key-3": "Cyan keypad top row, column 3",
    "key-4": "Cyan keypad top row, column 4",
    "key-5": "Cyan keypad top row, column 5",
    "key-6": "Cyan keypad bottom row, column 1",
    "key-7": "Cyan keypad bottom row, column 2",
    "key-8": "Cyan keypad bottom row, column 3",
    "key-9": "Cyan keypad bottom row, column 4",
    "key-10": "Cyan keypad bottom row, column 5",
    "white-left": "Left white key",
    "white-right": "Right white key",
    "aux-left": "Left black auxiliary key",
    "aux-right": "Right black auxiliary key",
    "power": "Yellow round button"
  },
  "gold": {
    "gold-dpad-up": "D-pad up",
    "gold-dpad-right": "D-pad right",
    "gold-dpad-down": "D-pad down",
    "gold-dpad-left": "D-pad left",
    "small-oval": "Upper black oval",
    "round-left": "Left black round button",
    "small-oval-lower": "Lower black oval",
    "round-right": "Right black round button"
  },
  "ruby": {
    "ruby-disc-up": "White disc upper segment",
    "ruby-disc-right": "White disc right segment",
    "ruby-disc-down": "White disc lower segment",
    "ruby-disc-left": "White disc left segment",
    "centre-green": "Green round button",
    "white-pill-left": "Left white key",
    "white-pill-right": "Right white key"
  },
  "diamond": {
    "diamond-dpad-up": "D-pad up",
    "diamond-dpad-right": "D-pad right",
    "diamond-dpad-down": "D-pad down",
    "diamond-dpad-left": "D-pad left",
    "green-round": "Large green round button",
    "silver-upper": "Upper silver button",
    "silver-lower": "Lower silver button"
  },
  "heartgold": {},
  "black": {
    "centre-round": "Central white round button",
    "green-side": "Green side switch"
  },
  "x": {},
  "sun-moon": {},
  "sword-shield": {},
  "scarlet-violet": {}
};
export function controlName(d,c){const name=names[d.id]?.[c.id];if(!name)throw Error('Unmapped hardware '+d.id+' '+c.id);return name;}
export function actionDescription(action,s){
 const mode=({m:'menu',l:'list',d:'detail'})[s.mode]||s.mode;
 if(action==='toggle')return s.open?'Lock this device view; keep its selection.':'Unlock the device view; restore its selection.';
 if(action==='reset')return 'Return this generation to its initial open, powered-on Profile menu.';
 if(!s.open)return 'Inactive while locked. Unlock the device first.';
 if(action==='power')return s.power?'Power off the screen; preserve the current selection.':'Power on the screen; restore the current selection.';
 if(!s.power)return 'Inactive while powered off. Power on first.';
 if(action.startsWith('row:'))return mode==='menu'?'Open this section and select its first entry.':mode==='list'?'Open this entry on its description page.':'No action on this detail text.';
 if(action.startsWith('section-'))return 'Open '+['Profile','Moves / Projects','Encounters','Ribbons','Developer Dex'][Number(action.slice(8))]+' and select its first entry.';
 if(action==='up'||action==='down'){
  const prev=action==='up',direction=prev?'previous':'next',wrap=prev?'first to last':'last to first';
  return 'Select the '+direction+' '+(mode==='menu'?'section':'entry')+'; wrap '+wrap+(mode==='detail'?'; keep the current description or facts page.':'.');
 }
 if(['left','right','page'].includes(action)){
  if(mode==='detail')return s.page?'Show the description page.':'Show the facts page.';
  return 'Select the '+(action==='left'?'previous':'next')+' section, wrapping at the ends; select its first entry'+(mode==='list'?' and stay in the entry list.':'.');
 }
 if(action==='confirm')return mode==='menu'?'Open the selected section.':mode==='list'?'Open the selected entry on its description page.':s.page?'Return to the description page.':'Keep the current description page.';
 if(action==='back')return mode==='detail'?'Return to this section’s list with the current entry selected.':mode==='list'?'Return to the main menu with this section selected.':'Already at the main menu; keep the selected section.';
 if(action==='menu')return 'Show the main menu with the current section selected.';
 throw Error('Unknown guide action '+action);
}
export function screenDescription(s){
 const mode=({m:'menu',l:'list',d:'detail'})[s.mode]||s.mode;
 if(!s.open)return 'Inactive while locked; use the unlock link or closed artwork.';
 if(!s.power)return 'Inactive while powered off; use the Power on link.';
 if(mode==='detail')return 'Detail text is a preview; read the full text below the artwork. Header opens the main menu; bottom left goes back; bottom right changes description / facts.';
 return (mode==='menu'?'Five section rows open their sections.':'Up to five visible entry rows open those entries; Previous / Next scrolls the selection. Unused rows are inactive.')+' Header opens the main menu; bottom left goes back; bottom right opens the main menu.';
}
export function guidePoints(d){
 const main=d.screens.find(s=>s.role==='main'),radius=14;
 const protectedBoxes=[...d.screens,...d.controls];
 const points=[{id:'main-screen',x:main.x+main.w/2,y:main.y},...d.controls.map(c=>({id:c.id,x:c.x+c.w/2,y:c.y+c.h/2}))],placed=[];
 const clear=(x,y,b)=>Math.hypot(x-Math.max(b.x,Math.min(x,b.x+b.w)),y-Math.max(b.y,Math.min(y,b.y+b.h)))>=radius+3;
 for(const p of points){
  let loc=null;
  for(const distance of [32,48,64,80,96,120,150,180,220,270,340]){
   for(let a=0;a<32;a++){
    const x=Math.round(p.x+Math.cos(a*Math.PI/16)*distance),y=Math.round(p.y+Math.sin(a*Math.PI/16)*distance);
    if(x<radius+3||y<radius+3||x>d.width-radius-3||y>d.height-radius-3)continue;
    if(protectedBoxes.every(b=>clear(x,y,b))&&placed.every(q=>Math.hypot(x-q.x,y-q.y)>=radius*2+6)){loc={x,y};break;}
   }
   if(loc)break;
  }
  if(!loc)throw Error('No clear guide marker position '+d.id+' '+p.id);
  placed.push({...loc,id:p.id,tx:p.x,ty:p.y});
 }
 return placed;
}
