// This surface is a map of the calculated signed controls, never an audio
// spectrum. Shape, ribbon width and light all come from the existing model.
export function createOrbitalResponse(T,scene,body,materials){
  const group=new T.Group();scene.add(group);
  const plate=new T.Group();body.add(plate);
  const mesh=(geo,mat,parent=group)=>{const m=new T.Mesh(geo,mat);parent.add(m);return m;};
  const ring=(r,z,mat,t=.012,parent=plate)=>{const m=mesh(new T.TorusGeometry(r,t,8,128),mat,parent);m.position.z=z;return m;};
  const metal=new T.MeshStandardMaterial({color:0x8199a5,metalness:.94,roughness:.3});
  const dark=new T.MeshStandardMaterial({color:0x101e2c,metalness:.85,roughness:.32});
  ring(2.84,-.45,metal,.018);ring(2.81,-.23,metal,.012);ring(2.55,-.6,metal,.014);
  const ribs=new T.InstancedMesh(new T.BoxGeometry(.12,.035,.26),dark,64),dummy=new T.Object3D();
  for(let i=0;i<64;i++){const a=i*Math.PI/32;dummy.position.set(Math.cos(a)*2.77,Math.sin(a)*2.77,-.47);dummy.rotation.z=a;dummy.updateMatrix();ribs.setMatrixAt(i,dummy.matrix);}plate.add(ribs);
  const traces=[];
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24,points=[1.12,1.32,1.47,2.12].map((r,j)=>new T.Vector3(Math.cos(a+(j===2?.035:0))*r,Math.sin(a+(j===2?.035:0))*r,.083));
    const l=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x6c8996,transparent:true,opacity:i%3===0?.34:.13}));plate.add(l);traces.push(l);
  }
  const bearing=mesh(new T.CylinderGeometry(.235,.235,.025,48),metal,plate);bearing.rotation.x=Math.PI/2;bearing.position.z=.13;
  ring(.19,.15,dark,.012);ring(.11,.151,metal,.007);
  const auraCanvas=document.createElement('canvas');auraCanvas.width=auraCanvas.height=128;
  const ctx=auraCanvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(255,255,255,.65)');gradient.addColorStop(.18,'rgba(255,255,255,.28)');gradient.addColorStop(.55,'rgba(255,255,255,.06)');gradient.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const auraTexture=new T.CanvasTexture(auraCanvas);
  const aura=(color,size,parent=group)=>{const s=new T.Sprite(new T.SpriteMaterial({map:auraTexture,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.5}));s.scale.set(size,size,1);parent.add(s);return s;};
  const hub=aura('#b9dfe9',.8);
  const rings=[ring(.19,.63,metal,.008,group),ring(.235,.61,metal,.005,group)];
  const A=128,R=12,positions=new Float32Array((A+1)*(R+1)*3),colors=new Float32Array(positions.length),indices=[];
  for(let a=0;a<A;a++)for(let r=0;r<R;r++){const n=a*(R+1)+r;indices.push(n,n+R+1,n+1,n+1,n+R+1,n+R+2);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.setIndex(indices);
  const field=mesh(geo,new T.MeshPhysicalMaterial({vertexColors:true,transparent:true,opacity:.52,metalness:.48,roughness:.23,clearcoat:1,side:T.DoubleSide,depthWrite:false,emissive:0xffffff,emissiveIntensity:.04}));
  field.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 responseSurface;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nresponseSurface=position;');
    shader.fragmentShader='varying vec3 responseSurface;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat rings=.5+.5*cos(length(responseSurface.xy)*68.0);\nfloat ribs=pow(abs(sin(atan(responseSurface.y,responseSurface.x)*24.0)),30.0);\ndiffuseColor.a*=.09+.8*smoothstep(.82,.98,rings)+.12*ribs;');
  };
  let poleGroup=new T.Group();group.add(poleGroup);
  let poles=[],channels=[],display=[],model=null,until=0,last=0,dirty=true,previousSpread=-1;
  const tau=Math.PI*2;
  function clear(){poleGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});group.remove(poleGroup);poleGroup=new T.Group();group.add(poleGroup);}
  function configure(next){
    clear();poles=next;display=next.map(()=>0);channels=[];
    for(const p of next){
      const segments=40,pos=new Float32Array((segments+1)*6),ix=[];
      for(let j=0;j<segments;j++){const k=j*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));g.setIndex(ix);
      const material=new T.MeshBasicMaterial({color:p.color,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false});
      const ribbon=mesh(g,material,poleGroup);
      const edgePos=new Float32Array(segments*12),edgeGeo=new T.BufferGeometry();edgeGeo.setAttribute('position',new T.BufferAttribute(edgePos,3).setUsage(T.DynamicDrawUsage));
      const edge=new T.LineSegments(edgeGeo,new T.LineBasicMaterial({color:p.color,transparent:true,opacity:.85}));poleGroup.add(edge);
      const trackPositions=new Float32Array(49*3);
      for(let j=0;j<49;j++){const a=(p.angle-24+j)*Math.PI/180;trackPositions[j*3]=Math.cos(a)*2.48;trackPositions[j*3+1]=Math.sin(a)*2.48;trackPositions[j*3+2]=.58;}
      const track=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(trackPositions,3)),new T.LineBasicMaterial({color:0x647983,transparent:true,opacity:.38}));poleGroup.add(track);
      const gauge=track.clone();gauge.geometry=track.geometry.clone();gauge.material=new T.LineBasicMaterial({color:p.color,transparent:true,opacity:.95});poleGroup.add(gauge);
      const packets=Array.from({length:3},()=>mesh(new T.SphereGeometry(.022,8,6),new T.MeshBasicMaterial({color:p.color,transparent:true,opacity:0,depthWrite:false}),poleGroup));
      channels.push({ribbon,edge,pos,edgePos,gauge,track,halo:aura(p.color,.6,poleGroup),packets,segments,color:new T.Color(p.color)});
    }
    dirty=true;
  }
  function setModel(next,nextPoles){
    if(nextPoles.length!==poles.length||nextPoles.some((p,i)=>p.id!==poles[i]?.id))configure(nextPoles);
    const changed=!model||next.x!==model.x||next.y!==model.y||next.steps.some((v,i)=>v!==model.steps[i])||nextPoles.some((p,i)=>p.angle!==poles[i].angle);
    poles=nextPoles.map(p=>({...p}));model=next;
    if(changed){until=performance.now()+950;dirty=true;}
  }
  function sample(angle){
    // Circular smooth interpolation is for the drawing only. Signed numbers in
    // the readout are always the unmodified calculate() results.
    let weight=0,value=0,red=0,green=0,blue=0;
    for(let i=0;i<poles.length;i++){
      const w=Math.exp((Math.cos(angle-poles[i].angle*Math.PI/180)-1)*7),c=channels[i].color;
      weight+=w;value+=w*display[i];red+=w*c.r;green+=w*c.g;blue+=w*c.b;
    }
    return {value:value/weight,color:[red/weight,green/weight,blue/weight]};
  }
  function path(t,p,value,spread){
    const a=p.angle*Math.PI/180,px=model.x*2.08,py=model.y*2.08;
    const ex=Math.cos(a)*2.25,ey=Math.sin(a)*2.25,bend=.16*Math.sin(a+model.phi*Math.PI/180);
    return [px+(ex-px)*t+Math.sin(Math.PI*t)*Math.cos(a+Math.PI/2)*bend,py+(ey-py)*t+Math.sin(Math.PI*t)*Math.sin(a+Math.PI/2)*bend,.64+spread*1.3+(.59+spread*.85-(.64+spread*1.3))*t+Math.sin(Math.PI*t)*(.18+Math.abs(value)/6*.48)];
  }
  function render(spread,selected,reduced=false){
    if(!model)return false;
    const now=performance.now(),dt=Math.min(.06,(now-last)/1000||1/30);last=now;
    let moving=false;
    for(let i=0;i<display.length;i++){const delta=model.steps[i]-display[i];display[i]=Math.abs(delta)<.001||reduced?model.steps[i]:display[i]+delta*(1-Math.exp(-dt*18));moving ||= Math.abs(delta)>.001;}
    const active=!reduced&&now<until&&model.r>.03;
    if(dirty||moving||Math.abs(spread-previousSpread)>.0001){
      let n=0;
      for(let a=0;a<=A;a++){
        const angle=a/A*tau,s=sample(angle),force=Math.max(-1,Math.min(1,s.value/6));
        for(let r=0;r<=R;r++){
          const radius=.24+(2.12-.24)*r/R,edge=Math.sin(r/R*Math.PI/2),corrugation=Math.sin(r/R*Math.PI*5)*.006*Math.abs(force);
          positions[n]=Math.cos(angle)*radius;positions[n+1]=Math.sin(angle)*radius;positions[n+2]=.28+spread*.74+force*(force>=0?.64:.16)*edge+corrugation;
          const brightness=.035+Math.pow(Math.abs(force),.55)*.85;
          for(let k=0;k<3;k++)colors[n+k]=s.color[k]*brightness;
          n+=3;
        }
      }
      geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
      for(let i=0;i<channels.length;i++){
        const c=channels[i],value=display[i],strength=Math.min(1,Math.abs(value)/6),p=poles[i],width=.028+.17*Math.sqrt(strength);
        for(let j=0;j<=c.segments;j++){
          const t=j/c.segments,q=path(t,p,value,spread),next=path(Math.min(1,t+.01),p,value,spread),prev=path(Math.max(0,t-.01),p,value,spread),dx=next[0]-prev[0],dy=next[1]-prev[1],len=Math.hypot(dx,dy)||1,w=width*(.35+.65*Math.sin(Math.PI*t));
          c.pos.set([q[0]-dy/len*w,q[1]+dx/len*w,q[2],q[0]+dy/len*w,q[1]-dx/len*w,q[2]],j*6);
        }
        for(let j=0;j<c.segments;j++){
          const off=j*12;
          for(let side=0;side<2;side++)for(let k=0;k<3;k++){c.edgePos[off+side*6+k]=c.pos[j*6+side*3+k];c.edgePos[off+side*6+3+k]=c.pos[(j+(value<0&&j%3===0?0:1))*6+side*3+k];}
        }
        c.ribbon.geometry.attributes.position.needsUpdate=true;c.ribbon.geometry.computeBoundingSphere();c.edge.geometry.attributes.position.needsUpdate=true;c.edge.geometry.computeBoundingSphere();
        c.ribbon.material.opacity=value<0?.025:.25+strength*.60;c.edge.material.opacity=.15+strength*.65;
        const start=value<0?24-Math.round(strength*24):24,count=Math.round(strength*24)+1;
        const angle=p.angle*Math.PI/180;
        for(let j=0;j<49;j++){const a=angle+(j-24)*Math.PI/180;const x=Math.cos(a)*2.48,y=Math.sin(a)*2.48;for(const line of [c.track,c.gauge]){const attr=line.geometry.attributes.position;attr.setXYZ(j,x,y,.58+spread*.85);attr.needsUpdate=true;}}
        c.gauge.geometry.setDrawRange(start,count);c.gauge.geometry.computeBoundingSphere();c.track.geometry.computeBoundingSphere();
        c.halo.position.set(Math.cos(angle)*2.25,Math.sin(angle)*2.25,.61+spread*.85);c.halo.material.opacity=.13+strength*.55;
      }
      previousSpread=spread;dirty=false;
    }
    channels.forEach((c,i)=>{
      const strength=Math.min(1,Math.abs(display[i])/6);
      c.edge.material.opacity=(.15+strength*.65)*(selected===i?1:.7);
      c.packets.forEach((packet,j)=>{packet.visible=active&&strength>.025;if(!packet.visible)return;const t=(now/1050+j/3)%1;packet.position.set(...path(t,poles[i],display[i],spread));packet.material.opacity=Math.sin(t*Math.PI)*(.3+strength*.7);});
    });
    hub.position.set(model.x*2.08,model.y*2.08,.65+spread*1.3);hub.material.opacity=active?.65:.35;
    for(const ring of rings)ring.position.set(model.x*2.08,model.y*2.08,.62+spread*1.3);
    return moving||active;
  }
  return {setModel,render,dispose(){auraTexture.dispose();}};
}
