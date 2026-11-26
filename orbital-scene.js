import {createOrbitalResponse} from './orbital-response.js?v=20261029-r4';
import * as THREE from './vendor/three.min.js?v=20261029-r4';
import {SOUND,IMAGE,calculate,mixedColor,positionedPoles} from './orbital-math.js?v=20261029-r4';

import {poleProjection} from './orbital-anatomy.js?v=20261029-r4';

const TAU=Math.PI*2;
const xy=(r,a,z=0)=>new THREE.Vector3(Math.cos(a*Math.PI/180)*r,Math.sin(a*Math.PI/180)*r,z);
export class OrbitalScene {
  constructor(canvas,{onChange=()=>{},onPoleMove=()=>{},onPoleSelect=()=>{},poleAngles={},mode='sound',x=.43,y=.29,hero=false}={}){
    this.canvas=canvas;this.onChange=onChange;this.mode=mode;this.x=x;this.y=y;this.hero=hero;
    this.poleAngles={...poleAngles};this.onPoleMove=onPoleMove;this.onPoleSelect=onPoleSelect;this.dragPole=null;
    this.explode=0;this.targetExplode=0;this.selectedPole=0;this.inspectMix=0;this.inspectTarget=0;this.focusAngle=0;this.focusGoalAngle=0;this.flat=false;this.viewRotation=0;this.dragMode='point';this.visible=true;this.raf=0;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(39,1,.1,60);this.camera.position.set(3.8,3.4,8.7);this.camera.lookAt(0,0,0);
    this.scene.add(new THREE.HemisphereLight(0xeaf4ff,0x26323a,3));
    const key=new THREE.DirectionalLight(0xffe4b6,4.2);key.position.set(-3,5,6);this.scene.add(key);
    const fill=new THREE.DirectionalLight(0x9dc6e8,3.1);fill.position.set(5,-2,3);this.scene.add(fill);
    const rim=new THREE.DirectionalLight(0xf7f5ee,4);rim.position.set(-5,-2,-2);this.scene.add(rim);
    this.environment();
    this.body=new THREE.Group();this.ringLayer=new THREE.Group();this.gridLayer=new THREE.Group();this.poleLayer=new THREE.Group();this.pointLayer=new THREE.Group();
    this.scene.add(this.body,this.ringLayer,this.gridLayer,this.poleLayer,this.pointLayer);
    this.materials={dark:new THREE.MeshStandardMaterial({color:0x0d1926,metalness:.9,roughness:.27}),gold:new THREE.MeshStandardMaterial({color:0xb7b5a4,metalness:.92,roughness:.26}),edge:new THREE.MeshStandardMaterial({color:0x657e8e,metalness:.95,roughness:.22}),glass:new THREE.MeshPhysicalMaterial({color:0x152029,metalness:.3,roughness:.18,transparent:true,opacity:.58,clearcoat:1,clearcoatRoughness:.1})};
    this.buildBase();this.buildGrid();this.buildPoles();this.buildPoint();this.buildProjection();this.response=createOrbitalResponse(THREE,this.scene,this.body,this.materials);
    this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();this.dragging=false;this.lastPointer=null;
    this.bind();this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);
    this.intersection=new IntersectionObserver(entries=>{this.visible=entries[0].isIntersecting;if(this.visible)this.invalidate();},{rootMargin:'100px'});this.intersection.observe(canvas);
    this.visibilityHandler=()=>{if(!document.hidden)this.invalidate();};document.addEventListener('visibilitychange',this.visibilityHandler);
    this.resize();this.update(x,y,false);
    canvas.dataset.ready='true';
  }
  environment(){
    const room=new THREE.Scene();room.background=new THREE.Color(0x555b61);
    const box=new THREE.Mesh(new THREE.BoxGeometry(14,14,14),new THREE.MeshBasicMaterial({color:0x363d43,side:THREE.BackSide}));room.add(box);
    [[-4,3,2,5,2,0xffefcf],[4,1,-2,3,7,0xc0e1ff],[0,5,0,8,1,0xffffff]].forEach(([x,y,z,w,h,c])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);room.add(m);});
    const pmrem=new THREE.PMREMGenerator(this.renderer);this.env=pmrem.fromScene(room,.12,.1,30);this.scene.environment=this.env.texture;pmrem.dispose();room.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});
  }
  mesh(geometry,material,parent,pos=[0,0,0]){const m=new THREE.Mesh(geometry,material);m.position.set(...pos);parent.add(m);return m;}
  disc(radius,depth,z,material,parent=this.body){const m=this.mesh(new THREE.CylinderGeometry(radius,radius,depth,128),material,parent,[0,0,z]);m.rotation.x=Math.PI/2;return m;}
  torus(radius,tube,z,material,parent=this.body,arc=TAU){return this.mesh(new THREE.TorusGeometry(radius,tube,10,128,arc),material,parent,[0,0,z]);}
  circle(radius,z,color=0x9daab1,opacity=.2,parent=this.gridLayer){const points=[];for(let i=0;i<=128;i++){const a=i/128*TAU;points.push(new THREE.Vector3(Math.cos(a)*radius,Math.sin(a)*radius,z));}const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color,transparent:true,opacity}));parent.add(l);return l;}
  buildBase(){
    this.disc(2.78,.38,-.39,this.materials.dark);this.disc(2.69,.12,-.13,this.materials.edge);this.disc(2.61,.12,-.02,this.materials.dark);
    this.torus(2.76,.045,-.18,this.materials.gold);this.torus(2.74,.025,-.55,this.materials.edge);this.torus(2.57,.035,.08,this.materials.gold);
    this.disc(2.48,.055,.04,this.materials.glass,this.gridLayer);
    const tread=new THREE.InstancedMesh(new THREE.BoxGeometry(.028,.16,.21),this.materials.dark,160),dummy=new THREE.Object3D();
    for(let i=0;i<160;i++){const a=i/160*TAU;dummy.position.set(2.77*Math.cos(a),2.77*Math.sin(a),-.38);dummy.rotation.z=a-Math.PI/2;dummy.updateMatrix();tread.setMatrixAt(i,dummy.matrix);}this.body.add(tread);
    const tick=new THREE.InstancedMesh(new THREE.BoxGeometry(.012,.07,.012),this.materials.gold,100);
    for(let i=0;i<100;i++){const a=i/100*TAU;dummy.position.set(2.64*Math.cos(a),2.64*Math.sin(a),.12);dummy.rotation.z=a-Math.PI/2;dummy.scale.set(1,i%5===0?1.8:1,1);dummy.updateMatrix();tick.setMatrixAt(i,dummy.matrix);}this.body.add(tick);
    for(let i=0;i<8;i++){const p=xy(2.51,i*45,.105);const s=this.disc(.037,.013,p.z,this.materials.edge);s.position.x=p.x;s.position.y=p.y;const slot=this.mesh(new THREE.BoxGeometry(.042,.006,.004),this.materials.dark,this.body,[p.x,p.y,p.z+.011]);slot.rotation.z=i*.7;}
    this.torus(2.36,.017,.56,new THREE.MeshStandardMaterial({color:0x8b9296,metalness:.8,roughness:.25}),this.ringLayer);
    this.nameplate=this.label('SHIKARDOS',.92,'#cdbb99',128);this.nameplate.position.set(0,-1.12,.11);this.nameplate.scale.y=.14;this.gridLayer.add(this.nameplate);
    const name=this.label('O R B I T A L',.9,'#7c898f',128);name.position.set(0,-1.37,.11);name.scale.y=.12;this.gridLayer.add(name);
  }
  buildGrid(){
    for(let i=1;i<=4;i++)this.circle(.52*i,.09,0x9caab2,i===4?.24:.12);
    const points=[];for(let i=0;i<12;i++){const a=i/12*TAU;points.push(new THREE.Vector3(0,0,.095),new THREE.Vector3(2.08*Math.cos(a),2.08*Math.sin(a),.095));}
    this.gridLayer.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x71848c,transparent:true,opacity:.13})));
    this.circle(.06,.61,0xe6d4ac,.6);
  }
  label(text,width=1,color='#d7dedd',resolution=256){
    const cv=document.createElement('canvas');cv.width=resolution;cv.height=64;const cx=cv.getContext('2d');cx.font='500 24px Segoe UI, sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle=color;cx.fillText(text,resolution/2,32);
    const texture=new THREE.CanvasTexture(cv);texture.colorSpace=THREE.SRGBColorSpace;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false}));sprite.scale.set(width,width*64/resolution,1);return sprite;
  }
  buildPoles(){
    if(this.poleObjects){for(const o of this.poleObjects)this.poleLayer.remove(o);for(const o of this.poleObjects)o.traverse(n=>{n.geometry?.dispose();if(n.material){n.material.map?.dispose();n.material.dispose();}});}
    this.poleObjects=[];this.poles=positionedPoles(this.mode,this.poleAngles);this.poleHomes=this.poles.map(p=>p.angle);this.nodes=[];this.arcs=[];
    this.poles.forEach((p,i)=>{
      const g=new THREE.Group(),q=xy(2.25,p.angle,.59);this.poleLayer.add(g);this.poleObjects.push(g);
      const glow=new THREE.MeshStandardMaterial({color:p.color,emissive:p.color,emissiveIntensity:.6,metalness:.35,roughness:.18});
      const node=this.mesh(new THREE.SphereGeometry(.091,24,16),glow,g,[q.x,q.y,q.z]);this.nodes.push(node);
      const socket=this.torus(.135,.018,q.z,this.materials.gold.clone(),g);socket.position.x=q.x;socket.position.y=q.y;
      const arc=this.torus(2.36,.02,.57,glow.clone(),g,.65);arc.rotation.z=p.angle*Math.PI/180-.325;this.arcs.push(arc);
      const arrows=[];for(const direction of [-1,1]){const a=(p.angle+direction*24)*Math.PI/180,c=xy(2.36,p.angle+direction*24,.58),t=new THREE.Vector3(-Math.sin(a)*direction,Math.cos(a)*direction,0),r=new THREE.Vector3(Math.cos(a),Math.sin(a),0),tip=c.clone().addScaledVector(t,.075);arrows.push(c.clone().addScaledVector(t,-.045).addScaledVector(r,.04),tip,tip,c.clone().addScaledVector(t,-.045).addScaledVector(r,-.04));}g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(arrows),new THREE.LineBasicMaterial({color:p.color,transparent:true,opacity:.7})));
      const l=this.label(p.label,this.mode==='image'?1.18:1.0,'#d6dfdf');const lp=xy(3.12,p.angle,.56);l.position.copy(lp);g.add(l);
      const rule=new THREE.Line(new THREE.BufferGeometry().setFromPoints([xy(2.54,p.angle,.55),xy(2.85,p.angle,.55)]),new THREE.LineBasicMaterial({color:p.color,transparent:true,opacity:.6}));g.add(rule);
    });
    if(this.links){this.scene.remove(this.links);this.links.geometry.dispose();this.links.material.dispose();}
    this.links=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xd2c199,transparent:true,opacity:.45}));this.scene.add(this.links);this.links.visible=false;
  }
  buildPoint(){
    this.pointMesh=this.mesh(new THREE.SphereGeometry(.105,24,16),new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:.2,roughness:.12,emissive:0xffffff,emissiveIntensity:.23,clearcoat:1}),this.pointLayer);
    this.pointMesh.material.depthTest=false;this.pointMesh.renderOrder=5;
    this.pointRing=this.torus(.16,.012,.22,new THREE.MeshStandardMaterial({color:0xfff1ce,emissive:0xc5a670,emissiveIntensity:.5,metalness:.75,roughness:.2}),this.pointLayer);
    this.pointLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineDashedMaterial({color:0xf4dfad,transparent:true,opacity:.65,dashSize:.06,gapSize:.06}));this.pointLayer.add(this.pointLine);
    this.hitplane=new THREE.Plane(new THREE.Vector3(0,0,1),-.64);
  }
  buildProjection(){
    this.projectionLayer=new THREE.Group();this.scene.add(this.projectionLayer);
    this.projectionAxis=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.18,0,0),new THREE.Vector3(2.18,0,0)]),new THREE.LineBasicMaterial({color:0xf0353f,transparent:true,opacity:.6}));this.projectionLayer.add(this.projectionAxis);
    this.projectionFoot=this.mesh(new THREE.TorusGeometry(.075,.012,8,32),new THREE.MeshBasicMaterial({color:0xf0353f,depthTest:false}),this.projectionLayer);
    this.projectionDrop=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineDashedMaterial({color:0xf0353f,transparent:true,opacity:.65,dashSize:.055,gapSize:.055,depthTest:false}));this.scene.add(this.projectionDrop);
  }
  setSelected(index){if(index!==this.selectedPole)this.focusGoalAngle=this.poles[Math.max(0,Math.min(index,this.poles.length-1))].angle;this.selectedPole=Math.max(0,Math.min(index,this.poles.length-1));this.updateProjection();this.invalidate();}
  setInspection(on){if(on)this.focusGoalAngle=this.poles[this.selectedPole].angle;this.inspectTarget=on?1:0;if(this.reduced)this.inspectMix=this.inspectTarget;this.invalidate();}
  setSpread(value){this.targetExplode=Math.max(0,Math.min(1,value));if(this.reduced)this.explode=this.targetExplode;this.invalidate();}
  updateProjection(){
    const p=this.poles[this.selectedPole]||this.poles[0],v=poleProjection(this.x,this.y,p.angle),z=.25+this.explode*.53;
    this.projectionLayer.position.z=z;this.projectionAxis.rotation.z=p.angle*Math.PI/180;
    this.projectionAxis.material.color.set(p.color);this.projectionFoot.material.color.set(p.color);this.projectionDrop.material.color.set(p.color);
    this.projectionFoot.position.set(v.x*2.08,v.y*2.08,.015);
    this.projectionDrop.geometry.setFromPoints([new THREE.Vector3(this.x*2.08,this.y*2.08,.64+this.explode*1.3),new THREE.Vector3(v.x*2.08,v.y*2.08,z)]);this.projectionDrop.computeLineDistances();
  }
  update(x,y,notify=true){
    const m=calculate(this.mode,x,y,undefined,this.poleAngles);this.x=m.x;this.y=m.y;this.model=m;
    const px=m.x*2.08,py=m.y*2.08;this.pointMesh.position.set(px,py,.64);this.pointRing.position.set(px,py,.61);
    this.pointMesh.material.color.set('#f5fbff');this.pointMesh.material.emissive.set('#b0d4e5');
    this.pointLine.geometry.setFromPoints([new THREE.Vector3(0,0,.60),new THREE.Vector3(px,py,.60)]);this.pointLine.computeLineDistances();
    this.arcs.forEach((a,i)=>{a.material.emissiveIntensity=.2+Math.min(1,Math.abs(m.steps[i])/6)*2;});
    if(this.pair)this.setPair(...this.pair,false);this.updateProjection();
    this.response?.setModel(m,this.poles);if(notify)this.onChange(m);this.invalidate();return m;
  }
  setMode(mode,poleAngles={}){this.mode=mode;this.selectedPole=0;this.poleAngles={...poleAngles};this.buildPoles();this.pair=null;this.update(this.x,this.y);}
  setAngles(angles){this.poleAngles={...angles};this.positionPoles();return this.update(this.x,this.y,false);}
  positionPoles(){this.poles=positionedPoles(this.mode,this.poleAngles);this.poleObjects.forEach((g,i)=>g.rotation.z=(this.poles[i].angle-this.poleHomes[i])*Math.PI/180);this.canvas.dataset.poleAngles=JSON.stringify(Object.fromEntries(this.poles.map(p=>[p.id,p.angle])));}
  setPoleAngle(id,angle,notify=true){this.poleAngles={...this.poleAngles,[id]:((angle%360)+360)%360};this.positionPoles();const m=this.update(this.x,this.y,false);if(notify){this.onPoleMove(id,this.poleAngles[id]);this.onChange(m);}return m;}
  setExploded(on){this.targetExplode=on?1:0;if(this.reduced)this.explode=this.targetExplode;this.invalidate();}
  setFlat(on){this.flat=on;this.positionCamera();this.invalidate();}
  setRotation(value){this.viewRotation=value;this.positionCamera();this.invalidate();}
  positionCamera(){const r=this.flat?0:6.3,z=this.flat?10.8:8.7,a=(this.viewRotation+42)*Math.PI/180;const p=this.poles?.[this.selectedPole],focus=p?xy(1.55,this.focusAngle,.3+this.explode*.7):new THREE.Vector3();focus.multiplyScalar(this.inspectMix);const zoom=1+this.inspectMix*.6;this.camera.position.set(Math.cos(a)*r/zoom+focus.x,Math.sin(a)*r/zoom+focus.y,(z+this.explode*1.25)/zoom+focus.z+.3);this.camera.lookAt(focus.x,focus.y,.3+this.explode*.3+focus.z);}
  setPair(a,b,render=true){this.pair=[a,b];const pa=this.poles[a],pb=this.poles[b];if(!pa||!pb)return;const za=.2+this.explode*.8;const pts=[xy(2.25,pa.angle,za),new THREE.Vector3(this.x*2.08,this.y*2.08,.24+this.explode*1.3),xy(2.25,pb.angle,za),new THREE.Vector3(this.x*2.08,this.y*2.08,.24+this.explode*1.3),xy(2.25,pa.angle,za),xy(2.25,pb.angle,za)];this.links.geometry.setFromPoints(pts);this.links.visible=true;if(render)this.invalidate();}
  clearPair(){this.pair=null;this.links.visible=false;this.invalidate();}
  bind(){
    this.canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;this.dragging=true;this.dragPole=this.hitPole(e);this.lastPointer=[e.clientX,e.clientY];this.canvas.setPointerCapture(e.pointerId);if(this.dragPole)this.onPoleSelect(this.dragPole);else if(this.dragMode==='point')this.movePoint(e);});
    this.canvas.addEventListener('pointermove',e=>{if(!this.dragging){this.canvas.style.cursor=this.hitPole(e)?'grab':this.dragMode==='view'?'grab':'crosshair';return;}if(this.dragPole){this.movePole(e);return;}if(this.dragMode==='view'){this.setRotation(this.viewRotation+(e.clientX-this.lastPointer[0])*.45);this.lastPointer=[e.clientX,e.clientY];}else this.movePoint(e);});
    this.canvas.addEventListener('pointerup',e=>{const pole=this.dragPole;this.dragging=false;this.dragPole=null;if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);if(!pole&&this.dragMode==='point'&&Math.hypot(this.x,this.y)<.06)this.update(0,0);});
    this.canvas.addEventListener('pointercancel',()=>{this.dragging=false;this.dragPole=null;});this.canvas.addEventListener('lostpointercapture',()=>{this.dragging=false;this.dragPole=null;});
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.canvas.dataset.lost='true';this.canvas.dispatchEvent(new CustomEvent('scene-lost',{bubbles:true}));});
    this.canvas.addEventListener('webglcontextrestored',()=>{this.canvas.dataset.lost='false';this.canvas.dispatchEvent(new CustomEvent('scene-restored',{bubbles:true}));this.invalidate();});
  }
  hitPole(e){this.scene.updateMatrixWorld(true);const rect=this.canvas.getBoundingClientRect();let found=null,best=25;this.nodes.forEach((node,i)=>{const p=node.getWorldPosition(new THREE.Vector3()).project(this.camera),sx=rect.left+(p.x+1)*rect.width/2,sy=rect.top+(1-p.y)*rect.height/2,d=Math.hypot(e.clientX-sx,e.clientY-sy);if(d<best){best=d;found=this.poles[i].id;}});return found;}
  movePole(e){const rect=this.canvas.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);const plane=new THREE.Plane(new THREE.Vector3(0,0,1),-(.59+this.explode*.85)),p=new THREE.Vector3();if(this.raycaster.ray.intersectPlane(plane,p)&&Math.hypot(p.x,p.y)>.04)this.setPoleAngle(this.dragPole,Math.atan2(p.y,p.x)*180/Math.PI);}
  movePoint(e){const rect=this.canvas.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);this.hitplane.constant=-(.64+this.explode*1.3);const q=new THREE.Vector3();if(this.raycaster.ray.intersectPlane(this.hitplane,q))this.update(q.x/2.08,q.y/2.08);}
  resize(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;this.renderer.setPixelRatio(Math.min(devicePixelRatio,w<600?1.25:1.5));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.fov=w/h<.85?43:35;this.camera.updateProjectionMatrix();this.positionCamera();this.invalidate();}
  invalidate(){if(this.raf||!this.visible||document.hidden||this.canvas.dataset.lost==='true')return;this.raf=requestAnimationFrame(stamp=>this.render(stamp));}
  render(stamp=performance.now()){this.raf=0;if(!this.visible||document.hidden)return;if(this.lastDraw&&stamp-this.lastDraw<1000/(this.canvas.clientWidth<600?24:30)-1){this.invalidate();return;}this.lastDraw=stamp;const angleDelta=((this.focusGoalAngle-this.focusAngle+540)%360)-180;this.focusAngle+=angleDelta*(this.reduced||this.inspectMix<.001?1:.15);const focusDelta=this.inspectTarget-this.inspectMix;this.inspectMix=Math.abs(focusDelta)<.001?this.inspectTarget:this.inspectMix+focusDelta*.15;const delta=this.targetExplode-this.explode;this.explode=Math.abs(delta)<.001?this.targetExplode:this.explode+delta*.15;
    this.body.position.z=-this.explode*.55;this.gridLayer.position.z=this.explode*.22;this.ringLayer.position.z=this.explode*.58;this.poleLayer.position.z=this.explode*.85;this.pointLayer.position.z=this.explode*1.3;this.updateProjection();this.positionCamera();if(this.pair)this.setPair(...this.pair,false);const responseMoving=this.response?.render(this.explode,this.selectedPole,this.reduced);this.renderer.render(this.scene,this.camera);this.canvas.dataset.frames=String((Number(this.canvas.dataset.frames)||0)+1);this.canvas.dataset.response=JSON.stringify(this.model.steps.map(v=>Number(v.toFixed(4))));this.canvas.dataset.layers=this.explode.toFixed(3);this.canvas.dataset.inspection=this.inspectMix.toFixed(3);this.canvas.dataset.selected=this.poles[this.selectedPole]?.id||'';if(responseMoving||Math.abs(delta)>.001||Math.abs(focusDelta)>.001||(this.inspectMix>.001&&Math.abs(angleDelta)>.01))this.invalidate();
  }
  dispose(){this.response?.dispose();cancelAnimationFrame(this.raf);this.resizeObserver.disconnect();this.intersection.disconnect();document.removeEventListener('visibilitychange',this.visibilityHandler);this.scene.traverse(o=>{o.geometry?.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});this.env.dispose();this.renderer.dispose();}
}
