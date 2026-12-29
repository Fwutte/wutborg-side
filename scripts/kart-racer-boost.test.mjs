import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import {buildTurboPads} from "../js/kart-racer-boost.js";
import {SCALE} from "../js/kart-racer-world.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS,onBoostPad,padExtent,padShape}=window.WutborgKartData;
const {Race,EMPTY}=window.WutborgKart.testHooks;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
close(padShape.halfWidth*2*SCALE,2.35*3);
close(padShape.halfLength*2*SCALE,1.8*3);
let count=0;
for(const track of TRACKS){
  const scene=new THREE.Scene(),sync=buildTurboPads(scene,track);
  assert.equal(scene.children.length,2);
  const [deck,trails]=scene.children;
  const {position,uv,pad:keys}=deck.geometry.attributes;
  const {clock,hits}=deck.material.uniforms;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i);
    if(Math.abs(u)>1||Math.abs(v)>1)continue;
    const x=position.getX(i)/SCALE+2200,y=position.getZ(i)/SCALE+2100;
    const pad=track.boostPads[keys.getY(i)];
    const {across,along}=padExtent(pad);
    // Compare the rendered deck with the actual collision coordinates.
    const dx=x-pad.x,dy=y-pad.y,c=Math.cos(pad.heading),s=Math.sin(pad.heading);
    assert.ok(Math.abs((dy*c-dx*s)/across-u)<.0001);
    assert.ok(Math.abs((dy*s+dx*c)/along-v)<.0001);
    const road=track.nearest(x,y),lift=position.getY(i)-road.elevation*SCALE;
    assert.ok(lift>.10&&lift<.20,track.name);
    assert.ok(track.onPavement(road),track.name);
  }
  for(const [index,pad] of track.boostPads.entries()){
    const {across,along}=padExtent(pad),c=Math.cos(pad.heading),s=Math.sin(pad.heading);
    const at=(u,v)=>({x:pad.x+v*along*c-u*across*s,y:pad.y+v*along*s+u*across*c});
    for(const side of [-1,1]){
      assert.ok(onBoostPad(at(.99*side,0),pad)&&onBoostPad(at(0,.99*side),pad));
      assert.ok(!onBoostPad(at(1.01*side,0),pad)&&!onBoostPad(at(0,1.01*side),pad));
      assert.ok(!onBoostPad(at(.98*side,.98),pad));
    }
    const race=new Race(track,DRIVERS,{mode:"time"});race.start("max");
    const k=race.player,duration=pad.quay?3.4:1.3;
    Object.assign(k,at(.83,-.76),{airHeight:10});
    race.updateObjects(0);assert.equal(k.boostTimer,0);
    k.airHeight=0;race.updateObjects(0);
    assert.equal(k.padIndex,index);assert.equal(k.boostTimer,duration);
    assert.equal(k.quayTimer,pad.quay?duration:0);
    k.boostTimer-=.1;race.updateObjects(0);close(k.boostTimer,duration-.1);
    Object.assign(k,at(0,1.2));race.updateObjects(0);assert.equal(k.padIndex,-1);
    Object.assign(k,at(0,0));race.updateObjects(0);close(k.boostTimer,duration);
    sync(.6,.016,[k],false);assert.equal(hits.value[index],1);
    sync(1,.4,[],false);assert.equal(hits.value[index],0);
    sync(2,.016,[k],true);assert.equal(clock.value,0);assert.equal(trails.visible,false);
    count++;
  }
}
// Time the boosts independently of unrelated pickups, landing tricks and ramps.
for(const quay of [false,true]){
  const track=TRACKS[1],pad=track.boostPads.find(p=>!!p.quay===quay);
  const race=new Race(track,DRIVERS,{mode:"time"});race.start("max");
  const k=race.player;
  Object.assign(k,pad,{road:track.nearest(pad.x,pad.y),velocityHeading:pad.heading,speed:690});
  race.updateObjects(0);
  const frames=quay?204:78;
  for(let frame=1;frame<=frames;frame++){
    k.update(1/60,EMPTY,track);
    close(k.boostTimer,(frames-frame)/60);
    if(quay)close(k.quayTimer,k.boostTimer);
  }
}
console.log(`Verified ${count} pads on ${TRACKS.length} courses, including edge contacts, timer expiry, road clearance and reduced motion.`);
