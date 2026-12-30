import * as THREE from "./vendor/three/three.module.js";
import { material, world } from "./kart-racer-world.js?v=depth24";
import { softSprite } from "./game-art-3d.js?v=20260911-art";

const tau=Math.PI*2;
const bolt=[[.01,.36],[-.25,-.04],[-.04,-.04],[-.12,-.36],[.26,.09],[.04,.09],[.19,.36]];
const letter=[[-.38,.22],[-.24,.22],[-.17,-.065],[-.07,.22],[.07,.22],[.17,-.065],[.24,.22],[.38,.22],[.24,-.22],[.10,-.22],[0,.04],[-.10,-.22],[-.24,-.22]];
function relief(shape,depth,bevel){
  return new THREE.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:12});
}
function stamp(points){
  return new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
}

// Two material batches shared by every pickup, including the ones in flight.
function mint(view){
  const g=new THREE.Group();
  const gold=material("#ffac13",{metalness:.52,roughness:.29,emissive:"#a74000",emissiveIntensity:.42});
  const light=material("#fff096",{metalness:.46,roughness:.2,emissive:"#ffc346",emissiveIntensity:.44});
  const disk=new THREE.Shape();
  disk.absarc(0,0,.585,0,tau);
  view.mesh(relief(disk,.116,.035),gold,g,0,0,-.058);
  for(const sign of [-1,1]){
    const face=new THREE.Group();face.rotation.y=sign===1?0:Math.PI;g.add(face);
    view.mesh(new THREE.TorusGeometry(.531,.04,5,32),light,face,0,0,.089);
    view.mesh(relief(stamp(sign===1?letter:bolt),.035,.012),light,face,0,0,.098);
    for(const y of [-1,1]){
      const gem=view.mesh(new THREE.OctahedronGeometry(.048),light,face,0,y*.418,.103);
      gem.scale.set(1.6,.8,.55);
    }
  }
  return view.bake(g);
}

function horseshoe(view){
  const g=new THREE.Group(),u=new THREE.Shape();
  u.moveTo(-.56,.265);u.lineTo(-.56,0);u.absarc(0,0,.56,Math.PI,tau);
  u.lineTo(.56,.265);u.lineTo(.29,.265);u.lineTo(.29,0);
  u.absarc(0,0,.29,0,-Math.PI,true);u.lineTo(-.29,.265);u.closePath();
  const enamel=material("#ff1439",{roughness:.2,metalness:.32,emissive:"#980017",emissiveIntensity:.42});
  const chrome=material("#effaff",{roughness:.2,metalness:.42,emissive:"#74adc9",emissiveIntensity:.42});
  const navy=material("#142446",{metalness:.54,roughness:.24});
  const plasma=new THREE.MeshBasicMaterial({color:"#8cffff"});
  view.mesh(relief(u,.21,.038),enamel,g,0,0,-.105);
  for(const x of [-.425,.425]){
    view.box(g,navy,x,.282,0,.36,.106,.306);
    view.box(g,plasma,x,.284,0,.371,.038,.317);
    view.box(g,chrome,x,.438,0,.344,.207,.297);
    view.box(g,plasma,x,.554,0,.302,.025,.259);
  }

  for(const sign of [-1,1]){
    const face=new THREE.Group();face.rotation.y=sign===1?0:Math.PI;g.add(face);
    view.mesh(new THREE.TorusGeometry(.157,.023,6,24),chrome,face,0,-.43,.16);
    const socket=view.mesh(new THREE.CylinderGeometry(.156,.156,.06,24),navy,face,0,-.43,.14);
    socket.rotation.x=Math.PI/2;
    view.mesh(relief(stamp(bolt),.015,.009),plasma,face,0,-.43,.18).scale.setScalar(.32);
  }
  const rig=view.bake(g);
  rig.children.forEach(m=>{m.castShadow=false;m.receiveShadow=false;});
  for(const x of [-.425,.425]){
    const halo=softSprite(view.artGlow,0x4efffa,.88,.62);
    halo.position.set(x,.56,0);rig.add(halo);
  }
  // Twin flux lines running between the pole tips.
  const field=new THREE.Group();
  for(const height of [.25,.42]){
    const path=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.425,.56,0),
      new THREE.Vector3(0,.56+height,0),new THREE.Vector3(.425,.56,0));
    const arc=view.mesh(new THREE.TubeGeometry(path,16,.014,5,false),plasma,field);
    arc.castShadow=false;
  }
  rig.add(field);
  const flash=softSprite(view.artGlow,0xffd351,2.4,0);rig.add(flash);
  return {rig,field,flash};
}

const samples=10;
export function buildCoins(view){
  view.coinTrail=null;
  if(!view.coinEntries.length)return;
  const entries=view.coinEntries.map(coin=>world(coin,1));
  for(const part of mint(view).children){
    const instances=view.instance(part.geometry,part.material,entries);
    instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instances.castShadow=false;instances.frustumCulled=false;
    view.coinMeshes.push(instances);
  }
  const trail=view.coinTrail=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({color:"#fff394"}),entries.length*samples);
  trail.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  trail.frustumCulled=false;trail.count=0;view.scene.add(trail);
}

function syncMagnet(view,e,k,t,reduced){
  const active=Boolean((k.magnetTimer&&!k.finished)||k.magnetPulls||k.magnetFlash);
  if(active&&!e.magnet){
    e.magnet=horseshoe(view);
    e.group.add(e.magnet.rig);
  }
  if(!e.magnet)return;
  const {rig,field,flash}=e.magnet;
  rig.visible=active;
  if(!active)return;
  const pulse=reduced?0:Math.sin(t*5);
  const hit=reduced?0:(k.magnetFlash||0)/.14;
  rig.position.set(0,3.01+.065*pulse,0);
  rig.rotation.set(-.12,.21*pulse,-.16+.065*pulse);
  rig.scale.setScalar(.77+.12*hit);
  field.scale.y=reduced?1:1+.04*Math.sin(t*14);
  flash.material.opacity=hit*.84;
}

const start=new THREE.Vector3(),end=new THREE.Vector3(),bend=new THREE.Vector3();
function point(out,t){
  return out.lerpVectors(start,end,t).addScaledVector(bend,4*t*(1-t));
}

export function syncCoins(view,race,list,options){
  const t=view.time,dummy=view.scratch,trail=view.coinTrail,reduced=view.reducedMotion.matches;
  list.forEach((k,i)=>{if(view.karts[i])syncMagnet(view,view.karts[i],k,t,reduced);});
  if(!trail)return;
  trail.count=0;
  view.coinEntries.forEach((entry,i)=>{
    const coin=race.coins[i]||entry,pull=coin.pull;
    const visible=!race.player||Boolean(race.coins[i]&&(!coin.cooldown||pull));
    const angle=-Math.PI/2-(coin.heading||0)+(reduced?0:t*2.6+i*.43);
    start.copy(world(coin,1+(reduced?0:Math.sin(t*3+i)*.1)));
    dummy.position.copy(start);
    dummy.rotation.set(0,angle,0);dummy.scale.setScalar(visible?1:0);
    if(pull){
      const car=view.karts[list.indexOf(pull.owner)];
      const elapsed=pull.elapsed-(1-(options.alpha??1))/60;
      const u=THREE.MathUtils.clamp(elapsed/pull.duration,0,1);
      // Evaluate against the interpolated kart every frame, even on a bank or jump.
      end.copy(car.magnet.rig.position).applyQuaternion(car.group.quaternion).add(car.group.position);
      bend.set(-pull.side*(reduced?.12:.42),reduced?0:.93,.37).applyQuaternion(car.group.quaternion);
      if(!reduced){
        for(let n=samples;n>0;n--){
          const v=u-n*.019;
          if(v<0)continue;
          point(dummy.position,v);
          dummy.scale.setScalar(.094*(1-n/(samples+1))*(1-.45*u));
          dummy.updateMatrix();trail.setMatrixAt(trail.count++,dummy.matrix);
        }
      }
      point(dummy.position,u);
      dummy.rotation.y=angle+(reduced?0:tau*u);
      dummy.scale.setScalar(1-.48*u-.52*u**7);
    }
    dummy.updateMatrix();
    for(const mesh of view.coinMeshes)mesh.setMatrixAt(i,dummy.matrix);
  });
  for(const mesh of view.coinMeshes)mesh.instanceMatrix.needsUpdate=true;
  if(trail.count)trail.instanceMatrix.needsUpdate=true;
}
