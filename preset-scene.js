import {T,InstrumentRig,phase,clamp} from './instrument-rig.js?v=20261029-r4';
import {curveAt} from './preset-layers-model.js?v=20261029-r4';
const colors=[0x73d0d8,0xb58ee6,0xddc493],names=['01  БАЗОВАЯ ПОПРАВКА','02  ХАРАКТЕР','03  ИТОГ'];
export function createPresetScene(canvas,{onProbe,onSelect,onSpread,onInspect}={}){
  let r;
  function probeFromEvent(id,e){if(!String(id).startsWith('curve:'))return false;r.pick(e);const i=Number(id.split(':')[1]),group=r.layers[i],normal=new T.Vector3(0,0,1).applyQuaternion(group.getWorldQuaternion(new T.Quaternion())),plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,group.getWorldPosition(new T.Vector3())),point=new T.Vector3();if(r.raycaster.ray.intersectPlane(plane,point)){group.worldToLocal(point);onSelect?.(i);onProbe?.(clamp((point.x+3.5)/7));}return true;}
  r=new InstrumentRig(canvas,{halfWidth:4.5,halfHeight:3.65,zoom:.7,spread:.85,onSpread,onInspect,onPick:probeFromEvent,onDrag:probeFromEvent,focus:r=>r.layers[r.selected],
    build(r){
      r.selected=2;r.probe=.5;r.withPreamp=false;r.data=null;r.layers=[];r.curves=[];r.labels=[];r.probes=[];r.curveTargets=[];
      for(let i=0;i<3;i++){
        const g=new T.Group();r.body.add(g);r.layers.push(g);
        const glass=new T.MeshPhysicalMaterial({color:0x102936,metalness:.1,roughness:.42,transparent:true,opacity:.30,depthWrite:false,side:T.DoubleSide});
        r.plate(7.6,2.9,.045,glass,g,[0,0,-.10],.15);
        r.line([[-3.75,-1.4,0],[3.75,-1.4,0],[3.75,1.4,0],[-3.75,1.4,0],[-3.75,-1.4,0]],colors[i],.45,g);
        for(const f of [20,100,1000,10000,20000]){const x=-3.5+Math.log(f/20)/Math.log(1000)*7;r.line([[x,-1.12,0],[x,1.12,0]],0x7596a5,.14,g);if(i===2)r.label(f<1000?String(f):f/1000+'k',[x,-1.27,.03],.55,'#8daab9',g);}
        r.line([[-3.5,0,.01],[3.5,0,.01]],0x93acb9,.28,g);
        const label=r.label(names[i],[-1.45,1.22,.03],4.2,'#'+colors[i].toString(16),g);label.userData.baseScale=label.scale.clone();r.labels.push(label);
        const line=r.mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:colors[i],transparent:true,opacity:1}),g);r.curves.push(line);
        const pole=r.line([[0,-1.06,.07],[0,1.06,.07]],colors[i],.8,g),dot=r.mesh(new T.SphereGeometry(.06,16,10),new T.MeshBasicMaterial({color:colors[i]}),g,[0,0,.08]);r.probes.push({pole,dot});
        r.hit(new T.PlaneGeometry(7.4,2.8),g,'curve:'+i,[0,0,.04]);
      }
      r.connector=r.line([[0,-3,0],[0,3,1]],0xcbd8d5,.55);r.line([[-3.8,-2.95,-.8],[3.8,-2.95,-.8]],0x597887,.3);
    },
    pose(r,dt){
      let morphing=false;const speed=r.reduced?1:1-Math.exp(-dt*9);r.curves.forEach((m,i)=>{const a=m.geometry.attributes.position,t=r.curveTargets[i];if(!a||!t)return;for(let j=1;j<a.array.length;j+=3){const d=t[j]-a.array[j];if(Math.abs(d)>.0001){a.array[j]+=d*speed;morphing=true;}}a.needsUpdate=true;});
      r.halfWidth=r.mobile?4.1:4.5;r.halfHeight=r.mobile?6.5:3.65;const opening=phase(r.spread,0,1);r.layers.forEach((g,i)=>{g.position.set((i-1)*opening*.17,(1-i)*opening*(r.mobile?4.5:1.67),(i-1)*opening*(r.mobile?.25:.75));g.rotation.x=-opening*.12;const active=i===r.selected;r.curves[i].material.opacity=active?1:.55;r.labels[i].material.opacity=active?1:.65;r.labels[i].scale.copy(r.labels[i].userData.baseScale).multiplyScalar(r.mobile?1.35:1);const p=r.probes[i];p.pole.position.x=-3.5+r.probe*7;p.dot.position.set(-3.5+r.probe*7,(r.values?.[i]?curveAt(r.values[i],r.probe):0)*r.yScale,.08);});
      const p1=new T.Vector3(-3.5+r.probe*7,0,.07),p2=p1.clone();r.layers[0].localToWorld(p1);r.layers[2].localToWorld(p2);r.body.worldToLocal(p1);r.body.worldToLocal(p2);r.connector.geometry.setFromPoints([p1,p2]);r.connector.geometry.computeBoundingSphere();
      return morphing;
    }
  });
  r.update=(data,withPreamp=false)=>{
    r.data=data;r.withPreamp=withPreamp;r.values=[data.base,data.total.map((v,i)=>v-data.base[i]),data.total.map(v=>v+(withPreamp?data.preamp:0))];const extent=Math.max(8,...r.values.flat().map(Math.abs));r.yScale=1.0/extent;
    r.values.forEach((values,i)=>{const points=values.map((y,j)=>new T.Vector3(-3.5+j/(values.length-1)*7,y*r.yScale,.06));const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(80,values.length),.026,5,false);const old=r.curves[i].geometry.attributes.position;r.curveTargets[i]=new Float32Array(g.attributes.position.array);if(old?.count===g.attributes.position.count)for(let j=1;j<old.array.length;j+=3)g.attributes.position.array[j]=old.array[j];r.curves[i].geometry.dispose();r.curves[i].geometry=g;});r.invalidate();
  };
  r.select=i=>{r.selected=i;r.invalidate();};r.setProbe=t=>{r.probe=t;r.invalidate();};
  return r;
}
