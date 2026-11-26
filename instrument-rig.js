import * as T from './vendor/three.min.js?v=20261029-r4';
export {T};
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const phase=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};

// Shared studio, gesture and lifecycle code. Each instrument supplies its own
// mechanics and data; no media, network, audio or device APIs are used here.
export class InstrumentRig{
  constructor(canvas,{build,pose=()=>false,onPick=()=>{},onDrag=()=>false,onSpread=()=>{},onInspect=()=>{},focus=()=>null,look=[0,0,0],halfWidth=4,halfHeight=3.3,zoom=1.6,spread=0,playing=false}={}){
    Object.assign(this,{canvas,pose,onPick,onDrag,onSpread,onInspect,getFocus:focus,halfWidth,halfHeight,zoomFactor:zoom,spread,targetSpread:spread,playing});
    this.baseLook=new T.Vector3(...look);this.look=this.baseLook.clone();this.focusPoint=this.baseLook.clone();
    this.inspection=0;this.targetInspection=0;this.yaw=-.13;this.pitch=.04;this.targetYaw=this.yaw;this.targetPitch=this.pitch;this.time=0;this.visible=true;this.disposed=false;this.lost=false;this.raf=0;this.last=null;this.frames=0;this.hits=[];this.cleanups=[];
    this.media=matchMedia('(prefers-reduced-motion: reduce)');this.reduced=this.media.matches;
    try{
      this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
      this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
      this.scene=new T.Scene();this.body=new T.Group();this.scene.add(this.body);this.camera=new T.PerspectiveCamera(38,1,.1,100);
      this.scene.add(new T.HemisphereLight(0xdbefff,0x101b29,2.2));
      for(const [c,intensity,x,y,z] of [[0xffdfae,3.4,-5,6,7],[0x95c9ed,2.5,5,2,4],[0xeaf4ff,2,-3,-3,-3]]){const l=new T.DirectionalLight(c,intensity);l.position.set(x,y,z);this.scene.add(l);}
      this.environment();
      this.mat={
        graphite:new T.MeshStandardMaterial({color:0x162635,metalness:.78,roughness:.38,envMapIntensity:.65}),
        dark:new T.MeshStandardMaterial({color:0x07121b,metalness:.45,roughness:.48,envMapIntensity:.35}),
        gold:new T.MeshStandardMaterial({color:0xbda36e,metalness:.92,roughness:.29,envMapIntensity:.65}),
        steel:new T.MeshStandardMaterial({color:0x708998,metalness:.9,roughness:.31,envMapIntensity:.65}),
        glass:new T.MeshPhysicalMaterial({color:0x164259,metalness:.13,roughness:.2,transparent:true,opacity:.22,clearcoat:.9,depthWrite:false}),
        rubber:new T.MeshStandardMaterial({color:0x040a10,roughness:.88,metalness:.04})
      };
      build(this);this.raycaster=new T.Raycaster();this.pointer=new T.Vector2();this.bind();this.resize();canvas.dataset.instrumentReady='true';this.invalidate();
    }catch(error){this.dispose();throw error;}
  }
  environment(){
    const room=new T.Scene();room.background=new T.Color(0x303945);
    room.add(new T.Mesh(new T.BoxGeometry(18,18,18),new T.MeshBasicMaterial({color:0x1a2430,side:T.BackSide})));
    for(const [x,y,z,w,h,c] of [[-5,4,2,2,7,0xe8f5ff],[5,1,-3,1,6,0x81b8dd],[0,7,0,8,.5,0xffdfa9]]){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);room.add(m);}
    const pm=new T.PMREMGenerator(this.renderer);this.env=pm.fromScene(room,.12,.1,30);this.scene.environment=this.env.texture;pm.dispose();room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
  mesh(geometry,material,parent=this.body,position=[0,0,0]){const m=new T.Mesh(geometry,material);m.position.set(...position);parent.add(m);return m;}
  plate(w,h,depth,material,parent=this.body,position=[0,0,0],radius=.18){
    const x=-w/2,y=-h/2,r=Math.min(radius,w/3,h/3),s=new T.Shape();s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
    const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.018,bevelSize:.018,bevelSegments:2,curveSegments:8,steps:1});g.translate(0,0,-depth/2);return this.mesh(g,material,parent,position);
  }
  line(points,color=0x79c5db,opacity=.5,parent=this.body){const l=new T.Line(new T.BufferGeometry().setFromPoints(points.map(p=>p.isVector3?p:new T.Vector3(...p))),new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));parent.add(l);return l;}
  label(text,position,width=1.4,color='#b5cbd6',parent=this.body){
    if(text.length>3)width=Math.min(width,text.length*.22)*.55;
    const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.font='500 52px Segoe UI,Arial';c.width=Math.min(1536,Math.max(128,Math.ceil(ctx.measureText(text).width+32)));c.height=96;ctx.font='500 52px Segoe UI,Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,c.width/2,48,c.width-24);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const m=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));m.scale.set(width,width*96/c.width,1);m.position.set(...position);parent.add(m);return m;
  }
  hit(geometry,parent,id,position=[0,0,0]){const m=this.mesh(geometry,new T.MeshBasicMaterial({transparent:true,opacity:0,colorWrite:false,depthWrite:false}),parent,position);m.userData.pick=id;this.hits.push(m);return m;}
  setSpread(value){this.targetSpread=clamp(value);this.invalidate();}
  setInspection(on){this.targetInspection=on?1:0;this.invalidate();}
  setPlaying(on){this.playing=Boolean(on);this.last=null;this.invalidate();}
  reset(){this.targetYaw=-.13;this.targetPitch=.04;this.setInspection(false);this.onInspect(false);}
  pick(e){const b=this.canvas.getBoundingClientRect();if(!b.width||!b.height)return;this.pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);this.scene.updateMatrixWorld(true);this.camera.updateMatrixWorld();this.raycaster.setFromCamera(this.pointer,this.camera);const visibleHits=this.hits.filter(object=>{for(let p=object;p;p=p.parent)if(!p.visible)return false;return true;});return this.raycaster.intersectObjects(visibleHits,false)[0]?.object.userData.pick;}
  listen(target,event,fn,options){target.addEventListener(event,fn,options);this.cleanups.push(()=>target.removeEventListener(event,fn,options));}
  bind(){
    this.listen(this.canvas,'pointerdown',e=>{if(e.button!==0)return;this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,distance:0,pick:this.pick(e)};this.canvas.setPointerCapture(e.pointerId);});
    this.listen(this.canvas,'pointermove',e=>{if(!this.drag){this.canvas.style.cursor=this.pick(e)!==undefined?'pointer':'grab';return;}if(e.pointerId!==this.drag.id)return;const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;this.drag.distance+=Math.abs(dx)+Math.abs(dy);if(!this.onDrag(this.drag.pick,e)){this.targetYaw=clamp(this.targetYaw+dx*.004,-.65,.65);this.targetPitch=clamp(this.targetPitch+dy*.003,-.35,.35);}this.drag.x=e.clientX;this.drag.y=e.clientY;this.invalidate();});
    const release=e=>{if(!this.drag||e.pointerId!==this.drag.id)return;const d=this.drag;this.drag=null;if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);if(d.distance<8&&d.pick!==undefined)this.onPick(d.pick,e);};
    this.listen(this.canvas,'pointerup',release);this.listen(this.canvas,'pointercancel',()=>this.drag=null);this.listen(this.canvas,'lostpointercapture',()=>this.drag=null);
    this.listen(this.canvas,'wheel',e=>{if(!e.shiftKey)return;e.preventDefault();this.setSpread(this.targetSpread-e.deltaY*.0015);this.onSpread(this.targetSpread);},{passive:false});
    this.listen(this.canvas,'keydown',e=>{if(e.defaultPrevented)return;if(e.key==='Home'){e.preventDefault();this.reset();}if(e.key==='Escape'){e.preventDefault();this.setInspection(false);this.onInspect(false);}});
    this.listen(this.canvas,'webglcontextlost',e=>{e.preventDefault();this.lost=true;this.stop();this.canvas.dispatchEvent(new CustomEvent('instrument-error'));});
    this.listen(this.media,'change',e=>{this.reduced=e.matches;this.invalidate();});this.listen(document,'visibilitychange',()=>{if(document.hidden)this.stop();else this.invalidate();});
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.canvas);
    this.observer=new IntersectionObserver(entries=>{this.visible=entries.some(e=>e.isIntersecting);if(this.visible)this.invalidate();else this.stop();});this.observer.observe(this.canvas);
  }
  resize(){if(this.disposed)return;const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;this.mobile=w<650;this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,this.mobile?1.25:1.5));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.invalidate();}
  positionCamera(k){
    const object=this.getFocus(this);if(object?.isObject3D)object.getWorldPosition(this.focusPoint);else if(object?.isVector3)this.focusPoint.copy(object);else this.focusPoint.copy(this.baseLook);
    const goal=this.baseLook.clone().lerp(this.focusPoint,this.inspection);this.look.lerp(goal,k);
    const distance=Math.max(this.halfHeight,this.halfWidth/this.camera.aspect)/Math.tan(38*Math.PI/360),zoom=1+this.inspection*this.zoomFactor;
    this.camera.position.set(this.look.x,this.look.y+.45,distance/zoom+this.look.z);this.camera.lookAt(this.look);
    return this.look.distanceToSquared(goal)>.000001;
  }
  invalidate(){if(!this.raf&&!this.disposed&&this.visible&&!document.hidden&&!this.lost)this.raf=requestAnimationFrame(t=>this.frame(t));}
  stop(){cancelAnimationFrame(this.raf);this.raf=0;this.last=null;}
  frame(stamp){
    this.raf=0;if(this.disposed||!this.visible||document.hidden||this.lost)return;
    if(this.last!==null&&stamp-this.last<1000/(this.mobile?24:30)-1){this.invalidate();return;}
    const dt=this.last===null?1/30:Math.min(.08,(stamp-this.last)/1000);this.last=stamp;const k=this.reduced?1:1-Math.exp(-dt*7.5);
    this.spread+=(this.targetSpread-this.spread)*k;this.inspection+=(this.targetInspection-this.inspection)*k;this.yaw+=(this.targetYaw-this.yaw)*k;this.pitch+=(this.targetPitch-this.pitch)*k;this.body.rotation.set(this.pitch,this.yaw,0);
    if(this.playing&&!this.reduced)this.time+=dt;
    this.body.updateMatrixWorld(true);const extraMoving=this.pose(this,dt)||false;this.body.updateMatrixWorld(true);const cameraMoving=this.positionCamera(k);
    try{this.renderer.render(this.scene,this.camera);}catch{this.lost=true;this.canvas.dispatchEvent(new CustomEvent('instrument-error'));return;}
    Object.assign(this.canvas.dataset,{instrumentFrames:String(++this.frames),instrumentSpreadProgress:this.spread.toFixed(3),instrumentInspectionProgress:this.inspection.toFixed(3)});
    const moving=Math.abs(this.targetSpread-this.spread)>.001||Math.abs(this.targetInspection-this.inspection)>.001||Math.abs(this.targetYaw-this.yaw)>.001||Math.abs(this.targetPitch-this.pitch)>.001||cameraMoving||extraMoving;
    if((this.playing&&!this.reduced)||moving||this.drag)this.invalidate();else this.last=null;
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;this.stop();this.resizeObserver?.disconnect();this.observer?.disconnect();this.cleanups.forEach(fn=>fn());
    const geos=new Set(),mats=new Set(Object.values(this.mat||{})),textures=new Set();this.scene?.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value);}});
    textures.forEach(t=>t.dispose());geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());this.env?.dispose();this.renderer?.dispose();delete this.canvas.dataset.instrumentReady;
  }
}
