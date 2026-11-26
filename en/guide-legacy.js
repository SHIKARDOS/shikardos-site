/* Preserve links to the previous English guide. */
(() => {
 const groups=[
 ['manual/settings.html#install','install first-start'],
 ['manual/settings.html#permissions','permissions'],
 ['manual/music.html#add-music','scan add'],
 ['manual/settings.html#your-shikardos','sections'],
 ['manual/music.html#music-controls','track-menu player gestures player-menu playback-settings'],
 ['sound.html#volume','loudness'],['manual/music.html#queue','queue'],
 ['manual/music.html#cloud','cloud cloud-share cloud-shelf'],
 ['manual/radio.html#own-radio','radio radio-add artist-radio radar'],
 ['manual/radio.html#signal','hires radio-badges steady'],['manual/radio.html#radio-screen','radio-air'],
 ['equalizers.html','eq'],['equalizers.html#enable','eq-top'],
 ['manual/graphic-equalizer.html','eq-graphic'],['manual/parametric-equalizer.html','eq-parametric'],
 ['manual/presets.html','eq-presets audiodna audiodna-result'],['sound.html#gravity-control','crystal-gravity'],
 ['sound.html#reverb','reverb'],['sound.html#balance','balance'],['sound.html#where','eq-settings'],
 ['manual/usb-dac.html','vulan'],['manual/usb-dac.html#dsd','dsd'],['manual/usb-dac.html#signal-path','signal-path'],
 ['manual/settings.html#automation','bluetooth alarm sleep-timer volume-schedule recording automation'],
 ['manual/settings.html#appearance','appearance skins studio accent'],['manual/devices.html','driving'],
 ['manual/settings.html','all-settings about-app'],['manual/music.html#refresh-library','library-settings'],
 ['manual/settings.html#backup','backup'],['sound.html#sound-troubleshooting','troubleshooting']
 ];
 const routes=Object.fromEntries(groups.flatMap(([to,keys])=>keys.split(' ').map(k=>[k,to])));
 let key='';try{key=decodeURIComponent(location.hash.slice(1));}catch{}
 const target=new URL('/en/'+(routes[key]||'manual/index.html'),location.href);
 target.search=location.search;location.replace(target.href);
})();
