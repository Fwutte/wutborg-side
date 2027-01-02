import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import {syncTornadoes} from "../js/kart-racer-tornado.js";
globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS,ITEM_TYPES}=window.WutborgKartData;
const {Race}=window.WutborgKart.testHooks;
const spec=ITEM_TYPES.tornado;
assert.ok(!ITEM_TYPES.repair&&!ITEM_TYPES.gust);
function start(track){
  const r=new Race(track,DRIVERS,{entrants:["luna"]});
  r.start("max");r.state="racing";
  return r;
}
function place(r,k,s,lane=0){
  const p=r.track.at(s,lane),road=r.track.nearest(p.x,p.y);
  Object.assign(k,p,{road,progress:s,speed:570,velocityHeading:p.heading,
    invincibleTimer:0,airHeight:0,starTimer:0,spinTimer:0,tornadoSpin:0,elevation:road.elevation});
}
for(const track of TRACKS){
  const race=start(track),[owner,left,right,outside,behind,protectedKart,high,late]=race.karts;
  const s=track.length-240;
  place(race,owner,s);
  place(race,left,s+495,-135);
  place(race,right,s+507,147);
  place(race,outside,s+500,295);
  place(race,behind,s-49);
  place(race,protectedKart,s+535);protectedKart.starTimer=3;
  place(race,high,s+645);high.airHeight=410;
  place(race,late,s+1750);late.airHeight=110;
  assert.equal(race.giveItem(owner,"repair"),false);
  assert.ok(race.giveItem(owner,"tornado"));race.giveItem(owner,"shell");
  assert.ok(race.useItem(owner,true));assert.equal(owner.item,"shell");
  assert.equal(race.tornadoes.length,1);
  assert.equal(owner.tornadoHits,0);
  race.updateTornadoes(.11);
  assert.equal(left.tornadoWarning,1);
  assert.equal(left.spinTimer,0);
  race.updateTornadoes(.31);
  assert.equal(owner.tornadoHits,2,track.name);
  for(const k of [left,right])assert.equal(k.spinTimer,spec.spin);
  for(const k of [owner,outside,behind,protectedKart,high,late])assert.equal(k.spinTimer,0);
  // One hit per car even if its invulnerability ends inside the vortex.
  left.invincibleTimer=left.spinTimer=0;
  race.updateTornadoes(.016);assert.equal(left.spinTimer,0);
  race.updateTornadoes(1.05);assert.equal(owner.tornadoHits,3);
  assert.equal(late.spinTimer,spec.spin);
  const view={tornadoPool:[],scene:new THREE.Scene(),compact:true};
  syncTornadoes(view,race,1,true);
  assert.ok(view.tornadoPool[0].group.visible);
  const first=view.tornadoPool[0];
  for(const geo of first.shapes){
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
  }
  owner.item="tornado";race.useItem(owner);
  syncTornadoes(view,race,.5,false);
  assert.equal(view.tornadoPool.length,2);
  assert.equal(first.shapes,view.tornadoPool[1].shapes);
  assert.notEqual(first.uniforms,view.tornadoPool[1].uniforms);
  const clock=first.uniforms.clock.value;
  race.updateTornadoes(.23);syncTornadoes(view,race,1,false);
  assert.equal(first.uniforms.clock.value,clock);
  race.updateTornadoes(spec.duration);
  syncTornadoes(view,race);assert.equal(first.group.visible,false);
  assert.equal(race.tornadoes.length,0);

  const bank=start(track),apex=track.racingLine.apex;
  place(bank,bank.player,apex-620);place(bank,bank.karts[1],apex,133);
  bank.giveItem(bank.player,"tornado");bank.useItem(bank.player);
  bank.updateTornadoes(620/spec.speed);
  assert.equal(bank.karts[1].spinTimer,spec.spin,track.name);
  for(const branch of track.routes){
    const r=start(track),a=branch.mid-300;
    place(r,r.player,a,branch.offset(a));
    place(r,r.karts[1],branch.mid,branch.offset(branch.mid));
    place(r,r.karts[2],branch.mid);
    r.giveItem(r.player,"tornado");r.useItem(r.player);
    r.updateTornadoes(300/spec.speed);
    assert.equal(r.tornadoes[0].branch,branch,track.name+" branch");
    assert.equal(r.karts[1].spinTimer,spec.spin,track.name+" hit");
    assert.equal(r.karts[2].spinTimer,0,track.name+" separate deck");
    r.start("max");assert.equal(r.tornadoes.length,0);
  }
}
console.log("Tornado passed on nine circuits: multiple hits, protection, evasion, height, finish seam, forks, banks, pooling and reduced motion.");
