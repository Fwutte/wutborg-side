import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import { syncShadow } from "../js/kart-racer-shadow.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS}=window.WutborgKartData;
const {Race}=window.WutborgKart.testHooks;
const race=new Race(TRACKS[0],DRIVERS,{entrants:["luna"]});
race.start("max");race.state="racing";
const view={artGlow:new THREE.Texture(),particlesIssued:0,emitParticle(){this.particlesIssued++;}};
// No kart geometry, pilot assets or player-specific materials required.
const entries=race.karts.map(()=>({group:new THREE.Group()}));
function draw(i,motion=true){
  syncShadow(view,entries[i],race.karts[i],2,motion);
}
for(const [i,k] of race.karts.entries()){
  draw(i);assert.equal(entries[i].skimmer,undefined);
  race.giveItem(k,"decoy");assert.ok(race.useItem(k));
  draw(i);
  const fx=entries[i].skimmer;
  assert.equal(fx.uniforms.fold.value,1);
  k.decoyTimer=4;draw(i);
  assert.equal(fx.uniforms.fold.value,0);
  assert.ok(fx.rig.visible&&fx.model.visible&&fx.rig.position.z>2);
  assert.equal(fx.model.children[0].geometry,view.skimmerGeometry);
}
const geometry=view.skimmerGeometry;
geometry.computeBoundingBox();
const size=geometry.boundingBox.getSize(new THREE.Vector3());
assert.ok(size.x>3&&size.y>1.5&&size.z>2.9);
for(const a of Object.values(geometry.attributes))assert.ok(a.array.every(Number.isFinite));
const modes=geometry.attributes.mode;
assert.deepEqual(new Set(Array.from({length:modes.count},(_,i)=>modes.getX(i))),new Set([0,1,2]));
const [a,b]=entries.map(e=>e.skimmer);
race.karts[0].decoyTimer=.1;draw(0,false);
assert.ok(a.rig.position.z<1);assert.equal(a.uniforms.clock.value,0);
assert.ok(a.uniforms.fold.value>.5);assert.equal(b.uniforms.fold.value,0);
assert.ok(race.karts[0].blockWithShadow("pulsen"));
draw(0);assert.ok(a.ring.visible&&view.particlesIssued>0);
const first=view.particlesIssued,impact=a.rig.position.clone();
draw(0);assert.equal(view.particlesIssued,first);assert.deepEqual(a.rig.position,impact);
assert.equal(b.uniforms.burst.value,0);assert.ok(b.model.visible);
race.karts[0].decoyFlash=0;draw(0);assert.equal(a.rig.visible,false);
race.karts[0].decoyTimer=3;draw(0);assert.equal(a,entries[0].skimmer);
console.log("Shared skimmer: one mesh for eight drivers, independent animation, fold, interception and reuse passed.");
