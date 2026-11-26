// PCM teaching model. No USB access, playback, file reads or device claims.
// Candidate ranking follows android/.../vybor_razryadnosti.h (read-only audit).
export const VULAN_FILES=Object.freeze({
  cd:{label:"FLAC · 16-bit / 44.1 kHz",bits:16,rate:44100},
  studio:{label:"FLAC · 24-bit / 96 kHz",bits:24,rate:96000},
  mp3:{label:"MP3 · 44.1 kHz",bits:null,rate:44100}
});
export const VULAN_DACS=Object.freeze({
  full:[{bits:16,bytes:2,packet:1024},{bits:24,bytes:3,packet:1152},{bits:24,bytes:4,packet:1536},{bits:32,bytes:4,packet:1536}],
  compact:[{bits:16,bytes:2,packet:1024},{bits:24,bytes:3,packet:1152}],
  sixteen:[{bits:16,bytes:2,packet:1024}]
});
export function chooseVulanMode(candidates,wanted=0){
  if(!Array.isArray(candidates)||!candidates.length)return null;
  if(candidates.some(c=>!Number.isInteger(c.bits)||![16,24,32].includes(c.bits)||!Number.isInteger(c.bytes)||c.bytes*8<c.bits))throw new TypeError('Invalid PCM candidate');
  const economical=(a,b)=>a.bytes-b.bytes||(a.packet||0)-(b.packet||0);
  const exact=candidates.filter(c=>c.bits===wanted).sort(economical);
  const higher=candidates.filter(c=>c.bits>wanted).sort((a,b)=>a.bits-b.bits||economical(a,b));
  const widest=candidates.slice().sort((a,b)=>b.bits-a.bits||economical(a,b));
  return {...(wanted>0?(exact[0]||higher[0]||widest[0]):widest[0])};
}
export function vulanPath({file='cd',dac='full',depth='file',level=100}={}){
  if(!VULAN_FILES[file]||!VULAN_DACS[dac]||!['file','max','24','16'].includes(depth)||!Number.isFinite(level))throw new TypeError('Unknown teaching-path setting');
  level=Math.max(0,Math.min(100,level));const source=VULAN_FILES[file];
  const wanted=depth==='file'?(source.bits||0):depth==='max'?0:Number(depth);
  const output=chooseVulanMode(VULAN_DACS[dac],wanted),processing=level!==100;
  const retained=source.bits!==null&&output.bits>=source.bits&&!processing;
  const padding=source.bits===null?null:Math.max(0,output.bits-source.bits);
  const lost=source.bits===null?null:Math.max(0,source.bits-output.bits);
  return {source,output,wanted,level,processing,retained,padding,lost,rate:source.rate,
    status:processing?"Level changed":source.bits===null?"No original PCM bit depth":lost?"Bit depth reduced":"PCM preserved",
    explanation:processing?"Changing the level changes the sample values. Direct USB output remains, but these are no longer the original PCM values.":source.bits===null?"MP3 has no original 16-bit or 24-bit PCM depth. “Match file” selects the highest available mode.":lost?`Selected ${output.bits} bits for a ${source.bits}-bit recording. The least significant bits do not fit.`:padding?`${source.bits} bits of the recording fit into a ${output.bits}-bit mode with zeros in the least significant bits. This does not add new detail to the recording.`:"The bit depth matches. With the level unchanged and processing disabled, the PCM values are preserved."};
}
export function teachingWord(sourceBits,outputBits,level=100){
  if(![16,24,32].includes(sourceBits)||![16,24,32].includes(outputBits)||!Number.isFinite(level))throw new TypeError('Supported PCM word sizes required');
  // A positive, explicitly synthetic sample. Shifts use arithmetic, not JS's
  // signed 32-bit operators, so a 32-bit container does not overflow.
  const input=sourceBits===16?0x52b7:sourceBits===24?0x52b7a3:0x52b7a3d1;
  const value=Math.floor(input*Math.max(0,Math.min(100,level))/100*2**(outputBits-sourceBits));
  return {input:input.toString(2).padStart(sourceBits,'0'),output:value.toString(2).padStart(outputBits,'0'),value};
}
