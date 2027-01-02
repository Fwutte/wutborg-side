import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import {syncShockwaves} from "../js/kart-racer-shockwave.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS,ITEM_TYPES}=window.WutborgKartData;
const {Race}=window.WutborgKart.testHooks;
for(const track of TRACKS){
  const r=new Race(track,DRIVERS);
  r.start("max");r.state="racing";
  const s=track.racingLine.apex;
  const [k,v,protectedKart,high,far]=r.karts;
  for(const [i,car] of r.karts.entries()){
    const p=track.at(s,0);
    Object.assign(car,p,{road:track.nearest(p.x,p.y),invincibleTimer:0});
    car.x+=[0,125,55,42,210,310,380,500][i];
  }
  protectedKart.starTimer=2;high.airHeight=36;
  const view={scene:new THREE.Scene(),compact:true};
  syncShockwaves(view,r,true);assert.equal(view.pressure,undefined);
  r.shells=[{x:k.x+240,y:k.y,elevation:k.elevation,rocket:true},
    {x:k.x-90,y:k.y,elevation:k.elevation},{x:k.x,y:k.y,elevation:k.elevation+30}];
  r.giveItem(k,"horn");r.giveItem(k,"horn");
  assert.ok(r.useItem(k));
  assert.equal(v.spinTimer,.65);assert.ok(v.waveHit&&!protectedKart.waveHit);
  for(const car of [k,protectedKart,high,far])assert.equal(car.spinTimer,0);
  assert.equal(r.shells.length,1);assert.equal(r.shockwaves[0].hits.length,3);
  r.elapsed=.1;syncShockwaves(view,r,true);
  const cache=view.pressure,w=cache.waves[0];
  const root=w.group.position.clone(),radius=w.uniforms.radius.value;
  assert.equal(cache.hits.length,3);
  assert.ok(new THREE.Vector3(0,1,0).applyQuaternion(w.group.quaternion)
    .distanceTo(new THREE.Vector3(...track.frameAt(s,0).normal))<1e-5);
  for(const geo of cache.shapes){
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
  }
  k.x+=30;r.elapsed=.15;r.useItem(k);syncShockwaves(view,r,true);
  assert.ok(root.equals(w.group.position));assert.ok(w.uniforms.radius.value>radius);
  assert.equal(cache.waves.length,2);
  assert.equal(cache.waves[1].group.children[0].geometry,w.group.children[0].geometry);
  const copies=[];
  const renderer={info:{render:{frame:1}},domElement:{width:720,height:480},
    getScissorTest:()=>true,getCurrentViewport:vp=>vp.set(0,240,720,240),
    copyFramebufferToTexture:(tex,vp)=>copies.push([vp.y,tex.image.height])};
  for(const fx of cache.waves)fx.group.children[0].onBeforeRender(renderer);
  renderer.info.render.frame++;renderer.getCurrentViewport=vp=>vp.set(0,0,720,240);
  w.group.children[0].onBeforeRender(renderer);
  assert.deepEqual(copies,[[240,240],[0,240]]);
  syncShockwaves(view,r,false);
  const still=w.uniforms.radius.value;
  renderer.info.render.frame++;w.group.children[0].onBeforeRender(renderer);
  assert.equal(copies.length,2);assert.equal(w.uniforms.bend.value,0);
  r.elapsed=.3;syncShockwaves(view,r,false);
  assert.equal(w.uniforms.radius.value,still);
  r.elapsed+=ITEM_TYPES.horn.duration;
  r.shells=[];r.updateObjects(1/60);syncShockwaves(view,r,true);
  assert.equal(r.shockwaves.length,0);
  assert.ok([...cache.waves,...cache.hits].every(f=>!f.group.visible));
  cache.capture.dispose();
}
console.log("Nine circuits: horn range, shields, decks, anchors, hit sparks, simultaneous waves, split capture and reduced motion passed.");
