import assert from "node:assert/strict";
import * as THREE from "../js/vendor/three/three.module.js";
import { KartRacer3DRenderer } from "../js/kart-racer-3d.js";
import { buildJumps, makeWake } from "../js/kart-racer-flight.js";
import { SCALE, world } from "../js/kart-racer-world.js";

globalThis.window={addEventListener(){}};
await import("../js/kart-racer-data.js");
await import("../js/kart-racer.js");
const {TRACKS,DRIVERS}=window.WutborgKartData;
const {Race,EMPTY}=window.WutborgKart.testHooks;
const dt=1/60,gas={...EMPTY,accelerate:true};
function approach(track,s,speed,lane=0){
  const r=new Race(track,DRIVERS,{mode:"time"});r.start("max");
  r.state="racing";r.itemBoxes=[];r.coins=[];
  const p=track.at(s,lane);
  Object.assign(r.player,p,{speed,velocityHeading:p.heading,road:track.nearest(p.x,p.y)});
  return r;
}
// Project the kart through the production chase camera throughout the jump.
function makeCamera(aspect,reduced){
  const view=Object.create(KartRacer3DRenderer.prototype);
  const uniforms={strength:{value:0},travel:{value:0},turn:{value:0}};
  return Object.assign(view,{camera:new THREE.PerspectiveCamera(60,aspect,.1,420),
    target:new THREE.Vector3(),lastAnchor:new THREE.Vector3(),cameraHeading:0,
    reducedMotion:{matches:reduced},trails:{material:{uniforms}}});
}
let jumps=0;
for(const track of TRACKS){
  const renderer=Object.create(KartRacer3DRenderer.prototype),parts=new THREE.Group();
  renderer.scene=new THREE.Scene();
  const mat=new THREE.MeshBasicMaterial();
  buildJumps(renderer,track,parts,mat,mat,mat);
  assert.ok(renderer.scene.children[0].geometry.attributes.position.array.every(Number.isFinite));
  const baked=renderer.bake(parts);
  for(const mesh of baked.children)assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  const deck=baked.children.find(o=>o.material.isShaderMaterial);
  assert.ok(deck);
  const surface=deck.geometry.getAttribute("position");
  for(const ramp of track.ramps){
    const lip=track.at(ramp.s,ramp.halfWidth);
    const y=(lip.elevation+ramp.rise)*SCALE+.075;
    assert.ok(surface.array.some((v,i)=>i%3===1&&Math.abs(v-y)<.00001),"lip meets takeoff height");
    for(const [speed,hold,level] of [[350,3,1],[703,23,2],[960,48,3]]){
      const r=approach(track,ramp.s-ramp.run-30,speed),k=r.player;
      if(speed>900)k.boostTimer=2;
      const cameras=speed===703?[makeCamera(16/9,false),makeCamera(9/19,false),makeCamera(16/9,true)]:[];
      let frames=0,height=0,previous=k.elevation;
      for(let i=0;i<320;i++){
        k.update(dt,{...gas,drift:frames>0&&frames<=hold},track);r.updateObjects(dt);
        if(frames===hold)assert.equal(k.trickLevel,level);
        for(const view of cameras){
          view.updateCamera(r,dt);
          view.camera.updateMatrixWorld();
          const centre=world(k,k.airHeight*SCALE+.78).project(view.camera);
          assert.ok(Math.abs(centre.x)<.75&&Math.abs(centre.y)<.8&&Math.abs(centre.z)<1,track.name+" / "+centre.toArray());
          if(view.reducedMotion.matches){
            assert.equal(view.trails.visible,false);
            assert.equal(view.camera.fov,39);
          }
        }
        const total=k.airHeight+k.elevation;
        assert.ok(Math.abs(total-previous)<10,"deck and trajectory must join continuously");
        previous=total;
        if(!k.airHeight&&frames)break;
        if(k.airHeight){frames++;height=Math.max(height,k.airHeight);}
      }
      assert.ok(frames*dt>(ramp.big?2.45:1.9)&&height>(ramp.big?245:150));
      assert.ok(!k.rampFlight&&!k.airHeight&&k.landingTimer>0);
      assert.equal(k.tricks,1);assert.equal(k.failedLanding,false);
      assert.ok(!k.offroad&&!k.recoveries&&!k.impactTimer,track.name+" / "+ramp.fraction);
      jumps++;
    }
  }
}
const track=TRACKS[0],ramp=track.ramps[0];
for(const [lane,speed] of [[ramp.halfWidth+10,600],[0,100]]){
  const r=approach(track,ramp.s,speed,lane);
  r.updateObjects(dt);assert.equal(r.player.airHeight,0);
}
for(const side of [-1,1]){
  const r=approach(track,ramp.s,702),k=r.player;
  r.updateObjects(dt);
  for(let i=0;i<55;i++)k.update(dt,{...gas,steer:side},track);
  assert.ok(k.road.lateral*side>55);
  k.recover(track);assert.ok(!k.rampFlight&&!k.airHeight&&!k.airVelocity);
}
{
  const r=approach(track,ramp.s,701),k=r.player;
  r.updateObjects(dt);
  k.update(dt,{...gas,drift:true},track);
  assert.equal(k.trickLevel,1);assert.ok(k.airbornePose().roll>0);
  for(let i=0;i<200&&k.airHeight;i++)k.update(dt,gas,track);
  assert.equal(k.tricks,1);assert.equal(k.boostKind,"TRICK-TURBO");
  assert.equal(k.boostTimer,1.1);
}
{
  const t=TRACKS.find(t=>t.zone==="glide"),r=approach(t,t.length*.171,670),k=r.player;
  for(let i=0;i<150;i++)k.update(dt,gas,t);
  assert.ok(k.airHeight>135&&k.gliding);
  for(let i=0;i<110&&k.airHeight;i++)k.update(dt,{...EMPTY,brake:true},t);
  assert.ok(!k.gliding&&!k.airHeight);
}
assert.equal(makeWake(new THREE.Group()).visible,false);
console.log("Flight: "+jumps+" landings, all launch decks, air steering, recovery, trick bonus and glide braking passed.");
