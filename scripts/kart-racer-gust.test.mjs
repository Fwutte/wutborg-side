import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import {syncGust} from "../js/kart-racer-gust.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS,ITEM_TYPES}=window.WutborgKartData;
const {Race,EMPTY}=window.WutborgKart.testHooks;
for(const track of TRACKS){
  const race=new Race(track,DRIVERS,{entrants:["luna"]});
  race.start("max");race.state="racing";
  const [sender,near,second,behind,far,star,flying,guard]=race.karts;
  for(const [i,k] of race.karts.entries()){
    const s=2000+[0,210,310,-150,780,50,430,490][i],p=track.at(s);
    Object.assign(k,p,{progress:s,raceDistance:s,lastS:p.s,lastX:p.x,lastY:p.y,
      velocityHeading:p.heading,speed:500,road:track.nearest(p.x,p.y),invincibleTimer:0});
  }
  star.starTimer=3;flying.airHeight=3;guard.defending=true;
  near.braking=true;
  const view={windShapes:{}},entries=race.karts.map(()=>({group:new THREE.Group()}));
  function draw(motion=true){
    race.karts.forEach((k,i)=>syncGust(view,entries[i],k,motion));
  }
  draw();
  assert.equal(entries[0].group.children.length,0);
  sender.item="gust";sender.reserveItem="gust";
  assert.ok(race.useItem(sender));
  assert.equal(sender.gustHits,2);
  assert.equal(sender.waveTimer,0);
  for(const k of [near,second]){
    assert.ok(Math.abs(k.speed-340)<1e-8);
    assert.equal(k.gustTimer,ITEM_TYPES.gust.duration);
    assert.equal(k.spinTimer,0);
  }
  for(const k of [sender,behind,far,star,flying,guard])assert.equal(k.speed,500);
  draw();
  const front=entries[0].gustFront,vortex=entries[1].gustVortex;
  assert.ok(front.visible&&vortex.visible);
  assert.equal(vortex.geometry,entries[2].gustVortex.geometry);
  assert.notEqual(vortex.material,entries[2].gustVortex.material);
  assert.notEqual(front.geometry,vortex.geometry);
  for(const mesh of [front,vortex]){
    const geometry=mesh.geometry;
    assert.ok(geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count));
  }
  assert.ok(race.useItem(sender));
  assert.equal(sender.gustHits,0);
  assert.ok(Math.abs(near.speed-340)<1e-8);
  draw(false);
  const phase=vortex.material.uniforms.phase.value;
  for(let i=0;i<20;i++)near.update(1/60,EMPTY,track);
  draw(false);assert.equal(vortex.material.uniforms.phase.value,phase);
  draw(true);assert.notEqual(vortex.material.uniforms.phase.value,phase);
  for(let i=0;i<73;i++)for(const k of [near,sender])k.update(1/60,EMPTY,track);
  draw();assert.equal(vortex.visible,false);assert.equal(front.visible,false);
  near.gustTimer=1;draw();assert.equal(entries[1].gustVortex,vortex);
  near.finished=true;draw();assert.equal(vortex.visible,false);
}
console.log("Wind on nine circuits: instant speed loss, range, defence, hit count, stacking, animation and reuse passed.");
