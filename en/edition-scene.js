import {T,InstrumentRig,phase} from './instrument-rig.js?v=20261029-r4';
import {EDITION_FORMS} from './edition-model.js?v=20261029-r4';
function screenTexture(r){const canvas=document.createElement('canvas');canvas.width=1100;canvas.height=1500;const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearFilter;return {canvas,texture,ctx:canvas.getContext('2d')};}
function drawScreen(surface,{form,focus,chosen,playing,portrait=false},remote=false){
  const {canvas:c,ctx:g}=surface,wide=remote||(!['phone','pult'].includes(form)&&!(form==='tablet'&&portrait));
  c.width=wide?1500:1000;c.height=wide?900:1800;const w=c.width,h=c.height;
  const grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#152a38');grad.addColorStop(1,'#08121b');g.fillStyle=grad;g.fillRect(0,0,w,h);
  g.textAlign='left';g.fillStyle='#ddc493';g.font=`500 ${wide?38:45}px Segoe UI`;g.fillText(remote?'SHIKARDOS · TV':'SHIKARDOS',w*.07,h*.085);
  g.fillStyle='#668a9d';g.font=`${wide?21:28}px Segoe UI`;g.fillText("INTERACTIVE SCREEN MODEL",w*.07,h*.13);
  if(form==='pult'&&!remote){
    g.fillStyle='#c5dbe4';g.font='50px Segoe UI';g.fillText("REMOTE",w*.07,h*.21);
    g.strokeStyle='#799fae';g.lineWidth=4;g.beginPath();g.arc(w*.5,h*.52,w*.34,0,Math.PI*2);g.stroke();
    const controls=[['←',.25,.52],['→',.75,.52],['↑',.5,.38],['↓',.5,.66],['OK',.5,.52]];
    g.textAlign='center';controls.forEach(([text,x,y])=>{g.fillStyle=text==='OK'?'#ddc493':'#9fc5d3';g.font=text==='OK'?'58px Segoe UI':'70px Segoe UI';g.fillText(text,w*x,h*y+23);});
    g.font='28px Segoe UI';g.fillStyle='#7697a7';g.fillText("COMMAND → YOUR TV",w*.5,h*.84);g.fillText("PHONE PLAYER IS IDLE",w*.5,h*.89);
  }else{
    const tiles=wide?[[.07,.22,.27,.38],[.365,.22,.27,.38],[.66,.22,.27,.38]]:[[.07,.20,.86,.17],[.07,.40,.86,.17],[.07,.60,.86,.17]];
    tiles.forEach(([x,y,tw,th],i)=>{g.fillStyle=i===focus?'#344448':'#172a35';g.fillRect(x*w,y*h,tw*w,th*h);g.strokeStyle=i===focus?'#ddc493':'#426371';g.lineWidth=i===focus?5:2;g.strokeRect(x*w,y*h,tw*w,th*h);g.fillStyle='#85c9d0';g.font=`${wide?64:76}px Georgia`;g.fillText('♪',(x+.04)*w,(y+.085)*h);g.fillStyle='#d7e5e9';g.font=`${wide?29:39}px Segoe UI`;g.fillText("Your recording 0"+(i+1),(x+.04)*w,(y+th-.055)*h);});
    g.fillStyle='#9dbdc9';g.font=`${wide?27:32}px Segoe UI`;g.fillText(chosen===null?"Select a recording":`${playing?'▶':'Ⅱ'}  Your recording 0${chosen+1}`,w*.07,h*.86);
    g.fillStyle='#60869a';g.font=`${wide?21:25}px Segoe UI`;g.fillText("MUSIC RADIO EQ SETTINGS",w*.07,h*.94);
  }
  surface.texture.needsUpdate=true;
}
export function createEditionScene(canvas,{onAction,onSpread,onInspect}={}){
  const r=new InstrumentRig(canvas,{halfWidth:5.5,halfHeight:3.6,zoom:1.25,onSpread,onInspect,onPick:id=>onAction?.(id),focus:r=>r.core,
    build(r){
      r.form='phone';r.portrait=false;r.dimensions=new T.Vector2(2.8,5.6);r.targetDimensions=r.dimensions.clone();
      r.back=new T.Group();r.device=new T.Group();r.screenLayer=new T.Group();r.core=new T.Group();r.companion=new T.Group();r.body.add(r.back,r.device,r.screenLayer,r.core,r.companion);
      r.plate(1,1,.14,r.mat.graphite,r.back,[0,0,-.4],.075);
      for(let i=0;i<9;i++){
        const y=-.38+i*.095,x=(i%2?1:-1)*(.18+(i%3)*.07);
        r.line([[0,y,-.31],[x*.5,y,-.31],[x,y+.04,-.31],[x,y+.07,-.31]],i%3===0?0xc6b482:0x628d9e,.42,r.back);
        r.mesh(new T.CircleGeometry(.009,12),r.mat.gold,r.back,[x,y+.07,-.30]);
      }
      for(const x of [-.42,.42])for(const y of [-.42,.42])r.mesh(new T.CircleGeometry(.015,16),r.mat.steel,r.back,[x,y,-.30]);
      r.caseMesh=r.plate(1,1,.08,r.mat.steel,r.device,[0,0,-.06],.075);
      r.screen=screenTexture(r);r.face=r.mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:r.screen.texture,toneMapped:false}),r.screenLayer,[0,0,.04]);
      r.glass=r.plate(1,1,.015,r.mat.glass,r.screenLayer,[0,0,.07],.065);
      r.plate(1.45,1.45,.18,r.mat.dark,r.core);r.plate(1.24,1.24,.035,r.mat.graphite,r.core,[0,0,.13]);
      r.rotor=r.mesh(new T.TorusGeometry(.44,.05,10,80),r.mat.gold,r.core,[0,0,.2]);
      for(let i=0;i<32;i++){const a=i/32*Math.PI*2;r.mesh(new T.BoxGeometry(.024,.15,.06),r.mat.steel,r.core,[Math.cos(a)*.47,Math.sin(a)*.47,.23]).rotation.z=a-Math.PI/2;}
      for(const side of [-1,1])for(let i=0;i<8;i++){r.mesh(new T.BoxGeometry(.07,.035,.02),r.mat.gold,r.core,[side*.8,-.52+i*.15,.01]);}
      r.label("ENGINE",[0,-1.02,.02],1.9,'#ddc493',r.core);
      r.tileHits=[];for(let i=0;i<3;i++)r.tileHits.push(r.hit(new T.PlaneGeometry(.87,.17),r.screenLayer,'tile:'+i,[0,.2-i*.2,.12]));
      r.remoteHits=[];for(const [id,x,y] of [['left',-.25,-.02],['right',.25,-.02],['up',0,.12],['down',0,-.16],['ok',0,-.02]])r.remoteHits.push(r.hit(new T.PlaneGeometry(.18,.12),r.screenLayer,id,[x,y,.14]));
      r.tv=screenTexture(r);r.plate(3.65,2.25,.1,r.mat.graphite,r.companion);r.mesh(new T.PlaneGeometry(3.4,1.99),new T.MeshBasicMaterial({map:r.tv.texture,toneMapped:false}),r.companion,[0,0,.08]);
      r.plate(.2,.6,.08,r.mat.steel,r.companion,[0,-1.35,0]);r.plate(1.4,.08,.6,r.mat.graphite,r.companion,[0,-1.63,0]);
      r.companion.position.set(-2.5,.4,-.8);r.companion.visible=false;
      r.stand=new T.Group();r.body.add(r.stand);r.plate(.2,.6,.08,r.mat.steel,r.stand,[0,-2.17,-.2]);r.plate(2,.09,.65,r.mat.graphite,r.stand,[0,-2.5,-.2]);
      r.dials=[];for(const side of [-1,1]){const g=new T.Group();r.device.add(g);r.mesh(new T.CylinderGeometry(.25,.25,.14,40),r.mat.graphite,g).rotation.x=Math.PI/2;r.mesh(new T.TorusGeometry(.23,.025,8,48),r.mat.gold,g,[0,0,.09]);r.dials.push({g,side});}
      r.bridge=r.line([[-1.2,.4,.1],[0,.4,.7],[1.1,.4,.1]],0x7ed1dc,.7);r.bridge.visible=false;
      r.pulse=r.mesh(new T.SphereGeometry(.05,12,8),new T.MeshBasicMaterial({color:0xddc493}));r.pulse.visible=false;r.commandTime=-10;
      r.tags=[r.label("01 ENCLOSURE",[-2.8,2.65,-.7],1.8),r.label("02 SHARED FOUNDATION",[-2,-1.75,0],2.2),r.label("03 YOUR HAND",[3.0,-2.6,.5],2.0)];
      r.signalLinks=[0,1,2].map(i=>r.line([[0,0,0],[0,0,0],[0,0,0]],i===1?0xddc493:0x78c8d9,.6));
    },
    pose(r,dt){
      const k=r.reduced?1:1-Math.exp(-dt*8);r.dimensions.lerp(r.targetDimensions,k);const w=r.dimensions.x,h=r.dimensions.y,s=r.spread;
      const opened=phase(s,0,1),pult=r.form==='pult',baseX=pult?1.3:0,dx=r.mobile?opened*.15:opened*1.65,dy=r.mobile?opened*1.4:0;r.halfWidth=r.mobile?(pult?3.6:Math.max(w/2+.5,2.2)):5.5;r.halfHeight=r.mobile?4.9:3.6;r.baseLook.y=r.mobile?opened*.25:0;r.back.scale.set(w,h,1);r.back.position.set(baseX-opened*.3,0,-opened*1.05);
      r.device.position.set(baseX+dx,dy,opened*.35);r.device.scale.set(w,h,1);
      r.screenLayer.position.set(baseX+dx,dy,.15+phase(s,0,.8)*.72);r.screenLayer.scale.set(w*.91,h*.92,1);
      r.core.position.set(r.mobile?(pult?-1.6:0):-opened*1.95,r.mobile?-opened*3.1:pult?-opened*1.5:0,-.2);r.rotor.rotation.z=r.time*.18;
      const wide=['tablet','car','tv','windows'].includes(r.form)&&!(r.form==='tablet'&&r.portrait);
      r.tileHits.forEach((hit,i)=>{hit.visible=r.form!=='pult';if(wide){hit.scale.set(.27/.87,.38/.17,1);hit.position.set(-.295+i*.295,.09,.12);}else{hit.scale.set(1,1,1);hit.position.set(0,.215-i*.2,.12);}});
      r.remoteHits.forEach(hit=>hit.visible=r.form==='pult');
      r.stand.visible=['tv','windows'].includes(r.form);r.stand.position.x=baseX+dx;r.stand.position.y=dy-(h-3.7)/2;
      r.dials.forEach(({g,side})=>{g.visible=r.form==='car';g.position.set(side*.47,0,.07);g.scale.set(.14,.14,1);});
      r.companion.position.x=r.mobile?-1.6:-2.5;r.companion.visible=r.form==='pult';r.bridge.visible=r.form==='pult';
      r.tags.forEach(t=>{t.visible=!r.mobile&&s>.35&&r.inspection<.3;t.material.opacity=Math.max(0,(s-.35)/.65);});
      r.signalLinks.forEach((l,i)=>{const from=r.core.position.clone().add(new T.Vector3(.7,(i-1)*.22,.1)),to=r.screenLayer.position.clone().add(new T.Vector3(-w*.46,(i-1)*.22,.03));l.geometry.setFromPoints([from,new T.Vector3((from.x+to.x)/2,from.y,.25),to]);l.geometry.computeBoundingSphere();l.visible=s>.25&&!pult;l.material.opacity=phase(s,.25,.9)*.55;});
      const since=r.time-r.commandTime;if(r.form==='pult'&&since>=.8)r.playing=false;r.pulse.visible=r.form==='pult'&&since<.8;
      if(r.pulse.visible)r.pulse.position.set(1.1-since/.8*3.5,.4,.7);
      return r.dimensions.distanceToSquared(r.targetDimensions)>.00001||(r.form==='pult'&&since<.8);
    }
  });
  r.update=({form,portrait=false,focus=0,chosen=null,playing=false,command=false})=>{
    const f=EDITION_FORMS[form];if(!f)return;r.form=form;r.portrait=portrait;const swap=form==='tablet'&&portrait;r.targetDimensions.set(swap?f.height:f.width,swap?f.width:f.height);
    drawScreen(r.screen,{form,focus,chosen,playing,portrait});drawScreen(r.tv,{form:'tv',focus,chosen,playing},true);if(command)r.commandTime=r.time;r.setPlaying(command&&form==='pult');r.invalidate();
  };
  return r;
}
