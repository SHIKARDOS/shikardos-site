// Lightweight optical guides around existing parts. No approved part is rebuilt.
export function createAssemblyInspection(T,deck,engine,modules,paths,colors){
  const corners=new T.BufferGeometry();
  const segments=[];
  for(const sx of [-1,1])for(const sz of [-1,1]){
    segments.push(sx*.70,.13,sz*.42,sx*.70,.13,sz*.62,sx*.70,.13,sz*.62,sx*.49,.13,sz*.62);
  }
  corners.setAttribute('position',new T.Float32BufferAttribute(segments,3));
  const items=modules.map(m=>{
    const color=colors[m.id];
    const material=new T.LineBasicMaterial({color,transparent:true,opacity:0,depthWrite:false});
    const frame=new T.LineSegments(corners,material);m.g.add(frame);
    const socketFrame=new T.LineSegments(corners,material);socketFrame.position.set(m.x,-.23,m.z);deck.add(socketFrame);
    const route=paths.find(p=>p.id===m.id).path;
    const traceGeometry=new T.BufferGeometry().setFromPoints(route.getSpacedPoints(40).map(p=>p.add(new T.Vector3(0,.025,0))));
    const trace=new T.Line(traceGeometry,new T.LineBasicMaterial({color,transparent:true,opacity:0,depthWrite:false}));deck.add(trace);
    const guidesGeometry=new T.BufferGeometry();guidesGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(24),3));
    const guides=new T.LineSegments(guidesGeometry,new T.LineBasicMaterial({color,transparent:true,opacity:0,depthWrite:false}));guides.frustumCulled=false;deck.add(guides);
    return {m,frame,socketFrame,material,trace,guides,amount:0};
  });
  const core=new T.Mesh(new T.TorusGeometry(1.53,.009,6,96),new T.MeshBasicMaterial({color:0xddc493,transparent:true,opacity:0,depthWrite:false}));core.rotation.x=-Math.PI/2;core.position.y=.55;engine.add(core);let coreAmount=0;
  return {
    update(id,k){
      let moving=false;
      for(const item of items){
        const target=item.m.id===id?1:0;item.amount+=(target-item.amount)*k;moving||=Math.abs(target-item.amount)>.001;
        const a=item.amount;item.frame.visible=a>.002&&item.m.loaded>.012;item.socketFrame.visible=a>.002&&(item.m.loaded<.99||item.m.g.position.y>-.21);item.trace.visible=a>.002;item.guides.visible=a>.002&&item.m.loaded>.012;
        item.material.opacity=a*.90;item.trace.material.opacity=a*.85;item.guides.material.opacity=a*.34;
        const positions=item.guides.geometry.attributes.position.array;let n=0;
        for(const sx of [-1,1])for(const sz of [-1,1]){
          positions[n++]=item.m.x+sx*.58;positions[n++]=-.22;positions[n++]=item.m.z+sz*.53;
          positions[n++]=item.m.x+sx*.58;positions[n++]=item.m.g.position.y+.12;positions[n++]=item.m.z+sz*.53;
        }
        item.guides.geometry.attributes.position.needsUpdate=true;
      }
      const target=id===null?1:0;coreAmount+=(target-coreAmount)*k;moving||=Math.abs(target-coreAmount)>.001;core.visible=coreAmount>.002;core.material.opacity=coreAmount*.75;
      return moving;
    }
  };
}
