// Educational device roles, checked against AppEdition and the current site brief.
export const EDITION_FORMS=Object.freeze({
  phone:{name:"Phone",width:2.8,height:5.6,method:"Touch",platform:"ANDROID · ONE APK",copy:"Your sections within reach. Tap your recording in the screen diagram."},
  tablet:{name:"Tablet",width:5.7,height:3.9,method:"Touch · two orientations",platform:"ANDROID · ONE APK",copy:"More room for the same task. You can rotate the tablet."},
  car:{name:"Car",width:6.2,height:3.6,method:"Large touch targets",platform:"ANDROID · ONE APK",copy:"A landscape layout with large controls."},
  tv:{name:"TV",width:6.4,height:3.7,method:"Arrow keys · OK · Back",platform:"ANDROID · ONE APK",copy:"Move the focus with the arrow keys and select with OK."},
  pult:{name:"Remote",width:2.8,height:5.5,method:"Phone → TV",platform:"ANDROID · REMOTE EDITION",copy:"The phone sends commands. Its player sleeps while playback stays on the TV."},
  windows:{name:'Windows',width:6.5,height:4.0,method:"Mouse · keyboard",platform:"WINDOWS · SEPARATE BETA",copy:"A standalone version for your computer. Its release cycle and audio path differ from Android."}
});

export function editionAction(state,command){
  const next={...state};
  if(['left','up','right','down'].includes(command)){next.focus=(state.focus+(['left','up'].includes(command)?2:1))%3;return next;}
  if(command==='back')return {...next,chosen:null,playing:false};
  const tile=/^tile:([0-2])$/.exec(command);
  if(tile)next.focus=Number(tile[1]);
  if(tile||command==='ok'){next.playing=next.chosen===next.focus?!next.playing:true;next.chosen=next.focus;}
  return next;
}
