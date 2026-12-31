const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let seed=409;
const math=Object.create(Math);math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const window={addEventListener(){}},navigator={getGamepads:()=>[]};
for(const file of ['kart-racer-data','kart-racer'])new Function('window','navigator','Math',fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'))(window,navigator,math);
const {TRACKS,DRIVERS}=window.WutborgKartData;
const {Race,Kart,InputManager,EMPTY}=window.WutborgKart.testHooks;
let checks=0;const test=(name,fn)=>{fn();checks++;console.log('  OK  '+name);};
const gas={...EMPTY,accelerate:true};
function raceFor(options={}){const r=new Race(TRACKS[0],DRIVERS,options);r.start('max');r.state='racing';return r;}
function place(k,t,s,lateral=0,speed=0){const p=t.at(s,lateral);Object.assign(k,p,{speed,velocityHeading:p.heading,road:t.nearest(p.x,p.y),raceDistance:s,progress:s,lastS:p.s,lastX:p.x,lastY:p.y});}

test('two item slots preserve order and never accept a third item',()=>{
 const r=raceFor(),k=r.player;
 assert.ok(r.giveItem(k,'banana'));assert.ok(r.giveItem(k,'redShell'));assert.equal(r.giveItem(k,'star'),false);
 assert.ok(r.useItem(k));assert.equal(k.item,'redShell');assert.equal(k.reserveItem,null);
 assert.ok(r.useItem(k));assert.equal(k.item,null);assert.equal(r.traps.length,1);assert.equal(r.shells.length,1);
});
test('triple turbo uses exactly three presses before promoting the reserve',()=>{
 const r=raceFor(),k=r.player;r.giveItem(k,'tripleTurbo');r.giveItem(k,'horn');
 for(const count of [2,1]){r.useItem(k);assert.equal(k.item,'tripleTurbo');assert.equal(k.itemCharges,count);}
 r.useItem(k);assert.equal(k.item,'horn');assert.equal(k.itemCharges,1);assert.equal(k.reserveItem,null);
});
test('double boxes award two items after one roulette and full inventories leave boxes available',()=>{
 const r=raceFor(),k=r.player;r.karts=[k];r.coins=[];
 const box=r.itemBoxes.find(b=>b.double);place(k,r.track,box.s,r.track.halfWidth*.55);k.x=box.x;k.y=box.y;
 r.updateObjects(1/60);assert.ok(k.pendingItem&&k.pendingReserve);assert.ok(k.itemRoulette>0);
 for(let i=0;i<50;i++)r.update(1/60,EMPTY);
 assert.ok(k.item&&k.reserveItem);box.cooldown=0;r.updateObjects(1/60);assert.equal(box.cooldown,0);assert.equal(k.itemRoulette,0);
});
test('using the front item during reserve roulette cannot duplicate or lose the earned item',()=>{
 const r=raceFor(),k=r.player;r.karts=[k];r.itemBoxes=[];r.coins=[];r.giveItem(k,'banana');
 k.pendingItem='star';k.itemRoulette=.1;r.useItem(k);
 for(let i=0;i<7;i++)r.update(1/60,EMPTY);
 assert.equal(k.item,'star');assert.equal(k.reserveItem,null);assert.equal(k.pendingItem,null);
});
test('a held defensive item intercepts a projectile, consumes once and promotes the reserve',()=>{
 const r=raceFor(),k=r.player,other=r.karts[1];r.itemBoxes=[];r.coins=[];place(k,r.track,900);place(other,r.track,300);
 r.giveItem(k,'banana');r.giveItem(k,'horn');k.defending=true;
 const guard=r.guardPosition(k);r.shells=[{...guard,heading:k.heading,speed:0,owner:other,life:4,homing:false,bounces:0}];
 r.updateObjects(1/60);assert.equal(r.shells.length,0);assert.equal(k.spinTimer,0);assert.equal(k.blocks,1);assert.equal(k.item,'horn');assert.equal(k.defending,false);
});
test('an undefended hit spins the kart; shielding never grants immunity to side impacts',()=>{
 const r=raceFor(),k=r.player,other=r.karts[1];r.itemBoxes=[];r.coins=[];place(k,r.track,900);place(other,r.track,300);
 r.giveItem(k,'shell');k.defending=true;r.shells=[{x:k.x,y:k.y,heading:k.heading,speed:0,owner:other,life:4,homing:false,bounces:0}];
 r.updateObjects(1/60);assert.ok(k.spinTimer>0);assert.equal(k.item,'shell');assert.equal(k.blocks,0);
});
test('rearward projectiles start behind the kart and do not acquire a forward homing target',()=>{
 const r=raceFor(),k=r.player;r.giveItem(k,'redShell');r.useItem(k,true);const s=r.shells[0];
 assert.ok((s.x-k.x)*Math.cos(k.heading)+(s.y-k.y)*Math.sin(k.heading)<0);assert.equal(s.homing,false);assert.equal(s.target,null);
});
test('defence, traps and shockwaves cannot cross separated road elevations',()=>{
 const r=raceFor(),k=r.player,other=r.karts[1];r.itemBoxes=[];r.coins=[];place(k,r.track,900);place(other,r.track,300);
 const nearest=r.track.nearest.bind(r.track);r.track={...r.track,nearest:(...args)=>({...nearest(...args),elevation:0})};k.elevation=100;
 r.giveItem(k,'shell');k.defending=true;r.shells=[{...r.guardPosition(k),heading:k.heading,speed:0,owner:other,life:4,homing:false,bounces:0}];
 r.traps=[{x:k.x,y:k.y,elevation:0,owner:other,life:4}];r.updateObjects(1/60);
 assert.equal(k.blocks,0);assert.equal(k.spinTimer,0);assert.equal(r.shells.length,1);assert.equal(r.traps.length,1);
 k.item='horn';r.useItem(k);assert.equal(r.shells.length,1);
});
test('shockwave clears nearby projectiles and respects rivals on a separate elevation',()=>{
 const r=raceFor(),k=r.player;place(k,r.track,900);r.karts.slice(1).forEach((v,i)=>{place(v,r.track,900+(i+1)*15);});
 const high=r.karts[2];high.elevation=k.elevation+100;r.giveItem(k,'horn');
 r.shells=[{x:k.x,y:k.y,life:4},{x:k.x+500,y:k.y,life:4}];r.useItem(k);
 assert.equal(r.shells.length,1);assert.ok(r.karts[1].spinTimer>0);assert.equal(high.spinTimer,0);assert.ok(k.waveTimer>0);
});
test('leaders receive no heavy catch-up weapons; a large gap improves a chasing driver\'s pool',()=>{
 const r=raceFor(),front=r.karts[0],chaser=r.karts[1];front.progress=2000;chaser.progress=1900;r.lastRankings=[front,chaser];r.elapsed=40;
 const leader=new Set(Array.from({length:150},()=>r.itemForRank(1,front)));assert.ok(!leader.has('star')&&!leader.has('lightning')&&!leader.has('tripleTurbo'));
 const close=Array.from({length:250},()=>r.itemForRank(2,chaser));assert.ok(!close.includes('star'));
 chaser.progress=0;const distant=Array.from({length:250},()=>r.itemForRank(2,chaser));assert.ok(distant.includes('star')&&distant.includes('tripleTurbo'));assert.ok(!distant.includes('lightning'));
});
test('lightning is excluded early and during its global supply cooldown',()=>{
 const r=raceFor(),k=r.karts[7];r.elapsed=4;assert.ok(!Array.from({length:300},()=>r.itemForRank(8,k)).includes('lightning'));
 r.elapsed=40;assert.ok(Array.from({length:300},()=>r.itemForRank(8,k)).includes('lightning'));
 r.giveItem(k,'lightning');r.useItem(k);assert.ok(!Array.from({length:300},()=>r.itemForRank(8,k)).includes('lightning'));
});
test('start boost rewards the 2 cue, including drift input with auto-accelerate',()=>{
 for(const autoGas of [false,true]){
  const r=raceFor({autoGas});r.state='countdown';
  for(let i=0;i<65;i++)r.update(1/60,{...EMPTY,accelerate:autoGas});
  for(let i=0;i<117;i++)r.update(1/60,{...gas,launch:autoGas});
  assert.equal(r.state,'racing');assert.ok(r.player.boostTimer>1.4);
 }
 const early=raceFor();early.state='countdown';for(let i=0;i<181;i++)early.update(1/60,gas);assert.equal(early.player.boostTimer,0);assert.ok(early.player.spinTimer>0);
});
const straight={length:100000,halfWidth:10000,surfaceAt:()=> 'asphalt',isShortcut:()=>false,slopeAt:()=>0,
    routeAt:()=>null,onPavement(road){return road.distance<=this.halfWidth;},
    corridor(road){return {heading:road.heading,limit:this.halfWidth+62};},
 at:s=>({x:s,y:0,s,elevation:0,slope:0,heading:0}),nearest:(x,y)=>({x,y:0,s:x,index:0,elevation:0,slope:0,heading:0,lateral:y,distance:Math.abs(y)})};
function kartFor(){const k=new Kart(DRIVERS[0]);k.reset(straight);k.speed=280;return k;}
test('braking inside a drift reduces speed without discarding its charge',()=>{
 const k=kartFor();for(let i=0;i<40;i++)k.update(1/60,{...gas,steer:.7,drift:true},straight);const before=k.speed,charge=k.driftTimer;
 for(let i=0;i<10;i++)k.update(1/60,{...gas,steer:.7,drift:true,brake:true},straight);
 assert.ok(k.drifting);assert.ok(k.speed<before);assert.ok(k.driftTimer>=charge);
});
test('a late press starts immediately, release locks the trick and a clean landing counts once',()=>{
 const k=kartFor();
 k.airHeight=260;k.airVelocity=0;
 for(let i=0;i<27;i++)k.update(1/60,gas,straight);
 assert.ok(k.airVelocity<0);
 k.update(1/60,{...gas,drift:true},straight);
 assert.equal(k.trickLevel,1);assert.ok(k.airbornePose().roll>0);
 k.update(1/60,gas,straight);
 while(k.airHeight)k.update(1/60,{...gas,drift:true},straight);
 assert.equal(k.tricks,1);assert.equal(k.boosts,1);assert.equal(k.boostKind,'TRICK-TURBO');
 assert.equal(k.trickLevel,0);assert.equal(k.spinTimer,0);
});
test('holding selects three continuous moves at 0.3 and 0.7 seconds',()=>{
 for(const [frames,level] of [[1,1],[17,1],[18,2],[41,2],[42,3],[120,3]]){
  const k=kartFor();k.airHeight=10;k.airVelocity=340;
  let previous;
  for(let i=0;k.airHeight;i++){
   k.update(1/60,{...gas,drift:i<frames},straight);
   const pose=k.airbornePose();
   if(i===frames-1)assert.equal(k.trickLevel,level);
   if(pose&&previous){
    assert.ok(Math.abs(previous.pitch-pose.pitch)<.28);
    assert.ok(Math.abs(previous.roll-pose.roll)<.32);
   }
   previous=pose;
   if(i===100){assert.equal(k.trickLevel,level);assert.ok(k.trickComplete);assert.equal(pose,null);}
  }
  assert.equal(k.tricks,1);assert.equal(k.boosts,1);assert.equal(k.spinTimer,0);
 }
});
test('landing in any unfinished trick forces one spin even with launch protection',()=>{
 for(const frames of [1,28,51]){
  const k=kartFor();k.airHeight=190;k.airVelocity=50;k.invincibleTimer=4;k.coins=5;k.boostTimer=2;
  for(let i=0;i<frames;i++)k.update(1/60,{...gas,drift:true},straight);
  assert.ok(k.airbornePose());k.airHeight=.1;k.airVelocity=-80;
  k.update(1/60,gas,straight);
  assert.ok(k.failedLanding&&k.spinTimer>0);assert.equal(k.tricks,0);assert.equal(k.boostTimer,0);
  assert.equal(k.coins,5);assert.equal(k.trickLevel,0);
  for(let i=0;i<24;i++)k.update(1/60,gas,straight);
  assert.ok(Math.abs(k.landingAngle-Math.PI)<.001);
  for(let i=0;i<26;i++)k.update(1/60,gas,straight);
  assert.equal(k.spinTimer,0);assert.equal(k.failedLanding,false);
 }
});
test('only time before touchdown counts on the last simulation step',()=>{
 for(const [height,success] of [[.5,false],[1.5,true]]){
  const k=kartFor();
  Object.assign(k,{airHeight:height,airVelocity:-100,trickTime:.79,trickLevel:1,trickLocked:true});
  k.update(1/60,gas,straight);
  assert.equal(k.airHeight,0);assert.equal(k.failedLanding,!success);
  assert.equal(k.tricks,Number(success));
 }
});
test('a short touch is consumed once and carried ground drift does not start a trick',()=>{
 const input=new InputManager();input.setControl('drift',true,1);input.setControl('drift',false,1);
 assert.ok(input.read().drift);assert.equal(input.read().drift,false);
 const k=kartFor();k.driftHeld=true;k.airHeight=10;k.airVelocity=-20;
 while(k.airHeight)k.update(1/60,{...gas,drift:true},straight);
 assert.equal(k.tricks,0);assert.equal(k.spinTimer,0);assert.equal(k.boostKind,'LANDINGSTURBO');
});
test('turbo retains speed over off-road while ordinary driving slows down',()=>{
 const offroad={...straight,halfWidth:10},plain=kartFor(),boosted=kartFor();plain.y=boosted.y=100;plain.road=boosted.road=offroad.nearest(0,100);boosted.boostTimer=1.7;
 for(let i=0;i<30;i++){plain.update(1/60,gas,offroad);boosted.update(1/60,gas,offroad);}
 assert.ok(boosted.speed>plain.speed+100);
});
test('time trial has three turbo uses and no offensive pickups or reserve',()=>{
 const r=raceFor({mode:'time'}),k=r.player;assert.equal(k.item,'tripleTurbo');assert.equal(k.itemCharges,3);assert.equal(k.reserveItem,null);assert.equal(r.itemBoxes.length,0);
 for(let i=0;i<3;i++)assert.ok(r.useItem(k));assert.equal(k.item,null);assert.equal(r.useItem(k),false);
});
test('touch and gamepad defence are held controls and clear on reset/disconnect',()=>{
 const input=new InputManager();input.setControl('defend',true,2);assert.equal(input.read().defend,true);input.reset();assert.equal(input.read().defend,false);
 const pad={connected:true,buttons:Array.from({length:16},()=>({pressed:false,value:0})),axes:[0]};navigator.getGamepads=()=>[pad];pad.buttons[4].pressed=true;assert.equal(input.read().defend,true);pad.connected=false;assert.equal(input.read().defend,false);
});
test('finished races reject item activation and restarting resets the entire arcade state',()=>{
 const r=raceFor(),k=r.player;r.giveItem(k,'horn');r.state='finished';assert.equal(r.useItem(k),false);k.blocks=4;k.tricks=2;k.defending=true;r.start('max');
 assert.equal(r.player.item,null);assert.equal(r.player.reserveItem,null);assert.equal(r.player.tricks,0);assert.equal(r.player.blocks,0);assert.equal(r.player.defending,false);
});
test('star contact matches a pulse hit on either side without slowing the attacker',()=>{
 for(const side of [-1,1]){
  const r=raceFor(),k=r.player,v=r.karts[1];
  r.karts=side<0?[v,k]:[k,v];
  place(k,r.track,800,0,610);place(v,r.track,800,0,500);
  k.heading=0;v.y+=side*70;v.coins=6;
  r.giveItem(k,'star');assert.ok(r.useItem(k));
  r.resolveKartCollisions();
  assert.equal(v.spinTimer,.9);assert.equal(v.starRoll,side);assert.equal(v.coins,4);
  assert.equal(v.speed,190);assert.equal(k.speed,610);assert.equal(k.spinTimer,0);assert.ok(k.starFlash);
  v.y=k.y;r.resolveKartCollisions();assert.equal(v.coins,4);assert.equal(v.speed,190);
  for(let i=0;i<56;i++)v.update(1/60,gas,r.track);
  assert.equal(v.starRoll,0);assert.equal(v.spinTimer,0);
 }
});
test('star respects the shell boundary, bridges, immunity, other stars and expiry',()=>{
 const r=raceFor(),k=r.player,v=r.karts[1];r.karts=[k,v];
 place(k,r.track,800);place(v,r.track,800);k.starTimer=3;
 v.x+=76;r.resolveKartCollisions();assert.equal(v.spinTimer,0);
 v.x=k.x+52;v.airHeight=35;r.resolveKartCollisions();assert.equal(v.spinTimer,0);
 v.airHeight=0;v.invincibleTimer=1;r.resolveKartCollisions();assert.equal(v.spinTimer,0);
 v.invincibleTimer=0;v.starTimer=1;r.resolveKartCollisions();assert.equal(v.spinTimer+k.spinTimer,0);
 v.starTimer=k.starTimer=0;r.resolveKartCollisions();assert.equal(v.spinTimer,0);
});
test('shadow launches, returns exactly once after six seconds and keeps the spare item',()=>{
 const r=raceFor(),k=kartFor();r.giveItem(k,'decoy');r.giveItem(k,'decoy');
 assert.ok(r.useItem(k));assert.equal(k.decoyTimer,6);assert.equal(k.boostTimer,1.45);
 assert.equal(r.useItem(k),false);assert.equal(k.item,'decoy');
 for(let i=1;i<=360;i++){
  k.update(1/60,gas,straight);
  if(i===90){assert.equal(k.shadowOffset.unfold,1);assert.equal(k.boostTimer,0);}
  if(i===350)assert.ok(k.shadowOffset.unfold<.5);
 }
 assert.equal(k.decoyTimer,0);assert.equal(k.boostTimer,1.25);assert.equal(k.boosts,2);
 for(let i=0;i<100;i++)k.update(1/60,gas,straight);
 assert.equal(k.boostTimer,0);assert.equal(k.blocks,0);
});
test('a shadow intercepts exactly one rocket, pulse or oil without charging a second turbo',()=>{
 for(const type of ['RAKET','PULS','OLIE']){
  const r=raceFor(),k=r.player,owner=r.karts[1];
  r.itemBoxes=[];r.coins=[];r.karts=[k,owner];place(k,r.track,900);place(owner,r.track,100);k.coins=4;
  r.giveItem(k,'decoy');r.giveItem(k,'horn');r.useItem(k);
  const object={x:k.x,y:k.y,elevation:k.elevation,heading:k.heading,speed:0,owner,life:2,homing:type==='RAKET',target:k,bounces:0};
  if(type==='OLIE')r.traps.push(object);
  else{if(type==='RAKET')object.x-=120;r.shells.push(object);}
  r.updateObjects(1/60);
  assert.equal(k.blocks,1);assert.equal(k.spinTimer,0);assert.equal(k.coins,4);assert.equal(k.item,'horn');
  assert.equal(k.decoySaved,({PULS:"pulsen",RAKET:"raketten",OLIE:"oliepletten"})[type]);assert.ok(k.decoyFlash);assert.equal(k.decoyTimer,0);
  assert.equal(r.traps.length+r.shells.length,0);
  r.shells.push({...object,x:k.x,life:2,homing:false});r.updateObjects(1/60);
  assert.ok(k.spinTimer);assert.equal(k.blocks,1);assert.equal(k.coins,2);
  for(let i=0;i<380;i++)k.update(1/60,gas,straight);
  assert.equal(k.boosts,1);assert.equal(k.decoyFlash,0);
 }
});
test('a shadow never consumes an expired projectile or a rocket under a bridge',()=>{
 const r=raceFor(),k=r.player;place(k,r.track,900);r.giveItem(k,'decoy');r.useItem(k);
 const shot={x:k.x,y:k.y,elevation:k.elevation,owner:r.karts[1],homing:true,target:k,speed:0,heading:0,life:2};
 r.shells=[{...shot,life:.001},{...shot,x:k.x-100,elevation:k.elevation-95}];
 r.updateObjects(1/60);
 assert.equal(k.blocks,0);assert.equal(k.decoyTimer,6);
 r.start('max');assert.equal(r.player.decoyTimer,0);
});
console.log(`Arcade: ${checks} checks passed.`);
