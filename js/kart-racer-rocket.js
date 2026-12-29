import * as THREE from "./vendor/three/three.module.js";
import { GLTFLoader } from "./vendor/three/addons/loaders/GLTFLoader.js";
import { softSprite } from "./game-art-3d.js?v=20260911-art";

export async function loadRocketModel(){
  const url=new URL("../assets/kart/blender/wutborg-rocket.glb?v=rocket1",import.meta.url);
  const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error("Rocket model HTTP "+response.status);
  const {scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),"");
  if(!scene.getObjectByName("Rocket_Corsa")||!scene.getObjectByName("Rocket_Ignition")){
    throw new Error("Incomplete rocket model");
  }
  return scene;
}

// Nested flame fronts in a single draw. The near-white core stays visible
// over bright snow. The outer envelope fades into the air at the tip.
function exhaust(clock){
  const pos=[],uv=[],layers=[],indices=[],steps=18,sides=18;
  for(let layer=0;layer<3;layer++){
    const base=pos.length/3;
    for(let i=0;i<=steps;i++)for(let j=0;j<=sides;j++){
      const angle=Math.PI*2*j/sides;
      pos.push(Math.cos(angle),Math.sin(angle),-i/steps);
      uv.push(j/sides,i/steps);layers.push(layer);
      const n=base+i*(sides+1)+j;
      if(i<steps&&j<sides)indices.push(n,n+sides+1,n+1,n+1,n+sides+1,n+sides+2);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute("layer",new THREE.Float32BufferAttribute(layers,1));
  geo.setIndex(indices);geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,-1.25),1.6);
  const mat=new THREE.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute float layer;
      uniform float clock;
      varying float front,dist,heat;
      void main(){
        front=layer;
        dist=uv.y;
        float a=uv.x*6.2831853;
        float t=clock*22.-dist*9.;
        float flow=sin(t+a*3.)*.52+sin(t*.72-a*5.)*.29+sin(t*1.51+a)*.19;
        float radius=(.207+.046*layer)*pow(max(0.,1.-dist),.72);
        radius*=1.+.32*sin(dist*4.)+.18*dist*flow;
        vec3 p=vec3(position.xy*radius,-dist*(1.28+layer*.52)*(.97+.049*sin(clock*32.)+.24*flow*dist));
        p.xy+=dist*dist*vec2(sin(t*.81)*.049,cos(t*.91)*.042);
        heat=flow;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float front,dist,heat;
      void main(){
        float x=dist+.035*heat;
        vec3 white=vec3(1.,.994,.78),amber=vec3(1.,.47,.012),red=vec3(1.,.044,.004);
        vec3 color=mix(white,amber,smoothstep(.15,.83,x));
        if(front>.5)color=mix(amber,red,smoothstep(.33,1.,x));
        if(front>1.5)color=mix(vec3(1.,.16,.005),red,x);
        float opacity=1.-smoothstep(.48,1.,x);
        if(front>.5)opacity*=.42;
        if(front>1.5)opacity*=.35;
        gl_FragColor=vec4(color,opacity);
        #include <colorspace_fragment>
      }`
  });
  const flame=new THREE.Mesh(geo,mat);
  flame.position.z=-1.291;
  return flame;
}

// A single stream of staggered tapered sparks, local to the nozzle. No
// world-space history can leak to the next shot when a pool slot is reused.
function embers(clock){
  const pos=[],seeds=[],indices=[];
  for(let i=0;i<26;i++){
    const a=2.4*i;
    for(const [side,z] of [[0,0],[1,.25],[0,1],[-1,.25]]){
      pos.push(side,0,z);seeds.push(Math.cos(a),Math.sin(a),i/26);
    }
    const j=i*4;
    indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("seed",new THREE.Float32BufferAttribute(seeds,3));geo.setIndex(indices);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,-2.5),2.3);
  const mat=new THREE.ShaderMaterial({
    uniforms:{clock},side:THREE.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 seed;
      uniform float clock;
      varying float age,energy;
      void main(){
        age=fract(clock*(1.9+seed.z*1.7)+seed.z*7.);
        float d=age*(1.45+seed.z*1.14);
        vec2 plume=seed.xy*(.23+age*(.54+.18*seed.y));
        vec4 v=modelViewMatrix*vec4(plume,-1.34-d-position.z*(.14+.24*seed.z),1.);
        vec2 axis=modelViewMatrix[2].xy;
        v.xy+=vec2(-axis.y,axis.x)*position.x*.017;
        energy=1.-position.z;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying float age,energy;
      void main(){
        gl_FragColor=vec4(1.,.88-age*.56,.18,energy*(1.-age)*1.5);
      }`
  });
  mat.forceSinglePass=true;
  return new THREE.Mesh(geo,mat);
}

// Clone this prototype per active missile. Geometry, materials and clock
// are shared, while each missile has its own pose and engine visibility.
export function makeRocket(model,glow,clock){
  const rocket=new THREE.Group(),engine=new THREE.Group();
  rocket.name="WutborgRocket";engine.name="Exhaust";
  rocket.add(model.clone(),engine);
  engine.add(exhaust(clock),embers(clock));
  for(const [z,color,width,opacity] of [[-1.42,0xff640d,1.92,.68],[-1.85,0xff9016,1.43,.54],[-2.37,0xff4309,1.34,.32]]){
    const flare=softSprite(glow,color,width,opacity);
    flare.position.z=z;engine.add(flare);
  }
  return rocket;
}

// Two feathered patches tie the rocket to the road without a moving
// point light or an extra pass through the shadow map.
export function rocketFootprint(glow){
  const pool=new THREE.Group(),plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const shadow=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({
    map:glow,color:0x101931,opacity:.68,transparent:true,depthWrite:false
  }));
  const light=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({
    map:glow,color:0xff6911,opacity:.37,transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,toneMapped:false
  }));
  shadow.scale.set(2.35,1,3.8);
  light.scale.set(1.95,1,3.45);light.position.z=-1.38;
  pool.add(shadow,light);
  return pool;
}

// Local +Z follows actual travel, including rearward launches and ricochets.
// Lift normal to the road so the fins clear the bank on Polskiftet.
const xAxis=new THREE.Vector3(),yAxis=new THREE.Vector3(),zAxis=new THREE.Vector3(),basis=new THREE.Matrix4();
export function placeRocket(obj,footprint,track,shot,road,anchor,time){
  yAxis.fromArray(track.frameAt(road.s,road.lateral).normal);
  const dx=Math.cos(shot.heading),dz=Math.sin(shot.heading);
  zAxis.set(dx,-(dx*yAxis.x+dz*yAxis.z)/yAxis.y,dz).normalize();
  xAxis.crossVectors(yAxis,zAxis).normalize();
  obj.position.copy(anchor).addScaledVector(yAxis,.93+.035*Math.sin(time*8));
  obj.quaternion.setFromRotationMatrix(basis.makeBasis(xAxis,yAxis,zAxis));
  footprint.position.copy(anchor).addScaledVector(yAxis,.127);
  footprint.quaternion.copy(obj.quaternion);
  obj.rotateZ(Math.PI/4+.21*Math.sin(time*4));
  obj.scale.setScalar(.77);
}
