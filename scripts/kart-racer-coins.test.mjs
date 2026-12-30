import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import {KartRacer3DRenderer} from "../js/kart-racer-3d.js";
import {buildCoins,syncCoins} from "../js/kart-racer-coins.js";
import {world} from "../js/kart-racer-world.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS}=window.WutborgKartData;
const {Race}=window.WutborgKart.testHooks;
const dt=1/60;
const r=new Race(TRACKS[0],DRIVERS,{entrants:["luna"]});
r.start("max");r.state="racing";r.itemBoxes=[];
const [p,q]=r.karts;
r.karts=[p,q];
const origin=r.track.at(560);
for(const k of r.karts)Object.assign(k,origin,{road:r.track.nearest(origin.x,origin.y)});
r.coins=[20,115,261].map(dx=>({...origin,x:origin.x+dx,cooldown:0}));
const view=Object.assign(Object.create(KartRacer3DRenderer.prototype),{
  artGlow:new THREE.Texture(),scene:new THREE.Scene(),scratch:new THREE.Object3D(),coinEntries:r.coins,coinMeshes:[],
  time:0,karts:r.karts.map(()=>({group:new THREE.Group()})),reducedMotion:{matches:false}
});
function sync(){
  r.karts.forEach((k,i)=>view.karts[i].group.position.copy(world(k)));
  syncCoins(view,r,r.karts,{alpha:1});
}
function transform(index){
  const m=new THREE.Matrix4();view.coinMeshes[0].getMatrixAt(index,m);return m;
}
buildCoins(view);sync();
assert.equal(view.coinMeshes.length,2);
const disk=view.coinMeshes[0].geometry;
disk.computeBoundingBox();
assert.ok(Math.abs(disk.boundingBox.max.y-disk.boundingBox.min.y-1.24)<.001);
assert.equal(view.karts[0].magnet,undefined);
r.giveItem(q,"magnet");sync();
assert.equal(view.karts[1].magnet,undefined);
r.updateObjects(dt);
assert.equal(p.coins,1);
assert.ok(r.useItem(q));assert.equal(q.magnetTimer,5);
q.airHeight=36;r.updateObjects(dt);assert.equal(q.magnetPulls,0);
q.airHeight=0;r.updateObjects(dt);sync();
assert.equal(q.magnetPulls,1);assert.equal(q.coins,0);
assert.ok(view.karts[1].magnet.rig.visible);
assert.equal(r.coins[2].cooldown,0);
const before=transform(1);
p.magnetTimer=1;q.magnetTimer=0;
for(let i=0;i<10;i++)r.updateObjects(dt);
q.y+=65;sync();
assert.ok(view.coinTrail.count>0);
assert.ok(transform(1).elements[13]>before.elements[13]);
const snapshot=transform(1);sync();assert.deepEqual(transform(1),snapshot);
view.reducedMotion.matches=true;sync();assert.equal(view.coinTrail.count,0);
for(let i=0;i<20;i++)r.updateObjects(dt);
sync();assert.equal(transform(1).elements[5],0);
assert.equal(q.coins,1);assert.equal(q.magnetPulls,0);assert.equal(p.coins,1);
q.magnetFlash=0;sync();assert.equal(view.karts[1].magnet.rig.visible,false);
r.coins[1].cooldown=0;sync();assert.equal(transform(1).elements[5],1);
p.coins=9;r.coins[2].x-=3;r.updateObjects(dt);
assert.equal(p.magnetPulls,2);
for(let i=0;i<30;i++)r.updateObjects(dt);
assert.equal(p.coins,10);assert.equal(p.magnetPulls,0);
console.log("Passed coin geometry, magnetic pickup, split-screen ownership, range, air, animation, expiry, respawn and cap.");

// Cross the twelve main rows on every course at 900 units per second.
// Isolate each pass from obstacle penalties and the ten-coin cap.
for(const track of TRACKS){
  const race=new Race(track,DRIVERS,{mode:"time"});
  for(let row=0;row<12;row++){
    race.start("max");race.state="racing";
    const k=race.player;
    race.coins=race.coins.slice(row*5,row*5+5);
    const start=race.coins[0].s-200;
    k.magnetTimer=k.invincibleTimer=5;
    for(let i=0;i<80;i++){
      const point=track.at(start+15*i);
      Object.assign(k,point,{road:track.nearest(point.x,point.y)});
      race.updateObjects(dt);
    }
    assert.equal(k.coins,5,track.name+" row "+row);
    assert.equal(k.magnetPulls,0);
  }
}
console.log("Passed high-speed centre-lane pickups across all nine circuits.");
