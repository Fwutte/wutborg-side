import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import { KartRacer3DRenderer } from "../js/kart-racer-3d.js";
import { SCALE, world } from "../js/kart-racer-world.js";
import { createScenery } from "../js/kart-racer-scenery.js";

// Exercise the real Three.js meshes without a GPU. Pixel checks belong in the browser.
globalThis.window={};
await import("../js/kart-racer-data.js");
const gradient=()=>({addColorStop(){}});
const ctx={
  createLinearGradient:gradient,createRadialGradient:gradient,scale(){},translate(){},
  beginPath(){},ellipse(){},fill(){},fillRect(){},moveTo(){},lineTo(){},stroke(){},
  save(){},restore(){},clip(){},closePath(){}
};
globalThis.document={createElement:()=>({getContext:()=>ctx})};

function verifyClearance(track,mesh){
  // Use the entire horizontal footprint, including overhanging roofs and leaves.
  const pos=mesh.geometry.attributes.position,mat=new THREE.Matrix4();
  let radius=0;
  for(let i=0;i<pos.count;i++)radius=Math.max(radius,Math.hypot(pos.getX(i),pos.getZ(i)));
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,mat);
    const v=new THREE.Vector3().setFromMatrixPosition(mat);
    const x=v.x/SCALE+2200,y=v.z/SCALE+2100,road=track.nearest(x,y);
    const span=radius*mat.getMaxScaleOnAxis()/SCALE;
    assert.ok(road.distance>track.widthAt(road.s)+span,track.id+" / "+mesh.name+" on road");
    for(const route of track.routes){
      const margin=(span+route.width)**2;
      assert.ok(route.path.every(p=>(p.x-x)**2+(p.y-y)**2>margin),route.name+" / "+mesh.name);
    }
  }
}

for(const compact of [false,true])for(const track of window.WutborgKartData.TRACKS){
  const r=Object.create(KartRacer3DRenderer.prototype);
  let seed=70+Number(track.number);
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  Object.assign(r,{compact,scene:new THREE.Scene(),scratch:new THREE.Object3D(),
    groundHeight:()=>track.theme==="coast"?-1.3:0});
  createScenery(r,track,{random,scale:SCALE,world,cityStreet:()=>false});
  assert.equal(Boolean(r.deepSky),track.zone==="water");
  assert.ok(r.scene.getObjectByName("grove0"));
  r.sceneryMotion(9);
  r.scene.updateMatrixWorld(true);
  for(const mesh of r.scene.children){
    assert.ok(mesh.matrixWorld.elements.every(Number.isFinite));
    // The gondola cables intentionally span the track overhead.
    if(mesh.isInstancedMesh&&!mesh.name.startsWith("cable"))verifyClearance(track,mesh);
  }
  const camera=new THREE.PerspectiveCamera();
  const cell=r.scene.getObjectByName("grove0");
  if(cell.boundingSphere){
    camera.position.set(1000,0,1000);r.cullScenery(camera,67);
    assert.equal(cell.visible,false);
    camera.position.copy(cell.boundingSphere.center);r.cullScenery(camera,230);
    assert.equal(cell.visible,true);
  }
  if(track.zone==="water"){
    // Two seats use a single scene. Check both orders, including re-entry.
    Object.assign(r,{camera,itemMeshes:[],updateCamera(){},target:new THREE.Vector3(),
      sun:new THREE.DirectionalLight(),renderer:{render(){}}});
    r.scene.fog=new THREE.Fog(track.palette.fog,85,230);
    r.scene.background=new THREE.Color();
    for(const f of [.21,.42,.23]){
      const player=track.at(f*track.length);
      player.zone=track.zoneAt(player.s);
      camera.position.copy(world(player));
      r.renderView({track,player},0,{paused:true});
      const wet=player.zone==="water";
      assert.equal(r.sky.visible,!wet);
      assert.equal(r.deepSky.visible,wet);
      assert.ok((wet?r.deepSky:r.sky).position.equals(camera.position));
    }
  }
  r.disposeScene();
  console.log("OK",track.name,compact?"compact":"desktop");
}
