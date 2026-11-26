import {mountLiraMedia} from './lira-media.js?v=20261029-film2';
import * as T from "/vendor/three.min.js?v=20261029-r4";
import {createPlatform} from './scene-platform.js?v=20261029-r4';
import {createLiraPortal} from './scene-lira.js?v=20261029-r4';
import {assemblyPhases,seatingPhases} from './assembly-motion.js?v=20261029-r4';
import {createAssemblyInspection} from './assembly-inspection.js?v=20261029-r4';

const MODULES=[
 {id:'music',name:"MUSIC",color:0xddc493,detail:"Your own files and albums. This is where a fresh installation begins."},
 {id:'radio',name:"WORLD",color:0x73becd,detail:"Your stations and lists. Uncheck the box to hide the section; its data stays."},
 {id:'video',name:"VIDEO",color:0x7e9bd3,detail:"Your films and your own broadcast playlists."},
 {id:'photo',name:"PHOTO",color:0xb39bd1,detail:"Camera, photos and ORBITAL photo editing. This section does not require an audio equalizer."},
 {id:'geq',name:'GEq',color:0x8fc2a3,detail:"Graphic equalizer: bands controlled by sliders. Check the box to add the tool to your build."},
 {id:'peq',name:'PEq',color:0xdbad7d,detail:"Parametric equalizer: precise bands. Choose which EQ is active in the player."},
 {id:'orbital',name:'ORBITAL',color:0xddc493,detail:"One point on the orbit controls linked aspects of the sound. Five colours — five sides."},
];
const TAU=Math.PI*2;
const root=document.querySelector('[data-atelier]');
const ui=s=>root.querySelector(s);
const canvas=ui('canvas');
let liraMedia;
const checks=[...root.querySelectorAll('input[type=checkbox]')];
const requestedInspection=new URLSearchParams(location.search).get('inspect');
const validInspection=requestedInspection==='engine'||MODULES.some(m=>m.id===requestedInspection);
const initialFocus=validInspection?(requestedInspection==='engine'?null:requestedInspection):'orbital';
let instrument,selected=MODULES.map(m=>m.id),spread=1,motion=!matchMedia('(prefers-reduced-motion:reduce)').matches,light=false,liraShown=false,inspecting=false,focused='orbital';

function explain(id){
 const m=MODULES.find(x=>x.id===id);
 focused=m?.id||null;root.dataset.focus=focused||'engine';
 root.style.setProperty('--at-selected',m?'#'+m.color.toString(16).padStart(6,'0'):'#ddc493');
 checks.forEach(c=>c.closest('label').dataset.focused=String(c.value===focused));
 ui('[data-at-kind]').textContent=m?(selected.includes(id)?"MODULE IN YOUR SETUP":"FREE SLOT"):"ONE SHARED CORE";
 ui('[data-at-title]').textContent=m?m.name:"Audio engine";
 ui('[data-at-description]').textContent=m?m.detail:"The modules change. The same engine stays at the heart of your SHIKARDOS.";
 instrument?.focus(id);
 inspectionUi();drawFlat();
}
function inspectionUi(){root.querySelectorAll('[data-at-inspect],[data-at-inspect-mobile]').forEach(button=>{button.textContent=inspecting?"Whole assembly":button.hasAttribute('data-at-inspect-mobile')?"Enlarge":"Explore";button.setAttribute('aria-pressed',String(inspecting));button.setAttribute('aria-label',inspecting?"Return to the overview":"Explore "+(MODULES.find(m=>m.id===focused)?.name||"engine")+" close-up");button.disabled=light;});root.dataset.inspection=inspecting?'on':'off';}
function setInspection(on){inspecting=Boolean(on)&&!light;inspectionUi();instrument?.inspect(inspecting);if(liraShown)instrument?.lira(true);liraPortraitVisibility();}
function selection(changed){
 const sources=checks.filter(x=>['music','radio','video','photo'].includes(x.value));
 if(!sources.some(x=>x.checked))(changed||sources[0]).checked=true;
 const sound=sources.some(x=>x.checked&&x.value!=='photo');
 checks.filter(x=>['geq','peq','orbital'].includes(x.value)).forEach(x=>x.disabled=!sound);
 selected=checks.filter(x=>x.checked&&!x.disabled).map(x=>x.value);
 const eq=selected.filter(x=>['geq','peq','orbital'].includes(x));
 ui('[data-at-count]').textContent=selected.length+" / 7 MODULES"+(liraShown?" + LIRA":'');
 ui('[data-at-status]').textContent=selected.length===1&&selected[0]==='music'?"Music only. Equalizer modules are not running.":selected.map(x=>MODULES.find(m=>m.id===x).name).join(' · ')+'. '+(eq.length?"Added to your setup. Choose which EQ plays in the app.":"No equalizers.");
 ui('[data-chain-source]').textContent=sound?(selected.filter(x=>['music','radio','video'].includes(x)).length>1?"SOURCE":MODULES.find(x=>selected.includes(x.id)).name):"PHOTO";
 ui('[data-chain-eq]').textContent=eq.length?"SELECTED EQ":sound?"NO EQ":"DEVELOPMENT";
 ui('[data-chain-core]').textContent=sound?"ENGINE":"IMAGE";
 instrument?.select(selected);drawFlat();
 if(changed)explain(changed.value);
}
function drawFlat(){
 ui('[data-flat-sockets]').replaceChildren(...MODULES.map((m,i)=>{
  const a=i*TAU/7-Math.PI/2,x=360+Math.cos(a)*220,y=280+Math.sin(a)*160;
  const group=document.createElementNS('http://www.w3.org/2000/svg','g');
  group.innerHTML=`<path d="M${x} ${y}L360 280" fill="none" stroke="${focused===m.id?'#e9d3a7':selected.includes(m.id)?'#c6ad79':'#31414d'}" stroke-width="${focused===m.id?3:selected.includes(m.id)?2:1}"/><rect x="${x-46}" y="${y-22}" width="92" height="44" rx="6" fill="${selected.includes(m.id)?'#33424e':'#141e27'}" stroke="${focused===m.id?'#f4e6c9':selected.includes(m.id)?'#ddc493':'#425867'}" stroke-width="${focused===m.id?2.5:1}"/><text x="${x}" y="${y+4}" fill="${selected.includes(m.id)?'#ddc493':'#6b8293'}" text-anchor="middle" font-family="Segoe UI,Arial" font-size="12">${m.name}</text>`;
  return group;
 }));
}
function layers(value){spread=Number(value)/100;ui('[data-at-layers]').value=value;ui('[data-at-layer-number]').textContent=Math.round(value)+'%';instrument?.explode(spread);
 root.querySelectorAll('[data-at-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.atView===(spread>.5?'exploded':'assembled'))));
}
checks.forEach(c=>{c.addEventListener('change',()=>selection(c));c.addEventListener('focus',()=>explain(c.value));c.closest('label').addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')explain(c.value);});});
root.querySelectorAll('[data-at-inspect],[data-at-inspect-mobile]').forEach(button=>button.addEventListener('click',()=>setInspection(!inspecting)));
root.addEventListener('keydown',e=>{if(e.key==='Escape'&&inspecting){e.preventDefault();setInspection(false);}});
ui('[data-at-music]').addEventListener('click',()=>{checks.forEach(c=>c.checked=c.value==='music');selection();explain(null);});
ui('[data-at-all]').addEventListener('click',()=>{checks.forEach(c=>c.checked=true);selection();layers(100);instrument?.reset();explain('orbital');});
ui('[data-at-layers]').addEventListener('input',e=>layers(e.target.value));
root.querySelectorAll('[data-at-view]').forEach(b=>b.addEventListener('click',()=>{const view=b.dataset.atView;if(view==='top'){instrument?.top();root.querySelectorAll('[data-at-view]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}else{layers(view==='exploded'?100:0);instrument?.reset();}}));
ui('[data-at-reset]').addEventListener('click',()=>instrument?.reset());
ui('[data-at-motion]').setAttribute('aria-pressed',String(motion));
ui('[data-at-motion]').addEventListener('click',()=>{motion=!motion;ui('[data-at-motion]').setAttribute('aria-pressed',String(motion));instrument?.motion(motion);});
const compactLira=matchMedia('(max-width:600px)');
function liraPortraitVisibility(){ui('.atelier-lira-preview').hidden=!(liraShown&&(light||compactLira.matches||inspecting));}
function setLira(on){liraShown=on;liraMedia?.show(on);root.querySelectorAll('[data-at-lira],[data-at-lira-mobile]').forEach(button=>{button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',on?"Hide Lira":"Add Lira");button.querySelector('i').textContent=on?'−':'＋';});root.querySelectorAll('[data-at-lira-label]').forEach(label=>label.textContent=on?"Hide Lira":"Add Lira");ui('[data-at-count]').textContent=selected.length+" / 7 MODULES"+(on?" + LIRA":'');root.dataset.lira=on?'on':'off';instrument?.lira(on);liraPortraitVisibility();}
liraMedia=mountLiraMedia(root,{mount:ui('.atelier-lira-preview'),toolsParent:ui('.atelier-lira-option'),onFrame:()=>instrument?.wake()});
root.querySelectorAll('[data-at-lira],[data-at-lira-mobile]').forEach(button=>button.addEventListener('click',()=>setLira(!liraShown)));
function placeLiraTools(){(compactLira.matches?ui('.atelier-lira-mobile-option'):ui('.atelier-lira-option')).append(ui('.lira-film-tools'));}
placeLiraTools();
compactLira.addEventListener('change',()=>{placeLiraTools();liraPortraitVisibility();if(liraShown)instrument?.lira(true);});
function lightweight(on){light=on;if(on)setInspection(false);inspectionUi();canvas.hidden=on;ui('.atelier-flat').hidden=!on;ui('[data-at-light]').setAttribute('aria-pressed',String(on));ui('[data-at-render]').textContent=on?"SIMPLE DIAGRAM":"LIVE ASSEMBLY";instrument?.enable(!on);if(liraShown)instrument?.lira(true);liraPortraitVisibility();}
ui('[data-at-light]').addEventListener('click',()=>lightweight(!light));
let initializing=false;
function initializeInstrument(){
 if(instrument||initializing||root.dataset.renderFailed)return;
 initializing=true;
 try{instrument=new Instrument(canvas,{onFocus:explain});instrument.motion(motion);selection();layers(Number(ui('[data-at-layers]').value));explain(initialFocus);instrument.inspect(inspecting);if(liraShown)instrument.lira(true);}
 catch(error){root.dataset.renderFailed='true';lightweight(true);ui('[data-at-light]').disabled=true;console.warn("Simple assembly diagram",error.message);}
 initializing=false;
}
selection();layers(Number(ui('[data-at-layers]').value));explain(initialFocus);if(validInspection)setInspection(true);
const initializeOnView=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){initializeOnView.disconnect();initializeInstrument();}},{rootMargin:'0px'});
initializeOnView.observe(canvas);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lightweight(true);});

function Instrument(canvas,{onFocus}){
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 const scene=new T.Scene();const camera=new T.PerspectiveCamera(35,1,.1,80);const machine=new T.Group();scene.add(machine);
 // Original procedural studio: no textures or models from the reference.
 const studio=new T.Scene();studio.background=new T.Color(0x252e37);
 for(const [x,y,z,w,h,d,color] of [[-5,4,0,2,8,8,0xcceaff],[5,3,-3,3,6,5,0x7b9bb3],[0,7,2,10,.2,8,0xf0dfc6],[0,0,-8,12,8,.2,0x11151b]]){
  const plane=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}));plane.position.set(x,y,z);studio.add(plane);
 }
 const pmrem=new T.PMREMGenerator(renderer);const environment=pmrem.fromScene(studio,.06);scene.environment=environment.texture;pmrem.dispose();
 scene.add(new T.HemisphereLight(0xc9e2f6,0x172332,1.6));
 const key=new T.DirectionalLight(0xffdfb0,4.1);key.position.set(-5,10,5);key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.camera.left=-7;key.shadow.camera.right=7;key.shadow.camera.top=7;key.shadow.camera.bottom=-7;key.shadow.bias=-.0006;scene.add(key);
 const rim=new T.DirectionalLight(0x96cfff,3.2);rim.position.set(5,5,-4);scene.add(rim);
 const front=new T.DirectionalLight(0xe9f5fc,1);front.position.set(0,2,8);scene.add(front);
 const rough=brushed();
 const mat={
  body:new T.MeshStandardMaterial({color:0x172938,metalness:.87,roughness:.34,roughnessMap:rough,envMapIntensity:.85}),
  lip:new T.MeshStandardMaterial({color:0x879da9,metalness:1,roughness:.25,envMapIntensity:.8}),
  black:new T.MeshStandardMaterial({color:0x080f16,metalness:.48,roughness:.38}),
  gold:new T.MeshStandardMaterial({color:0xbca16c,metalness:1,roughness:.28,envMapIntensity:.85}),
  pcb:new T.MeshStandardMaterial({color:0x14332f,metalness:.45,roughness:.4}),
  ceramic:new T.MeshStandardMaterial({color:0xd7ddd5,metalness:.45,roughness:.31}),
  glass:new T.MeshPhysicalMaterial({color:0x2c6e8d,metalness:.15,roughness:.16,transparent:true,opacity:.23,depthWrite:false,clearcoat:1}),
  rubber:new T.MeshStandardMaterial({color:0x071016,roughness:.85,metalness:.06})
 };
 function brushed(){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#777';ctx.fillRect(0,0,512,128);let seed=17;for(let i=0;i<900;i++){seed=(seed*16807)%2147483647;const g=80+(seed%90);ctx.strokeStyle=`rgb(${g},${g},${g})`;ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(seed%512,i%128);ctx.lineTo(seed%512+80+(seed%400),i%128);ctx.stroke();}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);return t;}
 function obj(geo,material,parent=machine){const m=new T.Mesh(geo,material);parent.add(m);return m;}
 function cyl(r,h,material,parent=machine){return obj(new T.CylinderGeometry(r,r,h,64),material,parent);}
 function ring(r,t,material,parent=machine){const m=obj(new T.TorusGeometry(r,t,10,80),material,parent);m.rotation.x=-Math.PI/2;return m;}
 function box(w,h,d,material,parent=machine){return obj(new T.BoxGeometry(w,h,d),material,parent);}
 function plate(w,d,h,r,material,parent=machine,holeRadius=0){const s=new T.Shape(),x=-w/2,y=-d/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);if(holeRadius){const hole=new T.Path();hole.absarc(0,0,holeRadius,0,TAU,true);s.holes.push(hole);}const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:2,curveSegments:6});g.rotateX(-Math.PI/2);const p=obj(g,material,parent);p.castShadow=true;p.receiveShadow=true;return p;}
 function line(points,color,parent=machine,thickness=.013){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));return obj(new T.TubeGeometry(curve,32,thickness,5,false),color,parent);}
 function text(str,size=1.5,color='#a6bbc8',parent=machine){const c=document.createElement('canvas');c.width=1024;c.height=128;const ctx=c.getContext('2d');ctx.font='500 48px Segoe UI,Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(str,512,64);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const sp=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:true}));sp.scale.set(size,size/8,1);parent.add(sp);return sp;}
 function engraving(str,w,d,parent=machine){const c=document.createElement('canvas');c.width=1024;c.height=256;const ctx=c.getContext('2d');ctx.font='500 65px Segoe UI,Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#b6ac94';ctx.fillText(str,512,128);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const p=obj(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),parent);p.rotation.x=-Math.PI/2;return p;}
 function screws(parent,points){const inst=new T.InstancedMesh(new T.CylinderGeometry(.037,.037,.032,16),mat.lip,points.length);const matrix=new T.Matrix4();points.forEach((p,i)=>{matrix.makeTranslation(...p);inst.setMatrixAt(i,matrix);});inst.castShadow=true;parent.add(inst);return inst;}
 function gear(r,h,teeth,material,parent){const s=new T.Shape();for(let i=0;i<teeth*4;i++){const a=i*TAU/(teeth*4),rr=(i%4===0||i%4===3)?r*.91:r;s[i?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr);}s.closePath();const hole=new T.Path();hole.absarc(0,0,r*.52,0,TAU,true);s.holes.push(hole);const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelThickness:.009,bevelSize:.007,bevelSegments:1,steps:1,curveSegments:32});g.rotateX(-Math.PI/2);return obj(g,material,parent);}
 function glow(color,size=1,parent=machine){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');const gr=ctx.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,.8)');gr.addColorStop(.15,'rgba(255,255,255,.32)');gr.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,64,64);const sp=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));sp.scale.set(size,size,1);parent.add(sp);return sp;}
 const body=new T.Group(),engine=new T.Group(),deck=new T.Group(),fascia=new T.Group();machine.add(body,engine,deck,fascia);
 // Machined chassis and sprung isolation feet.
 plate(8.1,6.9,.22,.8,mat.body,body).position.y=-.9;
 plate(7.88,6.67,.035,.72,mat.lip,body).position.y=-.65;
 plate(7.77,6.56,.09,.7,mat.black,body).position.y=-.60;
 createPlatform(T,deck);
 screws(body,[[-3.49,-.45,-2.82],[3.49,-.45,-2.82],[-3.49,-.45,2.82],[3.49,-.45,2.82]]);
 for(const x of [-3.1,3.1])for(const z of [-2.5,2.5]){const f=cyl(.29,.2,mat.rubber,body);f.position.set(x,-1,z);ring(.26,.025,mat.lip,body).position.set(x,-.91,z);}
 for(const side of [-1,1])for(let i=0;i<11;i++){const vent=box(.32,.12,.025,mat.black,body);vent.position.set(side*3.96,-.73,(i-5)*.19);}
 const branding=engraving('SHIKARDOS  /  AUDIO ENGINE',3.45,.54,body);branding.position.set(0,-.48,2.85);
 // Fixed engine: fins, copper bus, three mechanically connected rotors.
 cyl(1.48,.17,mat.gold,engine).position.y=-.35;
 cyl(1.41,.18,mat.black,engine).position.y=-.19;
 const fins=new T.InstancedMesh(new T.BoxGeometry(.055,.5,.29),mat.body,48);const dummy=new T.Object3D();for(let i=0;i<48;i++){const a=i*TAU/48;dummy.position.set(Math.cos(a)*1.23,.06,Math.sin(a)*1.23);dummy.rotation.y=-a+Math.PI/2;dummy.updateMatrix();fins.setMatrixAt(i,dummy.matrix);}fins.castShadow=true;engine.add(fins);
 cyl(1.18,.12,mat.lip,engine).position.y=.36;
 cyl(1.10,.1,mat.black,engine).position.y=.44;
 ring(1.04,.037,mat.gold,engine).position.y=.51;
 const rotors=[];
 for(const [r,x,z,sign] of [[.63,0,0,1],[.31,.87,0,-1],[.31,-.87,0,-1]]){
  const rgroup=new T.Group();rgroup.position.set(x,.54,z);engine.add(rgroup);const g=gear(r,.07,Math.round(r*45),mat.gold,rgroup);ring(r*.6,.02,mat.lip,rgroup).position.y=.08;cyl(r*.14,.11,mat.lip,rgroup).position.y=.045;
  for(let i=0;i<5;i++){const a=i*TAU/5;const spoke=box(r*.07,.035,r*.83,mat.body,rgroup);spoke.position.set(Math.sin(a)*r*.24,.05,Math.cos(a)*r*.24);spoke.rotation.y=a;}
  rotors.push({g:rgroup,sign,speed:.25/r});
 }
 const engineGlow=glow(0x8cced0,2.2,engine);engineGlow.position.y=.7;
 const engineLabel=text("ONE AUDIO ENGINE",2.25,'#e8d3a6',engine);engineLabel.position.set(0,.42,1.48);
 // Fascia has a genuine aperture: it never masks the mechanism.
 const frame=obj(new T.RingGeometry(1.57,1.68,96),mat.lip,fascia);frame.rotation.x=-Math.PI/2;frame.position.y=.69;
 ring(1.61,.025,mat.gold,fascia).position.y=.72;
 for(const x of [-1,1])for(const z of [-1,1]){const p=cyl(.035,1.15,mat.lip,fascia);p.position.set(x*1.22,.05,z*1.22);}
 const fixedColors=[0xf0353f,0xffd60a,0x2fd15a,0x2f6bff,0xb25cff];fixedColors.forEach((color,i)=>{const a=-Math.PI/2+i*TAU/5;const led=obj(new T.SphereGeometry(.054,12,8),new T.MeshBasicMaterial({color}),fascia);led.position.set(Math.cos(a)*1.62,.75,Math.sin(a)*1.62);});
 const modules=[],hitTargets=[];const paths=[];const pulses=[];
 const layerHandle=obj(new T.TorusGeometry(1.61,.1,8,64),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),fascia);layerHandle.rotation.x=-Math.PI/2;layerHandle.position.y=.72;layerHandle.userData.layerHandle=true;
 MODULES.forEach((m,i)=>{
  const angle=-Math.PI/2+i*TAU/7;const radius=2.73;const x=Math.sin(angle)*radius,z=Math.cos(angle)*radius*.86;
  const socket=new T.Group();socket.position.set(x,-.36,z);deck.add(socket);
  plate(1.38,1.3,.065,.15,mat.black,socket);screws(socket,[[-.58,.1,-.54],[.58,.1,-.54],[-.58,.1,.54],[.58,.1,.54]]);
  for(let j=0;j<8;j++){const pin=box(.06,.026,.08,mat.gold,socket);pin.position.set((j-3.5)*.11,.11,.54);}
  const sockLabel=text(m.name,1.32,'#728c9c',socket);sockLabel.position.set(0,.10,.89);
  const invisible=obj(new T.BoxGeometry(1.4,1,1.35),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),socket);invisible.position.y=.45;invisible.userData.module=m.id;hitTargets.push(invisible);
  const g=new T.Group();g.position.set(x,-.23,z);deck.add(g);
  const base=plate(1.21,1.12,.065,.11,mat.lip,g);plate(1.14,1.05,.03,.09,mat.body,g).position.y=.09;
  const mm=new T.MeshStandardMaterial({color:m.color,metalness:.9,roughness:.27});
  const parts=[];
  if(m.id==='music'){
   const record=cyl(.42,.055,mat.black,g);record.position.y=.2;for(let n=0;n<6;n++)ring(.16+n*.043,.007,mat.lip,g).position.y=.236;cyl(.1,.015,mm,g).position.y=.24;
   const arm=box(.045,.04,.48,mat.gold,g);arm.position.set(.36,.3,-.1);arm.rotation.y=-.3;parts.push(record);
  }else if(m.id==='radio'){
   for(let j=0;j<9;j++){const coil=ring(.22,.026,mm,g);coil.rotation.x=0;coil.position.set(0,.36,(j-4)*.048);}
   const antenna=cyl(.018,.8,mat.lip,g);antenna.position.set(.38,.52,-.3);const tip=glow(m.color,.4,g);tip.position.set(.38,.94,-.3);
  }else if(m.id==='video'){
   const stand=box(.08,.36,.08,mat.gold,g);stand.position.set(0,.27,0);const screen=plate(.85,.57,.04,.06,mat.body,g);screen.rotation.x=.9;screen.position.set(0,.5,0);
   const play=new T.Shape();play.moveTo(-.08,-.12);play.lineTo(.12,0);play.lineTo(-.08,.12);play.closePath();const tri=obj(new T.ShapeGeometry(play),new T.MeshBasicMaterial({color:m.color,side:T.DoubleSide}),g);tri.position.set(0,.65,.22);tri.rotation.x=-.68;
  }else if(m.id==='photo'){
   cyl(.37,.24,mat.black,g).position.y=.26;ring(.36,.034,mat.lip,g).position.y=.39;ring(.30,.015,mm,g).position.y=.40;const lens=cyl(.27,.02,mat.glass,g);lens.position.y=.41;
   for(let j=0;j<7;j++){const a=j*TAU/7;const blade=box(.13,.015,.26,mat.gold,g);blade.position.set(Math.sin(a)*.12,.38,Math.cos(a)*.12);blade.rotation.y=a+.6;}
  }else if(m.id==='geq'){
   for(let j=0;j<5;j++){const rail=box(.035,.016,.70,mat.black,g);rail.position.set((j-2)*.19,.16,0);const lever=box(.13,.065,.14,mm,g);lever.position.set((j-2)*.19,.2,Math.sin(j*1.6)*.21);}
  }else if(m.id==='peq'){
   const points=[];for(let j=0;j<=24;j++){const x=(j/24-.5)*.95;points.push([x,.23+Math.exp(-x*x*19)*.32,.08]);}line(points,mm,g,.018);
   for(let j=0;j<3;j++){const knob=cyl(.08,.09,mat.gold,g);knob.position.set((j-1)*.27,.2,-.3);}
  }else{
   ring(.39,.022,mat.lip,g).position.y=.2;fixedColors.forEach((color,j)=>{const a=j*TAU/5;const led=obj(new T.SphereGeometry(.043,10,8),new T.MeshBasicMaterial({color}),g);led.position.set(Math.cos(a)*.39,.21,Math.sin(a)*.39);});const point=obj(new T.SphereGeometry(.065,16,12),mat.ceramic,g);point.position.set(.1,.25,.1);
  }
  const tag=engraving(m.name,.87,.21,g);tag.position.set(0,.15,.47);
  const bolts=[];for(const side of [-1,1]){const bolt=new T.Group();bolt.position.set(side*.48,.15,-.42);g.add(bolt);cyl(.031,.045,mat.gold,bolt);const slot=box(.037,.002,.007,mat.black,bolt);slot.position.y=.024;bolts.push(bolt);}
  const led=obj(new T.SphereGeometry(.025,10,8),new T.MeshBasicMaterial({color:m.color}),g);led.position.set(-.47,.19,.43);const halo=glow(m.color,.3,g);halo.position.copy(led.position);
  const busPoints=[[x,-.30,z],[x*.8,-.30,z*.8],[x*.6,-.29,z*.55],[x*.47,-.29,z*.47]];
  const route=line(busPoints,new T.MeshStandardMaterial({color:0x776442,metalness:.9,roughness:.25}),deck,.017);
  // Parallel copper traces, plated vias and compact passive components.
  for(const offset of [-.075,.075]){const offsetPoints=busPoints.map(p=>[p[0]+Math.cos(angle)*offset,p[1]-.018,p[2]-Math.sin(angle)*offset]);line(offsetPoints,mat.gold,deck,.006);}
  for(let j=0;j<3;j++){const a=angle+.08*(j-1),r=1.87;const cap=box(.10,.08,.18,j%2?mat.ceramic:mat.black,deck);cap.position.set(Math.sin(a)*r,-.32,Math.cos(a)*r);cap.rotation.y=a;const terminal=box(.115,.025,.035,mat.lip,deck);terminal.position.set(cap.position.x,-.29,cap.position.z+.075);}
  const path=new T.CatmullRomCurve3(busPoints.map(p=>new T.Vector3(...p)));paths.push({path,id:m.id});
  for(let j=0;j<3;j++){const dot=obj(new T.SphereGeometry(.027,10,8),new T.MeshBasicMaterial({color:m.color}),deck);const aura=glow(m.color,.22,deck);pulses.push({dot,aura,path,id:m.id,offset:j/3});}
  modules.push({id:m.id,g,socket,parts,route,bolts,loaded:0,target:m.id==='music'?1:0,x,z,angle,selected:false,halo});
 });
 // Output bus: traces and pulses leave the same central engine.
 const outPath=new T.CatmullRomCurve3([[1.1,-.29,.1],[1.8,-.29,.1],[2,-.29,1.1],[3.6,-.29,1.1]] .map(p=>new T.Vector3(...p)));
 obj(new T.TubeGeometry(outPath,48,.028,6,false),mat.gold,deck);
 for(let j=0;j<5;j++){const dot=obj(new T.SphereGeometry(.036,10,8),new T.MeshBasicMaterial({color:0xb8e6d8}),deck);const aura=glow(0xb8e6d8,.27,deck);pulses.push({dot,aura,path:outPath,id:'output',offset:j/5});}
 const output=new T.Group();output.position.set(3.9,-.29,1.1);body.add(output);const jack=cyl(.13,.25,mat.lip,output);jack.rotation.z=Math.PI/2;cyl(.08,.27,mat.black,output).rotation.z=Math.PI/2;
 const inspectionOverlay=createAssemblyInspection(T,deck,engine,modules,paths,Object.fromEntries(MODULES.map(m=>[m.id,m.color])));
 const labels=[];for(const [t,y] of [["01 ENGINE",.6],["02 YOUR SETUP",1.7],["03 CONTROLS",3.1]]){const group=new T.Group();machine.add(group);const l=text(t,2.1,'#9fb7c7',group);l.position.set(3.45,y,-.9);labels.push({group,label:l,y});}
 const floor=obj(new T.PlaneGeometry(200,200),new T.ShadowMaterial({opacity:.27}),scene);floor.rotation.x=-Math.PI/2;floor.position.y=-1.13;floor.castShadow=false;floor.receiveShadow=true;
 // Wide soft contact shadow, generated here.
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');const gr=ctx.createRadialGradient(64,64,8,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.65)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,128,128);const shadow=obj(new T.PlaneGeometry(12,10),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}),scene);shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.11;shadow.castShadow=false;
 const liraPortal=createLiraPortal(T,machine,{invalidate,video:liraMedia.video,onError:()=>{setLira(false);root.querySelectorAll('[data-at-lira-note]').forEach(note=>note.textContent="Could not open Lira’s image. Please try again.");}});
 let targetExplode=0,exploded=0,targetYaw=-.28,yaw=-.28,targetPitch=0,pitch=0,topView=false,topMix=0,enabled=true,visible=true,runMotion=true,raf=0,lastTime=0,clock=0,drag=null,focusId=null,zoom=1,hasAudio=true,activeEq=null,targetLira=0,liraMix=0,targetInspection=0,inspectionMix=0,lastHoverTime=0;
 const raycaster=new T.Raycaster(),pointer=new T.Vector2();
 const focusPosition=new T.Vector3(),focusDestination=new T.Vector3(),cameraTarget=new T.Vector3(),defaultTarget=new T.Vector3();
 const responsive=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;invalidate();};
 function invalidate(){if(!raf&&enabled&&visible&&!document.hidden)raf=requestAnimationFrame(render);}
 function render(time){raf=0;const elapsed=Math.min(.5,(time-lastTime)/1000||.016),dt=Math.min(.05,elapsed);if(time-lastTime<30){invalidate();return;}canvas.dataset.frameMs=String(Math.round(time-lastTime));lastTime=time;const k=reduced?1:1-Math.exp(-elapsed*7);clock+=runMotion&&!reduced?dt:0;exploded+=(targetExplode-exploded)*k;yaw+=(targetYaw-yaw)*k;pitch+=(targetPitch-pitch)*k;topMix+=((topView?1:0)-topMix)*k;liraMix+=(targetLira-liraMix)*(reduced?1:1-Math.exp(-elapsed*3.2));inspectionMix+=(targetInspection-inspectionMix)*k;
  const phases=assemblyPhases(exploded);
  machine.rotation.y=yaw;machine.rotation.x=pitch;deck.position.y=phases.deck*1.45;engine.position.y=phases.core*.25;fascia.position.y=phases.control*3.15;
  let moving=Math.abs(targetExplode-exploded)>.001||Math.abs(targetYaw-yaw)>.001||Math.abs(targetPitch-pitch)>.001||Math.abs((topView?1:0)-topMix)>.001||Math.abs(targetLira-liraMix)>.001||Math.abs(targetInspection-inspectionMix)>.001;
  modules.forEach(m=>{m.loaded+=(m.target-m.loaded)*k;const fit=seatingPhases(m.loaded);m.g.position.set(m.x,-.23+(1-fit.seat)*1.9+phases.modules*.45,m.z);m.g.rotation.y=(1-fit.seat)*.16;m.g.visible=m.loaded>.012;m.bolts.forEach(b=>{b.rotation.y=fit.screw*TAU*2;b.position.y=.15+(1-fit.screw)*.17;});m.route.material.color.setHex(m.target?0xb39763:0x334341);m.halo.material.opacity=m.target&&m.loaded>.97?1:.1;m.socket.children[0].material=focusId===m.id?mat.body:mat.black;moving||=Math.abs(m.target-m.loaded)>.001;});
  machine.updateMatrixWorld(true);
  const inspected=modules.find(m=>m.id===focusId);(inspected?(inspected.loaded>.012?inspected.g:inspected.socket):engine).getWorldPosition(focusDestination);focusDestination.y+=inspected ? .20 : .55;
  if(inspectionMix<.001&&targetInspection===0)focusPosition.copy(focusDestination);else focusPosition.lerp(focusDestination,k);
  moving||=inspectionMix>.001&&focusPosition.distanceToSquared(focusDestination)>.000001;
  const narrow=canvas.clientWidth<600,distance=narrow?18.3:14.0;const fitWidth=narrow?1:Math.min(1,camera.aspect/1.12);
  defaultTarget.set(0,exploded*.68-(narrow?2.0:.15)+liraMix*(narrow?2.4:.35),0);cameraTarget.copy(defaultTarget).lerp(focusPosition,inspectionMix);
  camera.position.set(7.6*(1-topMix),9.4+topMix*distance,10.8*(1-topMix)+.01);camera.position.multiplyScalar(narrow?1.14:1);camera.zoom=(narrow?.58:1.04)*fitWidth*zoom*(1-liraMix*(narrow?.22:.12))*(1+inspectionMix*(narrow?2.2:1.6));camera.lookAt(cameraTarget);camera.updateProjectionMatrix();
  const portraitMoving=liraPortal.update({amount:liraMix,exploded,camera,bodyQuaternion:machine.quaternion,compact:compactLira.matches||inspecting,time:clock,dt:reduced?10:elapsed});moving||=portraitMoving;
  moving=inspectionOverlay.update(focusId,k)||moving;
  const audioReady=hasAudio&&modules.some(m=>['music','radio','video'].includes(m.id)&&m.target&&m.loaded>.97);
  if(audioReady)rotors.forEach(r=>r.g.rotation.y=clock*r.speed*r.sign);
  pulses.forEach(p=>{const m=modules.find(m=>m.id===p.id),source=['music','radio','video'].includes(p.id);const active=audioReady&&(p.id==='output'||(m?.target&&m.loaded>.97&&(source||p.id===activeEq)));const t=(clock*.23+p.offset)%1;p.dot.visible=Boolean(active);p.aura.visible=Boolean(active);p.dot.position.copy(p.path.getPointAt(t));p.aura.position.copy(p.dot.position);});
  labels.forEach((l,i)=>{l.group.visible=exploded>.25&&inspectionMix<.995;l.label.material.opacity=Math.max(0,(exploded-.25)/.75)*(1-inspectionMix);});
  if(moving)renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);canvas.dataset.ready='true';canvas.dataset.frames=String(Number(canvas.dataset.frames||0)+1);canvas.dataset.inspection=inspectionMix.toFixed(3);canvas.dataset.focus=focusId||'engine';const stageKey=Object.values(phases).map(v=>v.toFixed(3)).join(',');if(canvas.dataset.stages!==stageKey)canvas.dataset.stages=stageKey;if(moving||(runMotion&&!reduced&&audioReady))invalidate();
 }
 this.select=ids=>{modules.forEach(m=>m.target=ids.includes(m.id)?1:0);hasAudio=ids.some(x=>['music','radio','video'].includes(x));activeEq=ids.filter(x=>['geq','peq','orbital'].includes(x)).at(-1)||null;invalidate();};
 this.explode=v=>{targetExplode=v;invalidate();};
 this.focus=id=>{focusId=id;invalidate();};
 this.inspect=on=>{targetInspection=on?1:0;invalidate();};
 this.top=()=>{topView=true;targetPitch=0;invalidate();};
 this.reset=()=>{setInspection(false);targetYaw=-.28;targetPitch=0;topView=false;zoom=1;invalidate();};
 this.motion=on=>{runMotion=on;invalidate();};
 this.wake=()=>invalidate();
 this.lira=on=>{targetLira=on?1:0;liraPortal.set(on,light||compactLira.matches||inspecting);invalidate();};
 this.enable=on=>{enabled=on;if(on){responsive();invalidate();}};
 function hitAt(e,targets){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);return raycaster.intersectObjects(targets)[0];}
 canvas.addEventListener('pointerdown',e=>{const handle=hitAt(e,[layerHandle]);drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,layer:Boolean(handle)};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag){canvas.style.cursor=hitAt(e,[layerHandle])?'ns-resize':'grab';if(!inspecting&&e.timeStamp-lastHoverTime>60&&e.pointerType!=='touch'){lastHoverTime=e.timeStamp;const hit=hitAt(e,hitTargets),id=hit?.object.userData.module;if(id&&id!==focusId)onFocus(id);}return;}const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(drag.layer){layers(T.MathUtils.clamp(targetExplode*100-dy*.4,0,100));}else{targetYaw+=dx*.008;targetPitch=T.MathUtils.clamp(targetPitch+dy*.003,-.22,.35);}drag.x=e.clientX;drag.y=e.clientY;invalidate();});
 canvas.addEventListener('pointerup',e=>{if(drag&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<6){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(hitTargets)[0];onFocus(hit?.object.userData.module||null);}drag=null;});
 canvas.addEventListener('pointercancel',()=>drag=null);
 canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','+','-','='].includes(e.key)){e.preventDefault();if(e.key==='Home')this.reset();if(e.key==='ArrowLeft')targetYaw-=.15;if(e.key==='ArrowRight')targetYaw+=.15;if(e.key==='ArrowUp')targetPitch=Math.max(-.22,targetPitch-.08);if(e.key==='ArrowDown')targetPitch=Math.min(.35,targetPitch+.08);if(e.key==='+'||e.key==='=')zoom=Math.min(1.6,zoom+.1);if(e.key==='-')zoom=Math.max(.8,zoom-.1);invalidate();}});
 new ResizeObserver(responsive).observe(canvas);new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)invalidate();},{rootMargin:'100px'}).observe(canvas);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)invalidate();});responsive();invalidate();
}
