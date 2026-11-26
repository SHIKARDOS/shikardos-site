/**
 * ORBITAL explanatory parameter model. Source snapshot: 2026-10-16.
 * No DOM, audio processing, image processing, telemetry, or platform engine.
 * Angles are degrees, counterclockwise, 0 = right and 90 = up.
 */

const freezeRows = rows => Object.freeze(rows.map(row => Object.freeze(row)));

export const SOUND = freezeRows([
  {id:'telo', label:'BODY', ru:'Тело', color:'#F0353F', angle:0},
  {id:'vozduh', label:'AIR', ru:'Воздух', color:'#B25CFF', angle:72},
  {id:'plotnost', label:'DENSITY', ru:'Плотность', color:'#FFD60A', angle:144},
  {id:'prostor', label:'WIDTH', ru:'Ширина сцены', color:'#2F6BFF', angle:216},
  {id:'golos', label:'VOICE', ru:'Голос', color:'#2FD15A', angle:288}
]);

export const IMAGE = freezeRows([
  {id:'yarkost', label:'ЯРКОСТЬ', ru:'Яркость', color:'#FFE45C', angle:90},
  {id:'kontrast', label:'КОНТРАСТ', ru:'Контраст', color:'#E8EAED', angle:330},
  {id:'nasyshchennost', label:'НАСЫЩЕННОСТЬ', ru:'Насыщенность', color:'#FF5FC8', angle:30},
  {id:'ottenok', label:'ОТТЕНОК', ru:'Оттенок', color:'#6EE7A0', angle:150},
  {id:'teplota', label:'ТЕПЛОТА', ru:'Теплота', color:'#FF8A3D', angle:210},
  {id:'gamma', label:'ГАММА', ru:'Гамма', color:'#B98CF0', angle:270}
]);

export const SOUND_RHO = freezeRows([
  [1, -.2, .074, -.142, -.428],
  [-.2, 1, -.431, -.032, -.074],
  [.074, -.431, 1, -.035, -.658],
  [-.142, -.032, -.035, 1, .153],
  [-.428, -.074, -.658, .153, 1]
]);

export const IMAGE_RHO = freezeRows([
  [1, -.15, 0, -.03, .07, -.98],
  [-.15, 1, .05, .09, -.01, .30],
  [0, .05, 1, .01, .16, 0],
  [-.03, .09, .01, 1, -.23, .05],
  [.07, -.01, .16, -.23, 1, -.07],
  [-.98, .30, 0, .05, -.07, 1]
]);

const soundCurve = (plus, minus) => ({
  plus: plus.map((s,i) => [s,(i+1)/8]),
  minus: minus.map((s,i) => [s,-(i+1)/8])
});
const SOUND_CURVES = [
  soundCurve([.706,1.447,2.229,3.055,3.940,4.862,5.821,6.806], [.671,1.299,1.897,2.461,2.998,3.508,3.996,4.462]),
  soundCurve([.847,1.715,2.601,3.510,4.443,5.405,6.385,7.391], [.826,1.626,2.403,3.158,3.894,4.612,5.311,5.991]),
  soundCurve([1.176,2.361,3.549,4.737,5.928,7.119,8.316,9.513], [1.159,2.292,3.401,4.486,5.551,6.607,7.649,8.667]),
  soundCurve([.505,1.005,1.505,1.936,2.313,2.672,3.007,3.381], [.389,.783,1.189,1.576,1.953,2.320,2.679,3.020]),
  soundCurve([.898,1.799,2.696,3.589,4.477,5.360,6.241,7.115], [.890,1.770,2.642,3.503,4.350,5.182,5.998,6.799])
];
const half = n => Array.from({length:n},(_,i) => (i+1)/2);
const imageCurve = (plus, minus, plusSteps=half(plus.length), minusSteps=half(minus.length)) => ({
  plus: plus.map((v,i) => [plusSteps[i],v]),
  minus: minus.map((v,i) => [minusSteps[i],v])
});
const IMAGE_CURVES = [
  imageCurve([.6,1.2,1.8,2.4,3.0,3.7,4.3,4.9,5.5,6.2,6.8,7.5,8.1,8.8,9.4,10.1],
    [-.6,-1.2,-1.8,-2.4,-3.0,-3.6,-4.2,-4.8,-5.4,-6.0,-6.5,-7.1,-7.7,-8.3,-8.9,-9.5]),
  imageCurve([4.5,8.9,13.7,18.7,23.8,28.9,34.0,39.2,44.4,49.6,54.8,59.8,64.8,69.8,74.9,80.1],
    [-4.4,-8.8,-13.1,-17.4,-21.7,-25.9,-30.1,-34.2,-38.3,-42.4,-46.4,-50.4,-54.3,-58.2,-62.1,-65.9]),
  imageCurve([5.0,10.1,15.4,20.9,26.6,32.5,38.5,44.7,51.0,58.0,65.8,74.2,83.5,95.7,100.0],
    [-4.8,-9.4,-13.8,-18.1,-22.3,-26.3,-30.2,-34.0,-37.6,-41.1,-44.5,-47.9,-51.1,-54.2,-57.2,-60.1],
    [...half(14),7.2]),
  imageCurve([4.6,9.2,13.8,18.4,23.1,27.8,32.5,37.3,42.0,46.9,51.8,56.7,61.7,66.8,71.9,77.1],
    [-4.6,-9.1,-13.7,-18.2,-22.8,-27.4,-31.9,-36.7,-41.6,-46.5,-51.4,-56.4,-61.4,-66.5,-71.7,-76.9]),
  imageCurve([10.2,20.6,31.1,41.8,52.5,63.5,75.0,86.5,98.1,100.0],
    [-10.2,-20.6,-31.2,-42.0,-53.0,-64.2,-76.0,-88.0,-100.0],
    [...half(9),4.6]),
  imageCurve([3.8,7.7,11.5,15.3,19.0,22.8,26.5,30.2,34.0,37.7,41.4,45.2,48.9,52.7,56.4,60.2],
    [-3.9,-7.7,-11.6,-15.6,-19.5,-23.5,-27.5,-31.5,-35.6,-39.7,-43.8,-48.0,-52.2,-56.4,-60.6,-64.9])
];

const modes = {
  sound:{poles:SOUND,rho:SOUND_RHO,curves:SOUND_CURVES,limit:1},
  image:{poles:IMAGE,rho:IMAGE_RHO,curves:IMAGE_CURVES,limit:100}
};
const RAD = Math.PI/180;
const cleanZero = value => Math.abs(value)<1e-9 ? 0 : value;
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
const normalizedAngle = phi => ((phi%360)+360)%360;
function modeData(mode) {
  if(mode!=='sound' && mode!=='image') throw new RangeError('mode must be sound or image');
  return modes[mode];
}
function finite(value,name) {
  if(!Number.isFinite(value)) throw new TypeError(`${name} must be a finite number`);
  return value;
}
/** User-set pole positions, as AkkordKarta.ugly; the reference rows stay frozen. */
export function positionedPoles(mode,angles) {
  const data=modeData(mode);
  if(angles===undefined)return data.poles;
  if(angles===null||typeof angles!=='object'||Array.isArray(angles))throw new TypeError('angles must be a map of pole ids to degrees');
  for(const id of Object.keys(angles)){
    if(!data.poles.some(p=>p.id===id))throw new RangeError(`Unknown pole id: ${id}`);
    finite(angles[id],`angle ${id}`);
  }
  return data.poles.map(p=>({...p,angle:Object.hasOwn(angles,p.id)?normalizedAngle(angles[p.id]):p.angle}));
}
function selection(data,active) {
  if(active===undefined) return data.poles.map(() => true);
  if(typeof active==='string' || active==null || typeof active[Symbol.iterator]!=='function')
    throw new TypeError('active must be an iterable of pole ids');
  const ids = new Set(active);
  for(const id of ids) if(!data.poles.some(p => p.id===id)) throw new RangeError(`Unknown pole id: ${id}`);
  return data.poles.map(p => ids.has(p.id));
}
function interpolate(steps,curve) {
  const table = steps>=0 ? curve.plus : curve.minus;
  const s = Math.abs(steps);
  if(!table.length || s===0) return 0;
  let s0=0,value0=0;
  for(const [s1,value1] of table) {
    if(s<=s1) return value0+(value1-value0)*(s-s0)/(s1-s0);
    s0=s1;value0=value1;
  }
  return value0;
}

/** Arrays always align with SOUND/IMAGE. Inactive entries are zero.
 * Sound values are signed strengths [-1,1], at Studio depth 1.
 * Image values are signed control readouts [-100,100], not shader coefficients.
 * When an IMAGE pole is inactive, zero is this demonstration's neutral readout;
 * the player instead retains that control's previous value.
 */
export function calculate(mode,x,y,active,angles) {
  const base=modeData(mode),data=angles===undefined?base:{...base,poles:positionedPoles(mode,angles)},on=selection(data,active);
  finite(x,'x');finite(y,'y');
  let r=Math.hypot(x,y);
  if(!Number.isFinite(r)) {
    const scale=Math.max(Math.abs(x),Math.abs(y));
    x/=scale;y/=scale;r=Math.hypot(x,y);
  }
  if(r>1) {x/=r;y/=r;r=1;}
  const phi = r===0 ? 0 : normalizedAngle(Math.atan2(y,x)/RAD);
  const zeros=()=>data.poles.map(() => 0);
  if(r<.03 || !on.some(Boolean))
    return{x,y,r,phi,H:0,P:1,g:0,u:zeros(),steps:zeros(),values:zeros()};
  const fi=Math.atan2(y,x);
  // Preserve raw cosine for H, as the Dart implementation does; clean only steps.
  const u=data.poles.map((p,i) => on[i] ? Math.cos(fi-p.angle*RAD) : 0);
  let h2=0;
  for(let i=0;i<u.length;i++) for(let j=0;j<u.length;j++) h2+=u[i]*data.rho[i][j]*u[j];
  const H=Math.sqrt(Math.max(0,h2)),P=1/Math.max(1,H),g=(6**r-1)/5;
  const steps=u.map(value => cleanZero(6*g*value*P));
  const values=steps.map((value,i) => clamp(interpolate(value,data.curves[i]),-data.limit,data.limit));
  return{x,y,r,phi,H,P,g,u,steps,values};
}

export function getKinship(mode,idA,idB) {
  const data=modeData(mode),i=data.poles.findIndex(p => p.id===idA),j=data.poles.findIndex(p => p.id===idB);
  if(i<0 || j<0) throw new RangeError('Unknown pole id');
  return data.rho[i][j];
}

const linear = c => c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
const srgb = l => l<=.0031308 ? 12.92*l : 1.055*l**(1/2.4)-.055;
function blend(poles,weights) {
  let total=0;const out=[0,0,0];
  poles.forEach((p,i) => {
    const w=weights[i];if(w<=0) return;
    const channels=p.color.slice(1).match(/../g).map(v => parseInt(v,16)/255);
    for(let c=0;c<3;c++) out[c]+=w*linear(channels[c]);
    total+=w;
  });
  if(total<=0) return '#FFFFFF';
  return '#'+out.map(v => Math.round(255*clamp(srgb(v/total),0,1)).toString(16).padStart(2,'0')).join('').toUpperCase();
}

/** Pure hue of the current sound point's inner colour, not a spectrogram.
 * No radius argument: caller uses white at neutral. IMAGE is explanatory colour.
 */
export function mixedColor(mode,phi,active,angles) {
  const base=modeData(mode),data=angles===undefined?base:{...base,poles:positionedPoles(mode,angles)},on=selection(data,active);finite(phi,'phi');
  return blend(data.poles,data.poles.map((p,i) => on[i] ? cleanZero(Math.max(0,Math.cos((normalizedAngle(phi)-p.angle)*RAD))) : 0));
}

/** VidKolca.svet: only the neighbouring poles, sinusoidal weights, linear sRGB.
 * IMAGE use is an explanatory colour utility, not a claim about its player UI.
 */
export function ringColor(mode,phi,active,angles) {
  const base=modeData(mode),data=angles===undefined?base:{...base,poles:positionedPoles(mode,angles)},on=selection(data,active);finite(phi,'phi');
  const poles=data.poles.filter((_,i) => on[i]).slice().sort((a,b) => a.angle-b.angle);
  if(!poles.length) return '#FFFFFF';
  if(poles.length===1) return poles[0].color;
  const angle=normalizedAngle(phi);
  for(let i=0;i<poles.length;i++) {
    const a=poles[i],b=poles[(i+1)%poles.length];
    const span=normalizedAngle(b.angle-a.angle),offset=normalizedAngle(angle-a.angle);
    if(span<1e-12)continue;
    if(offset<=span) {
      const t=offset/span;
      const weights=span>=180 ? [1-t,t] : [Math.sin(span*RAD*(1-t)),Math.sin(span*RAD*t)];
      return blend([a,b],weights);
    }
  }
  return poles[0].color;
}

const decimal = value => value.toFixed(2).replace('.',',');
const gainText = value => `${value>=0?'+':'−'}${decimal(Math.abs(value))} дБ`;
/** Parameter metadata only: no actual filtering or sound processing. */
export function soundParameters(values) {
  if(!Array.isArray(values) || values.length!==SOUND.length) throw new TypeError('values must have five sound strengths');
  const a=values.map((v,i) => clamp(finite(v,`values[${i}]`),-1,1));
  const parameters={};
  SOUND.forEach((p,i) => {parameters[p.id]={id:p.id,label:p.label,ru:p.ru,strength:a[i]};});
  Object.assign(parameters.telo,{type:'peak',frequencyHz:100,gainDb:12*a[0],q:1,text:`100 Гц · ${gainText(12*a[0])} · Q 1`});
  Object.assign(parameters.vozduh,{type:'highShelf',frequencyHz:6000,gainDb:12*a[1],shelfSlope:1,text:`Полка 6 кГц · ${gainText(12*a[1])}`});
  Object.assign(parameters.plotnost,{type:'peaks',bands:[{frequencyHz:250,gainDb:9*a[2],q:1},{frequencyHz:630,gainDb:9*a[2],q:1}],text:`250 и 630 Гц · ${gainText(9*a[2])} · Q 1`});
  const width=a[3]>=0 ? 1+a[3] : 1+.75*a[3];
  Object.assign(parameters.prostor,{type:'stereoWidth',multiplier:width,neutral:1,text:`Ширина ×${decimal(width)} · исходная ×1`});
  Object.assign(parameters.golos,{type:'peak',frequencyHz:3000,gainDb:9*a[4],q:.8,text:`3 кГц · ${gainText(9*a[4])} · Q 0,8`});
  return parameters;
}

/** Maps IMAGE readouts to FilmKartinka controls; still no image processing. */
export function imageParameters(values) {
  if(!Array.isArray(values) || values.length!==IMAGE.length) throw new TypeError('values must have six image readouts');
  return Object.fromEntries(IMAGE.map((p,i) => [p.id,(i===1 || i===2 ? 1 : 0)+clamp(finite(values[i],`values[${i}]`),-100,100)/100]));
}
