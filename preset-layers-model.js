export const FREQUENCY_MIN=20,FREQUENCY_MAX=20000;
export const frequencyAt=t=>FREQUENCY_MIN*Math.pow(FREQUENCY_MAX/FREQUENCY_MIN,Math.max(0,Math.min(1,t)));
export function curveAt(values,t){if(!values?.length)return 0;const p=Math.max(0,Math.min(1,t))*(values.length-1),i=Math.floor(p);return values[i]+((values[Math.min(i+1,values.length-1)]-values[i])*(p-i));}
export function presetProbe(data,t,withPreamp=false){const base=curveAt(data.base,t),total=curveAt(data.total,t),character=total-base,preamp=withPreamp?data.preamp:0;return {hz:frequencyAt(t),base,character,preamp,total:total+preamp};}
