// Same ten centres and neighbour-derived Q as SimpleEqProjection /
// WindowsEqFrequencySets in the player. Display model only, at 48 kHz.
export const GRAPHIC_FREQUENCIES=Object.freeze([32,64,125,250,500,1000,2000,4000,8000,16000]);
export function graphicBands(){
  return GRAPHIC_FREQUENCIES.map((frequency,i,a)=>{
    const lower=i===0?a[1]/frequency:frequency/a[i-1];
    const upper=i===a.length-1?frequency/a[i-1]:a[i+1]/frequency;
    const q=Math.min(18,Math.max(.1,frequency/(frequency*Math.sqrt(upper)-frequency/Math.sqrt(lower))));
    return {id:`graphic-${i}`,type:'bell',frequency,gain:[3,2,0,-1,-2,0,2,1,0,-1][i],q,slope:1,enabled:true};
  });
}
