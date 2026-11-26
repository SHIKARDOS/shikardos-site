// Kinematic staging for the website model; these are not audio/DSP parameters.
const phase=(value,start,end)=>{const t=Math.max(0,Math.min(1,(value-start)/(end-start)));return t*t*(3-2*t);};
export function assemblyPhases(spread){
  if(!Number.isFinite(spread))throw new TypeError('Finite layer position required.');
  return {control:phase(spread,0,.45),modules:phase(spread,.16,.78),deck:phase(spread,.34,1),core:phase(spread,.64,1)};
}
export function seatingPhases(progress){
  if(!Number.isFinite(progress))throw new TypeError('Finite seating progress required.');
  return {seat:phase(progress,0,.72),screw:phase(progress,.72,1)};
}
