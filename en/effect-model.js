import {designBand,magnitudeDb,sampleCurves} from './equalizer-math.js?v=20261029-r4';
// Read-only source parity: WindowsBassProfile / WindowsCrystalProfile; these
// same sections are consumed by Android VulanDspPlanBuilder. No audio processing.
export const EFFECTS=Object.freeze({
 gravity:{name:'GRAVITY',colour:'#ffa76b',amount:.5,probe:63,sections:[
  {type:'bell',frequency:59.87154589440979,gain:11.800663044410836,q:.5,title:"Foundation",text:"A broad lift in the low frequencies. It provides the main part of the bass contour."},
  {type:'bell',frequency:92.83177667225557,gain:1.1599764157906984,q:2,title:"Accent",text:"A narrower contribution around 93 Hz refines the shape of the overall boost."},
  {type:'bell',frequency:277.8990988746275,gain:-1.9488155018648698,q:1.4,title:"Relief",text:"A small cut around 278 Hz separates the bass from the low mids."},
  {type:'bell',frequency:598.7154589440978,gain:-.32033350745004224,q:1,title:"Transition",text:"A gentle cut around 599 Hz completes the transition into the midrange."}
 ]},
 crystal:{name:'CRYSTAL',colour:'#9ee6ff',amount:.7,probe:12000,sections:[
  {type:'bell',frequency:223.17679850154968,gain:-1.2904439535900243,q:.707,title:"Make room",text:"A gentle reduction in the low mids around 223 Hz forms part of the overall profile."},
  {type:'bell',frequency:3460.391477691789,gain:.5019552413252707,q:1,title:"Transition to detail",text:"A small boost around 3.46 kHz connects the midrange to the upper frequencies."},
  {type:'highShelf',frequency:6680.96996702649,gain:5.429197150796521,slope:1,title:"Air",text:"A high shelf with a transition around 6.68 kHz lifts the high-frequency region."}
 ]}
});
export function effectModel(kind,amount=0,probe=1000){
 const profile=EFFECTS[kind];if(!profile)throw new TypeError('Unknown effect');
 amount=Math.max(0,Math.min(1,Number.isFinite(amount)?amount:0));probe=Math.max(20,Math.min(20000,probe));
 const curves=sampleCurves({bands:[],[kind]:amount},128),total=curves[kind];
 const coefficients=profile.sections.map(s=>designBand({...s,gain:s.gain*amount},48000));
 const sections=coefficients.map(c=>curves.frequencies.map(f=>magnitudeDb(c,f,48000)));
 const db=coefficients.reduce((sum,c)=>sum+magnitudeDb(c,probe,48000),0);
 return {kind,amount,probe,frequencies:curves.frequencies,total,sections,db,amplitude:10**(db/20),peak:Math.max(...total)};
}
