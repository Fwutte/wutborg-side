import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import {KartRacer3DRenderer} from "../js/kart-racer-3d.js";
import {createPulseEffects,syncAmmo} from "../js/kart-racer-pulse.js";
import {SCALE,world} from "../js/kart-racer-world.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS}=window.WutborgKartData;
const {Race,EMPTY}=window.WutborgKart.testHooks;
const dt=1/60;
function setup(track=TRACKS[0]){
  const race=new Race(track,DRIVERS);race.start("max");race.state="racing";
  const k=race.player;
  race.karts=[k];race.coins=[];race.itemBoxes=[];
  const fx=createPulseEffects(),e={group:new THREE.Group()};
  const view=Object.assign(Object.create(KartRacer3DRenderer.prototype),{
    pulseFx:fx,scene:new THREE.Scene(),rocketClock:{value:0},karts:[e],shellMeshes:[],reducedMotion:{matches:false}
  });
  const sync=()=>{
    fx.clock.value=race.elapsed;
    syncAmmo(e,k,fx,dt,view.reducedMotion.matches);
    view.syncProjectiles(race,race.elapsed);
    return e.ammo?.filter(o=>o.visible).length||0;
  };
  return {race,k,fx,e,view,sync};
}

{
  const {race,k,e,sync}=setup();
  e.pilot={eyes:{}};
  race.giveItem(k,"shell");assert.equal(sync(),3);
  assert.ok(e.ammo[2].position.y-.28>2.32,"centre orb clears Max's hair");
}

{
  const {race,k,fx,e,view,sync}=setup();
  race.giveItem(k,"shell");assert.equal(sync(),3);
  assert.ok(e.ammo.every(o=>o.position.y>2));
  assert.equal(e.ammo[0].children[0].geometry,e.ammo[1].children[0].geometry);
  const original=e.ammo[2].position.clone();
  race.elapsed+=.3;sync();assert.notDeepEqual(e.ammo[2].position,original);
  for(let n=2;n>=0;n--){
    const start=e.ammo[n].position.clone();
    assert.ok(race.useItem(k,n===1));assert.equal(sync(),n);
    const shot=race.shells.at(-1),slot=view.shellMeshes.at(-1);
    assert.equal(shot.launch.slot,n);assert.equal(shot.homing,false);
    assert.equal(shot.launch.backwards,n===1);
    assert.deepEqual(fx.flights.get(shot).origin,start);
    assert.equal(k.item,n?"shell":null);
    if(n)assert.equal(k.itemCharges,n);
    assert.equal(slot.pulse.visible,true);
    assert.equal(slot.pulse.children[0].material,e.ammo[n].children[0].material);
    for(let i=0;i<5;i++){race.elapsed+=dt;race.updateObjects(dt);sync();}
    assert.ok(slot.trail.geometry.drawRange.count>0);
  }
  assert.equal(race.useItem(k),false);assert.equal(race.shells.length,3);
  const newest=view.shellMeshes[2].pulse.position.clone();
  race.shells.splice(0,2);sync();
  assert.ok(view.shellMeshes[0].pulse.position.distanceTo(newest)<1e-6);
  assert.equal(view.shellMeshes[1].pulse.visible,false);
  assert.equal(view.shellMeshes[2].trail.visible,false);
  race.shells=[];sync();assert.equal(view.shellMeshes[0].trail.visible,false);
}
{
  const {race,k,e,sync}=setup();
  race.giveItem(k,"banana");race.giveItem(k,"shell");
  assert.equal(sync(),0);assert.equal(k.reserveCharges,3);
  race.useItem(k);assert.equal(sync(),3);race.giveItem(k,"horn");
  for(let n=2;n>=0;n--){
    k.defending=true;sync();
    assert.ok(Math.abs(e.ammo[n].position.z+52*SCALE)<1e-6);
    race.shells=[{...race.guardPosition(k),heading:k.heading,speed:0,owner:{},life:4,bounces:0}];
    race.updateObjects(dt);
    assert.equal(k.blocks,3-n);assert.equal(sync(),n);
    assert.equal(k.item,n?"shell":"horn");
  }
  assert.equal(k.reserveItem,null);
}
{
  const {race,k,fx,view,sync}=setup();
  race.giveItem(k,"shell");race.giveItem(k,"shell");sync();
  k.spinTimer=.2;assert.equal(race.useItem(k),false);assert.equal(sync(),3);k.spinTimer=0;
  for(let i=0;i<3;i++)race.update(dt,{...EMPTY,itemPressed:true});
  assert.equal(race.shells.length,3);assert.equal(sync(),3);assert.equal(k.reserveItem,null);
  race.pulseImpact(race.shells[0]);sync();assert.ok(fx.bursts[0].visible);
  view.reducedMotion.matches=true;sync();
  assert.equal(fx.clock.value,0);assert.ok(!fx.bursts[0].visible);
  assert.ok(view.shellMeshes.every(s=>!s.trail.visible));
  race.elapsed+=.4;race.updateObjects(dt);assert.equal(race.pulseImpacts.length,0);
  race.start("max");assert.equal(race.shells.length,0);assert.equal(race.player.item,null);
}
{
  const {race,k,fx,sync}=setup();
  race.giveItem(k,"shell");race.useItem(k);
  const shot=race.shells[0],track=race.track;
  const edge=track.at(1300,track.widthAt(1300)-4);
  Object.assign(shot,edge,{heading:edge.heading+Math.PI/2,roadIndex:undefined});
  race.updateObjects(dt);sync();
  assert.equal(shot.bounces,1);assert.equal(race.pulseImpacts[0].wall,true);
  assert.ok(fx.bursts[0].visible);
  const rival=race.lastRankings.find(other=>other!==k);
  Object.assign(rival,{x:shot.x,y:shot.y,elevation:shot.elevation,invincibleTimer:0});
  race.karts.push(rival);race.updateObjects(0);sync();
  assert.equal(race.shells.length,0);assert.ok(rival.spinTimer>0);
  assert.equal(race.pulseImpacts.at(-1).wall,false);
}
for(const track of TRACKS){
  const {race,k,view,sync}=setup(track);
  race.giveItem(k,"shell");race.useItem(k);const shot=race.shells[0];shot.life=5;
  for(const fraction of [.1,.235,.42,.76]){
    const p=track.at(track.length*fraction,135);
    Object.assign(shot,p,{roadIndex:undefined});sync();
    const pos=view.shellMeshes[0].pulse.position;
    assert.ok(Number.isFinite(pos.x+pos.y+pos.z));
    assert.ok(Math.abs(pos.distanceTo(world(p))-.59)<.04);
  }
}
console.log("Puls passed: three shots, inventory, defence, shared 3D assets, trails, impact, motion settings and nine tracks.");
