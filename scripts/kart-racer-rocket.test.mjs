import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "../js/vendor/three/three.module.js";
import { GLTFLoader } from "../js/vendor/three/addons/loaders/GLTFLoader.js";
import { KartRacer3DRenderer } from "../js/kart-racer-3d.js";
import { world } from "../js/kart-racer-world.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS}=window.WutborgKartData;
const {Race}=window.WutborgKart.testHooks;
const glb=await readFile(new URL("../assets/kart/blender/wutborg-rocket.glb",import.meta.url));
const {scene:rocketModel}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),"");
let triangles=0;
rocketModel.traverse(o=>{
  if(o.isMesh)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
});
assert.ok(triangles>0&&triangles<16000);
assert.ok(rocketModel.getObjectByName("Rocket_Corsa"));
assert.ok(rocketModel.getObjectByName("Rocket_Ignition"));
const r=Object.assign(Object.create(KartRacer3DRenderer.prototype),{
  rocketModel,scene:new THREE.Scene(),artGlow:new THREE.Texture(),
  rocketClock:{value:0},shellMeshes:[],reducedMotion:{matches:false}
});
const race=new Race(TRACKS[0],DRIVERS);
race.start("max");race.state="racing";
for(const [item,reverse] of [["redShell",false],["redShell",true],["shell",false]]){
  race.giveItem(race.player,item);assert.ok(race.useItem(race.player,reverse));
}
r.syncProjectiles(race,2);
assert.deepEqual(race.shells.map(s=>s.homing),[true,false,false]);
const [forward,rear,plain]=r.shellMeshes;
assert.ok(forward.rocket.visible&&rear.rocket.visible&&plain.pulse.visible);
assert.ok(forward.rocket.getObjectByName("Exhaust").visible);
assert.equal(forward.rocket.getObjectByName("Rocket_Corsa").geometry,rear.rocket.getObjectByName("Rocket_Corsa").geometry);
assert.ok(forward.rocket.getWorldDirection(new THREE.Vector3()).dot(rear.rocket.getWorldDirection(new THREE.Vector3()))<-.999);
race.shells.splice(0,2);
r.syncProjectiles(race,3);
assert.ok(forward.pulse.visible&&!forward.rocket.visible&&!rear.rocket.visible&&!plain.pulse.visible);
assert.ok(!forward.footprint.visible&&!rear.footprint.visible);
r.reducedMotion.matches=true;
for(const track of TRACKS){
  const shot=track.at(track.length*.232,50);
  shot.homing=true;
  const road=track.nearest(shot.x,shot.y);
  const normal=new THREE.Vector3(...track.frameAt(road.s,road.lateral).normal);
  r.syncProjectiles({track,shells:[shot]},5);
  assert.ok(forward.rocket.visible&&!forward.pulse.visible);
  assert.equal(r.rocketClock.value,0);
  assert.ok(forward.footprint.visible&&forward.footprint.getWorldDirection(new THREE.Vector3()).dot(forward.rocket.getWorldDirection(new THREE.Vector3()))>.999);
  assert.ok(Math.abs(forward.rocket.getWorldDirection(new THREE.Vector3()).dot(normal))<1e-6);
  assert.ok(forward.rocket.position.distanceTo(world({...shot,elevation:road.elevation}))>.9);
}
r.disposeScene();
console.log("Rocket model, two launch directions, shared resources, pulse reuse and nine course surfaces passed.",triangles,"triangles");
