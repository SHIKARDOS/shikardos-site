// The approved portrait is loaded unchanged, only after the visitor asks.
export function createLiraPortal(T,parent,{invalidate,onError,anchor=[-5.10,0,.70],video=null}){
 const group=new T.Group();parent.add(group);group.visible=false;
 const portraitRoot=new T.Group();group.add(portraitRoot);
 let texture=null,loading=false,shown=false,photoMix=0,destroyed=false;
 const filmTexture=video?new T.VideoTexture(video):null;if(filmTexture){filmTexture.colorSpace=T.SRGBColorSpace;filmTexture.minFilter=T.LinearFilter;filmTexture.generateMipmaps=false;}
 const uniforms={videoFrame:{value:0},image:{value:null},reveal:{value:0},ready:{value:0},opacity:{value:0}};
 const face=new T.Mesh(new T.PlaneGeometry(1.66,2.95),new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms,
  vertexShader:'varying vec2 uvImage; void main(){ uvImage=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:`varying vec2 uvImage; uniform sampler2D image; uniform float reveal; uniform float ready; uniform float opacity; uniform float videoFrame;
   void main(){vec2 p=(uvImage-.5)*vec2(1.66,2.95);vec2 q=abs(p)-vec2(.76,1.405);float edge=length(max(q,0.0))+min(max(q.x,q.y),0.0)-.07;
    float mask=1.0-smoothstep(-.008,.008,edge);
    vec4 pixel=texture2D(image,uvImage);if(videoFrame>.5)pixel=sRGBTransferEOTF(pixel);
    gl_FragColor=vec4(pixel.rgb,pixel.a*mask*ready*opacity);
    if(videoFrame<.5){
    #include <tonemapping_fragment>
    }
    #include <colorspace_fragment>
   }`
 }));portraitRoot.add(face);
 const rim=new T.MeshStandardMaterial({color:0x9fb7c9,metalness:1,roughness:.25,transparent:true,opacity:0});
 const light=new T.MeshBasicMaterial({color:0x8bc8ef,transparent:true,opacity:0,depthWrite:false});
 const dark=new T.MeshPhysicalMaterial({color:0x172634,metalness:.75,roughness:.23,clearcoat:1,transparent:true,opacity:0});
 const points=[];const w=.87,h=1.52,r=.10;
 for(const [cx,cy,start] of [[w-r,h-r,0],[-w+r,h-r,Math.PI/2],[-w+r,-h+r,Math.PI],[w-r,-h+r,Math.PI*1.5]])
  for(let i=0;i<=12;i++){const a=start+i*Math.PI/24;points.push(new T.Vector3(cx+Math.cos(a)*r,cy+Math.sin(a)*r,0));}
 const frameCurve=new T.CatmullRomCurve3(points,true,'centripetal');
 const frame=new T.Mesh(new T.TubeGeometry(frameCurve,100,.018,6,true),rim);frame.position.z=.025;portraitRoot.add(frame);
 for(const side of [-1,1]){
  const vertical=new T.Mesh(new T.BoxGeometry(.012,2.30,.012),light);vertical.position.set(side*.9,0,.025);portraitRoot.add(vertical);
 }
 const back=new T.Mesh(new T.PlaneGeometry(1.76,3.05),dark);back.position.z=-.018;portraitRoot.add(back);
 const captionCanvas=document.createElement('canvas');captionCanvas.width=768;captionCanvas.height=160;
 const ctx=captionCanvas.getContext('2d');ctx.textAlign='center';ctx.fillStyle='#e1edff';ctx.font='500 68px Segoe UI,Arial';ctx.fillText("LIRA",384,73);ctx.fillStyle='#91b1c9';ctx.font='24px Segoe UI,Arial';ctx.fillText("THE VOICE AND SOUL OF SHIKARDOS",384,127);
 const captionTexture=new T.CanvasTexture(captionCanvas);captionTexture.colorSpace=T.SRGBColorSpace;
 const captionMat=new T.SpriteMaterial({map:captionTexture,transparent:true,opacity:0,depthWrite:false,depthTest:false});const caption=new T.Sprite(captionMat);caption.scale.set(1.9,.396,1);caption.position.set(0,-1.82,.05);portraitRoot.add(caption);
 const halo=new T.Group();group.add(halo);
 const rings=[];
 for(let i=0;i<3;i++){
  const material=new T.MeshBasicMaterial({color:i===1?0xcbbda2:0x89bbdd,transparent:true,opacity:0,depthWrite:false});
  const ring=new T.Mesh(new T.TorusGeometry(.72+i*.10,.009,6,80),material);ring.rotation.x=-Math.PI/2;halo.add(ring);rings.push(ring);
 }
 const columnGeo=new T.CylinderGeometry(.9,.42,2.1,40,1,true);
 const columnMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{amount:{value:0}},vertexShader:'varying vec2 beamUv; void main(){beamUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec2 beamUv;uniform float amount;void main(){float edge=pow(abs(beamUv.x-.5)*2.0,5.0);gl_FragColor=vec4(.24,.52,.73,amount*(.018+.035*edge)*(1.0-beamUv.y));}'});
 const column=new T.Mesh(columnGeo,columnMat);column.position.y=1.12;halo.add(column);
 const inverse=new T.Quaternion();
 function load(){
  if(texture||loading)return;loading=true;
  new T.TextureLoader().load(new URL("/assets/lira-official.png",import.meta.url).href,t=>{
   if(destroyed){t.dispose();return;}texture=t;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;uniforms.image.value=t;uniforms.ready.value=1;loading=false;invalidate();
  },undefined,()=>{if(destroyed)return;loading=false;shown=false;onError?.();invalidate();});
 }
 return {
  set(on,skipPortrait=false){shown=on;if(on&&!skipPortrait)load();},
  update({amount,exploded,camera,bodyQuaternion,compact,time,dt,reduced=false}){
   const filmReady=video&&video.readyState>=2&&video.videoWidth>0;const currentTexture=filmReady?filmTexture:texture;uniforms.videoFrame.value=filmReady?1:0;uniforms.image.value=currentTexture;uniforms.ready.value=currentTexture?1:0;const photoTarget=currentTexture&&shown?1:0;photoMix=reduced?photoTarget:photoMix+(photoTarget-photoMix)*(1-Math.exp(-dt*5));
   group.visible=amount>.002&&!compact;
   group.position.set(...anchor);
   portraitRoot.position.set(0,2.40+(1-Math.pow(1-amount,3))*.28+exploded*.12,0);
   inverse.copy(bodyQuaternion).invert();portraitRoot.quaternion.copy(inverse).multiply(camera.quaternion);
   const scale=1.32+.13*amount;portraitRoot.scale.setScalar(scale);
   const photoPhase=Math.max(0,Math.min(1,(amount-.22)/.78));
   uniforms.reveal.value=1.06;uniforms.opacity.value=photoPhase*photoPhase*(3-2*photoPhase)*photoMix;
   rim.opacity=amount*.86;light.opacity=amount*.70;dark.opacity=amount*.18;captionMat.opacity=amount;
   halo.position.y=.18+exploded*.42;halo.scale.setScalar(.65+amount*.35);
   rings.forEach((ring,i)=>{ring.position.y=i*.045;ring.material.opacity=amount*(.48-i*.09);ring.rotation.z=time*.06*(i%2?-1:1);});
   columnMat.uniforms.amount.value=amount;
   return Math.abs(photoTarget-photoMix)>.001;
  },
  dispose(){destroyed=true;texture?.dispose();filmTexture?.dispose();captionTexture.dispose();group.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});parent.remove(group);}
 };
}
