const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "brick-breaker.html"), "utf8");

const levelsMatch = source.match(/this\.levels = (\[[\s\S]*?\n        \]);/);
assert.ok(levelsMatch, "Neon Breakers banedata skal kunne findes");
const levels = vm.runInNewContext(`(${levelsMatch[1]})`);
assert.equal(levels.length, 14, "Neon Breaker skal have 14 baner efter udvidelsen");

levels.forEach((level, levelIndex) => {
  assert.ok(level.length >= 6, `Bane ${levelIndex + 1} skal have mindst seks rÃ¦kker`);
  level.forEach((row) => {
    assert.equal(row.length, 14, `Alle rÃ¦kker pÃ¥ bane ${levelIndex + 1} skal have 14 kolonner`);
    assert.match(row, /^[0123MEPY]+$/, `Bane ${levelIndex + 1} indeholder et ukendt bloktegn`);
  });
  assert.ok(level.some((row) => /[123E]/.test(row)), `Bane ${levelIndex + 1} skal have blokke, der kan ryddes`);
});
assert.ok(levels.slice(4).every((level) => level.some((row) => row.includes("E"))), "Alle ti nye baner skal bruge eksplosionsblokke");
assert.ok(levels.some((level) => level.some((row) => row.includes("P"))), "Kampagnen skal have skjulte pink blokke");
assert.ok(levels.some((level) => level.some((row) => row.includes("Y"))), "Kampagnen skal have gule panserblokke");

const classStart = source.indexOf("class NeonBreaker");
const classEnd = source.indexOf("window.NeonBreaker = NeonBreaker;");
assert.ok(classStart >= 0 && classEnd > classStart, "NeonBreaker-klassen skal eksporteres til test");

let now = 1000;
const sandbox = {
  performance: { now: () => now },
  Math,
  Set,
};
vm.runInNewContext(`${source.slice(classStart, classEnd)}\nthis.NeonBreaker = NeonBreaker;`, sandbox);
const NeonBreaker = sandbox.NeonBreaker;

const laserGame = Object.create(NeonBreaker.prototype);
laserGame.state = "playing";
laserGame.width = 960;
laserGame.basePaddleWidth = 126;
laserGame.throughUntil = 0;
laserGame.bullets = [];
laserGame.playSound = () => {};
laserGame.paddle = {
  x: 200,
  y: 570,
  width: 126,
  sizeMode: "normal",
  sizeUntil: 0,
  catchUntil: 0,
  laserUntil: 12000,
  laserCooldown: 1,
};

laserGame.updateEffects(0.99);
assert.equal(laserGame.bullets.length, 0, "Laseren mÃ¥ ikke skyde fÃ¸r det fÃ¸rste sekund");
laserGame.updateEffects(0.01);
assert.equal(laserGame.bullets.length, 2, "Laseren skal affyre Ã©t dobbeltskud efter et sekund");
laserGame.updateEffects(1);
assert.equal(laserGame.bullets.length, 4, "Laseren skal fortsÃ¦tte med Ã©t dobbeltskud pr. sekund");
now = 12001;
laserGame.updateEffects(1);
assert.equal(laserGame.bullets.length, 4, "Laseren skal stoppe, nÃ¥r power-up'en udlÃ¸ber");
assert.equal(laserGame.paddle.laserUntil, 0, "UdlÃ¸bet laserstatus skal nulstilles");

const speedGame = Object.create(NeonBreaker.prototype);
speedGame.maxBallSpeed = 760;
speedGame.levelIndex = 0;
assert.equal(speedGame.levelSpeed(), 390, "FÃ¸rste bane skal bevare den rolige starthastighed");
speedGame.levelIndex = 13;
assert.equal(speedGame.levelSpeed(), 754, "Farten skal stige jÃ¦vnt gennem alle 14 baner");

const explosionGame = Object.create(NeonBreaker.prototype);
explosionGame.levelIndex = 0;
explosionGame.score = 0;
explosionGame.flash = 0;
explosionGame.shake = 0;
explosionGame.spawnParticles = () => {};
explosionGame.playSound = () => {};
const origin = { x: 0, y: 0, width: 60, height: 22, active: false, explosive: true, scoreValue: 260 };
const neighbour = { x: 65, y: 0, width: 60, height: 22, active: true, explosive: false, solid: false, scoreValue: 100 };
const metal = { x: 0, y: 27, width: 60, height: 22, active: true, explosive: false, solid: true, scoreValue: 0 };
const distant = { x: 260, y: 120, width: 60, height: 22, active: true, explosive: false, solid: false, scoreValue: 100 };
explosionGame.bricks = [origin, neighbour, metal, distant];
explosionGame.detonateBrick(origin);
assert.equal(neighbour.active, false, "Eksplosionsblokke skal rydde naboblokke");
assert.equal(metal.active, false, "Eksplosioner skal kunne fjerne ellers uknuselige blokke som i DX-Ball");
assert.equal(distant.active, true, "Eksplosionen mÃ¥ ikke rydde fjerne blokke");

const zapGame = Object.create(NeonBreaker.prototype);
zapGame.state = "playing";
zapGame.bricks = [{ active: true, solid: true, armored: true, hits: Infinity, color: "#ffe45e", x: 0, y: 0, width: 60, height: 22 }];
zapGame.spawnParticles = () => {};
zapGame.checkLevelComplete = () => {};
zapGame.zapSolidBricks();
assert.equal(zapGame.bricks[0].solid, false, "Zap skal gÃ¸re metalblokke Ã¸delÃ¦ggelige");
assert.equal(zapGame.bricks[0].hits, 1, "En zappet blok skal kunne fjernes med Ã©t trÃ¦f");

now = 3000;
const fireGame = Object.create(NeonBreaker.prototype);
fireGame.fireUntil = 8000;
assert.equal(fireGame.isFireActive(), true, "Fireball-effekten skal vÃ¦re aktiv i sin tidsperiode");

const poweredGame = Object.create(NeonBreaker.prototype);
poweredGame.levelIndex = 0;
poweredGame.score = 0;
poweredGame.flash = 0;
poweredGame.shake = 0;
poweredGame.spawnParticles = () => {};
poweredGame.updateHud = () => {};
poweredGame.playSound = () => {};
const poweredMetal = { x: 0, y: 0, width: 60, height: 22, active: true, solid: true, explosive: false, color: "#ffe45e", scoreValue: 0 };
const poweredNeighbour = { x: 65, y: 0, width: 60, height: 22, active: true, solid: false, explosive: false, color: "#55f6e7", scoreValue: 100 };
poweredGame.bricks = [poweredMetal, poweredNeighbour];
poweredGame.hitBrickWithPoweredBall(poweredMetal, true);
assert.equal(poweredMetal.active, false, "Fireball og Through skal kunne fjerne panserblokke");
assert.equal(poweredNeighbour.active, false, "Fireball skal eksplodere naboblokke");

assert.doesNotMatch(source, /tryFireLaser|KeyF/, "Laseren skal ikke lÃ¦ngere krÃ¦ve manuel affyring");
assert.match(source, /laserCooldown \+= 1/, "Den automatiske laser skal bruge en prÃ¦cis et-sekunds kadence");
assert.match(source, /class="mobile-paddle-track"/, "Mobilversionen skal have en separat touch-skinne");
assert.match(source, /viewport-fit=cover/, "Mobilversionen skal respektere telefonens safe areas");
assert.match(source, /height:\s*100dvh/, "Landskabstilstanden skal kunne fylde hele telefonskÃ¦rmen");
assert.match(source, /fire:\s*\{[^}]*Fireball/, "DX-Ball-power-ups skal omfatte Fireball");
assert.match(source, /zap:\s*\{[^}]*Zap metal/, "DX-Ball-power-ups skal omfatte Zap");
assert.match(source, /warp:\s*\{[^}]*Bane-warp/, "DX-Ball-power-ups skal omfatte bane-warp");
assert.match(source, /playSound\(name\)/, "Spillet skal have DX-Ball-lignende lydfeedback");

const inputListeners = {};
const register = (type, callback) => (inputListeners[type] ||= []).push(callback);
sandbox.document = { addEventListener: register, hidden: false };
sandbox.window = { addEventListener: register };
const inputGame = Object.create(NeonBreaker.prototype);
for (const key of ["startButton", "controlsButton", "pauseButton", "restartButton", "canvas", "mobilePaddleTrack", "mobileLaunchButton"]) {
  inputGame[key] = { addEventListener() {} };
}
inputGame.keys = { left: false, right: false };
inputGame.state = "playing";
inputGame.pointerActive = true;
let pauseCalls = 0;
inputGame.togglePause = () => { inputGame.state = "paused"; pauseCalls++; };
inputGame.bindEvents();
inputListeners.keydown.forEach(callback => callback({ code: "ArrowRight", preventDefault() {} }));
assert.equal(inputGame.keys.right, true);
inputListeners.blur.forEach(callback => callback());
assert.equal(inputGame.keys.right, false, "En tast sluppet i et andet vindue må ikke hænge");
assert.equal(inputGame.pointerActive, false);
assert.equal(inputGame.state, "paused");
sandbox.document.hidden = true;
inputListeners.visibilitychange.forEach(callback => callback());
assert.equal(pauseCalls, 1, "Blur og skjult fane må ikke genoptage spillet");
inputGame.state = "menu";
inputListeners.blur.forEach(callback => callback());
assert.equal(inputGame.state, "menu");
console.log("Neon Breaker: baner, power-ups og pause ved vinduesskift bestået.");

// Timer, combo, power and campaign regressions. Use the same game class as the browser.
const saved = new Map();
sandbox.WutborgGameStorage = { setItem(key, value) { saved.set(key,value); } };
sandbox.document.body = {dataset:{}};
const run = Object.create(NeonBreaker.prototype);
Object.assign(run,{
  clock:2000,names:["Første lys"],energy:0,chain:0,score:0,levelIndex:0,shake:0,width:960,height:620,
  audioContext:null, state:"playing",reduced:true,bullets:[],rays:[],maxChain:0,
  maxBallSpeed:760,minBallSpeed:350,basePaddleWidth:136,
  paddle:{x:412,y:572,width:136,sizeMode:"normal",laserUntil:5000,laserCooldown:1},
  canvas:{focus(){}},keys:{},progress:levels.map(()=>0),
  overlay:{hidden:true},playSound(){},setStatus(){},showOverlay(){},updateHud(){},dropPowerUp(){}
});
run.togglePause();
assert.equal(run.state,"paused");
now+=25000;
run.togglePause();
run.updateEffects(.5);
assert.equal(run.paddle.laserUntil,5000,"Pauser må ikke bruge lasertid");
run.createServeBall();
const aim=run.launchRatio(run.balls[0]);
run.launchServe();
assert.equal(run.balls[0].vx,390*aim,"Sigtelinjen følger den faktiske affyring");

const corner={x:94,y:92,radius:10,vx:300,vy:400};
run.reflectBallFromBrick(corner,{x:100,y:100,width:60,height:26},91,88);
assert.ok(corner.vx<0 && corner.vy<0);
assert.ok(Math.abs(Math.hypot(corner.vx,corner.vy)-500)<.001,"Hjørnestød bevarer farten");
assert.ok(!run.circleHitsRect(corner,{x:100,y:100,width:60,height:26}));

run.bricks=Array.from({length:12},(_,i)=>({
  x:i*68,y:100,width:60,height:27,active:true,scoreValue:100,hits:1
}));
run.energy=99;
run.pulse();
assert.equal(run.bricks.filter(b=>b.active).length,12);
run.energy=100;
run.pulse();
assert.equal(run.bricks.filter(b=>b.active).length,6);
assert.equal(run.rays.length,6);
assert.equal(run.energy,0,"En puls må ikke lade sig selv op");
assert.equal(run.multiplier,4);
assert.equal(run.score,1500,"Seks blokke giver 1+2+2+3+3+4 gange grundpoint");
for (let i=0;i<8;i++) run.reward(run.bricks[0],100);
assert.equal(run.multiplier,5);

for (const index of [6,13]) {
  Object.assign(run,{state:"playing",levelIndex:index,bricks:[],guardian:null,lost:0});
  run.checkLevelComplete();
  assert.equal(run.state,"serve");
  const boss=run.guardian;
  const hp=index===6 ? 4 : 6;
  assert.equal(boss.hits,hp);
  run.launchServe();
  for(let i=hp;i>0;i--) {
    run.clock+=200;
    run.hitBrickWithPoweredBall(boss,true);
    run.hitBrickWithPoweredBall(boss,true);
    assert.equal(boss.hits,i-1,"Kun ét skjold pr. træf");
    run.checkLevelComplete();
    assert.equal(run.state,i===1?"levelComplete":"playing");
  }
  assert.equal(saved.get("breaker.stars."+index),7);
}
console.log("Neon Breaker: sigte, hjørnestød, puls, pause, vogtere og stjerner bestået.");
