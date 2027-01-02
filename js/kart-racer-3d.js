import { syncTornadoes } from "./kart-racer-tornado.js?v=tornado46";
import { buildCircuit } from "./kart-racer-circuit.js?v=circuit44";
import { syncShadow } from "./kart-racer-shadow.js?v=skimmer43";
import * as THREE from "./vendor/three/three.module.js";
import { mergeGeometries } from "./vendor/three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "./vendor/three/addons/loaders/GLTFLoader.js";

import { buildCoins, syncCoins } from "./kart-racer-coins.js?v=magnet40";
import { createPulseEffects, syncAmmo, placePulse, syncImpacts } from "./kart-racer-pulse.js?v=max28";
import { buildAquarium } from "./kart-racer-aquarium.js?v=depth24";
import { buildDistricts } from "./kart-racer-districts.js?v=depth24";
import { buildJumps, makeWake } from "./kart-racer-flight.js?v=depth24";
import { buildTurboPads } from "./kart-racer-boost.js?v=depth24";
import { makeRocket, placeRocket, rocketFootprint } from "./kart-racer-rocket.js?v=rocket1";
export { loadRocketModel } from "./kart-racer-rocket.js?v=rocket1";
import { SCALE, world, material, createLandscape, createBoulevard } from "./kart-racer-world.js?v=circuit44";
import { reflectionEnvironment, glowTexture, softSprite, energyShieldMaterial } from "./game-art-3d.js?v=20260911-art";
const TAU=Math.PI*2;
// A broad, soft contact patch holds the wheels on the road in compact mode,
// where the dynamic shadow map is off. Share one texture between all seats.
function contactPatch(){
  const c=document.createElement("canvas");c.width=c.height=128;
  const ctx=c.getContext("2d"),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,"#fff");
  gradient.addColorStop(.51,"rgba(255,255,255,.92)");
  gradient.addColorStop(.76,"rgba(255,255,255,.43)");
  gradient.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(c);
}

// Keep the middle of the shield clear for the driver and the road ahead.
function createStarShield(view,group){
  const root=new THREE.Group();
  root.position.y=1.04;group.add(root);
  const surface=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},hit:{value:0},fade:{value:1}},
    vertexShader:`
      varying vec3 localPos, normalV, eye;
      void main(){
        localPos=position;
        normalV=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 localPos,normalV,eye;
      uniform float clock,hit,fade;
      void main(){
        float rim=1.-abs(dot(normalize(normalV),normalize(eye)));
        float wave=sin(localPos.y*5.+localPos.x*2.+clock*3.);
        vec3 gold=vec3(1.,.51,.045);
        vec3 tint=mix(gold,vec3(.11,.87,1.),smoothstep(.35,1.,wave));
        float sweep=pow(max(0.,cos(localPos.y*6.-clock*4.)),30.);
        float edge=pow(rim,2.);
        vec3 color=mix(tint,vec3(1.,.98,.69),smoothstep(.56,.94,rim))+hit*.38;
        gl_FragColor=vec4(color,fade*min(1.,.024+edge*1.65+sweep*rim*.22+hit*.22));
        #include <colorspace_fragment>
      }`
  });
  const shell=view.mesh(new THREE.SphereGeometry(1,48,32),surface,root);
  shell.scale.set(1.792,1.56,1.792);shell.castShadow=false;
  // Faceted five-point medallions and a tapered golden wake in one orbit.
  const orbit=new THREE.Group();root.add(orbit);
  const shape=new THREE.Shape();
  for(let n=0;n<10;n++){
    const a=n*Math.PI/5,r=n%2?.105:.224;
    shape[n?"lineTo":"moveTo"](Math.sin(a)*r,Math.cos(a)*r);
  }
  shape.closePath();
  const star=new THREE.ExtrudeGeometry(shape,{depth:.052,bevelSize:.023,bevelThickness:.027,bevelSegments:2});
  const gold=material("#ffcc22",{emissive:"#ff9700",emissiveIntensity:.65,metalness:.48,roughness:.2});
  const shine=new THREE.MeshBasicMaterial({color:"#fff9bb"});
  const batch=new THREE.Group();
  for(let i=0;i<5;i++){
    const anchor=new THREE.Group();anchor.rotation.y=i*TAU/5;batch.add(anchor);
    const gem=view.mesh(star,gold,anchor,0,0,1.79);
    gem.rotation.z=.16;
    const inset=view.mesh(star,shine,anchor,0,0,1.86);
    inset.rotation.z=.16;inset.scale.set(.68,.68,.26);
    const aura=softSprite(view.artGlow,0xffbc22,1.26,.62);
    aura.position.set(Math.sin(anchor.rotation.y)*1.8,0,Math.cos(anchor.rotation.y)*1.8);
    orbit.add(aura);
    for(let n=1;n<14;n++){
      const a=-.06*n-.115,size=.055*(1-n/15);
      const spark=view.mesh(new THREE.OctahedronGeometry(size),n%3?shine:gold,anchor,1.8*Math.sin(a),.04*Math.sin(n*.6),1.8*Math.cos(a));
      spark.scale.x=1.55;spark.rotation.y=a;
    }
  }
  const band=view.bake(batch);
  band.children.forEach(m=>{m.castShadow=false;m.receiveShadow=false;});
  orbit.add(band);
  return {root,orbit,uniforms:surface.uniforms};
}
function syncStarShield(view,e,k,t,motion){
  if(k.starTimer>0&&!e.star)e.star=createStarShield(view,e.group);
  if(!e.star)return;
  const {root,orbit,uniforms}=e.star;
  root.visible=k.starTimer>0;
  if(!root.visible)return;
  const clock=motion?t:0,hit=motion?(k.starFlash||0)/.32:0;
  uniforms.clock.value=clock;uniforms.hit.value=hit;
  uniforms.fade.value=Math.min(1,k.starTimer*4);
  root.scale.setScalar(1+hit*.09);
  orbit.rotation.set(.28+.1*Math.sin(clock*2),clock*2.35,.24,"ZXY");
  orbit.position.y=.12*Math.sin(clock*3);
}

const jetStyles={
  arc:{radius:1.04,halo:0x338bff,size:2.08,
    palette:[[1,1,1,1],[.51,1,1,1],[.03,.62,1,.97],[.12,.13,1,.84],[.58,.01,1,0]]},
  frost:{radius:.54,halo:0x65caff,size:1.36,
    palette:[[1,1,1,1],[.77,.99,1,1],[.1,.69,1,.97],[.12,.25,1,.79],[.54,.11,1,0]]},
  sunset:{radius:.52,halo:0xff651a,size:1.31,
    palette:[[1,1,.86,1],[1,.81,.21,1],[1,.264,.039,.99],[1,.02,.146,.86],[1,.038,.571,0]]},
  gold:{radius:1,halo:0xff8826,size:1.83,
    palette:[[1,1,.95,1],[1,.85,.39,1],[1,.36,.065,.97],[1,.097,.025,.79],[1,.016,.105,0]]},
  blue:{radius:.55,halo:0x28efff,size:1.19,
    palette:[[1,1,1,1],[.48,1,1,1],[.026,.93,1,.99],[.034,.39,1,.8],[.17,.055,1,0]]},
  jade:{radius:.61,halo:0x39ffab,size:1.19,
    palette:[[1,1,1,1],[.51,1,.75,1],[.021,1,.53,.98],[.01,.621,.87,.8],[.31,.048,1,0]]}
};
const pilotRigs={
  max:{eyes:"MaxEyes",blinkOffset:0},
  luna:{eyes:"LunaEyes",blinkOffset:1.12},
  freja:{eyes:"FrejaEyes",plume:"FrejaFeathers",blinkOffset:2.08},
  otto:{eyes:"OttoEyes",plume:"OttoMane",blinkOffset:3.26},
  nova:{eyes:"NovaEyes",plume:"NovaGills",blinkOffset:1.61},
  bjorn:{eyes:"BjornEyes",plume:"BjornPom",blinkOffset:2.72},
  alma:{eyes:"AlmaEyes",plume:"AlmaTuft",blinkOffset:.87},
  storm:{eyes:"StormEyes",plume:"StormCrest",blinkOffset:.53}
};
const yaw=h=>Math.PI/2-h;
const damp=(a,b,rate,dt)=>THREE.MathUtils.lerp(a,b,1-Math.exp(-rate*dt));
const renderPose=(kart,alpha=1)=>{
  const previous=kart.previousPose;if(!previous)return kart;
  const pose={};for(const key of ["x","y","elevation","airHeight"])pose[key]=THREE.MathUtils.lerp(previous[key],kart[key],alpha);
  pose.heading=previous.heading+window.WutborgKartData.angleDelta(previous.heading,kart.heading)*alpha;
  return pose;
};
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};

async function readKart(url,required=["Chassis","Wheel_FL","Wheel_FR","Wheel_RL","Wheel_RR"]){
  const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error(`Kart model HTTP ${response.status}`);
  const {scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),"");
  for(const name of required){
    if(!scene.getObjectByName(name))throw new Error(`Kart model missing ${name}`);
  }
  return scene;
}

// Both levels inherit the same rigid animation. Three picks per camera, so a
// split-screen opponent can be close to one player and distant from the other.
function addPilotDetailLevels(pivot){
  const near=new THREE.Group(),far=new THREE.Group(),lod=new THREE.LOD();
  for(const mesh of [...pivot.children]){
    if(mesh.isMesh)(mesh.name.startsWith("Far_")?far:near).add(mesh);
  }
  lod.addLevel(near,0);
  lod.addLevel(far,13,.1);
  far.visible=false;
  pivot.add(lod);
}

// Both pairs have their own hinge at the root. Measure each panel locally
// so the colour band stays in the same place as the wings open and bank.
function tintOpal(geometry){
  const pos=geometry.attributes.position,colors=new Float32Array(pos.count*3);
  const base=new THREE.Color(0x0eb688),mid=new THREE.Color(0x89ffe6),tip=new THREE.Color(0x7851ff);
  const v=new THREE.Vector3(),color=new THREE.Color();
  geometry.computeBoundingBox();
  const reach=geometry.boundingBox.getSize(v).length();
  for(let i=0;i<pos.count;i++){
    const span=v.fromBufferAttribute(pos,i).length()/reach;
    color.copy(base).lerp(mid,THREE.MathUtils.smoothstep(span,.12,.57))
      .lerp(tip,THREE.MathUtils.smoothstep(span,.57,.94)).toArray(colors,i*3);
  }
  geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
}

export async function loadKartModel(){
  const rig=["PilotHead","PilotBody","PilotLeft","PilotRight"];
  const [sprint,rodlyn,max,maanesegl,luna,rosenfalk,tordentyr,jadevinge,isbryder,solhale,skybrud,storm,freja,otto,nova,bjorn,alma]=await Promise.all([
    readKart(new URL("../assets/kart/blender/wutborg-sprint.glb?v=20261215-pilot",import.meta.url)),
    readKart(new URL("../assets/kart/blender/rodlyn.glb?v=rodlyn27",import.meta.url)).catch(error=>{
      console.warn("Rødlyn kunne ikke hentes. Maximus kører i Sprint.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/max.glb?v=max28",import.meta.url),[...rig,"MaxEyes","MaxScarf"]).catch(error=>{
      console.warn("Maximus kunne ikke hentes. Bruger den oprindelige kører.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/maanesegl.glb?v=luna30",import.meta.url)).catch(error=>{
      console.warn("Månesegl kunne ikke hentes. Luna kører i Sprint.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/luna.glb?v=lynx31",import.meta.url),[...rig,"LunaEyes","LunaEarL","LunaEarR"]).catch(error=>{
      console.warn("Luna kunne ikke hentes. Bruger den oprindelige kører.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/rosenfalk.glb?v=falk32",import.meta.url)).catch(error=>{
      console.warn("Rosenfalk kunne ikke hentes. Freja kører i Sprint.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/tordentyr.glb?v=bull33",import.meta.url)).catch(error=>{
      console.warn("Tordentyr kunne ikke hentes. Otto kører i Sprint.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/jadevinge.glb?v=jade34",import.meta.url)).catch(error=>{
      console.warn("Jadevinge kunne ikke hentes. Nova kører i Sprint.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/isbryder.glb?v=duo35",import.meta.url)).catch(error=>{
      console.warn("Isbryder kunne ikke hentes. Bjørn kører i Sprint.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/solhale.glb?v=duo35",import.meta.url)).catch(error=>{
      console.warn("Solhale kunne ikke hentes. Alma kører i Sprint.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/skybrud.glb?v=storm36",import.meta.url)).catch(error=>{
      console.warn("Skybrud kunne ikke hentes. Storm kører i Sprint.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/storm.glb?v=storm36",import.meta.url),[...rig,"StormEyes","StormCrest"]).catch(error=>{
      console.warn("Storm kunne ikke hentes. Standardkøreren bruges.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/freja.glb?v=duo37",import.meta.url),[...rig,"FrejaEyes","FrejaFeathers"]).catch(error=>{
      console.warn("Freja kunne ikke hentes. Standardkøreren bruges.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/otto.glb?v=duo37",import.meta.url),[...rig,"OttoEyes","OttoMane"]).catch(error=>{
      console.warn("Otto kunne ikke hentes. Standardkøreren bruges.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/nova.glb?v=pilots38",import.meta.url),[...rig,"NovaEyes","NovaGills"]).catch(error=>{
      console.warn("Nova kunne ikke hentes. Standardkøreren bruges.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/bjorn.glb?v=pilots38",import.meta.url),[...rig,"BjornEyes","BjornPom"]).catch(error=>{
      console.warn("Bjørn kunne ikke hentes. Standardkøreren bruges.",error);
      return null;
    }),
    readKart(new URL("../assets/kart/blender/alma.glb?v=pilots38",import.meta.url),[...rig,"AlmaEyes","AlmaTuft"]).catch(error=>{
      console.warn("Alma kunne ikke hentes. Standardkøreren bruges.",error);
      return null;
    })
  ]);
  sprint.variants={};
  // Vehicle and driver assets load independently. A missing upgrade falls
  // back to the original chassis or pilot without affecting the other.
  const variants=[
    ["max",rodlyn,max],["luna",maanesegl,luna],["freja",rosenfalk,freja],
    ["otto",tordentyr,otto],["nova",jadevinge,nova],
    ["bjorn",isbryder,bjorn],["alma",solhale,alma],["storm",skybrud,storm]
  ];
  for(const [id,vehicle,pilot] of variants){
    if(!vehicle&&!pilot)continue;
    const kart=vehicle||sprint.clone(true),chassis=kart.getObjectByName("Chassis");
    if(pilot){
      for(const name of rig)kart.getObjectByName(name)?.removeFromParent();
      chassis.add(pilot);
    }else{
      for(const name of rig)chassis.add(sprint.getObjectByName(name).clone(true));
    }
    sprint.variants[id]=kart;
  }
  return sprint;
}

// One transparent draw, limited to narrow wedges along the screen edges.
// The middle of the frame stays clear of trails even during a corner.
function speedTrails(){
  const random=rng(281),vertices=[],seeds=[],indices=[];
  for(let i=0;i<52;i++){
    const side=i%2?1:-1,y=(Math.floor(i/2)+random())/13-1;
    const phase=random(),length=.1+random()*.23,rate=.7+random()*.55;
    for(const [u,v] of [[0,0],[1,-1],[1,1]]){
      vertices.push(side,y,u);seeds.push(v,phase,length,rate);
    }
    indices.push(3*i,3*i+1,3*i+2);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute("seed",new THREE.Float32BufferAttribute(seeds,4));
  geo.setIndex(indices);
  const mat=new THREE.ShaderMaterial({
    uniforms:{travel:{value:0},strength:{value:0},turn:{value:0}},
    side:THREE.DoubleSide,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      attribute vec4 seed;
      uniform float travel, strength, turn;
      varying float alpha;
      void main(){
        float t=fract(travel*seed.w+seed.y);
        float tip=.71+.68*t*t;
        float radius=tip-(1.-position.z)*seed.z*(.25+.75*strength);
        vec2 point=mix(vec2(turn,.16),position.xy,radius);
        point.y+=seed.x*(.002+.004*strength)*radius;
        alpha=position.z*strength*smoothstep(0.,.32,t)*(.28+seed.z);
        gl_Position=vec4(point,0.,1.);
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){gl_FragColor=vec4(.76,.94,1.,alpha);}`
  });
  mat.forceSinglePass=true;
  const mesh=new THREE.Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.renderOrder=100;mesh.visible=false;
  return mesh;
}

export class KartRacer3DRenderer {
  constructor(canvas,kartModel=null,rocketModel=null){
    this.rocketModel=rocketModel;
    this.kartModel=kartModel;
    this.canvas=canvas;this.compact=matchMedia("(pointer:coarse), (max-width:760px)").matches;
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
    this.maxPixel=Math.min(devicePixelRatio||1,this.compact?1.4:1.75);
    this.renderer.setPixelRatio(this.maxPixel);this.frameTime=0;this.frames=0;
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.NeutralToneMapping;this.renderer.toneMappingExposure=1.12;
    this.renderer.shadowMap.enabled=!this.compact;this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.camera=new THREE.PerspectiveCamera(62,1,.1,420);
    this.scene=null;this.currentRace=null;this.previewDriver=null;this.time=0;this.cameraReady=false;
    this.cameraHeading=0;this.target=new THREE.Vector3();this.scratch=new THREE.Object3D();
    this.reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
    this.bank=0;this.lastAnchor=new THREE.Vector3();
    this.contextLost=false;
    canvas.addEventListener("webglcontextlost",e=>{
      e.preventDefault();this.contextLost=true;
      window.wutborgKartGame?.togglePause(true);
      window.wutborgKartGame?.showToast("Grafikken genstarter. Løbet er sat på pause.");
    });
    canvas.addEventListener("webglcontextrestored",()=>{this.environmentTarget?.dispose();this.environmentTarget=null;this.contextLost=false;this.currentRace=null;});
  }
  mesh(geometry,mat,parent,x=0,y=0,z=0){
    const mesh=new THREE.Mesh(geometry,mat);mesh.position.set(x,y,z);
    mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  box(parent,mat,x,y,z,w,h,d){return this.mesh(new THREE.BoxGeometry(w,h,d),mat,parent,x,y,z);}
  bake(group){
    group.updateMatrixWorld(true);
    const batches=new Map();
    group.traverse(o=>{
      if(!o.isMesh)return;
      const list=batches.get(o.material)||[];const geo=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld);
      list.push(geo);batches.set(o.material,list);
    });
    const result=new THREE.Group();
    for(const [mat,geos] of batches){
      const merged=mergeGeometries(geos,false);
      if(!merged)throw new Error("Kart geometry could not be batched");
      const mesh=this.mesh(merged,mat,result);mesh.receiveShadow=true;
      geos.forEach(g=>g.dispose());
    }
    group.traverse(o=>o.geometry?.dispose());return result;
  }
  disposeScene(){
    if(!this.scene)return;

    const geos=new Set(),mats=new Set(),textures=new Set();
    this.scene.traverse(o=>{
      o.shadow?.dispose?.();
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry)geos.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){
        mats.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
      }
    });
    geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  }
  ribbon(track,left,right,height,mat,alternating=false){
    const pos=[],colors=[],uv=[],color=new THREE.Color();
    // Keep each verge a fixed distance from the local asphalt edge.
    const edge=(s,offset)=>world(track.at(s,offset+Math.sign(offset)*(track.widthAt(s)-track.halfWidth)),height);
    for(let i=0;i<track.samples.length;i++){
      const s=i*track.step;
      const a=edge(s,left),b=edge(s,right);
      const c=edge(s+track.step,left),d=edge(s+track.step,right);
      const vertices=[a,b,c,b,d,c];
      color.set(alternating?(Math.floor(i/3)%2?track.palette.edge:track.palette.accent):"#ffffff");
      vertices.forEach(v=>{pos.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b);});
      uv.push(0,s/110,1,s/110,0,(s+track.step)/110,1,s/110,1,(s+track.step)/110,0,(s+track.step)/110);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const mesh=this.mesh(geo,mat,this.scene);mesh.castShadow=false;return mesh;
  }
  instance(geo,mat,entries){
    const mesh=new THREE.InstancedMesh(geo,mat,entries.length);
    const dummy=this.scratch;
    entries.forEach((p,i)=>{
      dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx||0,p.ry||0,p.rz||0,"YXZ");dummy.scale.set(p.sx||1,p.sy||1,p.sz||1);
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      if(p.color)mesh.setColorAt(i,new THREE.Color(p.color));
    });
    mesh.castShadow=true;mesh.receiveShadow=true;this.scene.add(mesh);return mesh;
  }
  sign(text,bg="#152c37",fg="#f0ffc6",width=6,height=1.3){
    const canvas=document.createElement("canvas");canvas.width=Math.min(2048,Math.round(256*width/height));canvas.height=256;
    const ctx=canvas.getContext("2d");ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,256);
    ctx.fillStyle=fg;ctx.font="900 174px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,canvas.width/2,139,canvas.width*.93);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
  }
  createRoad(track,night){
    // Share exact seam vertices with the kerbs. Full-width underlays
    // shimmer through the asphalt on the approach to the magnetic wall.
    const verge=material(track.palette.grassDark),w=track.halfWidth;
    this.ribbon(track,-w-62,-w-18,.048,verge);
    this.ribbon(track,w+18,w+62,.048,verge);
    // Paint the lane guides in road UVs, so they follow the bank and taper.
    const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=256;
    const ctx=canvas.getContext("2d"),random=rng(14);
    ctx.fillStyle=track.palette.road;ctx.fillRect(0,0,1024,256);
    const pixels=ctx.getImageData(0,0,1024,256);
    for(let x=0;x<1024;x++){
      const edge=Math.abs(x/512-1),shade=1-.28*edge**5+random()*.035;
      for(let y=0;y<256;y++){
        const grain=(random()+random()-1)*17;
        const i=(y*1024+x)*4;
        for(let c=0;c<3;c++)pixels.data[i+c]=pixels.data[i+c]*shade+grain;
      }
    }
    ctx.putImageData(pixels,0,0);
    for(const lane of [128,320,512,704,896])for(const x of [lane-26,lane+26]){
      const wear=ctx.createLinearGradient(x-21,0,x+21,0);
      wear.addColorStop(0,"#10173200");wear.addColorStop(.5,"#10173225");wear.addColorStop(1,"#10173200");
      ctx.fillStyle=wear;ctx.fillRect(x-21,0,42,256);
    }
    ctx.fillStyle=track.palette.edge;
    for(const x of [320,704])ctx.fillRect(x-4,56,8,105);
    for(const side of [1,-1]){
      ctx.setTransform(side,0,0,1,side===1?0:1024,0);
      ctx.fillStyle=track.palette.accent;ctx.fillRect(0,0,31,256);
      ctx.fillStyle=track.palette.edge;ctx.fillRect(30,0,6,256);
      for(let y=0;y<256;y+=64){
        ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(22,y+17);ctx.lineTo(22,y+36);ctx.lineTo(0,y+19);ctx.fill();
      }
    }
    const asphalt=new THREE.CanvasTexture(canvas);
    asphalt.wrapT=THREE.RepeatWrapping;asphalt.colorSpace=THREE.SRGBColorSpace;asphalt.anisotropy=8;
    asphalt.repeat.y=Math.round(track.length/210)*110/track.length;
    this.ribbon(track,-track.halfWidth,track.halfWidth,.048,material("#ffffff",{map:asphalt,roughness:track.theme==="frost"?.23:.82,metalness:track.theme==="frost"?.25:.03}));
    const curb=material("#ffffff",{vertexColors:true});
    this.ribbon(track,-track.halfWidth-18,-track.halfWidth,.048,curb,true);
    this.ribbon(track,track.halfWidth,track.halfWidth+18,.048,curb,true);
  }
  createScene(race,driver){
    this.disposeScene();this.scene=new THREE.Scene();this.scene.background=new THREE.Color(race.track.palette.sky);
    this.scene.fog=new THREE.Fog(race.track.palette.fog,race.track.theme==="coast"?32:55,218);
    this.environmentTarget??=reflectionEnvironment(this.renderer);this.scene.environment=this.environmentTarget.texture;this.scene.environmentIntensity=.65;
    this.artGlow=glowTexture();this.contactPatch=contactPatch();
    this.pulseFx=createPulseEffects();
    this.rocketClock={value:0};
    this.rocketPrototype=null;
    this.trails=speedTrails();this.scene.add(this.trails);
    this.splitTrails=[{travel:0,strength:0},{travel:0,strength:0}];this.secondView=null;this.currentRace=race;this.previewDriver=driver?.id;this.cameraReady=false;
    this.balloons=[];this.sceneryMotion=null;this.pierWheel=null;this.routeMotion=null;this.waterTime={value:0};
    this.skimmerGeometry=null;this.tornadoPool=[];
    this.karts=[];this.itemMeshes=[];this.coinMeshes=[];this.trapMeshes=[];this.shellMeshes=[];
    const track=race.track,night=track.theme==="night";
    this.scene.add(new THREE.HemisphereLight(night?0xb5cdff:0xe3f7ff,night?0x38476e:0x627752,night?1.5:1.2));
    const sun=new THREE.DirectionalLight(night?0xc2ceff:0xfff0d5,night?2.2:3.4);
    sun.position.set(-25,55,-35);sun.castShadow=!this.compact;
    sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-32;sun.shadow.camera.right=32;sun.shadow.camera.top=32;sun.shadow.camera.bottom=-32;
    sun.shadow.camera.near=.1;sun.shadow.camera.far=150;sun.shadow.bias=-.0003;sun.shadow.radius=2;sun.shadow.normalBias=.04;this.scene.add(sun);this.scene.add(sun.target);this.sun=sun;
    if(track.theme==="coast")createBoulevard(this,track);
    else this.createRoad(track,night);
    this.createStart(track);this.createScenery(track);this.createCourseFeatures(track);
    this.aquariumMotion=track.zone==="water"?buildAquarium(this,track):null;
    this.districtMotion=buildDistricts(this,track);
    this.circuitMotion=buildCircuit(this,track);
    this.turboMotion=buildTurboPads(this.scene,track);
    const preview=race.karts.length?race.karts:[{driver:driver||window.WutborgKartData.DRIVERS[0],speed:0}];
    preview.forEach(k=>{const visual=this.createKart(k.driver);
      if(track.zone==="glide"&&!visual.jade){
        const wings=new THREE.Group();
        for(const side of [-1,1]){
          const wing=this.box(wings,material(k.driver.accent),side*1.52,1.08,-.24,2.52,.1,.76);
          wing.rotation.set(0,side*.26,side*.16);
          this.box(wings,material(k.driver.color),side*2.7,1.36,-.54,.12,.43,.67);
        }
        visual.wings=wings;visual.body.add(wings);
      }
      this.karts.push(visual);this.scene.add(visual.group);});
    this.ghostMesh=null;
    if(race.ghost?.saved){
      const group=new THREE.Group(),mat=new THREE.MeshBasicMaterial({color:"#a5efff",transparent:true,opacity:.32,depthWrite:false});
      this.box(group,mat,0,.48,0,1.42,.42,2.3);this.box(group,mat,0,.40,1.05,1.05,.22,.5);
      this.box(group,mat,0,.9,-.2,.7,.6,.5);this.mesh(new THREE.SphereGeometry(.34,12,8),mat,group,0,1.45,-.2);
      for(const x of [-.8,.8])for(const z of [-.72,.72]){
        const wheel=this.mesh(new THREE.CylinderGeometry(.28,.28,.22,12),mat,group,x,.3,z);wheel.rotation.z=Math.PI/2;
      }
      this.ghostMesh=this.bake(group);this.ghostMesh.traverse(mesh=>{mesh.castShadow=false;mesh.receiveShadow=false;});this.scene.add(this.ghostMesh);
    }
    const bay=track.theme==="coast";
    const boxMat=material(bay?"#007bea":"#8af6eb",{emissive:"#36bdb4",emissiveIntensity:.35,metalness:.4,roughness:.14});
    const boxFrame=material("#efffb8",{emissive:"#8bf4cd",emissiveIntensity:.6});
    const doubleFrame=material("#fff0a2",{emissive:"#ffbf49",emissiveIntensity:.75});
    const boxes=race.itemBoxes.length?race.itemBoxes:race.state==="ready"?track.itemBoxes:[];
    if(boxes.length){
      const g=new THREE.Group();this.mesh(this.roundedGeometry(.94,.94,.94,.10),boxMat,g);
      for(const x of [-.52,.52])for(const y of [-.52,.52])this.box(g,boxFrame,x,y,0,.055,.055,1.09);
      for(const x of [-.52,.52])for(const z of [-.52,.52])this.box(g,boxFrame,x,0,z,.055,1.09,.055);
      for(const y of [-.52,.52])for(const z of [-.52,.52])this.box(g,boxFrame,0,y,z,1.09,.055,.055);
      const q=bay?this.sign("?","#0352aa","#ffffff",.8,.8):this.sign("?","#77e5ef","#154858",.66,.66);q.position.z=.483;g.add(q);
      for(let side=1;side<4;side++){const face=q.clone();face.rotation.y=side*Math.PI/2;face.position.set(Math.sin(side*Math.PI/2)*.483,0,Math.cos(side*Math.PI/2)*.483);g.add(face);}
      const template=this.bake(g);
      for(const box of boxes){
        const baked=template.clone();
        let visual=baked;
        if(box.double){
          baked.traverse(mesh=>{if(mesh.isMesh){if(mesh.material===boxFrame)mesh.material=doubleFrame;mesh.castShadow=false;}});
          baked.scale.setScalar(.76);baked.position.set(-.32,-.18,0);const twin=baked.clone(true);twin.position.set(.32,.35,0);
          visual=new THREE.Group();visual.add(baked,twin);
        }
        visual.userData.baseY=(box.elevation||0)*SCALE;
        visual.position.copy(world(box,1));const aura=softSprite(this.artGlow,box.double?0xffde89:0x8effee,box.double?2.7:2.2,.24);visual.add(aura);this.scene.add(visual);this.itemMeshes.push(visual);
      }
    }
    this.coinEntries=race.coins.length?race.coins:race.state==="ready"?track.coins:[];
    buildCoins(this);
    const particleGeo=new THREE.SphereGeometry(1,4,3),particleMat=new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.85,depthWrite:false});
    this.particles=new THREE.InstancedMesh(particleGeo,particleMat,160);this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.particles.frustumCulled=false;
    this.particleState=Array.from({length:160},()=>({life:0}));this.particleCursor=0;
    this.scene.add(this.particles);
    const skidGeometry=new THREE.PlaneGeometry(.095,.32);skidGeometry.rotateX(-Math.PI/2);
    this.skids=new THREE.InstancedMesh(skidGeometry,new THREE.MeshBasicMaterial({color:"#1c2835",transparent:true,opacity:.25,depthWrite:false}),480);
    this.skids.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.skids.frustumCulled=false;this.skidCursor=0;
    this.scratch.scale.setScalar(0);this.scratch.updateMatrix();
    for(let i=0;i<480;i++)this.skids.setMatrixAt(i,this.scratch.matrix);
    this.scene.add(this.skids);
  }
  createCourseFeatures(track){
    this.obstacleMeshes=[];
    const parts=new THREE.Group(),paint=color=>new THREE.MeshBasicMaterial({color});
    const mint=paint("#70ffbf"),yellow=paint("#ffef91"),orange=paint("#ff6927"),frame=material("#203247");
    const place=(point,h=0)=>{
      const g=new THREE.Group();
      g.position.copy(world(point,h));g.rotation.set(-Math.atan(point.slope),yaw(point.heading),0,"YXZ");
      parts.add(g);return g;
    };
    const arrows=(group,mat,w)=>{
      for(const side of [-1,1])this.box(group,mat,side*w*.5,0,0,w*1.22,.025,.21).rotation.y=side*.53;
    };
    // Sweep the turbo lane over the kerb, including its tapered approaches.
    const lane=(left,right,mat)=>{
      const positions=[];
      for(const p of track.shortcutPath){
        for(const offset of [left,right]){
          const v=world(track.at(p.s,track.shortcutOffset(p.s)+offset),.089);
          positions.push(v.x,v.y,v.z);
        }
      }
      const indices=[];
      for(let i=0;i<track.shortcutPath.length-1;i++){
        const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);
      this.mesh(geo,mat,this.scene).castShadow=false;
    };
    lane(-23,23,paint("#117b71"));lane(-26,-23,mint);lane(23,26,mint);
    for(let i=2;i<track.shortcutPath.length-1;i+=4){
      const p=track.shortcutPath[i],next=track.shortcutPath[i+1];
      arrows(place({...p,heading:Math.atan2(next.y-p.y,next.x-p.x)},.118),mint,.58);
    }
    const entry=track.shortcutPath[0];
    const marker=place(track.at(entry.s-90,-track.widthAt(entry.s-90)-70));
    this.box(marker,frame,0,.98,0,.13,1.96,.13);
    const sign=this.sign("GENVEJ","#10564e","#92ffd2",2.5,.74);
    sign.position.y=2.3;sign.rotation.y=Math.PI;marker.add(sign);
    this.runwayClock=buildJumps(this,track,parts,frame,orange,yellow);
    for(const obstacle of track.obstacles){
      const g=new THREE.Group(),moving=new THREE.Group(),kind=obstacle.kind;
      if(kind==="van"){
        const paintwork=material(track.palette.accent),glass=material("#183342");
        this.box(moving,paintwork,0,0,0,1.9,.8,1.1);
        this.box(moving,glass,0,.62,0,1.45,.57,1.04);
        this.box(moving,yellow,0,.94,0,1.55,.09,1.1);
        for(const x of [-.62,.62])for(const z of [-.55,.55])
          this.mesh(new THREE.CylinderGeometry(.28,.28,.16,10),frame,moving,x,-.36,z).rotation.x=Math.PI/2;
      }else if(kind==="ball"){
        const colors=["#ff5635","#ffefbf","#00b5c7","#ffefbf","#ffb822","#ffefbf"];
        colors.forEach((c,i)=>this.mesh(new THREE.SphereGeometry(.74,6,14,i*TAU/6,TAU/6),material(c),moving));
      }else if(kind==="drone"){
        const metal=material("#412767",{metalness:.45}),led=paint("#ff467b");
        this.mesh(new THREE.IcosahedronGeometry(.55,1),metal,moving).scale.y=.8;
        for(const side of [-1,1]){
          this.box(moving,led,.19*side,.07,-.49,.28,.11,.13).rotation.z=side*.32;
          this.box(moving,metal,.48*side,0,0,.54,.11,.16);
          this.mesh(new THREE.CylinderGeometry(.29,.23,.17,12),metal,moving,.72*side,.07,0);
          this.mesh(new THREE.TorusGeometry(.29,.052,6,16),led,moving,.72*side,.165,0).rotation.x=Math.PI/2;
        }
      }else if(kind==="log"){
        this.mesh(new THREE.CylinderGeometry(.56,.56,1.75,10),material("#693923"),moving).rotation.x=Math.PI/2;
        for(const side of [-1,1]){
          this.mesh(new THREE.CylinderGeometry(.46,.46,.03,10),material("#efb66c"),moving,0,0,side*.88).rotation.x=Math.PI/2;
          this.mesh(new THREE.TorusGeometry(.28,.035,5,12),frame,moving,0,0,side*.902);
        }
      }else{
        this.mesh(new THREE.DodecahedronGeometry(.74,1),material(kind==="snowball"?"#ebfaff":"#60414d",{flatShading:true}),moving);
        if(kind==="boulder")this.mesh(new THREE.TorusGeometry(.73,.05,5,14),orange,moving).rotation.y=.52;
      }
      const mesh=this.bake(moving);g.add(mesh);
      const ring=this.mesh(new THREE.RingGeometry(.86,1.02,24),orange,g,0,.1,0);ring.rotation.x=-Math.PI/2;
      for(const side of [-1,1]){
        if(track.inFork(obstacle.s-110,side))continue;
        const warning=place(track.at(obstacle.s-110,side*(track.widthAt(obstacle.s-110)+69)));
        this.box(warning,frame,0,1,0,.14,2,.14);
        this.box(warning,yellow,0,2,0,.98,.98,.19).rotation.z=Math.PI/4;
        this.box(warning,frame,0,2.12,-.11,.14,.45,.04);
        this.box(warning,frame,0,1.74,-.11,.15,.15,.04);
      }
      this.scene.add(g);this.obstacleMeshes.push({group:g,mesh,obstacle});
    }
    this.scene.add(this.bake(parts));
    const positions=[];for(let i=0;i<130;i++)positions.push((i*17%60)-30,2+i*13%18,(i*23%60)-30);
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    this.weather=new THREE.Points(geo,new THREE.PointsMaterial({color:track.theme==="volcano"?"#ffb759":track.theme==="frost"?"#ffffff":"#dff697",size:track.theme==="frost"?.12:.06,transparent:true,opacity:.65,depthWrite:false}));
    this.weather.visible=["volcano","frost","jungle"].includes(track.theme);this.scene.add(this.weather);
  }
  createStart(track){
    const root=new THREE.Group(),dark=material("#102047"),accent=material(track.palette.accent);
    const ivory=material("#fffdf4"),light=new THREE.MeshBasicMaterial({color:"#dcff56",toneMapped:false});
    const width=track.widthAt(0)*2*SCALE;
    const frame=new THREE.Group();root.add(frame);
    for(const side of [-1,1]){
      const x=side*(width/2+1.23);
      this.box(frame,dark,x,3.8,0,.98,7.6,1.08);
      this.box(frame,accent,x,1.24,0,1.32,2.48,1.42);
      this.box(frame,light,x,4.4,-.55,.18,4.1,.05);
      this.box(frame,accent,x-side*1.6,5.25,0,.56,4.8,.72).rotation.z=-side*.86;
      this.box(frame,ivory,x,7.2,0,1.3,2.55,1.4);
      this.box(frame,accent,x,8.52,0,1.4,.28,1.5);
    }
    this.box(frame,dark,0,7.22,0,width+2.6,2.12,.84);
    this.box(frame,light,0,6.17,0,width+2.6,.105,.94);
    this.box(frame,accent,0,8.33,0,width+2.6,.22,1);
    const banner=this.sign("WUTBORG  KART","#101f44","#d6ff42",14.2,2);
    banner.material.toneMapped=false;
    banner.position.set(0,7.24,-.44);banner.rotation.y=Math.PI;frame.add(banner);
    const front=banner.clone();front.position.z=.44;front.rotation.y=0;frame.add(front);
    for(const side of [-1,1])for(let i=0;i<12;i++)for(let row=0;row<3;row++){
      if((i+row)%2===0)this.box(frame,ivory,side*(7.6+i*.69),6.56+row*.66,0,.69,.66,.9);
    }
    const cells=Math.round(width/.67/2)*2;
    for(let row=0;row<3;row++)for(let col=0;col<cells;col++){
      this.box(frame,(row+col)%2?dark:ivory,-width/2+(col+.5)*width/cells,.065,(row-1)*.65,width/cells,.028,.65);
    }
    frame.position.copy(world(track.start));frame.rotation.y=yaw(track.heading);
    for(let i=0;i<8;i++){
      const {s,offset}=window.WutborgKartData.gridSlot(track,i),point=track.at(s,offset);
      const slot=new THREE.Group();slot.position.copy(world(point,.07));slot.rotation.y=yaw(point.heading);root.add(slot);
      for(const side of [-1,1])this.box(slot,ivory,side*1.46,0,.95,.1,.015,1.72);
      this.box(slot,ivory,0,0,1.78,2.94,.015,.11);
      this.box(slot,accent,0,0,-1.73,2.95,.015,.19);
    }
    // A series of pennants over each straight gives the driver a visual speed cue.
    const flags=[accent,light,ivory,material("#008ef5")];
    const triangle=new THREE.BufferGeometry();
    triangle.setAttribute("position",new THREE.Float32BufferAttribute([-.54,0,0, 0,-1.23,.14, .54,0,0],3));
    triangle.computeVertexNormals();
    const fabric=flags.map(m=>new THREE.MeshBasicMaterial({color:m.color,side:THREE.DoubleSide,toneMapped:false}));
    for(const s of [745,1160,track.length-570]){
      const p=track.at(s),span=(track.widthAt(s)+81)*SCALE;
      const rig=new THREE.Group();rig.position.copy(world(p));rig.rotation.y=yaw(p.heading);root.add(rig);
      for(const side of [-1,1]){
        this.box(rig,dark,side*span,4.4,0,.15,9,.15);
        this.box(rig,accent,side*span,6.54,0,.24,4,.24);
      }
      const n=Math.floor(span*2/1.26);
      for(let j=0;j<n;j++){
        const x=(2*(j+.5)/n-1)*span,y=6.9+1.78*(x/span)**2;
        const roll=Math.atan(3.56*x/(span*span));
        this.box(rig,dark,x,y,0,2*span/n*1.04,.046,.046).rotation.z=roll;
        this.mesh(triangle.clone(),fabric[j%4],rig,x,y,0).rotation.z=roll;
      }
    }
    this.scene.add(this.bake(root));
  }
  createScenery(track){createLandscape(this,track);}
  roundedGeometry(w,h,d,r=.09){
    r=Math.min(r,w/4,h/4,d/4);
    const x=w/2-r,y=h/2-r,c=r*.5,shape=new THREE.Shape();
    shape.moveTo(-x+c,-y);shape.lineTo(x-c,-y);shape.quadraticCurveTo(x,-y,x,-y+c);
    shape.lineTo(x,y-c);shape.quadraticCurveTo(x,y,x-c,y);shape.lineTo(-x+c,y);
    shape.quadraticCurveTo(-x,y,-x,y-c);shape.lineTo(-x,-y+c);shape.quadraticCurveTo(-x,-y,-x+c,-y);
    const geo=new THREE.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3,steps:1,curveSegments:4});
    geo.translate(0,0,-(d-2*r)/2);geo.computeVertexNormals();return geo;
  }
  createKart(driver){
    if(this.kartModel)return this.createBlenderKart(driver);
    const group=new THREE.Group(),body=new THREE.Group(),parts=new THREE.Group();
    const paint=new THREE.MeshPhysicalMaterial({color:driver.color,roughness:.28,metalness:.22,clearcoat:1,clearcoatRoughness:.2});
    const accent=material(driver.accent,{roughness:.36}),dark=material("#182735",{roughness:.86});
    const metal=material("#bad0d7",{metalness:.8,roughness:.23}),visor=material("#103d52",{metalness:.65,roughness:.1});
    const round=(mat,x,y,z,w,h,d,r=.10)=>this.mesh(this.roundedGeometry(w,h,d,r),mat,parts,x,y,z);
    round(dark,0,.27,0,1.22,.2,2.12,.07);
    round(paint,0,.43,.17,1.13,.40,1.82,.14);
    const nose=round(paint,0,.43,.99,1.28,.26,.62,.10);nose.rotation.x=.1;
    round(accent,0,.655,.72,.18,.025,.87,.006);
    round(dark,0,.70,-.35,.61,.59,.55,.10);
    round(accent,0,.96,-.58,.49,.19,.1,.035);
    for(const side of [-1,1]){
      round(paint,side*.69,.42,-.22,.32,.32,.95,.09);
      round(accent,side*.85,.44,-.22,.015,.065,.60,.004);
      round(dark,side*.40,.77,-.99,.075,.61,.12,.02);
      const suspension=this.mesh(new THREE.CylinderGeometry(.035,.035,1.43,8),metal,parts,0,.3,side*.65);suspension.rotation.z=Math.PI/2;
      const lamp=material("#f9ffdc",{emissive:"#e4ffac",emissiveIntensity:.6});
      round(lamp,side*.39,.47,1.31,.22,.06,.027,.009);
      round(material("#ff5b56",{emissive:"#fc3930",emissiveIntensity:.65}),side*.40,.49,-.98,.18,.06,.028,.008);
    }
    round(paint,0,1.12,-1.04,1.57,.13,.45,.045);
    for(const side of [-1,1])round(paint,side*.76,1.15,-1.04,.07,.21,.47,.02);
    round(accent,0,1.19,-1.04,.23,.015,.36,.004);
    round(metal,0,.29,-1.13,1.36,.1,.1,.03);
    // Tailored suit, gloves, helmet trim and a glossy wraparound visor.
    this.mesh(new THREE.CapsuleGeometry(.235,.29,4,12),accent,parts,0,.97,-.21);
    this.mesh(new THREE.SphereGeometry(.345,24,16),paint,parts,0,1.49,-.13);
    const stripe=this.mesh(new THREE.SphereGeometry(.350,20,12,0,TAU,0,.48),accent,parts,0,1.49,-.13);stripe.rotation.x=.12;
    const face=this.mesh(new THREE.SphereGeometry(.354,20,12,0,Math.PI,.85,.92),visor,parts,0,1.49,-.13);face.rotation.y=0;
    const glint=this.mesh(new THREE.SphereGeometry(.357,12,6,0,.80,.94,.08),material("#bcf3f4",{metalness:.5,roughness:.15}),parts,0,1.49,-.13);glint.rotation.y=.9;
    for(const side of [-1,1]){
      const arm=this.mesh(new THREE.CapsuleGeometry(.095,.31,3,9),accent,parts,side*.27,1.07,.14);arm.rotation.x=.67;
      this.mesh(new THREE.SphereGeometry(.11,10,7),dark,parts,side*.24,.94,.31);
      const pipe=this.mesh(new THREE.CylinderGeometry(.105,.105,.36,12),metal,parts,side*.43,.42,-1.11);pipe.rotation.x=Math.PI/2;
      const opening=this.mesh(new THREE.CircleGeometry(.08,12),dark,parts,side*.43,.42,-1.30);opening.rotation.y=Math.PI;
    }
    const steering=this.mesh(new THREE.TorusGeometry(.21,.032,8,16),dark,parts,0,.98,.39);steering.rotation.x=.65;
    const number=String(window.WutborgKartData.DRIVERS.indexOf(driver)+1).padStart(2,"0");
    const plate=this.sign(number,driver.color,"#ffffff",.35,.24);plate.position.set(0,.52,-.76);plate.rotation.y=Math.PI;parts.add(plate);
    body.add(this.bake(parts));group.add(body);
    const wheels=[],rubber=material("#19212b",{roughness:.98});
    for(const z of [-.68,.74])for(const x of [-.80,.80]){
      const pivot=new THREE.Group();pivot.position.set(x,.32,z);
      const pieces=new THREE.Group();
      const tire=this.mesh(new THREE.TorusGeometry(.235,.105,10,20),rubber,pieces);tire.rotation.y=Math.PI/2;tire.scale.z=1.25;
      const hub=this.mesh(new THREE.CylinderGeometry(.19,.19,.25,16),metal,pieces);hub.rotation.z=Math.PI/2;
      for(const side of [-1,1]){
        const disk=this.mesh(new THREE.CircleGeometry(.145,16),dark,pieces,side*.132,0,0);disk.rotation.y=side*Math.PI/2;
        for(let i=0;i<5;i++){
          const a=i/5*TAU,spoke=this.box(pieces,metal,side*.14,Math.sin(a)*.065,Math.cos(a)*.065,.025,.035,.15);spoke.rotation.x=-a;
        }
        const cap=this.mesh(new THREE.SphereGeometry(.065,10,6),accent,pieces,side*.15,0,0);cap.scale.x=.3;
      }
      for(let tread=0;tread<20;tread++){const a=tread/20*TAU;const strip=this.box(pieces,dark,0,Math.sin(a)*.327,Math.cos(a)*.327,.22,.035,.045);strip.rotation.x=-a;}
      const wheel=this.bake(pieces);pivot.add(wheel);body.add(pivot);wheels.push({pivot,front:z>0,wheel});
    }
    return this.addKartEffects({group,body,wheels});
  }
  createBlenderKart(driver){
    const variant=this.kartModel.variants?.[driver.id];
    const group=new THREE.Group(),body=new THREE.Group(),asset=(variant||this.kartModel).clone(true);
    // Every scene owns its GPU resources; rebuilding a course cannot dispose the
    // template or another kart's geometry/materials. Reuse within this one kart.
    const geometries=new Map(),materials=new Map();
    let tailLamps;
    asset.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(!geometries.has(mesh.geometry))geometries.set(mesh.geometry,mesh.geometry.clone());
      mesh.geometry=geometries.get(mesh.geometry);
      const source=mesh.material;
      if(!materials.has(source)){
        const mat=source.clone();
        if(source.name==="TailLamps")tailLamps=mat;
        if(source.name==="Paint")mat.color.set(driver.color);
        if(source.name==="Accent")mat.color.set(driver.accent);
        materials.set(source,mat);
      }
      mesh.material=materials.get(source);mesh.castShadow=true;mesh.receiveShadow=true;
      if(source.name==="Opal"){
        tintOpal(mesh.geometry);
        mesh.material.vertexColors=true;
        mesh.material.emissive.setHex(0x124855);
        mesh.material.emissiveIntensity=.38;
      }
    });
    body.add(asset);group.add(body);
    const wheels=["FL","FR","RL","RR"].map(name=>{
      const pivot=asset.getObjectByName(`Wheel_${name}`),wheel=new THREE.Group();
      // Keep steering at the axle and spin in a separate local frame.
      while(pivot.children.length)wheel.add(pivot.children[0]);
      pivot.add(wheel);return {pivot,wheel,front:name.startsWith("F"),radius:.342};
    });
    const number=String(window.WutborgKartData.DRIVERS.indexOf(driver)+1).padStart(2,"0");
    const fans=["Fan_L","Fan_R"].map(name=>asset.getObjectByName(name)).filter(Boolean);
    const turbines=fans.length===2?{fans,ring:[...materials.values()].find(m=>m.name==="Combustion")}:null;
    const sails=["Sail_L","Sail_R"].map(name=>asset.getObjectByName(name)).filter(Boolean);
    const moon=sails.length===2?{sails,drive:[...materials.values()].find(m=>m.name==="MoonDrive")}:null;
    const propeller=asset.getObjectByName("Propeller"),impeller=asset.getObjectByName("Impeller");
    const burner=[...materials.values()].find(m=>m.name==="Afterburner");
    const falcon=propeller&&impeller&&burner?{propeller,impeller,burner}:null;
    const flywheel=asset.getObjectByName("Flywheel");
    const dynamo=[...materials.values()].find(m=>m.name==="Dynamo");
    const bull=flywheel&&dynamo?{flywheel,dynamo}:null;
    const panels=["CrownL","CrownR","PetalL","PetalR"].map(name=>asset.getObjectByName(name));
    const light=[...materials.values()].find(m=>m.name==="Lucent");
    const jade=light&&panels.every(Boolean)?{panels,light}:null;
    const pair=(prefix,materialName)=>{
      const left=asset.getObjectByName(prefix+"L"),right=asset.getObjectByName(prefix+"R");
      const glow=[...materials.values()].find(m=>m.name===materialName);
      return left&&right&&glow?{left,right,glow}:null;
    };
    const polar=pair("Spot","PolarLight"),solar=pair("Fin","Sunrise");
    const thunder=pair("Foil","Plasma");
    if(thunder){
      thunder.rotor=asset.getObjectByName("Rotor");
      const badge=this.sign(driver.name.toUpperCase()+"  "+number,"#08132f","#e1fbff",.625,.143);
      badge.rotation.y=Math.PI;badge.position.set(0,.935,-1.49);
      body.add(badge);
    }else if(polar||solar){
      const badge=this.sign(driver.name.toUpperCase()+"  "+number,polar?"#0a1a36":"#300e2d",polar?"#e1faff":"#ffe1a3",.578,.133);
      badge.rotation.y=Math.PI;
      badge.position.set(0,polar ? .385:.333,polar?-1.534:-1.494);
      body.add(badge);
    }else if(jade){
      const badge=this.sign(driver.name.toUpperCase()+"  "+number,"#101435","#a9ffda",.502,.126);
      badge.rotation.y=Math.PI;badge.position.set(0,.413,-1.47);
      body.add(badge);
    }else if(bull){
      const badge=this.sign(driver.name.toUpperCase()+"  "+number,"#0b151e","#ffd055",.714,.165);
      badge.rotation.y=Math.PI;badge.position.set(0,.829,-1.453);
      body.add(badge);
    }else if(falcon){
      const badge=this.sign(driver.name.toUpperCase()+"  "+number,"#121c34","#fff1d2",.748,.164);
      badge.rotation.y=Math.PI;badge.position.set(0,1.121,-1.429);
      body.add(badge);
    }else if(moon){
      const badge=this.sign(driver.name.toUpperCase()+"  "+number,"#100e31","#afffff",.488,.14);
      badge.rotation.y=Math.PI;badge.position.set(0,.613,-1.471);
      body.add(badge);
    }else if(turbines){
      const numberPlate=this.sign(number,"#101a30","#fff4d8",.286,.331);
      numberPlate.rotation.x=-Math.atan2(.57,.165);
      numberPlate.position.set(0,.676,.885);
      const badge=this.sign(driver.name.toUpperCase()+"  "+number,"#08132a","#ffd65b",.56,.127);
      badge.rotation.y=Math.PI;badge.position.set(0,.716,-1.449);
      body.add(numberPlate,badge);
    }else{
      const plate=this.sign(number,"#13202d",driver.accent,.275,.36);
      plate.rotation.x=-Math.atan2(.66,.264);
      plate.position.set(0,.691,.87);
      const wing=this.sign(driver.name.toUpperCase()+"  "+number,"#13202d",driver.accent,1.08,.285);
      wing.rotation.order="YXZ";
      wing.rotation.y=Math.PI;
      wing.rotation.x=-Math.atan2(.24,.18);
      wing.position.set(0,1.106,-1.245);
      body.add(plate,wing);
    }
    const [head,torso,left,right]=["Head","Body","Left","Right"].map(n=>asset.getObjectByName("Pilot"+n));
    const rig=pilotRigs[driver.id];
    const eyes=rig&&asset.getObjectByName(rig.eyes);
    const plume=rig?.plume&&asset.getObjectByName(rig.plume);
    const blinkOffset=rig?.blinkOffset||0;
    const scarf=asset.getObjectByName("MaxScarf");
    const ears=asset.getObjectByName("LunaEarL")&&["L","R"].map(side=>asset.getObjectByName("LunaEar"+side));
    if(head){
      if(eyes){
        for(const pivot of [head,torso,left,right,eyes,plume,...(ears||[]),scarf])if(pivot)addPilotDetailLevels(pivot);
        head.attach(eyes);
        if(plume)head.attach(plume);
        ears?.forEach(ear=>head.attach(ear));
        if(scarf)torso.attach(scarf);
      }
      torso.attach(head);torso.attach(left);torso.attach(right);
      const trim=material(driver.accent,{metalness:.32,roughness:.36});
      // Individual racing crests attached in helmet space.
      const crest=(geometry,x,y,z,lean=0)=>{this.mesh(geometry,trim,head,x,y,z).rotation.z=lean;};
      switch(driver.id){
        case "max":if(!eyes)for(const side of [-1,1])crest(new THREE.BoxGeometry(.06,.17,.36),side*.16,.62,0,-side*.28);break;
        case "luna":if(!ears)crest(new THREE.TorusGeometry(.24,.044,6,18,4.6),0,.72,0,.84);break;
        case "freja":if(!eyes)for(const side of [-1,1])crest(new THREE.ConeGeometry(.15,.32,4),side*.26,.61,0,-side*.35);break;
        case "otto":if(!eyes)crest(new THREE.BoxGeometry(.78,.075,.19),0,.54,-.27);break;
        case "nova":if(!eyes)crest(new THREE.OctahedronGeometry(.2),0,.78,0);break;
        case "bjorn":if(!eyes)for(const side of [-1,1])crest(new THREE.SphereGeometry(.15,10,7),side*.32,.56,0);break;
        case "alma":if(!eyes)for(let i=-2;i<=2;i++)crest(new THREE.SphereGeometry(.1,8,6),i*.13,.71-i*i*.028,0);break;
        case "storm":if(!plume)for(let i=-1;i<=1;i++)crest(new THREE.ConeGeometry(.115,.34,5),0,.7,i*.18);break;
      }
    }
    const parts={turbines,moon,falcon,bull,jade,polar,solar,thunder};
    return {...this.addKartEffects({group,body,wheels,...parts}),...parts,tailLamps,
      pilot:head&&{head,torso,left,right,eyes,scarf,ears,plume,blinkOffset}};
  }
  updateFalcon(falcon,speed,boost,dt){
    const {propeller,impeller,burner}=falcon;
    const power=Math.min(1,Math.abs(speed)/680);
    if(!this.reducedMotion.matches){
      propeller.rotation.z+=dt*(2+power*19+(boost?6:0));
      impeller.rotation.z-=dt*(1.15+power*6+(boost?3:0));
    }
    burner.emissive.setHex(boost?0xffab29:0xff1854);
    burner.emissiveIntensity=boost?3.9:.59+power;
  }
  updateBull(bull,speed,boost,dt){
    const power=Math.min(1,Math.abs(speed)/710);
    if(!this.reducedMotion.matches)bull.flywheel.rotation.z+=dt*(1.4+power*9+(boost?4:0));
    bull.dynamo.emissiveIntensity=boost?4:.56+power;
  }
  updatePolar(polar,turn,boost,dt){
    const target=this.reducedMotion.matches?0:-THREE.MathUtils.clamp(turn,-1,1)*.43;
    const angle=damp(polar.left.rotation.y,target,12,dt);
    polar.left.rotation.y=polar.right.rotation.y=angle;
    polar.glow.emissiveIntensity=boost?3.9:.92;
  }
  updateThunder(thunder,speed,boost,dt){
    const power=Math.min(1,Math.abs(speed)/710),motion=!this.reducedMotion.matches;
    const target=motion?(boost ? .37:.09*power):0;
    const angle=damp(thunder.right.rotation.z,target,boost?10:7,dt);
    thunder.right.rotation.z=angle;
    thunder.left.rotation.z=-angle;
    if(motion&&thunder.rotor)thunder.rotor.rotation.z+=dt*(1.8+power*7+(boost?5:0));
    thunder.glow.emissiveIntensity=boost?3.5:.86+power*.69;
  }
  updateSolar(solar,speed,boost,dt){
    const power=Math.min(1,Math.abs(speed)/680);
    const target=this.reducedMotion.matches?0:boost ? .44:.11*power;
    const angle=damp(solar.left.rotation.z,target,boost?9:6,dt);
    solar.left.rotation.z=angle;
    solar.right.rotation.z=-angle;
    solar.glow.emissiveIntensity=boost?3.6:.74+power*.65;
  }
  updateJade(jade,turn,boost,flight,dt){
    const moving=!this.reducedMotion.matches;
    const spread=moving?flight:0,sweep=moving&&boost?1-flight:0;
    const bank=moving?THREE.MathUtils.clamp(turn,-1,1)*.085:0;
    for(let i=0;i<4;i++){
      const wing=jade.panels[i],side=i%2?1:-1,upper=i<2;
      const lift=upper?-.46*spread:.036*spread;
      wing.rotation.z=damp(wing.rotation.z,side*lift+bank,10,dt);
      wing.rotation.y=damp(wing.rotation.y,side*(sweep*(upper ? .56:.35)-spread*(upper ? .65:.16)),9,dt);
      wing.rotation.x=damp(wing.rotation.x,sweep*(upper?-.39:-.16),10,dt);
    }
    jade.light.emissiveIntensity=boost?3.5:.72+flight*.98;
  }
  boostJet(body,x,y,z,style="gold"){
    // Colour rings run from the white-hot throat to the transparent tip.
    const profile=[[.229,0],[.259,.135],[.17,.54],[.134,.69],[.01,1.25]];
    const jet=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),18);
    const {palette,radius,halo,size}=jetStyles[style];
    const colors=[];
    for(let i=0;i<jet.attributes.position.count;i++){
      colors.push(...palette[i%profile.length]);
    }
    jet.setAttribute("color",new THREE.Float32BufferAttribute(colors,4));
    const flame=this.mesh(jet,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}),body,x,y,z);
    flame.scale.set(radius,1,radius);
    flame.rotation.x=-Math.PI/2;flame.castShadow=false;flame.visible=false;
    const flare=softSprite(this.artGlow,halo,size,.78);
    flare.position.set(x,y,z-.249);flare.visible=false;body.add(flare);
    return [flame,flare];
  }
  addKartEffects({group,body,wheels,turbines,moon,falcon,bull,jade,polar,solar,thunder}){
    const flames=[];
    if(thunder)flames.push(...this.boostJet(body,0,.49,-1.569,"arc"));
    if(polar)for(const x of [-.687,.687])flames.push(...this.boostJet(body,x,.414,-1.544,"frost"));
    if(solar)for(const x of [-.514,.514])flames.push(...this.boostJet(body,x,.385,-1.568,"sunset"));
    if(falcon)flames.push(...this.boostJet(body,0,.458,-1.555));
    if(bull)for(const x of [-.52,.52])flames.push(...this.boostJet(body,x,.378,-1.581,"blue"));
    if(jade)for(const x of [-.465,.465])flames.push(...this.boostJet(body,x,.361,-1.565,"jade"));
    const [offset,height,tip]=moon?[.511,.383,-1.526]:turbines?[.389,.435,-1.515]:[.43,.42,-1.225];
    if(!flames.length)for(const side of [-1,1]){
      const flame=this.mesh(new THREE.ConeGeometry(.18,.95,10),new THREE.MeshBasicMaterial({color:"#7cecff"}),body,side*offset,height,tip-.475);
      if(moon){flame.scale.set(1.19,1,.71);flame.material.color.setHex(0xb9f9ff);}
      flame.rotation.x=-Math.PI/2;flame.visible=false;flames.push(flame);
      const flare=softSprite(this.artGlow,moon?0x3fdbff:0x63dfff,1.4,.7);flare.position.set(side*offset,height,tip-.225);body.add(flare);flare.visible=false;flames.push(flare);
    }
    const shield=this.mesh(new THREE.SphereGeometry(1.45,24,16),energyShieldMaterial("#ffe88f",.22),group,0,.8,0);shield.visible=false;shield.castShadow=false;
    const shadow=this.mesh(new THREE.PlaneGeometry(3.77,3.77),new THREE.MeshBasicMaterial({map:this.contactPatch,color:"#071824",transparent:true,opacity:.5,depthWrite:false}),this.scene);
    shadow.rotation.x=-Math.PI/2;shadow.scale.y=1.28;shadow.renderOrder=1;shadow.castShadow=false;
    const guard=new THREE.Group();guard.position.set(0,.62,-52*SCALE);guard.visible=false;group.add(guard);
    const held=this.mesh(new THREE.DodecahedronGeometry(.30,1),material("#89efbb",{metalness:.3,emissive:"#335847",emissiveIntensity:.5}),guard);held.castShadow=false;
    const halo=this.mesh(new THREE.TorusGeometry(.43,.025,5,24),new THREE.MeshBasicMaterial({color:"#b2ffe4"}),guard);halo.rotation.x=Math.PI/2;halo.castShadow=false;
    const wave=this.mesh(new THREE.TorusGeometry(1,.018,5,48),new THREE.MeshBasicMaterial({color:"#ffb1e7",transparent:true,opacity:.7,depthWrite:false}),group,0,.2,0);wave.rotation.x=Math.PI/2;wave.castShadow=false;wave.visible=false;
    // A single instanced draw per sliding kart. Local contacts also follow the magnetic wall.
    const sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
      new THREE.MeshBasicMaterial({toneMapped:false,transparent:true,depthWrite:false}),24);
    sparks.frustumCulled=false;sparks.visible=false;sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const hubs=[-1,1].map(side=>{
      const glow=softSprite(this.artGlow,"#ffffff",1.3,.76);
      glow.position.set(side*.91,.22,-1.03);glow.visible=false;group.add(glow);return glow;
    });
    group.add(sparks);
    return {group,body,wheels,flames,shield,guard,held,halo,wave,sparks,hubs,shadow,wake:makeWake(group)};
  }
  syncProjectiles(race,t){
    this.rocketClock.value=this.reducedMotion.matches?0:t;
    this.pulseFx??=createPulseEffects();
    this.pulseFx.clock.value=this.rocketClock.value;
    syncImpacts(this.scene,this.pulseFx,race,this.reducedMotion.matches);
    while(this.shellMeshes.length<race.shells.length)this.shellMeshes.push({});
    // Projectiles are removed and reordered by the simulation. Never infer
    // the item type from the previous occupant of a render slot.
    this.shellMeshes.forEach((slot,i)=>{
      const s=race.shells[i],isRocket=s&&(s.rocket||s.homing);
      const flying=Boolean(isRocket&&this.rocketModel);
      if(slot.pulse)slot.pulse.visible=Boolean(s)&&!isRocket;
      if(slot.trail)slot.trail.visible=false;
      if(slot.fallback)slot.fallback.visible=Boolean(isRocket&&!flying);
      if(slot.rocket)slot.footprint.visible=slot.rocket.visible=flying;
      if(!s)return;
      const road=race.track.nearest(s.x,s.y,s.roadIndex);
      const anchor=world({...s,elevation:road.elevation});
      if(flying){
        if(!slot.rocket){
          this.rocketPrototype??=makeRocket(this.rocketModel,this.artGlow,this.rocketClock);
          slot.rocket=this.rocketPrototype.clone();
          slot.footprint=rocketFootprint(this.artGlow);
          this.scene.add(slot.rocket,slot.footprint);
        }
        placeRocket(slot.rocket,slot.footprint,race.track,s,road,anchor,this.rocketClock.value);
      }else if(isRocket){
        const m=slot.fallback??=this.mesh(new THREE.IcosahedronGeometry(.38,1),
          material("#ff8175",{emissive:"#ba382b",emissiveIntensity:.8}),this.scene);
        m.position.copy(anchor);m.position.y+=.45;m.rotation.set(t*5,t*7,0);
      }else{
        placePulse(this.scene,this.pulseFx,slot,s,race.track,road,anchor,this.karts?.[s.owner?.index],this.reducedMotion.matches);
      }
    });
  }
  updateSparks(e,k,time){
    const {driftStages,driftLevel}=window.WutborgKartData;
    const level=k.drifting&&!k.airHeight&&!k.offroad?driftLevel(k.driftTimer):0;
    const stage=driftStages[level];
    for(const glow of e.hubs){
      glow.visible=level>0;
      if(level){
        glow.material.color.set(stage.color);
        const size=.95+level*.32;
        glow.scale.set(size,size*.72,1);
      }
    }
    const sparks=e.sparks;
    sparks.visible=level>0&&!this.reducedMotion.matches;
    if(!sparks.visible)return;
    const dummy=this.scratch;
    sparks.material.color.set(stage.color);
    sparks.count=6+level*6;
    for(let i=0;i<sparks.count;i++){
      const side=i%2?1:-1,phase=(time*3.9+i*.618)%1,spread=.32+.27*Math.sin(i*42);
      const length=phase*(.92+.32*level);
      const outward=side*spread-(k.slipAngle||0);
      dummy.position.set(side*.88+outward*length,.14+phase*(1-phase)*(.66+Math.cos(i)*.46),-.94-length);
      dummy.rotation.set((.5-phase)*.82,-Math.atan(outward),0,"YXZ");
      const size=.04*(1-phase*.82);
      dummy.scale.set(size,size,.09+size*4);dummy.updateMatrix();
      sparks.setMatrixAt(i,dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
  }
  emitParticle(position,color,vx=0,vz=0){
    const p=this.particleState[this.particleCursor++%this.particleState.length];
    Object.assign(p,{x:position.x,y:position.y,z:position.z,vx,vy:.6+Math.random(),vz,life:.32+Math.random()*.3,maxLife:.65,color});
  }
  sync(race,dt,options){
    const t=this.time,preview=!race.player;
    if(this.ghostMesh){
      const renderTime=race.elapsed-(options.paused?0:(1-(options.alpha??1))/60),pose=race.ghost.pose(Math.max(0,renderTime));
      this.ghostMesh.visible=Boolean(pose);
      if(pose){this.ghostMesh.position.copy(world(pose,.04+pose.airHeight*SCALE));this.ghostMesh.rotation.set(0,yaw(pose.heading),0);}
    }
    this.obstacleMeshes.forEach(({group,mesh,obstacle})=>{
      const p=race.track.obstacleAt(obstacle,race.elapsed);
      group.position.copy(world(p));group.rotation.set(-Math.atan(p.slope),yaw(p.heading),0,"YXZ");
      const drone=obstacle.kind==="drone",radius=obstacle.kind==="log"?.56:.74;
      mesh.position.y=drone?1.06+Math.sin(race.elapsed*4)*.13:radius+.055;
      mesh.rotation.z=obstacle.kind==="van"?0:drone?Math.sin(race.elapsed*2)*.18:race.track.obstacleOffset(obstacle,race.elapsed)*SCALE/radius;
    });
    if(this.weather){this.weather.position.copy(world(race.player||race.track.start));const pos=this.weather.geometry.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,2+(i*13+t*(race.track.theme==="volcano"?1.4:-1.2)+2000)%18);pos.needsUpdate=true;}
    this.runwayClock.value=this.reducedMotion.matches?0:t;
    const sceneryTime=this.reducedMotion.matches?0:t;
    this.aquariumMotion?.(sceneryTime);
    this.districtMotion?.(sceneryTime);
    this.circuitMotion?.(sceneryTime);
    this.turboMotion(t,dt,race.karts,this.reducedMotion.matches);
    this.waterTime.value=t;this.routeMotion?.(this.reducedMotion.matches?0:t);
    this.balloons.forEach((b,i)=>{b.group.position.y=b.y+Math.sin(t*.55+i)*.45;b.group.rotation.z=Math.sin(t*.3+i)*.03;});
    this.sceneryMotion?.(this.reducedMotion.matches?0:t);
    this.pierWheel?.(t*.16);
    this.pulseFx.clock.value=this.reducedMotion.matches?0:t;
    const list=preview?[{driver:options.driver,...race.track.at(64,24),speed:0,visualSteer:0}]:race.karts;
    list.forEach((k,i)=>{
      const e=this.karts[i];if(!e)return;
      const pose=renderPose(k,options.alpha);
      e.group.position.copy(world(pose,.04+(pose.airHeight||0)*SCALE));
      if(e.wings)e.wings.visible=Boolean(k.gliding);
      const bank=k.road?.bank||0;
      if(bank){
        const {normal}=race.track.frameAt(k.road.s,k.road.lateral);
        const up=new THREE.Vector3(...normal),front=new THREE.Vector3(Math.cos(pose.heading),0,Math.sin(pose.heading));
        front.projectOnPlane(up).normalize();
        e.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up,front),up,front));
      }else e.group.rotation.set(-Math.atan(k.slope||0),yaw(pose.heading),0,"YXZ");
      const lift=pose.airHeight||0,flying=Math.min(1,lift/85);
      // Leave the contact shadow on the road, including its banking, as the kart pitches up.
      const gap=lift?race.track.routeAt(k.road)?.gap:null;
      e.shadow.visible=!(gap&&k.road.s>gap.from&&k.road.s<gap.to);
      e.shadow.material.opacity=(this.compact?.64:.43)*(1-.68*flying);
      e.shadow.position.copy(e.group.position);
      e.shadow.position.y+=.095-lift*SCALE;
      e.shadow.quaternion.copy(e.group.quaternion);
      e.shadow.rotateX(-Math.PI/2);
      if(flying){
        const pitch=THREE.MathUtils.clamp((k.airVelocity||0)/1300,-.22,.29);
        e.group.rotateX(-pitch*flying);
      }
      e.wake.visible=lift>12&&!this.reducedMotion.matches;
      if(e.wake.visible){
        const u=e.wake.material.uniforms;
        u.clock.value=t;u.strength.value=Math.min(1,(lift-12)/80);
        u.climb.value=THREE.MathUtils.clamp((k.airVelocity||0)/440,-1,1);
      }
      if(k.landingTimer>0&&!e.landed&&!this.reducedMotion.matches&&!options.paused){
        for(let j=0;j<20;j++){
          const a=j*TAU/20;
          this.emitParticle(e.group.position,k.failedLanding?"#ff774f":j%3?"#d5faff":"#ffdc80",Math.cos(a)*7,Math.sin(a)*7);
        }
      }
      e.landed=k.landingTimer>0;
      const trick=k.airbornePose?.();
      const motion=!this.reducedMotion.matches;
      const chassis=e.body.userData;
      chassis.pitch=damp(chassis.pitch||0,THREE.MathUtils.clamp((k.longitudinalAcceleration||0)/440,-1,1)*.065,8,dt);
      chassis.roll=damp(chassis.roll||0,-THREE.MathUtils.clamp((k.lateralAcceleration||0)/760,-1,1)*.12,8,dt);
      const spin=k.failedLanding?(motion?k.landingAngle:.22*Math.sin(k.spinTimer*12)):
        k.spinTimer>0?Math.sin(k.spinTimer*16)*Math.PI:0;
      e.body.rotation.set(chassis.pitch,spin,chassis.roll);
      e.body.position.set(0,0,0);
      if(k.tornadoSpin&&k.spinTimer){
        const u=1-k.spinTimer/window.WutborgKartData.ITEM_TYPES.tornado.spin;
        const arc=Math.sin(Math.PI*u);
        e.body.rotation.set(chassis.pitch+arc*.16,motion?k.tornadoSpin*2*TAU*u*(2-u):0,arc*k.tornadoSpin*(motion?.53:.15));
        e.body.position.y=arc*(motion?1.95:.18);
      }else if(k.starRoll&&k.spinTimer){
        const phase=1-k.spinTimer/.9,arc=4*phase*(1-phase);
        const turn=phase*phase*(3-2*phase)*TAU*k.starRoll;
        e.body.rotation.set(chassis.pitch,motion?turn:0,motion?turn:arc*.22);
        e.body.position.set(0,-.8,0).applyQuaternion(e.body.quaternion);
        e.body.position.y+=.8+arc*(motion?1.18:.12);
      }else if(trick){
        const pitch=motion?trick.pitch:.12*Math.sin(trick.pitch);
        const roll=motion?trick.roll:.18*Math.sin(trick.roll);
        // Keep the centre of mass on the flight path while the wheels swing over it.
        e.body.rotation.set(pitch,0,roll);
        e.body.position.set(0,-.83,0).applyQuaternion(e.body.quaternion);
        e.body.position.y+=.83;
        e.body.rotation.x+=chassis.pitch;
        e.body.rotation.z+=chassis.roll;
      }
      e.body.position.y+=(k.hop>0?Math.sin(k.hop/.25*Math.PI)*.25:0)+Math.sin(t*17+i)*Math.min(k.speed/18000,.02)-(k.landingTimer>0?Math.sin(k.landingTimer/.32*Math.PI)*.045:0);
      if(e.pilot){
        const {head,torso,left,right,eyes,scarf,ears,plume,blinkOffset}=e.pilot,turn=k.steer||0;
        const jump=Math.min(1,(k.airHeight||0)/60),hit=k.spinTimer||k.impactTimer?1:0;
        const cheer=k.finished&&k.rank===1?1:Math.sin(Math.PI*(k.passTimer||0)/.55)*.54;
        const pose=(part,axis,value)=>part.rotation[axis]=damp(part.rotation[axis],value,11,dt);
        pose(torso,"z",turn*.13);pose(torso,"x",hit*.28-jump*.13);
        pose(head,"y",-.46*turn+.52*cheer);pose(head,"x",.22*hit-.2*jump);
        if(eyes){
          const motion=!this.reducedMotion.matches;
          const rush=Math.min(1,Math.abs(k.speed)/720),gust=motion?Math.sin(15*t)*rush:0;
          const blink=motion?Math.max(0,1-Math.abs((t+blinkOffset)%3.8-2.8)/.094):0;
          eyes.scale.y=1-.96*blink;
          pose(head,"z",-.145*turn+(motion&&preview ? .041*Math.sin(2*t) : 0));
          if(plume){
            const wind=.1*rush+(k.boostTimer>0 ? .23:0);
            let pitch=-wind+.027*gust,roll=-turn*.12+gust*.02;
            if(plume.name==="FrejaFeathers"){
              pitch=-wind*.83+gust*.046+jump*.11;
              roll=-turn*.24+gust*.044;
            }else if(plume.name==="OttoMane"){
              pitch=-wind*.38+gust*.017+hit*.17;
              roll=-turn*.09+gust*.018;
            }else if(plume.name==="NovaGills"){
              pitch=-wind*.59+gust*.042+jump*.15;
              roll=-turn*.2+gust*.036;
            }else if(plume.name==="BjornPom"){
              pitch=-wind*.26+gust*.025+jump*.14+hit*.17;
              roll=-turn*.26+gust*.035;
            }else if(plume.name==="AlmaTuft"){
              pitch=-wind*.69+gust*.038+jump*.082;
              roll=-turn*.17+gust*.025;
            }
            pose(plume,"x",motion?pitch:0);
            pose(plume,"z",motion?roll:0);
          }
          if(scarf){
            pose(scarf,"x",rush*.16+gust*.061+jump*.17);
            pose(scarf,"y",turn*.28+gust*.09);
            pose(scarf,"z",gust*.095);
          }
          if(ears){
            const wind=motion ? -.13*rush-(k.boostTimer>0 ? .31 : 0)+.03*gust : 0;
            const flick=motion ? .19*Math.max(0,1-Math.abs(t%4.7-3.1)/.18) : 0;
            for(let j=0;j<2;j++){
              const side=j?1:-1;
              pose(ears[j],"x",wind+.10*jump+turn*side*.088);
              pose(ears[j],"z",-.11*turn+side*(.097*cheer-.155*hit)-(j?flick:0));
            }
          }
        }
        pose(left,"x",turn*.19-1.85*cheer);pose(right,"x",-turn*.19-jump*.46);
      }
      if(k.kerbTimer&&!this.reducedMotion.matches)e.body.position.y+=Math.sin(t*56)*.023;
      syncShadow(this,e,k,t,motion);
      syncAmmo(e,k,this.pulseFx,dt,this.reducedMotion.matches);
      e.guard.visible=Boolean(k.defending&&k.item!=="shell");
      if(e.guard.visible){
        const armed=k.item==="redShell"&&Boolean(this.rocketModel);
        if(armed&&!e.heldRocket){
          // A slight outward cant reveals the profile in the chase camera.
          const rocket=e.heldRocket=this.rocketModel.clone();
          rocket.scale.setScalar(.52);rocket.rotation.set(-.35,-2.14,.36,"YXZ");
          rocket.position.set(0,.27,-.28);e.guard.add(rocket);
        }
        if(e.heldRocket)e.heldRocket.visible=armed;
        e.held.visible=e.halo.visible=!armed;
        e.held.rotation.set(t*2,t*3,0);
        e.held.material.color.set(k.item==="banana"?"#c798ff":k.item==="redShell"?"#ff8072":"#8cf1af");
      }
      e.wave.visible=k.waveTimer>0;e.wave.scale.setScalar(Math.max(.1,(1-(k.waveTimer||0)/.55)*240*SCALE));e.wave.material.opacity=(k.waveTimer||0)*1.3;
      e.wheels.forEach(w=>{if(w.front)w.pivot.rotation.y=-(k.steeringAngle||0);w.wheel.rotation.x=(k.wheelTravel||0)*SCALE/(w.radius||.26);});
      this.updateSparks(e,k,t);
      if(e.turbines){
        const {fans,ring}=e.turbines,boost=k.boostTimer>0;
        if(!options.paused&&!this.reducedMotion.matches){
          const step=dt*(1.9+Math.min(1,Math.abs(k.speed)/720)*6+(boost?2:0));
          fans[0].rotation.z+=step;fans[1].rotation.z-=step;
        }
        ring.emissive.setHex(boost?0x25ddff:0xff6a12);
        ring.emissiveIntensity=boost?3.2:.69+Math.min(1,Math.abs(k.speed)/700);
      }
      if(e.polar&&!options.paused)this.updatePolar(e.polar,k.steer||0,k.boostTimer>0,dt);
      if(e.thunder&&!options.paused)this.updateThunder(e.thunder,k.speed,k.boostTimer>0,dt);
      if(e.solar&&!options.paused)this.updateSolar(e.solar,k.speed,k.boostTimer>0,dt);
      if(e.jade&&!options.paused)this.updateJade(e.jade,k.steer||0,k.boostTimer>0,k.gliding?1:flying,dt);
      if(e.bull&&!options.paused)this.updateBull(e.bull,k.speed,k.boostTimer>0,dt);
      if(e.falcon&&!options.paused)this.updateFalcon(e.falcon,k.speed,k.boostTimer>0,dt);
      if(e.moon&&!options.paused){
        const {sails,drive}=e.moon,boost=k.boostTimer>0;
        const lift=this.reducedMotion.matches?0:boost ? .228 : k.braking ? .115 : 0;
        const angle=damp(sails[1].rotation.z,lift,9,dt);
        sails[0].rotation.z=-angle;sails[1].rotation.z=angle;
        drive.emissiveIntensity=boost?3.5:.64+Math.min(1,Math.abs(k.speed)/720)*.55;
      }
      if(e.tailLamps)e.tailLamps.emissiveIntensity=k.braking?3.5:.45;
      e.flames.forEach(f=>{f.visible=k.boostTimer>0;f.scale.y=1+Math.sin(t*38)*.22;});
      syncStarShield(this,e,k,t,motion);
      e.shield.visible=!k.starTimer&&k.invincibleTimer>0;e.shield.rotation.y=t;
      e.shield.material.color.set("#a3e6ff");
      e.shield.material.opacity=.07+Math.sin(t*12)*.035;
      if(k.starRoll&&!e.wasRolling&&motion&&!options.paused){
        const origin=e.group.position.clone();origin.y+=1;
        for(let n=0;n<22;n++){
          const a=n*TAU/22;
          this.emitParticle(origin,n%2?"#ffca19":"#fff7ab",Math.cos(a)*8,Math.sin(a)*8);
        }
      }
      e.wasRolling=Boolean(k.starRoll);
      if(!options.paused&&!k.airHeight&&k.speed>100&&(k.drifting||k.boostTimer>0||k.offroad)){
        const color=k.offroad?race.track.palette.grass:k.boostTimer>0?"#79e5ff":window.WutborgKartData.driftStages[window.WutborgKartData.driftLevel(k.driftTimer)].color;
        for(const side of [-1,1]){
          const p=new THREE.Vector3(side*.83,.067,-.8).applyQuaternion(e.group.quaternion).add(e.group.position);
          this.emitParticle(p,color,-Math.cos(k.heading)*2,-Math.sin(k.heading)*2);
          if(k.drifting&&!k.offroad&&dt>0){
            this.scratch.position.copy(p);
            this.scratch.rotation.set(-Math.atan(k.slope||0),yaw(k.velocityHeading),k.road?.bank||0,"YXZ");this.scratch.scale.set(1,1,Math.max(.5,k.speed*dt*SCALE/.32));this.scratch.updateMatrix();
            this.skids.setMatrixAt(this.skidCursor++%480,this.scratch.matrix);this.skids.instanceMatrix.needsUpdate=true;
          }
        }
      }
    });
    this.itemMeshes.forEach((g,i)=>{
      g.rotation.y=t*1.5+i;g.rotation.z=Math.sin(t*1.5+i)*.15;g.position.y=g.userData.baseY+1+Math.sin(t*2.5+i)*.13;
    });
    syncCoins(this,race,list,options);
    while(this.trapMeshes.length<race.traps.length){
      const m=this.mesh(new THREE.CylinderGeometry(.64,.7,.045,14),material("#2c2147",{metalness:.45,roughness:.18}),this.scene);
      m.castShadow=false;this.trapMeshes.push(m);
    }
    this.trapMeshes.forEach((m,i)=>{m.visible=Boolean(race.traps[i]);if(m.visible){const p=race.traps[i],road=race.track.nearest(p.x,p.y);m.position.copy(world({...p,elevation:p.elevation??road.elevation},.085));}});
    this.syncProjectiles(race,t);
    syncTornadoes(this,race,options.alpha,!this.reducedMotion.matches);
    const dummy=this.scratch;
    this.particleState.forEach((p,i)=>{
      if(!options.paused)p.life=Math.max(0,p.life-dt);
      if(p.life>0){
        p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vy-=dt*4;
        dummy.position.set(p.x,Math.max(.07,p.y),p.z);dummy.scale.setScalar(.085*p.life/p.maxLife);
        this.particles.setColorAt(i,new THREE.Color(p.color));
      }else{dummy.position.set(0,-100,0);dummy.scale.setScalar(0);}
      dummy.rotation.set(0,0,0);dummy.updateMatrix();this.particles.setMatrixAt(i,dummy.matrix);
    });
    this.particles.instanceMatrix.needsUpdate=true;if(this.particles.instanceColor)this.particles.instanceColor.needsUpdate=true;
  }
  updateCamera(race,dt,alpha=1,lookBack=false){
    const p=race.player,portrait=this.camera.aspect<.9;
    if(this.cameraLookBack!==lookBack){this.cameraReady=false;this.cameraLookBack=lookBack;}
    let desired,look,fov;
    if(!p){
      // Frame the selected kart in the space below the title. Keep this
      // projection offset out of the race and recalculate it on resize.
      if(!this.cameraReady||!this.camera.view?.enabled){
        const {width:w,height:h,left,top}=this.canvas.getBoundingClientRect();
        const rect=document.querySelector(".menu-hero")?.getBoundingClientRect();
        const box=rect?.width?rect:{width:w,height:h,left,top};
        const x=box.left-left+box.width*.5,y=box.top-top+box.height*(portrait?.635:.59);
        const scale=Math.min(box.width*.80/3.5,box.height*.46/2.25);
        this.camera.setViewOffset(w,h,w/2-x,h/2-y,w,h);
        this.menuFov=THREE.MathUtils.radToDeg(2*Math.atan(h/(2*scale*6)));
      }
      const kart=this.karts[0].group,angle=kart.rotation.y+.81+Math.sin(this.time*.26)*.18;
      look=kart.position.clone();look.y+=.82;
      desired=look.clone().add(new THREE.Vector3(Math.sin(angle)*5.7,1.875,Math.cos(angle)*5.7));
      fov=this.menuFov;
    }else{
      if(this.camera.view?.enabled)this.camera.clearViewOffset();
      const pose=renderPose(p,alpha),slip=window.WutborgKartData.angleDelta(p.heading,p.velocityHeading);
      const reduced=this.reducedMotion.matches;
      // Keep the horizon tied to the kart, including when driving across a bend.
      const followHeading=pose.heading+THREE.MathUtils.clamp(slip,-.65,.65)*(p.drifting?.79:.38);
      const delta=window.WutborgKartData.angleDelta(this.cameraHeading,followHeading);
      if(this.cameraRecoveries!==p.recoveries){this.cameraReady=false;this.cameraRecoveries=p.recoveries;}
      if(!this.cameraReady)this.cameraHeading=followHeading;else this.cameraHeading+=delta*(1-Math.exp(-(p.drifting?10:9)*dt));
      const viewHeading=this.cameraHeading+(lookBack?Math.PI:0),direction=lookBack?-1:1;
      const forward=new THREE.Vector3(Math.cos(viewHeading),0,Math.sin(viewHeading)),position=world(pose);
      const view=window.WutborgKartData.chaseView(p,portrait,reduced);
      if(race.state==="countdown"&&!reduced&&!lookBack){
        const phase=race.countdown/3;
        view.distance+=3+phase*3;
        view.height+=phase*1.5;
        view.fov+=portrait?5:11;
      }
      const air=(pose.airHeight||0)*SCALE;
      position.y+=air;
      const flight=reduced?0:THREE.MathUtils.smoothstep(air,0,8.5);
      const dive=flight*THREE.MathUtils.clamp(-(p.airVelocity||0)/300,0,1);
      view.distance+=flight*1.65;
      view.height+=flight*3.85+dive*.84;
      view.fov+=flight*4;
      view.streaks=Math.min(1,view.streaks+flight*.29+dive*.18);
      // Follow the moving kart immediately. Ease the offset, so speed alone
      // cannot pull the kart away from the player or hide it behind a crest.
      if(this.cameraReady){
        const travel=this.lastAnchor.sub(position);
        this.camera.position.sub(travel);
        this.target.sub(travel);
      }
      this.lastAnchor.copy(position);
      desired=position.clone().addScaledVector(forward,-view.distance);
      const landing=Math.sin(Math.PI*(p.landingTimer||0)/.32);
      const jolt=Math.sin(Math.PI*(p.impactTimer||0)/.25);
      desired.y+=view.height-(reduced?0:landing*(portrait?.15:.26)+.13*jolt);
      if(!reduced)desired.addScaledVector(forward,.4*jolt);
      const behind=race.track.at(p.road.s-view.distance/SCALE*direction);
      const lateral=p.road.lateral;
      const branch=race.track.routeAt(p.road);
      const roadY=s=>(race.track.heightAt(s,lateral)+(branch?.lift(s)||0))*SCALE;
      desired.y=Math.max(desired.y,roadY(behind.s)+2.25);
      if(p.road.bank){
        desired.addScaledVector(new THREE.Vector3(-forward.z,0,forward.x),direction*Math.sin(p.road.bank)*view.height*.72);
      }
      look=position.clone().addScaledVector(forward,view.aim);
      look.y=roadY(p.road.s+200*direction)-Math.abs(p.road.bank||0)*2.1+(portrait?.75:-.55)+air-flight*3.4-dive*1.15;
      const turn=THREE.MathUtils.clamp(p.yawRate||0,-1.5,1.5);
      look.addScaledVector(new THREE.Vector3(-forward.z,0,forward.x),turn*(reduced?.35:portrait?.58:.8));
      fov=view.fov;
      const bank=lookBack||reduced?0:view.bank-(p.road.bank||0)*.62;
      this.bank=this.cameraReady&&!reduced?damp(this.bank,bank,7,dt):bank;
      const uniforms=this.trails.material.uniforms;
      const intensity=lookBack||race.state!=="racing"?0:view.streaks;
      if(race.options?.mode==="split"){
        const values=this.splitTrails[p.index];
        uniforms.travel.value=values.travel;
        uniforms.strength.value=values.strength;
      }
      uniforms.strength.value=this.cameraReady&&!reduced
        ?damp(uniforms.strength.value,intensity,view.boost?17:6,dt):intensity;
      uniforms.travel.value+=dt*Math.max(0,p.speed)/430*(1+view.boost*.5);
      uniforms.turn.value=turn*.085;
      if(race.options?.mode==="split")this.splitTrails[p.index]={travel:uniforms.travel.value,strength:uniforms.strength.value};
      this.trails.visible=uniforms.strength.value>.005&&!lookBack&&!reduced;
    }
    if(!this.cameraReady){this.camera.position.copy(desired);this.target.copy(look);this.camera.fov=fov;this.cameraReady=true;}
    else{
      this.camera.position.lerp(desired,1-Math.exp(-10*dt));this.target.lerp(look,1-Math.exp(-14*dt));
    }
    this.camera.lookAt(this.target);
    if(p)this.camera.rotateZ(this.bank);
    const burst=p&&fov>this.camera.fov&&(p.boostTimer>0||p.starTimer>0);
    this.camera.fov=damp(this.camera.fov,fov,burst?15:6,dt);
    this.camera.updateProjectionMatrix();
  }
  draw(race,dt=.016,options={}){
    if(this.contextLost)return;
    if(race.state==="racing"&&!options.paused&&dt>0){
      this.frameTime+=dt;
      if(++this.frames>=90){
        const mean=this.frameTime/this.frames,goal=this.compact?1/30:1/60;
        const ratio=this.renderer.getPixelRatio();
        const next=THREE.MathUtils.clamp(ratio+(mean>goal*1.14?-.15:mean<goal*1.03?.05:0),.7,this.maxPixel);
        if(next!==ratio)this.renderer.setPixelRatio(next);
        this.frameTime=this.frames=0;
      }
    }
    if(!options.paused)this.time+=dt;
    if(!this.scene||race!==this.currentRace||(!race.player&&options.driver?.id!==this.previewDriver))this.createScene(race,options.driver);
    const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight),pixel=this.renderer.getPixelRatio();
    if(this.canvas.width!==Math.round(w*pixel)||this.canvas.height!==Math.round(h*pixel)){
      this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.cameraReady=false;this.camera.updateProjectionMatrix();
    }
    this.sync(race,options.paused?0:dt,options);
    if(!options.split){
      this.camera.aspect=w/h;
      this.renderView(race,dt,options);
      return;
    }
    const half=Math.floor(h/2),renderer=this.renderer;
    renderer.setScissorTest(true);
    renderer.setScissor(0,half,w,h-half);renderer.setViewport(0,half,w,h-half);
    this.camera.aspect=w/(h-half);
    this.renderView(race,dt,options);
    // Keep interpolation, FOV, roll and recovery state separate between seats.
    this.secondView||={camera:new THREE.PerspectiveCamera(62,w/half,.1,420),target:new THREE.Vector3(),
      lastAnchor:new THREE.Vector3(),cameraReady:false,cameraHeading:0,cameraRecoveries:0,cameraLookBack:false,bank:0};
    const swap=()=>{for(const key of Object.keys(this.secondView))[this[key],this.secondView[key]]=[this.secondView[key],this[key]];};
    swap();
    try{
      renderer.setScissor(0,0,w,half);renderer.setViewport(0,0,w,half);
      this.camera.aspect=w/half;
      this.renderView({...race,player:race.karts[1]},dt,{...options,lookBack:options.lookBack2});
    }finally{
      swap();renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);
    }
  }
  renderView(race,dt,options){
    const wet=race.player?.zone==="water";
    const s=race.player?.road?.s??race.player?.s??0,L=race.track.length;
    const depth=wet?THREE.MathUtils.smoothstep(Math.min(s-.17*L,.30*L-s),0,575):0;
    this.scene.fog.color.set(race.track.palette.fog);
    if(wet)this.scene.fog.color.lerp(new THREE.Color("#096f99"),depth);
    this.scene.fog.far=230-139*depth;
    this.scene.fog.near=race.track.theme==="coast"?32:85-81*depth;
    if(this.deepSky)this.sun.color.setRGB(1-.42*depth,.87+.08*depth,.67+.33*depth);
    this.updateCamera(race,options.paused?0:dt,options.alpha,Boolean(options.lookBack));
    // Hide boxes between the camera and its kart. Evaluate separately
    // for the two seats and for rear view without changing pickup state.
    const anchor=world(race.player||race.track.start);
    const dx=this.camera.position.x-anchor.x,dz=this.camera.position.z-anchor.z;
    const lensDistance=Math.hypot(dx,dz);
    this.itemMeshes.forEach((mesh,i)=>{
      const x=mesh.position.x-anchor.x,z=mesh.position.z-anchor.z;
      const dot=dx*x+dz*z;
      const occludes=race.player&&dot>0&&dot<lensDistance*lensDistance&&Math.abs(dx*z-dz*x)<1.65*lensDistance;
      mesh.visible=!occludes&&x*x+z*z<145**2&&(!race.player||race.itemBoxes[i]?.cooldown<=0);
    });
    this.cullScenery(this.camera,this.scene.fog.far);
    if(this.deepSky){
      this.deepSky.visible=wet;
      this.deepSky.position.copy(this.camera.position);
    }
    this.sky.visible=!wet;
    this.scene.background.copy(this.scene.fog.color);
    this.sky.position.copy(this.camera.position);
    this.sun.position.copy(this.target).add(new THREE.Vector3(-25,55,-35));this.sun.target.position.copy(this.target);
    this.renderer.render(this.scene,this.camera);
  }
}
