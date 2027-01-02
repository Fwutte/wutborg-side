import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import {buildItemBoxes,syncItemBoxes,showItemBoxes} from "../js/kart-racer-boxes.js";
import {SCALE,world} from "../js/kart-racer-world.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
// Only the two face canvases need a browser. Use real Three geometry and the
// game simulation for spacing, camera visibility and pickup checks.
const noop=()=>{};
const ctx={fill:noop,stroke:noop,fillRect:noop,beginPath:noop,moveTo:noop,lineTo:noop,
  roundRect:noop,save:noop,restore:noop,clip:noop,translate:noop,quadraticCurveTo:noop,
  createLinearGradient:()=>({addColorStop:noop})};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.Path2D=class{roundRect(){}};
const {TRACKS,DRIVERS,itemBoxShape:spec}=window.WutborgKartData;
const {Race}=window.WutborgKart.testHooks;
let boxes=0,doubles=0;
for(const track of TRACKS){
  const r=new Race(track,DRIVERS);r.start("max");r.state="racing";r.karts=[r.player];
  const view={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera()};
  buildItemBoxes(view,track,r.itemBoxes);
  assert.equal(view.itemMeshes.length,r.itemBoxes.length);
  syncItemBoxes(view,r,1,true);
  for(const [i,b] of r.itemBoxes.entries()){
    const root=view.itemMeshes[i],{cubes}=root.userData;
    const reach=box=>box.double?spec.twin/Math.SQRT2+spec.stagger:spec.edge/Math.SQRT2;
    const road=track.nearest(b.x,b.y),route=track.routeAt(road);
    const space=route?route.width-Math.abs(road.lateral-route.offset(b.s)):track.widthAt(b.s)-Math.abs(road.lateral);
    assert.ok(reach(b)<space,b.id);
    for(const c of r.itemBoxes.slice(i+1)){
      const d=Math.hypot(c.x-b.x,c.y-b.y);
      assert.ok(d>reach(b)+reach(c),track.name+" / "+b.id);
      assert.ok(d>spec.pickup*2,track.name+" / overlapping pickups");
    }
    assert.equal(cubes.length,b.double?2:1);
    for(const cube of cubes){
      const size=cube.children[0].scale.x;
      assert.ok(cube.position.y-.115>size/2);
      assert.equal(size,(b.double?spec.twin:spec.edge)*SCALE);
      assert.ok(cube.children[0].geometry.attributes.position.array.every(Number.isFinite));
    }
    if(b.double){
      doubles++;
      assert.ok(cubes[1].position.y-cubes[0].position.y>spec.twin*SCALE);
    }
    boxes++;
  }
  const i=r.itemBoxes.findIndex(box=>box.double),b=r.itemBoxes[i];
  const mesh=view.itemMeshes[i],k=r.player;
  Object.assign(k,{x:b.x+spec.pickup+1,y:b.y,elevation:b.elevation,road:track.nearest(b.x,b.y)});
  r.updateObjects(1/60);assert.equal(b.cooldown,0);
  k.x=b.x+spec.pickup-1;r.updateObjects(1/60);
  assert.equal(b.cooldown,spec.cooldown);assert.ok(k.pendingReserve&&k.pendingItem);
  syncItemBoxes(view,r,2,true);
  assert.ok(mesh.userData.burst.visible&&!mesh.userData.cubes[0].visible);
  b.cooldown-=.5;syncItemBoxes(view,r,2.5,true);
  assert.ok(!mesh.userData.burst.visible);
  b.cooldown=0;syncItemBoxes(view,r,3,false);
  const y=mesh.userData.cubes[0].position.y;
  syncItemBoxes(view,r,8,false);
  assert.equal(y,mesh.userData.cubes[0].position.y);
  assert.ok(mesh.userData.cubes[0].visible);
  view.camera.position.copy(world(k));view.camera.position.x-=10;
  showItemBoxes(view,r);assert.ok(!mesh.visible);
  view.camera.position.x+=20;showItemBoxes(view,r);assert.ok(mesh.visible);
  assert.equal(b.cooldown,0);
}
console.log(boxes+" pickups including "+doubles+" doubles passed: spacing, collection, cooldown, reduced motion and both camera directions.");
