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
// Reviewed guide-only marker locations. These never affect the live artwork or hitbox layout.
const layouts={
  "red": [
    [
      241,
      214
    ],
    [
      61,
      548
    ],
    [
      198,
      559
    ],
    [
      274,
      559
    ],
    [
      146,
      471
    ],
    [
      330,
      551
    ],
    [
      326,
      617
    ],
    [
      396,
      555
    ],
    [
      392,
      621
    ],
    [
      547,
      365
    ],
    [
      603,
      365
    ],
    [
      675,
      365
    ],
    [
      739,
      365
    ],
    [
      803,
      365
    ],
    [
      555,
      497
    ],
    [
      619,
      497
    ],
    [
      606,
      624
    ],
    [
      708,
      531
    ],
    [
      811,
      497
    ],
    [
      546,
      569
    ],
    [
      608,
      569
    ],
    [
      668,
      529
    ],
    [
      758,
      529
    ],
    [
      848,
      541
    ]
  ],
  "gold": [
    [
      259,
      98
    ],
    [
      136,
      582
    ],
    [
      204,
      650
    ],
    [
      136,
      656
    ],
    [
      103,
      641
    ],
    [
      264,
      577
    ],
    [
      352,
      658
    ],
    [
      276,
      665
    ],
    [
      433,
      621
    ]
  ],
  "ruby": [
    [
      302,
      256
    ],
    [
      148,
      332
    ],
    [
      167,
      424
    ],
    [
      100,
      469
    ],
    [
      92,
      380
    ],
    [
      191,
      485
    ],
    [
      313,
      535
    ],
    [
      391,
      535
    ]
  ],
  "diamond": [
    [
      490,
      86
    ],
    [
      163,
      498
    ],
    [
      235,
      499
    ],
    [
      241,
      579
    ],
    [
      130,
      539
    ],
    [
      779,
      630
    ],
    [
      663,
      510
    ],
    [
      695,
      586
    ]
  ],
  "heartgold": [
    [
      453,
      100
    ]
  ],
  "black": [
    [
      453,
      85
    ],
    [
      533,
      645
    ],
    [
      703,
      395
    ]
  ],
  "x": [
    [
      453,
      229
    ]
  ],
  "sun-moon": [
    [
      453,
      301
    ]
  ],
  "sword-shield": [
    [
      450,
      187
    ]
  ],
  "scarlet-violet": [
    [
      450,
      187
    ]
  ]
};
function buildGuidePoints(d,layout){
 const targets=d.controls.map(c=>({id:c.id,tx:c.x+c.w/2,ty:c.y+c.h/2}));
 if(!layout||layout.length!==targets.length)throw Error('Review marker layout for '+d.id);
 return targets.map((p,i)=>({...p,x:layout[i][0],y:layout[i][1]}));
}
export function guidePoints(d){return buildGuidePoints(d,layouts[d.id]?.slice(1));}

export function movement(d){
 const type=d.layers.filter(l=>l.motion).map(l=>l.motion.type);
 if(d.id==='gold')return {open:'Unfold device',close:'Fold device',note:'Two leaves fold in the original design: upper leaf and right leaf.'};
 if(type.includes('hinge-y'))return {open:'Open side cover',close:'Close side cover',note:'The side cover hinges sideways in the original design.'};
 if(type.includes('hinge-x'))return {open:'Open top cover',close:'Close top cover',note:'The top cover hinges vertically in the original design.'};
 if(d.id==='black')return {open:'Extend screen tray',close:'Retract screen tray',note:'The upper tray slides vertically; the lower body stays fixed.'};
 if(d.id==='x')return {open:'Separate display halves',close:'Close display halves',note:'The upper and lower halves slide in opposite vertical directions.'};
 if(d.rear)return {open:'Flip to front',close:'Flip to rear',note:'This design has no closing lid; the alternate artwork shows the rear view.'};
 throw Error('Unmapped device movement '+d.id);
}
