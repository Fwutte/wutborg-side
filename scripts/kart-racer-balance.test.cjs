const assert=require("node:assert/strict");
global.window={addEventListener(){}};
require("../js/kart-racer-data.js");
require("../js/kart-racer.js");
const {TRACKS,DRIVERS}=window.WutborgKartData,{Race}=window.WutborgKart.testHooks;
const totals=DRIVERS.map(()=>0);
function solo(track,driver){
  const r=new Race({...track,obstacles:[]},DRIVERS,{mode:"time"});
  r.start(driver.id);r.state="racing";r.player.item=null;r.coins=[];r.ghost=null;
  return r;
}

function driveBend(track,driver){
  // Aim along the ribbon, using ordinary controls and the full tyre model.
  const r=solo(track,driver),k=r.player,line=track.racingLine;
  const p=track.at(line.marks[0]-950);
  Object.assign(k,p,{velocityHeading:p.heading,road:track.nearest(p.x,p.y),
    speed:695,lastX:p.x,lastY:p.y,lastS:p.s});
  while(k.road.s<line.marks[2]+25&&r.elapsed<9){
    k.aiPlanTimer=1;
    k.aiPlanLane=k.aiTargetLane=line.offset(k.road.s+80+k.speed*.34);
    const input=r.ai.inputFor(k,r.track);
    r.update(1/60,{...input,drift:false,accelerate:k.speed<710,brake:k.speed>725});
  }
  assert.equal(k.lineLap,0,track.name+" / "+driver.name);
}

const field=new Race(TRACKS[0],DRIVERS);
field.start(DRIVERS[0].id);
assert.equal(new Set(field.karts.filter(k=>k.isAI).map(k=>k.speedFactor)).size,1);

for(const track of TRACKS){
  const line=track.racingLine;
  const race=new Race(track,DRIVERS,{mode:"time"});
  race.start(DRIVERS[0].id);
  const k=race.player;
  function cross(i,miss=false,reverse=false){
    const s=line.marks[i],offset=miss?-line.side*140:line.offset(s),step=reverse?-6:6;
    const a=track.at(s-step,offset),b=track.at(s+step,offset);
    Object.assign(k,{lastS:a.s,lastX:a.x,lastY:a.y,x:b.x,y:b.y,road:track.nearest(a.x,a.y)});
    race.updateKartProgress(k);
  }
  cross(0,true);cross(1);cross(2);
  assert.equal(k.boostTimer,0);
  cross(0,false,true);assert.equal(k.lineStep,0);
  cross(0);assert.equal(k.lineStep,1);
  cross(1);assert.equal(k.lineStep,2);
  cross(2);assert.equal(k.boostKind,"SVINGTURBO",track.name);
  k.boostTimer=0;
  cross(0);cross(1);cross(2);assert.equal(k.boostTimer,0);
  k.lap++;cross(0);cross(1);cross(2);assert.equal(k.boostTimer,1.6);
  // Same controller, 60Hz, standing start, no traffic, hazards, items or coins.
  const times=DRIVERS.map((driver,i)=>{
    driveBend(track,driver);
    const r=solo(track,driver);
    while(!r.player.lap&&r.elapsed<160)r.update(1/60,r.ai.inputFor(r.player,r.track));
    assert.ok(r.player.lap,track.name+" / "+driver.name);
    totals[i]+=r.elapsed;return r.elapsed;
  });
  console.log(track.name,times.map(t=>t.toFixed(2)).join(" "));
  assert.ok(Math.max(...times)<Math.min(...times)*1.03,track.name);
}
const means=totals.map(t=>t/TRACKS.length);
console.log("Mean",means.map(t=>t.toFixed(2)).join(" "));
assert.ok(Math.max(...means)<Math.min(...means)*1.02);
