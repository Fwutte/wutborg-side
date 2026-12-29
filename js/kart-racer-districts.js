import * as THREE from "./vendor/three/three.module.js";
import { SCALE, world, material } from "./kart-racer-world.js?v=depth24";
import { makeProp } from "./kart-racer-scenery.js?v=depth24";

const TAU=Math.PI*2;
const light=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});

function portals(r,track,motion){
  const sky=track.zone==="glide",magnet=track.zone==="magnet";
  const shell=material(magnet?0x431575:sky?0xf78e21:0x104675,{metalness:.4,roughness:.22});
  const trim=material(magnet?0xff388f:0xffba39,{metalness:.46,roughness:.25});
  const core=light(sky?0xfff9bd:0x8ffff8),edge=light(magnet?0xff56c8:sky?0xffcf21:0x09ecff);
  const haze=new THREE.MeshBasicMaterial({color:edge.color,transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending});
  for(const gate of track.gates){
    const head=new THREE.Group(),face=new THREE.Group(),R=gate.radius*SCALE,arc=sky?TAU:Math.PI;
    head.position.copy(world(gate,sky?gate.height*SCALE+.65:0));
    head.rotation.set(-Math.atan(gate.slope),Math.PI/2-gate.heading,gate.bank,"YXZ");
    if(!sky)head.translateY(1.04);
    head.name="current-gate";r.scene.add(head);
    function band(mat,radius,tube,z,angle=0,length=arc){
      const o=r.mesh(new THREE.TorusGeometry(radius,tube,8,Math.ceil(72*length/TAU),length),mat,face,0,0,z);
      o.rotation.z=angle;
    }
    band(shell,R+.24,.25,0);
    band(edge,R+.25,.13,-.19);
    band(core,R+.025,.064,-.19);
    band(haze,R,.36,-.16);
    for(let i=0;i<(sky?12:6);i++){
      const a=i*Math.PI/6;
      band(trim,R+.43,.12,0,a+.055,.41);
      band(core,R+.46,.043,-.12,a+.09,.21);
    }
    for(const side of [-1,1]){
      const x=side*(R+.23);
      if(!sky){
        r.box(face,shell,x,-.53,0,.54,1.3,.52);
        r.box(face,edge,x,-.53,-.27,.28,1.14,.11);
      }
      const fins=sky?4:3;
      for(let j=0;j<fins;j++){
        const w=(fins-j)*.46+.33,y=.64-j*.43;
        const fin=r.box(face,j===0?trim:edge,x+side*(w*.42+.21),y,0,w,.26,.23);
        fin.rotation.z=side*(magnet?-.6:.43);
      }
      r.mesh(new THREE.OctahedronGeometry(.57),trim,face,x,0,-.17).scale.y=1.64;
      r.mesh(new THREE.OctahedronGeometry(.33),core,face,x,0,-.62).scale.y=1.64;
    }
    if(!sky){
      // Low luminous arrows mark the lane even when the arch is above the camera.
      for(let j=0;j<3;j++)for(const side of [-1,1]){
        const arrow=r.box(face,j===2?core:edge,side*.77,-.89,-1.2-j*1.52,1.87,.046,.33);
        arrow.rotation.y=side*.51;
      }
    }
    const baked=r.bake(face);baked.children.forEach(o=>o.castShadow=false);head.add(baked);
    const sparks=new THREE.Group();
    for(let i=0;i<(sky?24:12);i++){
      const a=i*TAU/24;
      const gem=r.mesh(new THREE.OctahedronGeometry(.11),core,sparks,(R-.25)*Math.cos(a),(R-.25)*Math.sin(a),0);
      gem.scale.z=1.85;
    }
    const dots=r.bake(sparks);head.add(dots);dots.children[0].castShadow=false;
    motion.push(t=>{
      dots.rotation.z=sky?t*.57:.13+.12*Math.sin(t*3);
      dots.position.z=-.42-Math.sin(t*3)*.33;
    });
  }
}

export function buildDistricts(r,track){
  const motion=[];
  if(track.gates.length)portals(r,track,motion);
  if(!track.zone)bridgeFestival(r,track,motion);
  if(track.zone==="glide")skyBanks(r,track,motion);
  if(track.zone==="magnet")induction(r,track,motion);
  return t=>{for(const update of motion)update(t);};
}

// A curtain of light over the ice pass. The colours ripple along the span
// without moving the base of the curtain into the driver's line of sight.
function aurora(r,track,motion){
  const [a,b]=track.bridge,clock={value:0};
  const paint=new THREE.ShaderMaterial({
    uniforms:{clock},side:THREE.DoubleSide,transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,forceSinglePass:true,
    vertexShader:`
      varying vec2 coord;
      varying float depth;
      void main(){
        coord=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=-p.z;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying float depth;
      uniform float clock;
      void main(){
        float x=coord.x*31.+clock*.34;
        float y=coord.y-.13*sin(x)-.038*cos(x*3.+clock);
        float ray=.5+.3*sin(27.*x+sin(x*12.))+.2*sin(52.*x);
        vec3 c=mix(vec3(.03,1.,.75),vec3(.62,.27,1.),smoothstep(.2,.7,y));
        float a=smoothstep(.15,.23,y)*(1.-smoothstep(.23,.82,y));
        gl_FragColor=vec4(c,a*(.36+.56*ray)*(1.-smoothstep(80.,203.,depth)));
      }`
  });
  for(const side of [-1,1]){
    const curtain=new THREE.PlaneGeometry(1,1,160,1);
    const {position,uv}=curtain.attributes;
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),s=track.length*(a-.026+u*(b-a+.06));
      const p=world(track.at(s,side*(1310+197*Math.sin(16*u))),6+32*uv.getY(i));
      position.setXYZ(i,p.x,p.y,p.z);
    }
    r.scene.add(new THREE.Mesh(curtain,paint));
  }
  motion.push(t=>clock.value=t);
}

function bridgeFestival(r,track,motion){
  const [a,b]=track.bridge,kind=track.theme;
  const prop=makeProp(),lit=makeProp(),entries=[],puff=new THREE.SphereGeometry(1,8,6);
  const gold="#ffb02b",white="#fffbe3";
  if(kind==="garden"){
    prop.column("#27745a",0,-4,0,.24,.54,9);
    prop.ring("#67d579",0,0,0,3.54,.18);
    for(let i=0;i<10;i++){
      const t=TAU*i/10;
      prop.add(puff,i%2?"#ff5776":"#fff7dd",2*Math.sin(t),2*Math.cos(t),-.2,.8,1.52,.42,0,0,-t);
      lit.ball(white,3.54*Math.sin(t),3.54*Math.cos(t),-.14,.14,.14,.14);
    }
    prop.ball(gold,0,0,-.52,1.24,1.24,.63);
    for(const side of [-1,1])prop.ball("#592539",side*.4,.12,-1.12,.1,.24,.09);
  }else if(kind==="coast"){
    // Twin racing sails cut with a curved leech and a billowing centre.
    prop.ball(white,0,.18,0,1.74,1.12,5.56);
    prop.ball("#f24138",0,.54,0,1.77,.68,5.64);
    prop.column("#243a58",0,9,0,.073,.15,18);
    for(const side of [-1,1])for(let n=0;n<8;n++){
      const sail=new THREE.PlaneGeometry(1,1,9,3);
      const {uv,position}=sail.attributes;
      for(let i=0;i<position.count;i++){
        const u=(n+uv.getY(i))/8,v=uv.getX(i),width=(1-u)*4.52;
        const billow=Math.sin(v*Math.PI)*width*.18;
        position.setXYZ(i,billow,1.65+u*(side===1?16:12),side*(.21+width*v));
      }
      sail.computeVertexNormals();
      prop.add(sail,n%3===0?white:side===1?"#ff5821":"#098aff",0,0,0,1,1,1);
    }
    lit.box(gold,0,17.8,1.14,.11,.75,2.38);
    for(const side of [-1,1])prop.ball("#b1fff5",side*1.41,0,-4.25,.78,.32,4,0,-side*.27);
  }else if(kind==="night"){
    prop.column("#2b2856",0,-3.6,0,.28,.8,12,6);
    for(let j=0;j<3;j++){
      const w=2.14+j*.88,h=1.3*j;
      prop.box("#1c1945",0,h,0,w,.86,w,0,.785);
      lit.box(j%2?"#ff47a1":"#4effff",0,h-.3,0,w+.12,.14,w+.12,0,.785);
    }
    for(let j=0;j<5;j++)for(const side of [-1,1]){
      lit.box(j%2?"#ff68c6":"#84faff",side*.84,4.2+j*1.21,0,2.22,.31,.48,0,0,-side*.62);
    }
  }else if(kind==="jungle"){
    prop.column("#694238",0,-2,0,1.1,2.4,18,8);
    for(let i=0;i<12;i++){
      const t=TAU*i/12,x=3*Math.cos(t),z=3*Math.sin(t),h=6+Math.sin(7*i);
      prop.ball(i%2?"#3db34d":"#009064",x,h,z,4.25,2.37,2.15,0,-t,-.45);
      prop.column("#458347",x,h-2.85,z,.07,.068,5.7,5);
      lit.ball(i%3?"#ffb147":"#ff7399",x,h-5.7,z,.29,.45,.29);
    }
  }else if(kind==="volcano"){
    for(let j=0;j<7;j++){
      const t=TAU*j/7;
      prop.column("#43273d",2.4*Math.cos(t),-5+.63*Math.sin(j*3),2.4*Math.sin(t),1.3,2.1,10,6);
    }
    lit.column("#ff5814",0,-.32,0,2.62,2.52,1.07,12);
    lit.ring("#ffdf39",0,.22,0,1.67,.24,Math.PI/2);
  }else if(kind==="frost"){
    aurora(r,track,motion);
    for(let i=-2;i<=2;i++){
      const h=14-Math.abs(i)*3;
      prop.column(i%2?"#5477ee":"#3fc9ff",i*1.83,-2,0,1.02,1.54,h,5,0,i,-i*.25);
      lit.column(i%2?"#90dfff":"#c4fffe",i*1.83+(h+3)*.5*Math.sin(i*.25),-2+(h+3)*.5*Math.cos(i*.25),0,0,1.03,3,5,0,i,-i*.25);
    }
  }
  const boat=kind==="coast",lava=kind==="volcano";
  if(!boat){
    const y=kind==="garden"?-3.5:kind==="night"?-5:kind==="jungle"?-7:kind==="frost"?-5:-4;
    prop.column(kind==="volcano"?"#42243a":kind==="frost"?"#a8cfff":"#444a69",0,y-18,0,kind==="garden"?.52:2.55,3.8,36,9);
  }
  const count=boat?10:14;
  for(let j=0;j<count;j++){
    const side=j%2?1:-1,s=(a+(b-a)*(.04+.92*j/count))*track.length;
    const p=track.at(s,side*(track.widthAt(s)+(boat?548:292)));
    const road=track.nearest(p.x,p.y);
    if(road.distance-track.widthAt(road.s)<231)continue;
    const pos=world(p,lava?-2:kind==="jungle"?0:5);
    if(boat)pos.y=-.18;
    // The highest point on the bridge stands 23 units above sea level.
    const size=boat?2.16+.2*Math.cos(j*2.7):1;
    entries.push({...pos,sx:size,sy:size,sz:size,ry:Math.PI/2-p.heading+side*(boat?1.12:.45)});
  }
  const base=r.instance(prop.finish(),material(0xffffff,{vertexColors:true,side:boat?THREE.DoubleSide:THREE.FrontSide}),entries);
  base.castShadow=false;
  const lamps=r.instance(lit.finish(),new THREE.MeshBasicMaterial({vertexColors:true}),entries);
  lamps.castShadow=false;
  if(boat)motion.push(t=>{base.position.y=lamps.position.y=.125*Math.sin(t*1.82);});
  if(lava){
    const embers=[],dummy=new THREE.Object3D();
    for(const p of entries)for(let i=0;i<27;i++)embers.push({...p,color:i%3?"#ff6c14":"#ffe96b"});
    const spray=r.instance(new THREE.IcosahedronGeometry(1),light(0xffffff),embers);
    const jets=r.instance(new THREE.ConeGeometry(1,1,7),light(0xffffff),
      entries.flatMap(p=>["#ff5015","#ffab0c","#ffef75"].map(color=>({...p,color}))));
    jets.castShadow=false;
    spray.castShadow=false;
    motion.push(t=>{
      entries.forEach((p,i)=>{
        const plume=2.8+6.6*(.5+.5*Math.sin(t*3+i*8))**3;
        for(let j=0;j<3;j++){
          const h=plume*(1-j*.26),w=(1.03+j*.35);
          dummy.position.set(p.x,p.y+h*.5,p.z);
          dummy.scale.set(w,h,w);dummy.updateMatrix();jets.setMatrixAt(i*3+j,dummy.matrix);
        }
      });
      jets.instanceMatrix.needsUpdate=true;
      embers.forEach((p,i)=>{
        const u=(t*(.52+i%5*.034)+i*.618)%1,spread=3*u+.2,h=(7+4*Math.sin(i*i))*4*u*(1-u);
        dummy.position.set(p.x+spread*Math.cos(i*13),p.y+h,p.z+spread*Math.sin(i*13));
        const w=.075+.32*(1-u);dummy.scale.set(w,w*(1+6*Math.abs(1-2*u)),w);
        dummy.updateMatrix();spray.setMatrixAt(i,dummy.matrix);
      });
      spray.instanceMatrix.needsUpdate=true;
    });
  }
}

function skyBanks(r,track,motion){
  const clouds=[];
  for(let i=0;i<42;i++){
    const s=track.length*(.172+.126*i/42);
    const p=track.at(s,(i%2?1:-1)*(track.widthAt(s)+505+108*Math.sin(i)));
    const v=world(p,-5.7+3.1*Math.cos(i*13.7));
    for(let j=0;j<7;j++){
      const radius=4.5+2*Math.sin(i*3+j*7.7);
      clouds.push({x:v.x+Math.sin(j)*5,y:v.y+Math.cos(j*2.7),z:v.z+Math.cos(j)*5,
        sx:radius,sy:radius*.58,sz:radius,color:j%2?"#fff1f7":"#e7e1ff"});
    }
  }
  const bank=r.instance(new THREE.SphereGeometry(1,10,7),material(0xffffff),clouds);
  bank.castShadow=false;bank.receiveShadow=false;
  motion.push(t=>{bank.position.x=2*Math.sin(t*.21);bank.position.y=.42*Math.sin(t*.33);});
}

function induction(r,track,motion){
  const coils=makeProp(),pole=makeProp(),entries=[];
  pole.column("#2b174e",0,2,0,.37,.74,4,8);
  pole.column("#fc186f",0,4.35,0,1.3,1.1,.68,8);
  pole.column("#281849",0,6.1,0,.43,.43,3.54,8);
  for(let i=0;i<6;i++)coils.ring(i%2?"#48faff":"#ff54cd",0,4.7+.51*i,0,1.28-i*.09,.093,Math.PI/2);
  coils.add(new THREE.OctahedronGeometry(1),"#61fff7",0,8.48,0,.67,1.22,.67);
  for(let i=0;i<=26;i++)for(const side of [-1,1]){
    const s=(.17+.13*i/26)*track.length,p=track.at(s,side*(track.widthAt(s)+110));
    const v=world(p,-.45);
    entries.push({...v,ry:Math.PI*.5-p.heading,rz:p.bank});
  }
  r.instance(pole.finish(),material(0xffffff,{vertexColors:true}),entries).castShadow=false;
  const field=r.instance(coils.finish(),new THREE.MeshBasicMaterial({vertexColors:true}),entries);
  field.castShadow=false;
  motion.push(t=>{field.position.y=.21*Math.sin(t*3);});
}
