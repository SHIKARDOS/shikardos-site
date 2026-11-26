import {LIRA_INTRO} from './lira-intro-config.js?v=20261030-begin1';
import {T,InstrumentRig,phase} from './instrument-rig.js?v=20261029-r4';

// One encoded frame carries original RGB on the left and its prepared alpha on
// the right. One native video supplies both colour, silhouette, audio and time.
// The video is a projected portrait, not a freely rotatable human 3D model.
const PORTRAIT_WIDTH=3.2885, PORTRAIT_HEIGHT=PORTRAIT_WIDTH*16/9, PORTRAIT_BOTTOM=.45;
const vertex=`varying vec2 uvFilm;void main(){uvFilm=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const sampling=`uniform sampler2D film;uniform float growth;uniform float outro;varying vec2 uvFilm;
vec3 colour(vec2 p){return texture2D(film,vec2((.5+p.x*719.)/1440.,p.y)).rgb;}
float matte(vec2 p){return texture2D(film,vec2((720.5+p.x*719.)/1440.,p.y)).r;}`;

export function createLiraProjection(canvas,video,onFrame=()=>{}){
  const film=new T.VideoTexture(video);film.colorSpace=T.NoColorSpace;
  film.minFilter=T.LinearFilter;film.magFilter=T.LinearFilter;film.generateMipmaps=false;
  const uniforms={film:{value:film},growth:{value:0},clock:{value:0},power:{value:0},outro:{value:0}};
  const rig=new InstrumentRig(canvas,{halfWidth:1.8,halfHeight:2.35,look:[0,2.05,0],
    build(r){
      r.mediaTime=0;r.growth=0;r.body.position.y=-.55;r.targetYaw=0;r.yaw=0;r.targetPitch=0;r.pitch=0;
      const shell=new T.MeshPhysicalMaterial({color:0x15212c,metalness:.88,roughness:.25,clearcoat:.75,clearcoatRoughness:.2});
      const rim=new T.MeshStandardMaterial({color:0x8195a2,metalness:.96,roughness:.22});
      const glow=new T.MeshBasicMaterial({color:0xa9e8f1,transparent:true,opacity:.8});
      r.mesh(new T.CylinderGeometry(.75,.79,.105,96),shell,r.body,[0,.02,0]);
      r.mesh(new T.CylinderGeometry(.70,.74,.035,96),r.mat.dark,r.body,[0,.09,0]);
      for(const [radius,y] of [[.77,.06],[.69,.115]])r.mesh(new T.TorusGeometry(radius,.011,8,96),rim,r.body,[0,y,0]).rotation.x=-Math.PI/2;
      r.mesh(new T.TorusGeometry(.57,.007,6,96),glow,r.body,[0,.12,0]).rotation.x=-Math.PI/2;
      r.mesh(new T.CylinderGeometry(.37,.37,.016,64),new T.MeshPhysicalMaterial({color:0x4289a8,metalness:.35,roughness:.08,transparent:true,opacity:.45,clearcoat:1}),r.body,[0,.117,0]);
      for(let i=0;i<48;i++){
        const a=i*Math.PI/24,m=r.mesh(new T.BoxGeometry(.008,.005,i%4===0?.05:.025),i%4===0?r.mat.gold:rim,r.body,[Math.sin(a)*.63,.12,Math.cos(a)*.63]);m.rotation.y=a;
      }
      const seedMat=new T.MeshBasicMaterial({color:0xf3dec0,transparent:true});
      r.seed=r.mesh(new T.SphereGeometry(.022,16,12),seedMat,r.body,[0,.15,0]);
      // Shadow is in the ground plane. No solid projector part reaches the actor.
      const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,2,64,64,62);g.addColorStop(0,'#000b');g.addColorStop(1,'#0000');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
      const shadow=r.mesh(new T.PlaneGeometry(3.6,3.6),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}),r.scene,[0,-.596,0]);shadow.rotation.x=-Math.PI/2;
      // Real portrait alpha. The face is drawn last and is never tone mapped.
      const portraitMaterial=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:sampling+`
uniform float clock;uniform float power;
void main(){
  float original=matte(uvFilm);
  // Preserve the full 9:16 mapping. Only the finite recording boundary becomes light.
  float irregular=.018*sin(uvFilm.x*23.)+.011*sin(uvFilm.x*57.+.8)-.025*abs(uvFilm.x-.5);
  float join=smoothstep(-.006,.205,uvFilm.y+irregular);
  float lateral=smoothstep(0.,.022,uvFilm.x)*smoothstep(0.,.022,1.-uvFilm.x);
  float seam=mix(join*lateral,1.,outro);
  float front=growth*1.27-.06;
  float gathered=smoothstep(.02,.88,growth);
  float assembled=gathered*(.32+.68*smoothstep(uvFilm.y-.15,uvFilm.y+.15,front));
  float a=original*seam*assembled;
  if(a<.003)discard;
  vec3 rgb=colour(uvFilm);
  float transfer=(1.-smoothstep(.015,.25,uvFilm.y))*(1.-outro);
  float filaments=pow(.5+.5*sin(uvFilm.x*244.+uvFilm.y*31.-clock*.7),12.);
  rgb=mix(rgb,vec3(.38,.75,.94),transfer*.28);
  rgb+=vec3(.11,.30,.39)*transfer*(.38+filaments*.22+power*.12);
  gl_FragColor=vec4(rgb,a);
}`,
        transparent:true,depthWrite:false,depthTest:false,toneMapped:false});
      r.actor=r.mesh(new T.PlaneGeometry(PORTRAIT_WIDTH,PORTRAIT_HEIGHT),portraitMaterial,r.scene,[0,PORTRAIT_BOTTOM+PORTRAIT_HEIGHT/2,0]);r.actor.renderOrder=8;
      // A soft light field ends inside the lower silhouette. No solid cone,
      // polygonal 'glass box' or closed cap is visible behind the portrait.
      r.volumeMaterial=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,toneMapped:false,
        vertexShader:`varying vec2 uvFilm;void main(){uvFilm=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:sampling+`uniform float power;uniform float clock;
void main(){
  float y=uvFilm.y*2.65;float x=(uvFilm.x-.5)*3.8;
  float radius=.024+1.58*smoothstep(0.,1.3,y);
  float u=x/(2.*radius)+.5;
  float v=clamp((y-.85)/5.846222,.012,.28);
  float support=(matte(vec2(u-.014,v))+2.*matte(vec2(u,v))+matte(vec2(u+.014,v)))*.25;
  float width=exp(-pow(x/max(.02,radius),4.)*1.45);
  float strands=.65+.35*pow(.5+.5*sin(u*173.+y*6.-clock*.8),8.);
  float envelope=smoothstep(0.,.035,y)*(1.-smoothstep(.75,2.65,y));
  float a=support*width*strands*envelope*growth*(.15+power*.075);
  if(u<0.||u>1.||a<.002)discard;
  gl_FragColor=vec4(.29,.68,.95,a);
}`});
      r.volume=r.mesh(new T.PlaneGeometry(3.8,2.65),r.volumeMaterial,r.scene,[0,.925,-.10]);r.volume.renderOrder=2;
      const points=[],uvs=[];
      for(let i=0;i<11800;i++){const u=(i*.7548776662467)%1,v=(i*.5698402909981)%1;points.push((u-.5)*PORTRAIT_WIDTH,PORTRAIT_BOTTOM+v*PORTRAIT_HEIGHT,.015);uvs.push(u,v);}
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      const pointMaterial=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,toneMapped:false,
        vertexShader:`uniform float growth;uniform float clock;varying vec2 uvFilm;void main(){uvFilm=uv;vec3 p=position;float delay=uv.y*.52+fract(sin(dot(uv,vec2(12.9898,78.233)))*43758.5453)*.06;float assemble=smoothstep(.01+delay,.35+delay,growth);p.x*=assemble;p.y=mix(-.40,p.y,assemble);p.x+=sin(uv.y*26.+clock*2.)*.15*(1.-assemble);p.z+=sin(uv.x*31.+uv.y*17.)*.3*(1.-assemble);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=2.2;}`,
        fragmentShader:sampling+`void main(){float a=matte(uvFilm);a*=smoothstep(.0,.20,uvFilm.y)*smoothstep(0.,.025,uvFilm.x)*smoothstep(0.,.025,1.-uvFilm.x);a*=1.-smoothstep(.35,.80,growth);a*=smoothstep(.03,.22,growth);a*=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));if(a<.01)discard;gl_FragColor=vec4(mix(vec3(.48,.82,1.),colour(uvFilm),.28),a*.85);}`});
      r.sparks=new T.Points(geometry,pointMaterial);r.sparks.renderOrder=4;r.scene.add(r.sparks);
      // Every ray is emitted by the same point in the optical lens.
      // Its target is accepted only where the prepared person-alpha exists.
      const rayVertices=[],rayUV=[],along=[];
      for(let i=0;i<83;i++){
        const u=(i+.5)/83,v=.025+((i*.61803398875)%1)*.205;
        for(let j=0;j<20;j++)for(const s of [j/20,(j+1)/20]){
          rayVertices.push(0,0,0);rayUV.push(u,v);along.push(s);
        }
      }
      const rayGeo=new T.BufferGeometry();rayGeo.setAttribute('position',new T.Float32BufferAttribute(rayVertices,3));rayGeo.setAttribute('uv',new T.Float32BufferAttribute(rayUV,2));rayGeo.setAttribute('along',new T.Float32BufferAttribute(along,1));
      const rayMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,toneMapped:false,
        vertexShader:`uniform float growth;uniform float outro;uniform float clock;attribute float along;varying vec2 uvFilm;varying float distanceAlong;
void main(){
  uvFilm=uv;distanceAlong=along;float opening=smoothstep(.02,.8,growth);float reach=smoothstep(0.,.72,growth);
  vec3 target=vec3((uv.x-.5)*3.2885*opening,.45+uv.y*5.846222,-.035);
  float s=along*reach;vec3 point=mix(vec3(0.,-.40,0.),target,s);
  float bend=sin(s*3.14159)*(.035+.045*abs(uv.x-.5));
  point.x+=sin(s*4.+uv.x*9.+clock*.35)*bend;point.z+=cos(uv.x*17.+s*3.)*bend;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
}`,
        fragmentShader:sampling+`uniform float power;varying float distanceAlong;void main(){float a=matte(uvFilm)*smoothstep(.015,.2,growth);a*=(1.-smoothstep(.38,1.,distanceAlong))*(.17+power*.17);gl_FragColor=vec4(mix(vec3(.78,.92,1.),vec3(.28,.65,1.),smoothstep(.0,.65,distanceAlong)),a);}`});
      r.rays=new T.LineSegments(rayGeo,rayMat);r.rays.renderOrder=3;r.scene.add(r.rays);
      // Small moving samples carry the lower silhouette into the optical field.
      // All positions and colours are sampled from this same video frame.
      const transferPositions=[],transferUV=[],seeds=[];
      for(let i=0;i<1700;i++){
        const s=(i*.61803398875)%1,u=(i*.754877666)%1,v=.015+((i*.569840291)%1)*.22;
        transferPositions.push(0,0,0);transferUV.push(u,v);seeds.push(s);
      }
      const transferGeo=new T.BufferGeometry();transferGeo.setAttribute('position',new T.Float32BufferAttribute(transferPositions,3));transferGeo.setAttribute('uv',new T.Float32BufferAttribute(transferUV,2));transferGeo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));
      const transferMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,toneMapped:false,
        vertexShader:`uniform float clock;uniform float growth;attribute float seed;varying vec2 uvFilm;varying float life;
void main(){uvFilm=uv;life=fract(seed+clock*.105);float reach=smoothstep(0.,1.,life);vec3 p=vec3((uv.x-.5)*3.2885*reach,-.40+reach*(.85+uv.y*5.846222),.025);p.x+=sin(seed*63.+life*9.)*.025*sin(life*3.14159);p.z+=cos(seed*27.)*.10*sin(life*3.14159);p=mix(vec3(0.,-.40,0.),p,growth);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=1.4+seed*1.1;}`,
        fragmentShader:sampling+`varying float life;uniform float power;
void main(){float a=matte(uvFilm)*sin(life*3.14159);a*=smoothstep(.25,.8,growth)*(1.-outro);a*=1.-smoothstep(.05,.50,length(gl_PointCoord-.5));if(a<.01)discard;vec3 rgb=mix(vec3(.32,.70,1.),colour(uvFilm),smoothstep(.62,1.,life)*.45);gl_FragColor=vec4(rgb,a*(.23+power*.10));}`});
      r.transfer=new T.Points(transferGeo,transferMat);r.transfer.renderOrder=9;r.scene.add(r.transfer);
      r.waveMaterials=[];
      for(let i=0;i<3;i++){const material=new T.MeshBasicMaterial({color:i===0?0xe8cca0:0x89daec,transparent:true,opacity:0,depthWrite:false});const wave=r.mesh(new T.TorusGeometry(.3,.004,5,96),material,r.scene,[0,-.415+i*.004,0]);wave.rotation.x=-Math.PI/2;r.waveMaterials.push({material,wave});}
      r.crown=r.mesh(new T.TorusGeometry(.98,.003,5,96),new T.MeshBasicMaterial({color:0x90cadb,transparent:true,opacity:0,depthWrite:false}),r.scene,[0,6.45,-.1]);r.crown.rotation.x=Math.PI/2;r.crown.renderOrder=3;
    },
    pose(r){
      const t=video.currentTime||0;
      const outro=t>=LIRA_INTRO.outroAt?1:0;uniforms.outro.value=outro;
      const raw=Math.max(0,Math.min(1,(t-.08)/2.6));
      const p=r.reduced&&r.invited?1:raw*raw*(3-2*raw);
      r.growth=r.invited?p:0;uniforms.growth.value=r.growth;uniforms.clock.value=r.reduced?0:t;
      // A finite entrance settles before speech. No random perpetual fireworks.
      const entrance=Math.sin(Math.PI*r.growth);
      const energy=!r.reduced&&r.envelope&&t>=r.envelope.offset?(r.envelope.values[Math.floor((t-r.envelope.offset)*r.envelope.rate)]||0)/255:0;
      uniforms.power.value=.12+entrance*.8+energy*.4;
      r.seed.scale.setScalar(1+entrance*2.4+energy*.2);
      r.crown.material.opacity=(.26+energy*.06)*r.growth*(1-outro*.6);
      for(let i=0;i<r.waveMaterials.length;i++){
        const {material,wave}=r.waveMaterials[i],life=(t-i*.42)/1.35;
        material.opacity=!r.reduced&&r.invited&&life>0&&life<1?Math.sin(life*Math.PI)*.42:0;wave.scale.setScalar(1+Math.max(0,life)*3.4);
      }
      r.sparks.visible=r.invited&&video.readyState>=2&&!r.reduced&&p<.95;
      r.actor.visible=r.invited&&video.readyState>=2;r.volume.visible=r.invited&&video.readyState>=2;r.rays.visible=r.invited&&video.readyState>=2;r.transfer.visible=r.invited&&video.readyState>=2;
      if(video.readyState>=2)film.needsUpdate=true;
      canvas.dataset.liraArrivalProgress=r.growth.toFixed(3);
      onFrame(t,r.growth);
      return !video.paused&&!video.ended;
    }
  });
  rig.positionCamera=function(){const aspect=this.canvas.clientWidth/this.canvas.clientHeight;const height=3.85,distance=Math.max(height,1.85/aspect)/Math.tan(33*Math.PI/360);this.camera.fov=33;this.camera.aspect=aspect;this.camera.position.set(0,2.92,distance);this.camera.lookAt(0,2.92,0);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(this.body);let projectorTop=-Infinity;
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])projectorTop=Math.max(projectorTop,new T.Vector3(x,y,z).project(this.camera).y);
    const portraitBottom=new T.Vector3(0,.45,0).project(this.camera).y;
    this.canvas.dataset.projectorClearancePx=((portraitBottom-projectorTop)*this.canvas.clientHeight/2).toFixed(1);
    return false;};
  rig.onDrag=(_,e)=>{if(rig.drag){rig.targetYaw=Math.max(-.3,Math.min(.3,rig.targetYaw+(e.clientX-rig.drag.x)*.002));rig.targetPitch=0;}return true;};
  fetch(new URL(LIRA_INTRO.envelope,import.meta.url)).then(r=>r.ok?r.json():null).then(data=>{if(data&&!rig.disposed){rig.envelope=data;rig.invalidate();}}).catch(()=>{});
  rig.invite=()=>{rig.invited=true;rig.invalidate();};
  rig.refresh=()=>rig.invalidate();
  const dispose=rig.dispose.bind(rig);rig.dispose=()=>{film.dispose();dispose();};
  return rig;
}
