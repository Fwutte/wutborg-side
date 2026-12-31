import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "../js/vendor/three/three.module.js";
import { KartRacer3DRenderer,loadKartModel } from "../js/kart-racer-3d.js";
import { syncShadow } from "../js/kart-racer-shadow.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS}=window.WutborgKartData;
const {Race}=window.WutborgKart.testHooks;
const race=new Race(TRACKS[0],DRIVERS);
race.start("max");race.state="racing";
const fetchOriginal=globalThis.fetch;
let kartModel;
try{
  globalThis.fetch=async url=>new Response(await readFile(url));
  kartModel=await loadKartModel();
}finally{globalThis.fetch=fetchOriginal;}
const view=Object.assign(Object.create(KartRacer3DRenderer.prototype),{
  scene:new THREE.Scene(),kartModel,artGlow:new THREE.Texture(),sign:()=>new THREE.Group(),
  particlesIssued:0,emitParticle(){this.particlesIssued++;}
});
for(const k of race.karts){
  assert.ok(kartModel.variants[k.driver.id]);
  const e=view.createKart(k.driver);
  const draw=(motion=true)=>syncShadow(view,e,k,2,motion);
  draw();assert.equal(e.copy,undefined);
  race.giveItem(k,"decoy");assert.ok(race.useItem(k));
  k.decoyTimer=4;draw();
  const copy=e.copy;
  const mesh=copy.model.children[0],geometry=mesh.geometry;
  geometry.computeBoundingBox();
  const size=geometry.boundingBox.getSize(new THREE.Vector3());
  assert.ok(size.x>1.3&&size.y>1.5&&size.z>2,"pilot and kart included: "+k.driver.id);
  for(const a of Object.values(geometry.attributes))assert.ok(a.array.every(Number.isFinite));
  assert.ok(copy.rig.visible&&copy.model.visible&&copy.rig.position.z>2);
  assert.ok(!e.shadowParts.some(part=>part.geometry===geometry));
  k.decoyTimer=.1;draw(false);assert.ok(copy.rig.position.z<1);
  assert.equal(copy.uniforms.clock.value,0);
  assert.ok(k.blockWithShadow("pulsen"));
  const before=view.particlesIssued;
  draw();assert.ok(copy.ring.visible&&view.particlesIssued>before);
  const first=view.particlesIssued;draw();assert.equal(view.particlesIssued,first);
  k.decoyFlash=0;draw();assert.equal(copy.rig.visible,false);
  k.decoyTimer=3;draw();assert.equal(copy,e.copy);
}
console.log("Shadow: all eight pilots and karts, stable geometry, recall, hit burst, reuse and reduced motion passed.");
