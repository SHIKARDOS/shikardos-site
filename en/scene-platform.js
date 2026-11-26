// Original surface geometry and materials. Module geometry stays in scene-build.js.
export function createPlatform(T,deck){
 const metal=new T.MeshStandardMaterial({color:0x718393,metalness:1,roughness:.24,envMapIntensity:.8});
 const ceramic=new T.MeshPhysicalMaterial({color:0x141922,metalness:.64,roughness:.31,clearcoat:.65,clearcoatRoughness:.26,envMapIntensity:.8});
 const carbon=new T.MeshPhysicalMaterial({color:0x3a4049,map:weave(),metalness:.56,roughness:.39,clearcoat:.38,clearcoatRoughness:.24,envMapIntensity:.65});
 const cut=new T.MeshStandardMaterial({color:0x080e16,metalness:.7,roughness:.35});
 const titanium=new T.MeshStandardMaterial({color:0x586c80,metalness:1,roughness:.29});
 const warm=new T.MeshStandardMaterial({color:0xa58d5f,metalness:1,roughness:.31});
 const boundary=[[-3.18,-3.19],[3.18,-3.19],[3.79,-2.58],[3.79,2.58],[3.18,3.19],[-3.18,3.19],[-3.79,2.58],[-3.79,-2.58]];
 function weave(){
  const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
  ctx.fillStyle='#373b43';ctx.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=16)for(let x=0;x<256;x+=16){
   const vertical=((x+y)/16)%2===0;
   const g=ctx.createLinearGradient(x,y,vertical?x+16:x,vertical?y:y+16);
   g.addColorStop(0,'#141922');g.addColorStop(.35,'#505660');g.addColorStop(.6,'#3b414a');g.addColorStop(1,'#1e242d');
   ctx.fillStyle=g;ctx.fillRect(x+1,y+1,14,14);
   ctx.strokeStyle='#68707a26';ctx.lineWidth=.6;
   for(let j=3;j<15;j+=3){ctx.beginPath();ctx.moveTo(x+(vertical?j:1),y+(vertical?1:j));ctx.lineTo(x+(vertical?j:15),y+(vertical?15:j));ctx.stroke();}
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(1.5,1.5);return tex;
 }
 function solid(points,height,y,material,hole=0,bevel=.012){
  const s=new T.Shape();points.forEach(([x,z],i)=>s[i?'lineTo':'moveTo'](x,z));s.closePath();
  if(hole){const h=new T.Path();h.absarc(0,0,hole,0,Math.PI*2,true);s.holes.push(h);}
  const geo=new T.ExtrudeGeometry(s,{depth:height,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:64});geo.rotateX(-Math.PI/2);
  const m=new T.Mesh(geo,material);m.position.y=y;m.castShadow=true;m.receiveShadow=true;deck.add(m);return m;
 }
 solid(boundary.map(([x,z])=>[x*1.006,z*1.006]),.024,-.457,metal,1.706,.012);
 solid(boundary,.040,-.43,ceramic,1.72,.018);
 // Seven shallow milled sectors share the same central aperture.
 for(let i=0;i<7;i++){
  const a=-Math.PI/2+i*Math.PI*2/7,half=.395,points=[];
  for(let j=0;j<=8;j++){const t=a-half+j*half/4;points.push([Math.sin(t)*3.34,Math.cos(t)*3.34*.86]);}
  for(let j=8;j>=0;j--){const t=a-half+j*half/4;points.push([Math.sin(t)*1.84,Math.cos(t)*1.84*.86]);}
  solid(points,.008,-.377,carbon,0,.005);
 }
 const aperture=new T.Mesh(new T.TorusGeometry(1.745,.018,8,96),metal);aperture.rotation.x=-Math.PI/2;aperture.position.y=-.367;deck.add(aperture);
 const innerLip=new T.Mesh(new T.TorusGeometry(1.78,.005,6,96),warm);innerLip.rotation.x=-Math.PI/2;innerLip.position.y=-.358;deck.add(innerLip);
 function segments(paths,color,opacity=1){
  const vertices=[];for(const path of paths)for(let i=1;i<path.length;i++)vertices.push(...path[i-1],...path[i]);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  const l=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));deck.add(l);
 }
 const outline=boundary.map(([x,z])=>[x,-.365,-z]);outline.push(outline[0]);segments([outline],0x8495a5,.85);
 const border=boundary.map(([x,z])=>[x*.969,-.352,-z*.966]);border.push(border[0]);segments([border],0x567487,.65);
 // Routed tracks have straight runs and clipped corners, like a precision board.
 const traces=[],vias=[];
 for(const side of [-1,1]){
  for(let n=0;n<7;n++){
   const z=-2.55+n*.095,x=side*(3.34-n*.04);
   const path=[[side*1.05,-.349,z],[side*2.92,-.349,z],[x,-.349,z+.34],[x,-.349,-.75+n*.14],[x-side*.22,-.349,-.53+n*.14]];
   traces.push(path);vias.push(path[0],path.at(-1));
   const lower=path.map(([px,y,pz])=>[px,y,-pz]);traces.push(lower);vias.push(lower[0],lower.at(-1));
  }
  for(let n=0;n<5;n++){
   const x=side*(2.96-n*.08),z=1.88+n*.105;
   const path=[[x,-.347,z],[x,-.347,2.56],[x-side*.24,-.347,2.80],[side*.94,-.347,2.80+n*.045]];
   traces.push(path);vias.push(path[0],path.at(-1));
  }
 }
 segments(traces,0x6d7d8d,.66);
 // A restrained warm inlay and two cool edge markers break up the graphite.
 segments([[[ -2.8,-.346,2.99],[-1.08,-.346,2.99]],[[1.08,-.346,2.99],[2.8,-.346,2.99]]],0xb89e6a,.9);
 segments([[[ -3.60,-.34,-1.20],[-3.60,-.34,-.45]],[[3.60,-.34,.45],[3.60,-.34,1.20]]],0x6aa4b8,.8);
 const viaMesh=new T.InstancedMesh(new T.CylinderGeometry(.021,.021,.008,10),warm,vias.length);const temp=new T.Object3D();
 vias.forEach((p,i)=>{temp.position.set(p[0],p[1]+.003,p[2]);temp.updateMatrix();viaMesh.setMatrixAt(i,temp.matrix);});deck.add(viaMesh);
 const fins=new T.InstancedMesh(new T.BoxGeometry(.027,.026,.32),titanium,48);let k=0;
 for(const side of [-1,1])for(const end of [-1,1])for(let n=0;n<12;n++){
  temp.position.set(side*(3.36+n*.020),-.341,end*(1.67+n*.012));temp.rotation.y=side*end*.55;temp.updateMatrix();fins.setMatrixAt(k++,temp.matrix);
 }deck.add(fins);
 const screws=[];
 for(const x of [-3.30,3.30])for(const z of [-2.72,2.72])screws.push([x,-.345,z]);
 const fasteners=new T.InstancedMesh(new T.CylinderGeometry(.052,.052,.025,6),metal,4);
 screws.forEach((p,i)=>{temp.position.set(...p);temp.rotation.set(0,Math.PI/6,0);temp.updateMatrix();fasteners.setMatrixAt(i,temp.matrix);});deck.add(fasteners);
 segments(screws.map(([x,y,z])=>[[x-.022,y+.014,z],[x+.022,y+.014,z]]),0x111c27);
 // Three small inlaid ribs give the edge depth without changing the modules.
 const ribs=new T.InstancedMesh(new T.BoxGeometry(.60,.018,.038),cut,6);k=0;
 for(const side of [-1,1])for(let n=0;n<3;n++){temp.position.set(side*(2.44+n*.055),-.326,side*2.64+n*.065);temp.rotation.set(0,-side*.70,0);temp.updateMatrix();ribs.setMatrixAt(k++,temp.matrix);}deck.add(ribs);
}
