import {T,InstrumentRig,phase} from './instrument-rig.js?v=20261029-r4';
const COLORS={waiting:0x698999,responded:0x6ad7d1,quality:0x75d69c,gaps:0xe8b375,silent:0xd38d95};
export function createRadarScene(canvas,{onSelect,onSpread,onInspect}={}){
  const r=new InstrumentRig(canvas,{halfWidth:3.6,halfHeight:4.4,zoom:1.05,spread:0,
    onPick:id=>onSelect?.(id),onSpread,onInspect,focus:r=>r.nodes?.find(n=>n.id===r.selected)?.core,
    build(r){
      r.selected='A';r.data=null;r.beamAngle=0;r.pace=0;
      r.earLayer=new T.Group();r.glassLayer=new T.Group();r.pointLayer=new T.Group();r.measureLayer=new T.Group();r.body.add(r.earLayer,r.glassLayer,r.pointLayer,r.measureLayer);
      r.mesh(new T.SphereGeometry(2.02,64,40),new T.MeshStandardMaterial({color:0x0b2532,metalness:.55,roughness:.4,envMapIntensity:.6}));
      for(let j=0;j<9;j++){
        const a=j*Math.PI/9;const pts=Array.from({length:97},(_,i)=>{const t=i/96*Math.PI*2;return new T.Vector3(Math.sin(t)*Math.cos(a)*2.055,Math.cos(t)*2.055,Math.sin(t)*Math.sin(a)*2.055);});r.line(pts,0x6a9fac,.28);
      }
      for(let j=-3;j<=3;j++){const y=j*.48,rr=Math.sqrt(2.055**2-y*y);r.line(Array.from({length:97},(_,i)=>[Math.cos(i/96*Math.PI*2)*rr,y,Math.sin(i/96*Math.PI*2)*rr]),0x88b9bf,.24);}
      const torus=(radius,tube,mat,parent=r.body,arc=Math.PI*2)=>r.mesh(new T.TorusGeometry(radius,tube,10,128,arc),mat,parent);
      torus(2.31,.035,r.mat.gold);torus(2.39,.025,r.mat.steel).position.z=-.18;
      const ticks=new T.InstancedMesh(new T.BoxGeometry(.018,.08,.02),r.mat.gold,120),o=new T.Object3D();
      for(let i=0;i<120;i++){const a=i/120*Math.PI*2;o.position.set(Math.cos(a)*2.35,Math.sin(a)*2.35,.03);o.rotation.z=a-Math.PI/2;o.scale.set(1,i%10===0?1.8:1,1);o.updateMatrix();ticks.setMatrixAt(i,o.matrix);}r.body.add(ticks);
      torus(2.64,.16,r.mat.graphite,r.earLayer,Math.PI);torus(2.64,.035,r.mat.gold,r.earLayer,Math.PI).position.z=.17;torus(2.48,.095,r.mat.rubber,r.earLayer,Math.PI);
      r.earpads=[];for(const side of [-1,1]){const g=new T.Group();g.position.set(side*2.58,-.17,.1);r.earLayer.add(g);r.plate(.63,1.55,.38,r.mat.graphite,g);r.plate(.56,1.44,.04,r.mat.steel,g,[0,0,.22]);r.plate(.48,1.31,.13,r.mat.rubber,g,[0,0,.29]);r.line([[0,-.5,.37],[0,.5,.37]],0x8dd8dc,.8,g);r.earpads.push({g,side});}
      r.mesh(new T.CircleGeometry(2.12,96),r.mat.glass,r.glassLayer,[0,0,2.12]);
      torus(2.13,.018,r.mat.steel,r.glassLayer).position.z=2.13;
      r.beam=r.mesh(new T.CircleGeometry(2.08,40,0,Math.PI/5),new T.MeshBasicMaterial({color:0x81e9ca,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),r.glassLayer,[0,0,2.14]);
      r.nodes=[];
      for(const [i,id,x,y] of [[0,'A',292,242],[1,'B',454,218],[2,'C',512,330],[3,'D',410,450],[4,'E',276,422],[5,'F',237,320]]){
        const px=(x-380)/187*1.94,py=(320-y)/187*1.94,z=Math.sqrt(Math.max(.12,2.14**2-px*px-py*py));const g=new T.Group();g.position.set(px,py,z);r.pointLayer.add(g);
        const core=r.mesh(new T.SphereGeometry(.072,20,12),new T.MeshStandardMaterial({color:COLORS.waiting,emissive:COLORS.waiting,emissiveIntensity:.6,roughness:.2,metalness:.35}),g);
        const ring=torus(.12,.016,r.mat.gold.clone(),g);ring.position.z=.03;
        r.label(id,[.23,.05,.04],.30,'#d6e6e9',g);r.hit(new T.SphereGeometry(.19,12,8),g,id);
        r.nodes.push({id,g,core,ring,i});
      }
      r.reserve=r.mesh(new T.BoxGeometry(1,.18,.035),new T.MeshBasicMaterial({color:0x78d4c0}),r.measureLayer);
      r.plate(3.65,.48,.08,r.mat.graphite,r.measureLayer,[0,0,-.08]);
      r.gap=r.mesh(new T.BoxGeometry(.025,.34,.06),new T.MeshBasicMaterial({color:0xe7b97f}),r.measureLayer);
      r.label('ЗАПАС  /  ПАУЗА',[0,-.45,.04],2.7,'#a8c4cf',r.measureLayer);
      r.tether=r.line([[0,0,0],[0,0,0]],0xddc493,.7);
      r.tags=[r.label('01  ВАШ СПИСОК',[-1.95,-2.8,0],2.2),r.label('02  ОТКЛИК',[1.75,2.2,2.15],1.7),r.label('03  ЗАПАС',[1.8,-2.9,1.5],1.7)];
    },
    pose(r){
      const s=r.spread;r.glassLayer.position.z=phase(s,0,.65)*.65;r.pointLayer.position.z=phase(s,.16,.88)*1.05;
      r.earpads.forEach(({g,side})=>g.position.x=side*(2.58+phase(s,.4,1)*.35));
      r.measureLayer.position.set(0,-1.55-phase(s,.28,1)*1.2,2.15+phase(s,.28,1)*.45);
      r.beam.rotation.z=(-r.beamAngle+90)*Math.PI/180;r.beam.material.opacity=r.pace>0?.13:0;
      const active=r.nodes.find(n=>n.id===r.selected);r.nodes.forEach(n=>n.ring.scale.setScalar(n.id===r.selected?1.35:1));
      const row=r.data?.rows.find(row=>row.record.id===r.selected),reserve=row?.soundKnown?(2000+row.record.burstMs)/6000:0,gap=row?.qualityKnown?row.record.maxGapMs/6000:0;
      r.reserve.scale.x=Math.max(.001,reserve*3.2);r.reserve.position.set(-1.6+reserve*1.6,0,0);r.gap.position.set(-1.6+Math.min(1,gap)*3.2,0,.04);r.gap.visible=Boolean(row?.qualityKnown);
      r.measureLayer.visible=Boolean(row?.soundKnown)||s>.1;
      if(active){r.pointLayer.updateMatrixWorld(true);const p=active.g.position.clone().add(r.pointLayer.position),q=r.measureLayer.position.clone();r.tether.geometry.setFromPoints([p,q]);r.tether.visible=Boolean(row?.soundKnown);}
      r.tags.forEach(t=>{t.visible=s>.3&&r.inspection<.3;t.material.opacity=Math.max(0,(s-.3)/.7);});
      return false;
    }
  });
  r.update=(data,selected)=>{const key=selected+data.rows.map(row=>[row.answered,row.soundKnown,row.qualityKnown,row.gap,row.record.burstMs,row.record.maxGapMs].join(',')).join(';');r.data=data;r.selected=selected;if(key===r.lastKey)return;r.lastKey=key;r.nodes.forEach(n=>{const row=data.rows.find(row=>row.record.id===n.id),state=!row.answered?'waiting':!row.record.responded?'silent':row.qualityKnown?(row.gap?'gaps':'quality'):'responded';n.core.material.color.setHex(COLORS[state]);n.core.material.emissive.setHex(COLORS[state]);});r.invalidate();};
  r.motion=(angle,pace)=>{if(r.beamAngle===angle&&r.pace===pace)return;r.beamAngle=angle;r.pace=pace;r.invalidate();};
  return r;
}
