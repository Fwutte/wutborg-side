import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import { KartRacer3DRenderer } from "../js/kart-racer-3d.js";
import { buildAquarium } from "../js/kart-racer-aquarium.js";
import { buildDistricts } from "../js/kart-racer-districts.js";
import { buildCircuit } from "../js/kart-racer-circuit.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS}=window.WutborgKartData;
const {Race}=window.WutborgKart.testHooks;
let branches=0,gates=0;
for(const track of TRACKS){
  const heights=track.samples.map(({s})=>track.elevationAt(s));
  assert.ok(Math.max(...heights)-Math.min(...heights)>570,track.name);
  for(const {s} of track.samples)assert.ok(Math.abs(track.slopeAt(s))<.2,track.name);
  assert.ok(Math.abs(track.heightAt(0)-track.heightAt(track.length))<1e-8);
  for(const route of track.routes){
    if(!route.lift(route.mid))continue;
    branches++;
    for(const p of route.path){
      if(route.lift(p.s)===0)continue;
      assert.ok(Math.abs(route.offset(p.s))-route.width>track.widthAt(p.s)+30,track.name);
      const road=track.nearest(p.x,p.y);
      assert.equal(track.routeAt(road)?.name,route.name,track.name);
      assert.ok(Math.abs(p.elevation-road.elevation)<1,track.name);
      assert.ok(Math.abs(p.slope)<.43,track.name);
    }
  }
  const renderer=Object.create(KartRacer3DRenderer.prototype);
  renderer.scene=new THREE.Scene();renderer.scratch=new THREE.Object3D();
  const updateCircuit=buildCircuit(renderer,track);updateCircuit(1);
  const line=track.racingLine;
  for(const s of line.marks){
    assert.ok(track.gradeAt(s)*line.side>.12);
    assert.ok(Math.abs(line.offset(s))+line.halfWidth<track.widthAt(s));
    if(track.theme==="coast")assert.ok(track.heightAt(s,line.side*(track.widthAt(s)+70))>0);
  }
  const animate=buildDistricts(renderer,track);
  animate(1.7);
  assert.equal(renderer.scene.getObjectsByProperty("name","current-gate").length,track.gates.length);
  if(track.zone==="water"){
    const move=buildAquarium(renderer,track);
    move(0);
    const rays=renderer.scene.getObjectsByProperty("name","manta");
    assert.equal(rays.length,8);
    const initial=rays[0].position.clone();
    move(2);assert.ok(rays[0].position.distanceTo(initial)>1);
    move(0);assert.ok(rays[0].position.equals(initial));
  }
  renderer.scene.updateMatrixWorld(true);
  renderer.scene.traverse(mesh=>{
    assert.ok(mesh.matrixWorld.elements.every(Number.isFinite));
    if(mesh.isInstancedMesh)assert.ok(mesh.count>0&&mesh.instanceMatrix.array.every(Number.isFinite));
    if(mesh.geometry)assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  });
  assert.ok(renderer.scene.children.length>0);
  renderer.disposeScene();
  for(const gate of track.gates){
    gates++;
    const race=new Race(track,DRIVERS,{mode:"time"});race.start("max");
    const k=race.player;
    const pass=(shift=0,ds=7,gliding=gate.height>0,height=gate.height)=>{
      const offset=gate.offset+shift*Math.cos(gate.bank);
      const a=track.at(gate.s-ds,offset),b=track.at(gate.s+ds,offset);
      Object.assign(k,{lastS:a.s,lastX:a.x,lastY:a.y,x:b.x,y:b.y,road:track.nearest(a.x,a.y),
        zone:track.zone,airHeight:height,gliding,speed:464,boostTimer:0});
      race.updateKartProgress(k);
      return k.boostTimer;
    };
    assert.equal(pass(0,-6),0);
    assert.equal(pass(0,55),0);
    assert.equal(pass(gate.radius+8),0);
    assert.equal(pass(0,7,true,gate.height+gate.radius+10),0);
    if(gate.height)assert.equal(pass(0,7,false),0);
    assert.equal(pass(),1.15,track.name);
    assert.equal(k.boostKind,({water:"HAVSTRØM",magnet:"MAGNETTURBO",glide:"VINDRING"})[track.zone]);
    if(gate.height)assert.ok(k.speed>464);
    assert.equal(pass(),0);
    k.lap++;
    assert.equal(pass(-gate.radius+6),1.15);
  }
}
assert.equal(branches,8);
assert.equal(gates,9);
console.log("Nine course profiles, eight elevated routes, nine gate triggers and 3D scenery passed.");
