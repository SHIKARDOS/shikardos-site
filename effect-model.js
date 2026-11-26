import {designBand,magnitudeDb,sampleCurves} from './equalizer-math.js?v=20261029-r4';
// Read-only source parity: WindowsBassProfile / WindowsCrystalProfile; these
// same sections are consumed by Android VulanDspPlanBuilder. No audio processing.
export const EFFECTS=Object.freeze({
 gravity:{name:'GRAVITY',colour:'#ffa76b',amount:.5,probe:63,sections:[
  {type:'bell',frequency:59.87154589440979,gain:11.800663044410836,q:.5,title:'Основание',text:'Широкий подъём нижней области. Он даёт основную часть басового контура.'},
  {type:'bell',frequency:92.83177667225557,gain:1.1599764157906984,q:2,title:'Акцент',text:'Более узкий вклад около 93 Гц уточняет форму общего подъёма.'},
  {type:'bell',frequency:277.8990988746275,gain:-1.9488155018648698,q:1.4,title:'Разгрузка',text:'Небольшой вычет около 278 Гц отделяет низ от нижней середины.'},
  {type:'bell',frequency:598.7154589440978,gain:-.32033350745004224,q:1,title:'Переход',text:'Мягкий вычет около 599 Гц завершает переход в середину.'}
 ]},
 crystal:{name:'CRYSTAL',colour:'#9ee6ff',amount:.7,probe:12000,sections:[
  {type:'bell',frequency:223.17679850154968,gain:-1.2904439535900243,q:.707,title:'Освободить место',text:'Мягкое уменьшение нижней середины около 223 Гц — часть общего профиля.'},
  {type:'bell',frequency:3460.391477691789,gain:.5019552413252707,q:1,title:'Переход к детали',text:'Небольшой подъём около 3,46 кГц связывает середину с верхней областью.'},
  {type:'highShelf',frequency:6680.96996702649,gain:5.429197150796521,slope:1,title:'Воздух',text:'Верхняя полка с переходом около 6,68 кГц поднимает высокочастотную область.'}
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
