import {T,InstrumentRig} from './instrument-rig.js?v=20261029-r4';
import {EFFECTS} from './effect-model.js?v=20261030-tech1';
const COUNT=128,ROWS=22;
const xAt=f=>-4+Math.log(f/20)/Math.log(1000)*8;
export function createEffectScene(canvas,model,onGesture,onSpread){
 const profile=EFFECTS[model.kind],colour=new T.Color(profile.colour);
 const rig=new InstrumentRig(canvas,{halfWidth:4.7,halfHeight:3.5,look:[0,.7,0],playing:true,
  build(r){
   r.model=model;r.selected=0;r.groups=[];
   const frame=r.plate(9.4,5.6,.08,r.mat.graphite,r.body,[0,-.20,0]);frame.rotation.x=-Math.PI/2;
   const bed=r.plate(9.15,5.35,.025,r.mat.dark,r.body,[0,-.135,0]);bed.rotation.x=-Math.PI/2;
   for(let z=-2.3;z<=2.3;z+=.46)r.line([[-4.2,-.10,z],[4.2,-.10,z]],0x769ab5,.17);
   for(let x=-4;x<=4.01;x+=.5)r.line([[x,-.1,-2.3],[x,-.1,2.3]],0x769ab5,.14);
   for(const f of [20,100,1000,10000,20000])r.label(f>=1000?f/1000+' kHz':f+' Hz',[xAt(f),-.03,2.75],.68,'#b1cbd7');
   // A frequency-response landscape; the flowing ripples are explanatory motion.
   const geo=new T.PlaneGeometry(8,4.2,COUNT-1,ROWS-1);geo.rotateX(-Math.PI/2);
   const colors=new Float32Array(COUNT*ROWS*3);geo.setAttribute('color',new T.BufferAttribute(colors,3));
   r.surface=r.mesh(geo,new T.MeshPhysicalMaterial({vertexColors:true,metalness:.28,roughness:.24,transparent:true,opacity:.72,side:T.DoubleSide,clearcoat:.8,depthWrite:false}),r.body);
   r.threads=[];
   for(let z=0;z<ROWS;z++)r.threads.push(r.line(Array.from({length:COUNT},(_,i)=>new T.Vector3(-4+i/(COUNT-1)*8,0,-2.1+z/(ROWS-1)*4.2)),colour,.25+z/ROWS*.2));
   r.outline=r.line(Array.from({length:COUNT},()=>new T.Vector3()),colour,1);
   const shades=model.kind==='gravity'?[0xffa76b,0xf8d891,0x96c6d8,0x929ddd]:[0x90bac9,0xbed9ed,0x97e8fa];
   profile.sections.forEach((s,i)=>{
    const group=new T.Group();r.body.add(group);r.groups.push(group);
    const glass=new T.MeshPhysicalMaterial({color:shades[i],transparent:true,opacity:.10,metalness:.15,roughness:.22,side:T.DoubleSide,depthWrite:false});
    const sheet=r.mesh(new T.PlaneGeometry(8.2,1.05),glass,group,[0,.45,0]);sheet.rotation.x=-Math.PI/2;
    const curve=r.line(Array.from({length:COUNT},()=>new T.Vector3()),shades[i],.8,group);group.userData.curve=curve;
    group.userData.edge=r.line([[-4.1,.45,.53],[4.1,.45,.53]],shades[i],.5,group);
    r.label(`${i+1} / ${s.title}`,[-3.45,.45,.72],1.6,'#c8dce5',group);
    r.hit(new T.BoxGeometry(8.3,1.1,1.15),group,i,[0,.5,0]);
   });
   r.cursor=r.mesh(new T.SphereGeometry(.13,24,16),new T.MeshPhysicalMaterial({color:0xfff2d0,emissive:0x95784e,emissiveIntensity:.55,metalness:.42,roughness:.18}),r.body);
   r.cursorHalo=r.mesh(new T.TorusGeometry(.23,.014,8,48),new T.MeshBasicMaterial({color:0xffdda4}),r.body);r.cursorHalo.rotation.x=-Math.PI/2;
   r.hit(new T.SphereGeometry(.38,12,8),r.body,'probe');r.probeHit=r.hits.at(-1);
   r.probeLine=r.line([[0,.1,-2.2],[0,.1,2.3]],0xffe4b5,.8);
   r.label("FREQUENCY →",[0,-.15,3.25],1.55,'#91aebf');
  },
  pose(r){
   const m=r.model,spread=r.spread;if(r.colourModel!==m){r.colourModel=m;r.spectralColours=m.total.map((db,i)=>colour.clone().lerp(new T.Color(0x2e9ac9),i/COUNT*.45).lerp(new T.Color(0xf3eee0),Math.max(0,Math.min(.18,db/65))));}const positions=r.surface.geometry.attributes.position,colors=r.surface.geometry.attributes.color;
   for(let row=0;row<ROWS;row++)for(let i=0;i<COUNT;i++){
    const k=row*COUNT+i,db=m.total[i],wave=Math.sin(row*.55-r.time*2.3+i*.07)*(.015+m.amount*.08)*(.6+Math.min(4,10**(db/20)));
    const y=.30+db*.135+wave*(1-spread);positions.setY(k,y);
    const c=r.spectralColours[i];
    colors.setXYZ(k,c.r,c.g,c.b);r.threads[row].geometry.attributes.position.setY(i,y+.01);
   }
   positions.needsUpdate=true;colors.needsUpdate=true;r.surface.geometry.computeVertexNormals();r.surface.material.opacity=.72*(1-spread*.92);
   r.threads.forEach(line=>{line.geometry.attributes.position.needsUpdate=true;line.material.opacity=.28*(1-spread);});
   for(let i=0;i<COUNT;i++)r.outline.geometry.attributes.position.setXYZ(i,-4+i/(COUNT-1)*8,.30+m.total[i]*.135+spread*2.5,2.1);
   r.outline.geometry.attributes.position.needsUpdate=true;
   r.groups.forEach((g,index)=>{
    g.visible=spread>.005;g.position.set(0,spread*(index*.8+.25),-1.5+index*.95);
    g.userData.edge.material.opacity=index===r.selected?.9:.3;
    const p=g.userData.curve.geometry.attributes.position;
    for(let i=0;i<COUNT;i++)p.setXYZ(i,-4+i/(COUNT-1)*8,.46+m.sections[index][i]*.12,.1);
    p.needsUpdate=true;g.userData.curve.material.opacity=(index===r.selected?1:.45)*spread;
   });
   const x=xAt(m.probe),y=.30+m.db*.135+spread*2.5;
   r.cursor.position.set(x,y,2.1);r.cursorHalo.position.copy(r.cursor.position);r.cursorHalo.rotation.x=Math.PI/2+Math.sin(r.time*.6)*.12;r.probeHit.position.copy(r.cursor.position);
   const p=r.probeLine.geometry.attributes.position;p.setXYZ(0,x,.12,-2.25);p.setXYZ(1,x,y,2.1);p.needsUpdate=true;
   canvas.dataset.effectAmountState=m.amount.toFixed(3);canvas.dataset.effectProbeState=m.probe.toFixed(1);canvas.dataset.effectDb=m.db.toFixed(4);
   return false;
  },
  onPick(id){if(Number.isInteger(id)){rig.selected=id;rig.invalidate();canvas.dispatchEvent(new CustomEvent('effect-section',{detail:id}));}},
  onDrag(id,e){if(id!=='probe')return false;const b=canvas.getBoundingClientRect();onGesture({amount:Math.max(0,Math.min(1,rig.model.amount-(e.clientY-rig.drag.y)/b.height*2)),probe:Math.max(20,Math.min(20000,rig.model.probe*Math.exp((e.clientX-rig.drag.x)/b.width*Math.log(1000))))});return true;},
  onSpread,
  focus:r=>r.cursor
 });
 rig.positionCamera=function(k){const distance=Math.max(3.2,5.0/this.camera.aspect)/Math.tan(38*Math.PI/360),zoom=1+this.inspection*.32;this.camera.position.set(0, .7+distance*.43/zoom,distance*.86/zoom);this.camera.lookAt(0,.7+this.spread*.55,0);this.camera.updateMatrixWorld();return false;};
 rig.setModel=m=>{rig.model=m;rig.invalidate();};rig.select=i=>{rig.selected=i;rig.invalidate();};return rig;
}
