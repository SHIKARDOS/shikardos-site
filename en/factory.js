import * as THREE from "/vendor/three.min.js?v=20261029-r4";

const names={music:"MUSIC",radio:"WORLD",video:"VIDEO",photo:"PHOTO",geq:'GEq',peq:'PEq',orbital:'ORBITAL'};
const colors={music:0xddc493,radio:0x67b6d4,video:0x7d98d5,photo:0xb499cd,geq:0x8cb9a2,peq:0xd5aa7c,orbital:0xdfb854};

for(const root of document.querySelectorAll('[data-factory]')) {
  const canvas=root.querySelector('canvas'),boxes=[...root.querySelectorAll('input[type=checkbox]')],range=root.querySelector('[data-layers]');
  const status=root.querySelector('[data-build-status]'),spread=root.querySelector('[data-spread]'),flat=root.querySelector('[data-flat-modules]');
  let scene=null;
  function update(changed){
    const content=boxes.filter(x=>['music','radio','video','photo'].includes(x.value));
    if(!content.some(x=>x.checked)){(changed||content[0]).checked=true;}
    const audio=content.some(x=>x.checked&&x.value!=='photo');
    boxes.filter(x=>['geq','peq','orbital'].includes(x.value)).forEach(x=>x.disabled=!audio);
    const selected=boxes.filter(x=>x.checked&&!x.disabled).map(x=>x.value);
    const eq=selected.filter(x=>['geq','peq','orbital'].includes(x));
    status.textContent=selected.length===1&&selected[0]==='music'?"Music only. Equalizers are not running.":selected.map(x=>names[x]).join(' · ')+'. '+(eq.length?"Equalizers added to your setup.":"No equalizers.");
    root.querySelector('[data-signal]').textContent=audio?(eq.length?"SOURCE → SELECTED EQUALIZER → ENGINE → OUTPUT":"SOURCE → ENGINE → OUTPUT"):"PHOTO → ORBITAL DEVELOPMENT";
    flat.replaceChildren(...selected.map(x=>{const s=document.createElement('span');s.textContent=names[x];return s;}));
    scene?.select(selected);
  }
  boxes.forEach(x=>x.addEventListener('change',()=>update(x)));
  root.querySelector('[data-music-only]').addEventListener('click',()=>{boxes.forEach(x=>x.checked=x.value==='music');update();});
  function layers(v){range.value=v;spread.setAttribute('aria-pressed',String(v>.5));root.querySelector('[data-layer-note]').textContent=v>.5?"The audio engine sits at the base, with your modules and controls above it. The checkboxes change the setup; the engine stays the same.":"Assembled: one instrument. Reveal the layers to see how it is built.";scene?.layers(v);}
  range.addEventListener('input',()=>layers(Number(range.value)));
  spread.addEventListener('click',()=>layers(Number(range.value)>.5?0:1));
  root.querySelector('[data-home]').addEventListener('click',()=>{scene?.reset();layers(0);});
  try {scene=new FactoryScene(canvas);update();}catch(error){canvas.hidden=true;root.querySelector('.factory-fallback').hidden=false;root.dataset.renderer='flat';update();console.warn('Assembly uses accessible flat view',error);}
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();canvas.hidden=true;root.querySelector('.factory-fallback').hidden=false;});
}

function FactoryScene(canvas){
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(35,1,.1,80),assembly=new THREE.Group();
  camera.position.set(5.5,7,10);camera.lookAt(0,.8,0);scene.add(assembly);
  scene.add(new THREE.HemisphereLight(0xc6e7ff,0x111a21,3));
  for(const [color,power,pos] of [[0xffdeb0,5,[-5,7,4]],[0x9bcbff,4,[5,3,-3]],[0xf9ead1,2,[0,8,-5]]]){const l=new THREE.DirectionalLight(color,power);l.position.set(...pos);scene.add(l);}
  const metal=new THREE.MeshStandardMaterial({color:0x33414b,metalness:.88,roughness:.33});
  const edge=new THREE.MeshStandardMaterial({color:0xa7b8bc,metalness:.85,roughness:.27});
  const gold=new THREE.MeshStandardMaterial({color:0xc5a76f,metalness:.8,roughness:.29});
  const dark=new THREE.MeshStandardMaterial({color:0x101e2a,metalness:.55,roughness:.35});
  const glass=new THREE.MeshPhysicalMaterial({color:0x457187,metalness:.1,roughness:.19,transparent:true,opacity:.045,depthWrite:false,side:THREE.FrontSide});
  function mesh(g,m,parent=assembly){const x=new THREE.Mesh(g,m);parent.add(x);return x;}
  function cylinder(r,h,mat,parent=assembly){return mesh(new THREE.CylinderGeometry(r,r,h,96),mat,parent);}
  function torus(r,t,mat,parent=assembly){const x=mesh(new THREE.TorusGeometry(r,t,12,96),mat,parent);x.rotation.x=-Math.PI/2;return x;}
  function box(w,h,d,mat,parent=assembly){return mesh(new THREE.BoxGeometry(w,h,d),mat,parent);}
  function label(text,color='#d8e5ec',width=3,parent=assembly){const c=document.createElement('canvas');c.width=768;c.height=128;const ctx=c.getContext('2d');ctx.font='500 46px Segoe UI, Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,384,64);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));s.scale.set(width,width/6,1);parent.add(s);return s;}
  // The central motor never disappears: fins, terminals, rotor and five fixed colours.
  const base=new THREE.Group();assembly.add(base);const bed=cylinder(2.12,.2,metal,base);bed.position.y=-.65;torus(2.05,.035,gold,base).position.y=-.53;
  for(let i=0;i<36;i++){const a=i*Math.PI*2/36;const f=box(.045,.3,.42,metal,base);f.position.set(Math.cos(a)*1.82,-.4,Math.sin(a)*1.82);f.rotation.y=-a+Math.PI/2;}
  cylinder(1.65,.35,dark,base).position.y=-.3;torus(1.5,.05,gold,base).position.y=-.07;
  for(let i=0;i<60;i++){const a=i*Math.PI*2/60;const t=box(.018,.01,.15,i%5===0?gold:edge,base);t.position.set(Math.cos(a)*1.3,-.02,Math.sin(a)*1.3);t.rotation.y=-a;}
  const motor=cylinder(.83,.27,metal,base);motor.position.y=.08;torus(.8,.03,gold,base).position.y=.23;
  const rotor=torus(.57,.025,gold,base);rotor.position.y=.23;
  for(let i=0;i<8;i++){const spoke=box(.035,.035,1.05,gold,base);spoke.position.y=.22;spoke.rotation.y=i*Math.PI/8;}
  cylinder(.19,.15,edge,base).position.y=.26;
  const motortitle=label('SHIKARDOS', '#eed4a5',2.25,base);motortitle.position.set(0,.55,0);
  const motorsub=label("AUDIO ENGINE", '#829eaf',2,base);motorsub.position.set(0,-.48,1.7);
  [0xf0353f,0xffd60a,0x2fd15a,0x2f6bff,0xb25cff].forEach((color,i)=>{const led=mesh(new THREE.SphereGeometry(.045,12,12),new THREE.MeshBasicMaterial({color}),base);led.position.set((i-2)*.2,-.38,2);});
  for(const x of [-1,1]){for(const z of [-1,1]){const screw=cylinder(.045,.04,edge,base);screw.position.set(x*1.32,-.52,z*1.32);}}
  const circuit=new THREE.Group();assembly.add(circuit);const disk=mesh(new THREE.RingGeometry(.96,1.98,96),dark,circuit);disk.rotation.x=-Math.PI/2;disk.position.y=.55;torus(1.95,.015,edge,circuit).position.y=.59;torus(.96,.015,edge,circuit).position.y=.59;
  const cover=new THREE.Group();assembly.add(cover);cylinder(2.03,.09,glass,cover).position.y=.82;torus(2.03,.025,gold,cover).position.y=.87;
  const coverTitle=label("YOUR SETUP", '#c6d7e2',1.85,cover);coverTitle.position.set(0,1.02,-.6);
  const modules=[];Object.keys(names).forEach((key,i)=>{
    const a=(i/7)*Math.PI*2-.45,g=new THREE.Group();circuit.add(g);const color=colors[key],m=new THREE.MeshStandardMaterial({color,metalness:.6,roughness:.29});
    const tile=box(.75,.1,.63,m,g);tile.position.y=.69;const ink=box(.64,.015,.51,dark,g);ink.position.y=.75;
    for(let j=0;j<5;j++){const pin=box(.055,.025,.08,gold,g);pin.position.set((j-2)*.12,.72,.35);}
    const l=label(names[key], '#d7e5ee',1.12,g);l.position.set(0,1.08,0);
    const end=new THREE.Vector3(Math.cos(a)*2.05,.62,Math.sin(a)*2.05);const geom=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,.61,0),end]);
    const line=new THREE.Line(geom,new THREE.LineBasicMaterial({color,transparent:true,opacity:.35}));circuit.add(line);
    modules.push({key,g,line,a,active:key==='music',scale:0});
  });
  const floor=new THREE.GridHelper(16,32,0x162632,0x111e28);floor.position.y=-.92;scene.add(floor);
  const ground=mesh(new THREE.CircleGeometry(3,.0+96),new THREE.MeshBasicMaterial({color:0x0e1720,transparent:true,opacity:.7}),scene);ground.rotation.x=-Math.PI/2;ground.position.y=-.94;
  const dust=new THREE.Group();assembly.add(dust);for(let i=0;i<12;i++){const a=i*Math.PI/6;const mark=box(.15,.006,.006,edge,dust);mark.position.set(Math.cos(a)*2.8,-.85,Math.sin(a)*2.8);mark.rotation.y=-a;}
  let targetLayers=0,exploded=0,yaw=0,targetYaw=0,raf=0,visible=true,drag=null,last=0,dirty=true;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const resize=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.set(w/h<1?7:5.5,w/h<1?8.5:7,w/h<1?13:10);camera.lookAt(0,.9,0);camera.updateProjectionMatrix();invalidate();};
  this.select=selected=>{modules.forEach(m=>m.active=selected.includes(m.key));dirty=true;invalidate();};
  this.layers=v=>{targetLayers=v;dirty=true;invalidate();};
  this.reset=()=>{targetYaw=0;dirty=true;invalidate();};
  function invalidate(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(render);}
  function render(time){raf=0;const dt=Math.min(.06,(time-last)/1000||.016);last=time;const k=reduced?1:1-Math.exp(-dt*7);exploded+=(targetLayers-exploded)*k;yaw+=(targetYaw-yaw)*k;assembly.rotation.y=yaw;
    circuit.position.y=exploded*1.25;cover.position.y=exploded*2.25;coverTitle.material.opacity=.5+exploded*.5;camera.zoom=1.6-exploded*.45;camera.updateProjectionMatrix();
    let moving=Math.abs(targetLayers-exploded)>.002||Math.abs(targetYaw-yaw)>.002;
    modules.forEach(m=>{const aim=m.active?1:0;m.scale+=(aim-m.scale)*k;const s=Math.max(.001,m.scale);m.g.scale.setScalar(s);m.g.visible=s>.005;m.line.visible=m.active;m.g.position.set(Math.cos(m.a)*(1.32+exploded*.45),0,Math.sin(m.a)*(1.32+exploded*.45));moving||=Math.abs(aim-m.scale)>.002;});
    renderer.render(scene,camera);canvas.dataset.ready='true';dirty=false;if(moving)invalidate();
  }
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(drag){targetYaw+=(e.clientX-drag.x)*.009;drag={x:e.clientX,y:e.clientY};invalidate();}});
  canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
  canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home'].includes(e.key)){e.preventDefault();targetYaw=e.key==='Home'?0:targetYaw+(e.key==='ArrowLeft'?-.2:.2);invalidate();}});
  new ResizeObserver(resize).observe(canvas);new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)invalidate();},{rootMargin:'100px'}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)invalidate();});
  resize();invalidate();
}
