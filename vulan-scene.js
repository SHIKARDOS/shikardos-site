import * as T from './vendor/three.min.js?v=20261029-r4';
import {teachingWord} from './vulan-model.js?v=20261029-r4';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const phase=(v,a,b)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const POS=[[-5,0],[-2.5,.32],[0,0],[2.5,.32],[5,0]];
const NAMES=['01  ФАЙЛ','02  PCM','03  УРОВЕНЬ','04  USB','05  ЦАП'];
export class VulanScene{
  constructor(canvas,{onSelect=()=>{},onSpread=()=>{}}={}){
    this.canvas=canvas;this.onSelect=onSelect;this.onSpread=onSpread;this.selected=0;this.spread=.8;this.targetSpread=.8;this.inspect=0;this.targetInspect=0;this.yaw=0;this.pitch=0;this.time=0;this.playing=true;this.visible=true;this.disposed=false;this.raf=0;this.last=null;this.frames=0;this.cleanups=[];this.processing=false;
    this.media=matchMedia('(prefers-reduced-motion: reduce)');this.reduced=this.media.matches;
    try{
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(37,1,.1,100);this.root=new T.Group();this.scene.add(this.root);
    this.scene.add(new T.HemisphereLight(0xddefff,0x172029,3));
    for(const [color,intensity,x,y,z] of [[0xffe2a8,3,-5,8,5],[0xa1d8ff,2,6,4,-2],[0xffffff,1.5,0,3,-8]]){const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);this.scene.add(l);}
    this.metal=new T.MeshStandardMaterial({color:0x172c3b,metalness:.65,roughness:.42});this.dark=new T.MeshStandardMaterial({color:0x0f1a22,metalness:.72,roughness:.3});this.edge=new T.MeshStandardMaterial({color:0x647f8d,metalness:.85,roughness:.35});this.gold=new T.MeshStandardMaterial({color:0xc7ad76,metalness:.85,roughness:.24});this.glass=new T.MeshPhysicalMaterial({color:0x123449,metalness:.16,roughness:.28,transparent:true,opacity:.28,envMapIntensity:.35,clearcoat:1,depthWrite:false});
    this.substrate=new T.MeshStandardMaterial({color:0x101d27,metalness:.3,roughness:.68,envMapIntensity:.28});
    this.light=new T.MeshBasicMaterial({color:0x74dce4});this.warm=new T.MeshBasicMaterial({color:0xddc493});
    this.environment();this.build();this.ray=new T.Raycaster();this.pointer=new T.Vector2();this.bind();this.resize();this.canvas.dataset.ready='true';
    }catch(error){this.dispose();throw error;}
  }
  environment(){
    const room=new T.Scene();room.background=new T.Color(0x333b43);room.add(new T.Mesh(new T.BoxGeometry(18,18,18),new T.MeshBasicMaterial({color:0x1d2832,side:T.BackSide})));
    for(const [x,y,z,w,h,c] of [[-5,5,2,2,7,0xe8f5ff],[5,2,-3,1,7,0x7fbbdf],[0,7,0,8,.5,0xffd999]]){const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));panel.position.set(x,y,z);panel.lookAt(0,0,0);room.add(panel);}
    const pm=new T.PMREMGenerator(this.renderer);this.env=pm.fromScene(room,.15,.1,30);this.scene.environment=this.env.texture;pm.dispose();room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
  mesh(geo,mat,parent,pos=[0,0,0]){const o=new T.Mesh(geo,mat);o.position.set(...pos);parent.add(o);return o;}
  slab(w,d,h,mat,parent,pos=[0,0,0]){
    const r=.15,s=new T.Shape();s.moveTo(-w/2+r,-d/2);s.lineTo(w/2-r,-d/2);s.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);s.lineTo(w/2,d/2-r);s.quadraticCurveTo(w/2,d/2,w/2-r,d/2);s.lineTo(-w/2+r,d/2);s.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);s.lineTo(-w/2,-d/2+r);s.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);
    const geo=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.025});geo.rotateX(-Math.PI/2);return this.mesh(geo,mat,parent,pos);
  }
  line(points,color=0x74dce4,opacity=.7,parent=this.root){const l=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));parent.add(l);return l;}
  label(text,parent,pos){const cv=document.createElement('canvas');cv.width=512;cv.height=80;const cx=cv.getContext('2d');cx.fillStyle='#b7ceda';cx.font='500 24px Segoe UI';cx.textAlign='center';cx.fillText(text,256,48);const texture=new T.CanvasTexture(cv);texture.colorSpace=T.SRGBColorSpace;const o=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthTest:false}));o.scale.set(2.25,.35,1);o.position.set(...pos);parent.add(o);return o;}
  build(){
    this.platform=[this.slab(14,5.5,.18,this.dark,this.root,[0,-1.1,0]),this.slab(13.6,5.1,.04,this.substrate,this.root,[0,-.89,0])];
    this.boardTraces=[];for(const z of [-2.33,2.33])for(let j=0;j<3;j++)this.boardTraces.push(this.line([new T.Vector3(-6.2,-.8,z+j*.06),new T.Vector3(6.2,-.8,z+j*.06)],0xa1b8c5,.22));
    this.modules=POS.map(([x,z],i)=>{
      const group=new T.Group();group.position.set(x,0,z);this.root.add(group);
      const bottom=new T.Group(),circuit=new T.Group(),cap=new T.Group();group.add(bottom,circuit,cap);
      this.slab(2.05,1.95,.18,this.dark,bottom,[0,-.55,0]);this.slab(1.98,1.88,.055,this.metal,bottom,[0,-.34,0]);
      this.slab(1.88,1.76,.06,this.metal,circuit,[0,-.18,0]);this.slab(1.94,1.84,.06,this.glass,cap,[0,.43,0]);
      for(const sx of [-1,1])for(const sz of [-1,1]){this.mesh(new T.CylinderGeometry(.045,.045,.48,12),this.edge,bottom,[sx*.78,-.08,sz*.71]);this.mesh(new T.CylinderGeometry(.065,.065,.03,12),this.gold,cap,[sx*.78,.51,sz*.71]);}
      for(let k=0;k<12;k++){this.mesh(new T.BoxGeometry(.07,.02,.13),this.gold,circuit,[-.69+k*.125,-.09,-.8]);}
      const border=this.line([[-.94,.54,-.89],[.94,.54,-.89],[.94,.54,.89],[-.94,.54,.89],[-.94,.54,-.89]].map(a=>new T.Vector3(...a)),0xddc493,.85,cap);
      const hit=this.mesh(new T.BoxGeometry(2.2,2.5,2.1),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}),group,[0,.3,0]);hit.userData.stage=i;
      const label=this.label(NAMES[i],group,[0,-.7,1.35]);
      return {group,bottom,circuit,cap,border,hit,label};
    });
    const file=this.modules[0].circuit;
    for(let n=0;n<4;n++){this.slab(1.05,1.2,.05,n%2?this.dark:this.edge,file,[0,.03+n*.10,0]);this.line([new T.Vector3(-.3,.1+n*.10,-.4),new T.Vector3(.28,.1+n*.10,-.4)],0xddc493,.8,file);}
    const decode=this.modules[1].circuit;
    for(let n=0;n<3;n++){const c=this.mesh(new T.CylinderGeometry(.15,.15,.95,32),n===1?this.gold:this.edge,decode,[-.4+n*.4,.13,0]);c.rotation.x=Math.PI/2;for(let j=0;j<6;j++)this.mesh(new T.TorusGeometry(.16,.015,6,32),this.dark,decode,[-.4+n*.4,.13,-.38+j*.15]);}
    const dsp=this.modules[2].circuit;this.slab(1.2,1.1,.09,this.dark,dsp,[0,.03,0]);
    this.dspRing=this.mesh(new T.TorusGeometry(.42,.025,10,64),this.light,dsp,[0,.19,0]);this.dspRing.rotation.x=-Math.PI/2;
    this.dspBars=[];for(let n=0;n<7;n++){const bar=this.mesh(new T.BoxGeometry(.055,.2,.06),this.warm,dsp,[-.36+n*.12,.25,0]);this.dspBars.push(bar);}
    const usb=this.modules[3].circuit;this.slab(1.1,.9,.17,this.edge,usb,[0,.02,0]);this.slab(.96,.7,.18,this.dark,usb,[0,.1,0]);
    for(let n=0;n<4;n++)this.mesh(new T.BoxGeometry(.12,.02,.5),this.gold,usb,[-.3+n*.2,.3,0]);
    const dac=this.modules[4].circuit;
    for(const x of [-.45,.45]){this.mesh(new T.CylinderGeometry(.23,.23,.35,32),this.dark,dac,[x,.14,0]);for(let n=0;n<5;n++){const t=this.mesh(new T.TorusGeometry(.24,.019,6,32),this.gold,dac,[x,.03+n*.07,0]);t.rotation.x=Math.PI/2;}}
    const wave=Array.from({length:81},(_,i)=>new T.Vector3(-.7+i/80*1.4,.2+Math.sin(i/80*Math.PI*4)*.12,.55));this.line(wave,0x74dce4,.9,dac);
    const pathPoints=POS.map(([x,z])=>new T.Vector3(x,-.29,z));this.path=new T.CatmullRomCurve3(pathPoints);this.bypass=new T.CatmullRomCurve3([pathPoints[0],pathPoints[1],new T.Vector3(0,-.29,-1.65),pathPoints[3],pathPoints[4]]);
    this.road=this.line(this.path.getPoints(100),0x74dce4,.65);this.bypassRoad=this.line(this.bypass.getPoints(100),0xddc493,.7);
    this.pulses=Array.from({length:16},(_,i)=>this.mesh(new T.SphereGeometry(i%4===0?.058:.028,8,6),i%4===0?this.warm:this.light,this.root));
    this.usbBits=Array.from({length:32},(_,i)=>this.mesh(new T.BoxGeometry(.10,.025,.13),new T.MeshBasicMaterial({color:0x74dce4,transparent:true,opacity:.8}),this.modules[3].cap,[-.65+(i%8)*.185,.53,-.5+Math.floor(i/8)*.32]));
    this.hits=this.modules.map(m=>m.hit);this.focus=new T.Vector3();this.focusGoal=new T.Vector3();
    this.nameplate=this.label('VULAN  /  ОДНА ДОРОГА',this.root,[0,-.69,2.1]);
  }
  setState(model){this.processing=model.processing;this.road.material.opacity=model.processing?.8:.12;this.bypassRoad.material.opacity=model.processing?.08:.9;if(this.roadTube){this.roadTube.material.opacity=model.processing?.85:.05;this.bypassTube.material.opacity=model.processing?.05:.95;}this.dspRing.material=model.processing?this.light:this.edge;
    const word=model.source.bits?teachingWord(model.source.bits,model.output.bits,model.level):null;
    this.usbBits.forEach((bit,i)=>{const used=i<model.output.bits,padding=word&&model.padding&&i>=model.source.bits;bit.material.color.set(padding?0xddc493:word&&word.output[i]==='1'?0x74dce4:0x2d5364);bit.material.opacity=used?.85:.08;});this.invalidate();}
  select(index){this.selected=clamp(index,0,4);this.invalidate();}
  setSpread(value){this.targetSpread=clamp(value,0,1);this.invalidate();}
  setInspect(on){this.targetInspect=on?1:0;this.invalidate();}
  setPlaying(on){this.playing=Boolean(on);this.last=null;this.invalidate();}
  reset(){this.yaw=0;this.pitch=0;this.targetInspect=0;this.invalidate();}
  resize(){if(this.disposed)return;const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;this.mobile=w<680;this.arrange(this.mobile);this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,this.mobile?1.25:1.5));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.invalidate();}
  arrange(narrow){
    if(this.narrowLayout===narrow)return;this.narrowLayout=narrow;
    const positions=narrow?[[-2,-2.4],[1.2,-2.4],[1.2,.4],[-2,.4],[-2,3.2]]:POS;
    this.boardTraces.forEach(line=>line.visible=!narrow);this.modules.forEach((m,i)=>m.group.position.set(positions[i][0],0,positions[i][1]));
    this.platform.forEach(o=>{o.scale.set(narrow?.6:1,1,narrow?1.65:1);o.position.z=narrow?.3:0;});
    const points=positions.map(([x,z])=>new T.Vector3(x,-.23,z+.95));this.path=new T.CatmullRomCurve3(points);
    this.bypass=new T.CatmullRomCurve3([points[0],points[1],narrow?new T.Vector3(-.45,-.29,-.6):new T.Vector3(0,-.23,1.95),points[3],points[4]]);
    this.road.geometry.dispose();this.road.geometry=new T.BufferGeometry().setFromPoints(this.path.getPoints(100));this.bypassRoad.geometry.dispose();this.bypassRoad.geometry=new T.BufferGeometry().setFromPoints(this.bypass.getPoints(100));
    for(const key of ['roadTube','bypassTube'])if(this[key]){this.root.remove(this[key]);this[key].geometry.dispose();this[key].material.dispose();}
    this.roadTube=this.mesh(new T.TubeGeometry(this.path,90,.022,6,false),new T.MeshBasicMaterial({color:0x74dce4,transparent:true,opacity:this.processing?.85:.05}),this.root);
    this.bypassTube=this.mesh(new T.TubeGeometry(this.bypass,90,.024,6,false),new T.MeshBasicMaterial({color:0xddc493,transparent:true,opacity:this.processing?.05:.95}),this.root);
    this.nameplate.position.set(narrow?1.3:0,-.69,narrow?3.1:2.1);
  }
  listen(target,name,fn){target.addEventListener(name,fn);this.cleanups.push(()=>target.removeEventListener(name,fn));}
  hit(e){const r=this.canvas.getBoundingClientRect();this.pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);this.root.updateMatrixWorld(true);this.camera.updateMatrixWorld();this.ray.setFromCamera(this.pointer,this.camera);return this.ray.intersectObjects(this.hits,false)[0]?.object.userData.stage;}
  bind(){
    this.listen(this.canvas,'pointerdown',e=>{if(e.button!==0)return;this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0,hit:this.hit(e)};this.canvas.setPointerCapture(e.pointerId);});
    this.listen(this.canvas,'pointermove',e=>{if(!this.drag){this.canvas.style.cursor=this.hit(e)!==undefined?'pointer':'grab';return;}if(e.pointerId!==this.drag.id)return;const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;this.drag.moved+=Math.abs(dx)+Math.abs(dy);this.yaw=clamp(this.yaw+dx*.004,-.65,.65);this.pitch=clamp(this.pitch+dy*.003,-.25,.3);this.drag.x=e.clientX;this.drag.y=e.clientY;this.invalidate();});
    const release=e=>{if(!this.drag||e.pointerId!==this.drag.id)return;const d=this.drag;this.drag=null;if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);if(d.moved<8&&d.hit!==undefined)this.onSelect(d.hit);};
    this.listen(this.canvas,'pointerup',release);this.listen(this.canvas,'pointercancel',()=>this.drag=null);this.listen(this.canvas,'lostpointercapture',()=>this.drag=null);
    this.listen(this.canvas,'wheel',e=>{if(!e.shiftKey)return;e.preventDefault();this.targetSpread=clamp(this.targetSpread-e.deltaY*.0015,0,1);this.onSpread(this.targetSpread);this.invalidate();});
    this.listen(this.canvas,'webglcontextlost',e=>{e.preventDefault();this.lost=true;this.stop();this.canvas.dispatchEvent(new CustomEvent('vulan-scene-error'));});
    this.listen(document,'visibilitychange',()=>{if(document.hidden)this.stop();else this.invalidate();});
    this.listen(this.media,'change',e=>{this.reduced=e.matches;this.invalidate();});
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.canvas);
    this.observer=new IntersectionObserver(entries=>{this.visible=entries.some(e=>e.isIntersecting);if(this.visible)this.invalidate();else this.stop();});this.observer.observe(this.canvas);
  }
  stop(){cancelAnimationFrame(this.raf);this.raf=0;this.last=null;}
  invalidate(){if(!this.raf&&this.visible&&!this.disposed&&!document.hidden&&!this.lost)this.raf=requestAnimationFrame(t=>this.frame(t));}
  frame(stamp){
    this.raf=0;if(this.disposed||!this.visible||document.hidden||this.lost)return;
    const interval=this.mobile?1000/24:1000/30;if(this.last!==null&&stamp-this.last<interval-1){this.invalidate();return;}
    const dt=this.last===null?1/30:Math.min(.08,(stamp-this.last)/1000);this.last=stamp;const k=this.reduced?1:1-Math.exp(-dt*7);
    this.spread+=(this.targetSpread-this.spread)*k;this.inspect+=(this.targetInspect-this.inspect)*k;
    if(this.playing&&!this.reduced)this.time+=dt;
    this.root.rotation.set(this.pitch,this.yaw,0);
    this.modules.forEach((m,i)=>{m.cap.position.y=phase(this.spread,0,.72)*1.05;m.circuit.position.y=phase(this.spread,.28,1)*.48;m.border.material.opacity=i===this.selected?.9:.12;});
    this.dspBars.forEach((b,i)=>{b.scale.y=this.processing?(.65+Math.sin(this.time*2+i*.7)*.3):.15;});
    const active=this.processing?this.path:this.bypass;this.pulses.forEach((p,i)=>p.position.copy(active.getPoint((this.time*.12+i/this.pulses.length)%1)));
    this.root.updateMatrixWorld(true);this.modules[this.selected].group.getWorldPosition(this.focusGoal);this.focusGoal.y+=.45+this.spread*.45;this.focus.lerp(this.focusGoal,k);
    const aspect=this.camera.aspect,distance=Math.max(12.4,(this.mobile?4.2:7.8)/(aspect*Math.tan(37*Math.PI/360))),zoom=1+this.inspect*(this.mobile?2.1:1.5);const focus=this.focus.clone().multiplyScalar(this.inspect);
    this.camera.position.set((this.mobile?0:2.4)/zoom+focus.x,(this.mobile?distance*.86:7.9)/zoom+focus.y,(this.mobile?distance*.52:distance)/zoom+focus.z);this.camera.lookAt(focus.x,focus.y-.3,focus.z);this.modules.forEach(m=>{m.label.visible=this.inspect<.2;});this.nameplate.visible=this.inspect<.2;
    try{this.renderer.render(this.scene,this.camera);}catch{this.lost=true;this.canvas.dispatchEvent(new CustomEvent('vulan-scene-error'));return;}
    this.canvas.dataset.frames=String(++this.frames);this.canvas.dataset.spread=this.spread.toFixed(3);this.canvas.dataset.inspection=this.inspect.toFixed(3);this.canvas.dataset.selectedStage=String(this.selected);
    const moving=Math.abs(this.targetSpread-this.spread)>.001||Math.abs(this.targetInspect-this.inspect)>.001||this.focus.distanceToSquared(this.focusGoal)>.00001;
    if((this.playing&&!this.reduced)||moving||this.drag)this.invalidate();else this.last=null;
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.stop();this.resizeObserver?.disconnect();this.observer?.disconnect();this.cleanups.forEach(fn=>fn());const geos=new Set(),materials=new Set(),textures=new Set();this.scene?.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material){materials.add(o.material);if(o.material.map)textures.add(o.material.map);}});textures.forEach(t=>t.dispose());geos.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.env?.dispose();this.renderer?.dispose();}
}
