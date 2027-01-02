import * as THREE from "./vendor/three/three.module.js";
import { SCALE, world } from "./kart-racer-world.js?v=circuit44";

const TAU=Math.PI*2;

// Two enamel designs per scene. A hand-drawn question mark keeps its shape
// on every device, even before web fonts load.
function face(gold){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const c=canvas.getContext("2d");
  const ramp=(brush,colors)=>{
    colors.forEach((v,i)=>brush.addColorStop(i/(colors.length-1),v));
    return brush;
  };
  const rect=(inset,r,paint)=>{
    c.fillStyle=paint;c.beginPath();c.roundRect(inset,inset,512-2*inset,512-2*inset,r);c.fill();
  };
  const tint=gold?"#ffe051":"#4dffff",dark=gold?"#972407":"#1d155f";
  c.fillStyle=tint;c.fillRect(0,0,512,512);
  rect(4,86,ramp(c.createLinearGradient(36,70,451,438),
    gold?["#fffdd0","#ffab09","#fffdae","#ff9c00","#fffcd2"]:
      ["#bbfff9","#1fbbf7","#fff","#7f65ff","#8dffff"]));
  rect(26,69,"#fff");
  rect(34,63,gold?"#b04100":"#163472");
  rect(44,55,ramp(c.createLinearGradient(148,35,264,491),
    gold?["#fff78e","#ffcb13","#ff8c09","#ea4325","#ffb330"]:
      ["#43fff3","#08cafa","#2060ef","#7025dd","#fc75ff"]));
  // Shallow crystal cuts and reflected light behind the raised emblem.
  c.save();c.beginPath();c.roundRect(44,44,424,424,55);c.clip();
  for(let i=0;i<24;i++){
    c.fillStyle=["#ffffff1d","#2c075b15","#fff5bc0a","#ffffff06"][i%4];
    c.beginPath();c.moveTo(256,254);
    for(const n of [i,i+1])c.lineTo(256+Math.cos(n*TAU/24)*400,254+Math.sin(n*TAU/24)*400);
    c.fill();
  }
  c.fillStyle="#ffffff31";c.beginPath();c.moveTo(0,0);c.lineTo(512,0);c.lineTo(512,91);
  c.quadraticCurveTo(263,115,0,345);c.fill();c.restore();
  const mark=new Path2D("M133 174 C138 106 192 76 264 76 C340 76 388 112 388 177 C388 235 348 260 308 281 Q291 290 290 316 L208 316 C205 255 220 234 267 209 Q301 192 301 169 C301 133 225 133 217 184 Z");
  mark.roundRect(205,343,89,76,23);
  c.lineJoin="round";
  for(const [dy,width,paint] of [[15,31,dark],[3,24,dark],[3,9,gold?"#ffbb12":"#82ecff"]]){
    c.save();c.translate(0,dy);c.strokeStyle=paint;c.lineWidth=width;c.stroke(mark);c.fillStyle=paint;c.fill(mark);c.restore();
  }
  c.fillStyle=ramp(c.createLinearGradient(0,76,0,421),["#fff","#ffffff",gold?"#fff0ab":"#bafaff"]);c.fill(mark);
  for(const [x,y,r] of [[102,105,24],[414,382,32],[114,352,14],[397,287,11]]){
    c.fillStyle="#ffffff";c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*TAU/8,s=i%2?r*.29:r;
      c.lineTo(x+Math.cos(a)*s*.84,y+Math.sin(a)*s);
    }
    c.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.anisotropy=4;
  return map;
}

// Project a subdivided cube onto a rounded core. Keep a complete set of UVs
// on each side so every edge glints without gaps between separate panels.
function crystal(){
  const g=new THREE.BoxGeometry(1,1,1,8,8,8);
  const {position,normal}=g.attributes;
  const p=new THREE.Vector3(),core=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);
    // Concentrate two segments in the bevel, leaving the face flat.
    for(const key of ["x","y","z"])if(Math.abs(p[key])===.375)p[key]*=1.18;
    core.copy(p).clampScalar(-.36,.36);
    p.sub(core).normalize();
    if(p.lengthSq()<.1)p.fromBufferAttribute(normal,i);
    normal.setXYZ(i,p.x,p.y,p.z);
    p.multiplyScalar(.14).add(core);
    position.setXYZ(i,p.x,p.y,p.z);
  }
  return g;
}

function enamel(gold,clock){
  const map=face(gold);
  const material=new THREE.ShaderMaterial({
    uniforms:{stamp:{value:map},clock},
    vertexShader:`
      varying vec2 v;
      varying vec3 n,eye;
      varying float range;
      void main(){
        v=uv;n=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        range=-mv.z;eye=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 v;
      varying vec3 n,eye;
      varying float range;
      uniform sampler2D stamp;
      uniform float clock;
      void main(){
        vec3 N=normalize(n),V=normalize(eye);
        vec3 paint=texture2D(stamp,v).rgb;
        float rim=pow(1.-clamp(dot(N,V),0.,1.),2.);
        vec3 r=reflect(-V,N);
        float sky=smoothstep(.03,.24,r.y);
        float glint=pow(max(0.,dot(r,normalize(vec3(-.57,.54,.67)))),16.);
        float shine=fract(.38*v.x+.18*v.y-clock*.39);
        float sweep=1.-smoothstep(.0,.043,abs(shine-.47));
        float line=1.-smoothstep(.0,.009,abs(shine-.539));
        vec3 c=paint*(.93+.09*N.y+.09*sky)+rim*vec3(.29,.43,.48);
        c+=glint*.49+(sweep*.23+line*.11)*(1.-smoothstep(20.,50.,range));
        gl_FragColor=vec4(c,1.-smoothstep(102.,144.,range));
      }`,
    transparent:true
  });
  material.addEventListener("dispose",()=>map.dispose());
  return material;
}

// Pool a single set of tiny faceted chips. Their expansion is driven by the
// actual cooldown, so pausing and split-screen draws cannot fire twice.
function shards(){
  const pos=[],uv=[];
  for(let i=0;i<28;i++){
    const a=2.4*i;
    for(const [x,y] of [[-1,0],[0,-1],[0,1],[0,1],[0,-1],[1,0]]){
      pos.push(Math.cos(a),i/28,Math.sin(a));uv.push(x,y);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),5);
  return geo;
}

function burstMaterial(gold){
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{age:{value:0},tint:{value:gold?new THREE.Vector3(1,.68,.08):new THREE.Vector3(.08,.89,1)}},
    vertexShader:`
      uniform float age;
      varying float light;
      void main(){
        float i=position.y;
        float a=i*21.+age*5.;
        float r=.49+age*(1.9+1.4*fract(i*11.));
        vec3 p=vec3(position.x*r,.65+i*1.35+age*(2.+i*1.6)-age*age*2.7,position.z*r);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*uv*vec2(.098,.23)*(1.-age);
        light=.47+.47*sin(a*2.)+.38*uv.x;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float light;
      void main(){gl_FragColor=vec4(mix(tint,vec3(1.),light),.98);}`
  });
}

function beacon(gold,clock){
  return new THREE.ShaderMaterial({
    uniforms:{clock,tint:{value:gold?new THREE.Vector3(1,.67,.06):new THREE.Vector3(.04,.93,1.)}},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec3 tint;
      varying vec2 p;
      void main(){
        float d=length(p);
        float halo=exp(-abs(d-.59)*18.);
        float arc=.5+.5*cos(3.*atan(p.y,p.x)-clock*2.8);
        float line=1.-smoothstep(.008,.04,abs(d-.59));
        float dash=(1.-smoothstep(.0,.023,abs(d-.73)))*smoothstep(.27,.58,arc);
        vec3 c=tint+vec3(.56)*(line+dash);
        float a=.56*(1.-smoothstep(.0,.74,d))+.54*halo+.62*line+.78*dash;
        gl_FragColor=vec4(c,min(a,1.));
      }`
  });
}

export function buildItemBoxes(view,track,boxes){
  view.itemMeshes=[];
  if(!boxes.length)return;
  const spec=window.WutborgKartData.itemBoxShape;
  const body=crystal(),chips=shards(),clock=view.boxClock={value:0};
  const base=new THREE.PlaneGeometry(3.55,3.55).rotateX(-Math.PI/2);
  const finishes=[false,true].map(gold=>({body:enamel(gold,clock),base:beacon(gold,clock)}));
  for(const box of boxes){
    const group=new THREE.Group(),finish=finishes[+!!box.double];
    group.position.copy(world(box));
    const road=track.nearest(box.x,box.y);
    const {normal}=track.frameAt(road.s,road.lateral);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...normal));
    group.rotateY(Math.PI/2-box.heading);
    const foot=new THREE.Mesh(base,finish.base);
    foot.position.y=.117;foot.material.forceSinglePass=true;group.add(foot);
    const cubes=[];
    for(const sign of box.double?[-1,1]:[0]){
      const mount=new THREE.Group(),cube=new THREE.Mesh(body,finish.body);
      const size=(box.double?spec.twin:spec.edge)*SCALE;
      cube.scale.setScalar(size);
      mount.position.x=sign*spec.stagger*SCALE;
      mount.add(cube);group.add(mount);cubes.push(mount);
    }
    group.userData={cubes,foot,chips,double:box.double};
    view.scene.add(group);view.itemMeshes.push(group);
  }
}

export function syncItemBoxes(view,race,time,motion){
  if(!view.itemMeshes.length)return;
  const spec=window.WutborgKartData.itemBoxShape;
  view.boxClock.value=motion?time:0;
  view.itemMeshes.forEach((group,i)=>{
    const state=group.userData,remaining=race.itemBoxes[i]?.cooldown||0;
    const age=(spec.cooldown-remaining)/.38;
    const bursting=motion&&remaining>0&&age<1;
    if(bursting&&!state.burst){
      const mat=burstMaterial(state.double);mat.forceSinglePass=true;
      state.burst=new THREE.Mesh(state.chips,mat);group.add(state.burst);
    }
    if(state.burst){
      state.burst.visible=bursting;
      state.burst.material.uniforms.age.value=age;
    }
    state.foot.visible=!remaining;
    const phase=i*2.4;
    const bob=motion?Math.sin(time*2.75+phase)*.115:0;
    const lift=(state.double?1.18:1.55)+bob;
    state.cubes.forEach((m,j)=>{
      m.visible=!remaining;
      m.position.y=lift+j*spec.spacing*SCALE;
      m.rotation.y=motion?time*1.15+phase+j*.24:.23;
    });
  });
}

export function showItemBoxes(view,race){
  if(!view.itemMeshes.length)return;
  // Re-evaluate the sight line for each seat, including the rear camera.
  const anchor=world(race.player||race.track.start);
  const dx=view.camera.position.x-anchor.x,dz=view.camera.position.z-anchor.z;
  const lens=Math.hypot(dx,dz);
  view.itemMeshes.forEach((mesh,i)=>{
    const x=mesh.position.x-anchor.x,z=mesh.position.z-anchor.z;
    const dot=dx*x+dz*z;
    const occludes=race.player&&dot>0&&dot<lens*lens&&Math.abs(dx*z-dz*x)<2.13*lens;
    const available=!race.player||race.itemBoxes[i]?.cooldown<=0;
    mesh.visible=x*x+z*z<145**2&&((!occludes&&available)||mesh.userData.burst?.visible===true);
  });
}
