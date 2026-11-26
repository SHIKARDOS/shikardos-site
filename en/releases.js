(() => {
  const english=document.documentElement.lang==='en';
  const msg=english?{build:'build',live:'Release information loaded from the project server.',snapshot:'Server unavailable. Showing a saved snapshot from ',unavailable:'Could not load release details. The download button still opens the project server.',copied:'Copied',copyFail:'Select and copy the checksum above.',invalid:'Checksum not supplied by the server.'}:{build:"build",live:"Release information received from the project server.",snapshot:"The server is unavailable. Showing the saved snapshot from ",unavailable:"Could not retrieve the information. The download button leads to the project server.",copied:"Copied",copyFail:"Select and copy the checksum above.",invalid:"The server did not supply a checksum."};
  const formatBytes=n=>Number.isFinite(n)&&n>0?new Intl.NumberFormat(english?'en-US':"en-US",{maximumFractionDigits:1}).format(n/1048576)+(english?' MB':" MB"):'—';
  const base=new URL(document.currentScript.src);
  async function get(platform){
    const path=platform==='android'?'update.json':'update-windows.json';
    let payload,stamp='';
    try{
      const response=await fetch('/'+path,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(9000)});
      if(!response.ok)throw new Error('HTTP '+response.status);
      payload=await response.json();
      if(!payload||typeof payload.version!=='string'||!Number.isInteger(payload.build))throw new Error('Invalid release');
    }catch(error){
      const response=await fetch(new URL('data/release-snapshot.json',base),{cache:'no-store',credentials:'omit'});
      if(!response.ok)throw error;
      const saved=await response.json();payload=saved[platform];stamp=saved.checkedAt;
    }
    if(!payload||!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(payload.version)||!Number.isInteger(payload.build))throw new Error('Invalid release metadata');
    // Reuse the reviewed translation only for the exact original release notes.
    // A future release must never inherit an older release's English text.
    if(english&&!payload.notesEn){
      try{
        const r=await fetch(new URL('data/release-snapshot.json',base),{cache:'no-store'});
        const saved=(await r.json())[platform];
        if(saved.version===payload.version&&saved.build===payload.build&&saved.notesSource===payload.notes)payload.notesEn=saved.notesEn;
      }catch{/* Live version, checksum and download remain available. */}
    }
    return {payload,stamp};
  }
  async function render(platform){
    const cards=[...document.querySelectorAll(`[data-release="${platform}"]`)];
    try{
      const {payload:d,stamp}=await get(platform);
      for(const card of cards){
        card.querySelector('[data-version]').textContent=d.version;
        card.querySelector('[data-meta]').textContent=`${msg.build} ${d.build} · ${formatBytes(d.sizeBytes)}`;
        card.querySelector('[data-notes]').textContent=english?(d.notesEn||'English release notes are not yet available for this release. Switch to RU to read the original notes.'):(d.notes||"The server did not supply release notes.");
        card.querySelector('[data-hash]').textContent=/^[a-f0-9]{64}$/i.test(d.sha256||'')?d.sha256:msg.invalid;
        card.querySelector('[data-release-status]').textContent=stamp?msg.snapshot+stamp:msg.live;
        if(platform==='windows'){
          card.querySelector('[data-portable-size]').textContent=formatBytes(d.portableSizeBytes)+' · ZIP';
          card.querySelector('[data-portable-hash]').textContent=/^[a-f0-9]{64}$/i.test(d.portableSha256||'')?d.portableSha256:msg.invalid;
        }
      }
      if(platform==='android'){
        document.querySelectorAll('[data-release-version]').forEach(x=>x.textContent=d.version);
        document.querySelectorAll('[data-release-caption]').forEach(x=>x.textContent=`Android 8.0+ · ${msg.build} ${d.build}`+(stamp?' · '+stamp:''));
        document.querySelectorAll('[data-home-android-meta]').forEach(x=>x.textContent=`${d.version} · ${formatBytes(d.sizeBytes)} · Android 8+`+(stamp?' · '+stamp:''));
      }
      if(platform==='windows')document.querySelectorAll('[data-home-windows-version]').forEach(x=>x.textContent=`${d.version} · ${formatBytes(d.sizeBytes)} · Windows 10/11 · ${english?'beta':"beta"}`+(stamp?' · '+stamp:''));
    }catch(error){cards.forEach(c=>{c.querySelector('[data-release-status]').textContent=msg.unavailable;c.querySelector('[data-meta]').textContent='—';});}
  }
  if(document.querySelector('[data-release-version], [data-release="android"]'))render('android');
  if(document.querySelector('[data-release="windows"], [data-home-windows-version]'))render('windows');
  document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{
    const box=button.closest('details'),hash=box.querySelector('[data-hash]').textContent,result=box.querySelector('[data-copy-result]');
    if(!/^[a-f0-9]{64}$/i.test(hash)){result.textContent=msg.invalid;return;}
    try{await navigator.clipboard.writeText(hash);result.textContent=msg.copied;}catch{result.textContent=msg.copyFail;}
  }));
})();
