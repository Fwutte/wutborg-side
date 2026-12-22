const assert = require("node:assert/strict");
const {Round, size} = require("../js/snake-engine.js");
const round = (arcade=true, level="medium") => new Round(arcade,level,()=>{},()=>0.42);

for (const arcade of [false,true]) {
  const s = round(arcade);
  assert.ok(round(arcade,"let").speed < s.speed && s.speed < round(arcade,"svær").speed);
  const speed = s.speed;
  s.update(1.2);
  assert.equal(s.score,1);
  assert.equal(s.length,7);
  assert.ok(s.speed > speed);
  assert.ok(!s.body.some(p=>p.x===s.food.x && p.y===s.food.y));
  s.update(4);
  assert.equal(s.result,"wall");
  const frozen = JSON.stringify(s);
  s.update(10);
  assert.equal(JSON.stringify(s),frozen);
}

{
  const s=round();
  for (const dir of ["LEFT","UP","DOWN","LEFT","DOWN"]) s.steer(dir);
  assert.deepEqual(s.queue,["UP","LEFT"]);
  s.update(.31);
  assert.deepEqual(s.head,{x:6,y:8});
  s.steer("DOWN");
  s.update(.15);
  assert.equal(s.result,"self");
}

{
  const s=round();
  s.body=[{x:1,y:1},{x:1,y:2},{x:2,y:2},{x:2,y:1}];
  s.moveArcade();
  assert.equal(s.result,null);
  assert.deepEqual(s.head,{x:2,y:1});
}

{
  const s=round();
  for (let i=0;i<5;i++) {
    s.food={x:s.head.x+1,y:9,type:"apple"};
    s.moveArcade();
  }
  assert.equal(s.score,1+2+3+4+4);
  s.time=s.comboUntil;
  s.update(.01);
  assert.equal(s.combo,0);
  s.bonus={x:13,y:9,type:"bolt"};
  s.food={x:15,y:8,type:"apple"};
  s.moveArcade();
  assert.equal(s.score,17);
  s.moveArcade();
  assert.equal(s.score,18,"Magneten skal nå diagonalt");
  s.time=s.magnetUntil;
  s.food={x:15,y:8,type:"apple"};
  s.moveArcade();
  assert.equal(s.score,18);
}

{
  const s=round();
  s.body=Array.from({length:size*size-1},(_,i)=>({x:(i+1)%size,y:Math.floor((i+1)/size)}));
  s.direction="LEFT";
  s.food={x:0,y:0,type:"apple"};
  s.moveArcade();
  assert.equal(s.result,"won");
  assert.equal(s.food,null);
}

{
  const s=round(false);
  s.fleeAt=0;
  s.food={x:10,y:9,type:"mouse"};
  s.update(.2);
  assert.ok(s.food.x>10,"Musen flygter");
  s.food={x:s.head.x+.6,y:9,type:"frog"};
  s.update(.01);
  assert.equal(s.score,2);
  s.bonus={x:s.head.x+.7,y:9,type:"egg"};
  s.bonusUntil=10;
  s.update(.01);
  assert.equal(s.score,5);
  assert.equal(s.bonus,null);
  s.time=s.bonusAt;
  s.update(.01);
  assert.equal(s.bonus.type,"egg");
  s.time=s.bonusUntil;
  s.update(.01);
  assert.equal(s.bonus,null);
}

{
  const s=round(false);
  s.aim={x:7,y:5};
  s.food={...s.aim,type:"mouse"};
  s.update(1);
  assert.equal(s.score,1,"Slangen følger sigtet gennem svinget");
  s.update(.3);
  assert.equal(s.aim,null);
  assert.ok(s.head.y<5);
  s.body[20]={...s.head};
  s.update(.01);
  assert.equal(s.result,"self");
}

{
  const a=round(false), b=round(false);
  a.steer("UP");
  b.steer("UP");
  a.update(.8);
  for (let i=0;i<48;i++) b.update(1/60);
  assert.ok(Math.hypot(a.head.x-b.head.x,a.head.y-b.head.y)<.001);
  assert.equal(a.body.length,b.body.length);
}
console.log("Snake: styring, mad, bonusser, point, tempo, kollisioner og fuld bane bestået.");
