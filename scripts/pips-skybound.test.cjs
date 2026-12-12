const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const campaignSource = fs.readFileSync(path.join(root, "js", "pips-skybound-data.js"), "utf8");
const source = fs.readFileSync(path.join(root, "js", "pips-skybound.js"), "utf8");
const htmlSource = fs.readFileSync(path.join(root, "pips-skybound.html"), "utf8");
const cssSource = fs.readFileSync(path.join(root, "css", "pips-skybound.css"), "utf8");
const eventTarget = () => {
  const handlers = new Map();
  return {
    addEventListener(type, cb) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(cb);
    },
    emit(type, fields = {}) {
      for (const cb of handlers.get(type) || []) cb({ preventDefault() {}, ...fields });
    },
  };
};
const touchButton = (control) => {
  const active = new Set();
  return {
    ...eventTarget(),
    dataset: { control },
    classList: {
      add: (value) => active.add(value),
      remove: (value) => active.delete(value),
      toggle: (value, force) => force ? active.add(value) : active.delete(value),
      contains: (value) => active.has(value),
    },
  };
};
const browserWindow = eventTarget();
const [rightButton, runButton, jumpButton, spinButton] =
  ["right", "run", "jump", "spin"].map(touchButton);

const sandbox = {
  window: browserWindow,
  document: { hidden: false, querySelectorAll: () => [rightButton, runButton, jumpButton, spinButton] },
  performance: { now: () => 1500 },
  requestAnimationFrame() {},
  console,
};
vm.runInNewContext(campaignSource, sandbox);
vm.runInNewContext(source, sandbox);

const game = browserWindow.PipsSkybound;
assert.ok(game, "Spillets test-API skal eksporteres");
assert.deepEqual(
  { ...game.constants },
  {
    VIEW_WIDTH: 864,
    VIEW_HEIGHT: 648,
    TILE: 48,
    FIXED_STEP: 1 / 60,
    MAX_STEPS_PER_FRAME: 15,
  },
  "Viewport og tiles skal bevare det faste 3× pixelgrid"
);
assert.ok(
  game.constants.FIXED_STEP * game.constants.MAX_STEPS_PER_FRAME >= 0.25,
  "Fixed-step-loopet skal kunne indhente et 250 ms frame"
);

{
  const input = new game.testHooks.InputManager();
  const key = (type, code, repeat = false) => browserWindow.emit(type, { code, repeat });
  const point = (button, type, pointerId) => button.emit(type, { pointerId });

  key("keydown", "ArrowRight");
  key("keydown", "KeyD");
  key("keyup", "ArrowRight");
  assert.equal(input.axis, 1, "En anden tast holder stadig samme retning");
  point(rightButton, "pointerdown", 1);
  key("keyup", "KeyD");
  assert.equal(input.axis, 1, "Touch og tastatur slipper deres egne input");

  point(runButton, "pointerdown", 2);
  assert.equal(input.run, true);
  assert.equal(input.firePressed, true, "Første touch på løb aktiverer også skud");
  point(jumpButton, "pointerdown", 3);
  assert.equal(input.jumpPressed, true, "Man kan hoppe, mens man løber mod højre");
  input.endFrame();
  point(jumpButton, "pointerdown", 4);
  assert.equal(input.jumpPressed, false, "Anden finger starter ikke et nyt hop");
  point(jumpButton, "pointercancel", 3);
  point(jumpButton, "lostpointercapture", 3);
  assert.equal(input.jumpReleased, false, "Afbrydelse af første finger afkorter ikke hoppet");
  assert.equal(jumpButton.classList.contains("active"), true);
  key("keydown", "Space");
  point(jumpButton, "pointerup", 4);
  assert.equal(input.jump, true, "Hoppet holdes af tasten, selv om touch slippes");
  assert.equal(jumpButton.classList.contains("active"), false);
  key("keyup", "Space");
  assert.equal(input.jumpReleased, true, "Først sidste input afslutter hoppet");
  input.endFrame();
  key("keyup", "Space");
  assert.equal(input.jumpReleased, false, "En gentaget slip-hændelse er uden effekt");

  point(jumpButton, "pointerdown", 5);
  point(spinButton, "pointerdown", 6);
  browserWindow.emit("blur");
  assert.equal(input.axis, 0);
  assert.equal(input.run, false);
  assert.equal(input.jump, false);
  assert.equal(input.jumpReleased, true);
  assert.equal(input.jumpPressed, false);
  assert.equal(input.spinPressed, false);
  assert.equal(rightButton.classList.contains("active"), false);
  input.endFrame();
  key("keydown", "ArrowRight", true);
  point(jumpButton, "lostpointercapture", 5);
  assert.equal(input.axis, 0);
  assert.equal(input.jumpReleased, false, "Gamle touch-hændelser ignoreres efter fokus skifter");
}

const allowedSymbols = new Set([".", "X", "?", "M", "I", "S", "L", "T", "B", "R", "^"]);
const allowedEntities = new Set([
  "player", "spring", "platform", "secret",
  "coin",
  "goomba",
  "koopa",
  "buzzy",
  "flyer",
  "piranha",
  "swimmer",
  "boss",
  "pipe",
  "checkpoint",
  "finish",
]);

assert.equal(game.LEVEL_DEFINITIONS.length, 32, "Den komplette kampagne skal have 32 baner");
assert.equal(browserWindow.PipsSkyboundCampaign.worlds.length, 8, "Kampagnen skal have otte verdener");

game.LEVEL_DEFINITIONS.forEach((level, index) => {
  assert.equal(level.map.length, 14, `Bane ${index + 1} skal være 14 tiles høj`);
  level.map.forEach((row) => {
    assert.ok(row.length >= 78, `Bane ${index + 1} skal have en reel sidescroll-bredde`);
    Array.from(row).forEach((symbol) => {
      assert.ok(allowedSymbols.has(symbol), `Bane ${index + 1} bruger ukendt symbol: ${symbol}`);
    });
  });

  assert.equal(level.id, `${Math.floor(index / 4) + 1}-${(index % 4) + 1}`);
  assert.equal(level.entities.filter((entity) => entity.type === "player").length, 1);
  assert.equal(level.entities.filter((entity) => entity.type === "finish").length, 1);
  assert.ok(level.entities.some((entity) => entity.type === "coin"), `Bane ${index + 1} mangler mønter`);
  assert.ok(level.entities.some((entity) => entity.type === "goomba" || entity.type === "koopa"), `Bane ${index + 1} mangler kernefjender`);
  level.entities.forEach((entity) => {
    assert.ok(allowedEntities.has(entity.type), `Bane ${index + 1} bruger ukendt entity: ${entity.type}`);
    assert.ok(entity.x >= 0 && entity.x < level.map[0].length, `Entity uden for bane ${index + 1}`);
  });
  if (level.stage !== 4) {
    assert.equal(level.subareas.length, 1, `Bane ${index + 1} skal have ét bonusrum`);
    assert.equal(level.subareas[0].entities.filter((entity) => entity.type === "finish" && entity.exit).length, 1);
    assert.equal(level.entities.filter((entity) => entity.type === "pipe").length, 1);
  } else {
    assert.equal(level.entities.filter((entity) => entity.type === "boss").length, 1, `Slot ${index + 1} mangler boss`);
  }
});

const campaignSymbols = game.LEVEL_DEFINITIONS.map((level) => level.map.join("")).join("");
["M", "I", "S", "L", "T"].forEach((symbol) => {
  assert.ok(campaignSymbols.includes(symbol), `Kampagnen mangler power-up-blok: ${symbol}`);
});

const firstWorldGaps = game.LEVEL_DEFINITIONS.slice(0, 4).map((level) => {
  let runs = 0;
  let inGap = false;
  for (const symbol of level.map[11]) {
    if (symbol === "." && !inGap) runs += 1;
    inGap = symbol === ".";
  }
  return runs;
});
assert.deepEqual(Array.from(firstWorldGaps), [1, 1, 2, 3], "Verden 1 skal introducere huller gradvist");
game.LEVEL_DEFINITIONS.slice(0, 2).forEach((level) => {
  level.map[11].split("").forEach((symbol, column) => {
    if (symbol !== ".") return;
    assert.equal(level.map[9][column], ".", "Tidlige huller mÃ¥ ikke have lavt loft");
    assert.equal(level.map[10][column], ".", "Tidlige huller mÃ¥ ikke have lavt loft");
  });
});
assert.equal(
  game.LEVEL_DEFINITIONS[1].entities.some((entity) => entity.type === "piranha"),
  false,
  "1-2 skal ikke kombinere de fÃ¸rste huller med en piranha"
);

const generated = game.createMap(4, 3, (map) => {
  map.line(0, 3, 2, "X");
  map.set(1, 1, "P");
});
assert.deepEqual(Array.from(generated), ["....", ".P..", "XXXX"]);

const { Camera, Enemy, Game, Player, TileMap, touchesFinishPole } = game.testHooks;
assert.equal(
  touchesFinishPole({ x: 3700, y: 120, w: 34, h: 44 }, { x: 3720, y: 408, w: 45, h: 120 }),
  true,
  "Et spring ind i flagstangen skal afslutte banen uanset hÃ¸jde"
);
assert.equal(
  touchesFinishPole({ x: 3800, y: 120, w: 34, h: 44 }, { x: 3720, y: 408, w: 45, h: 120 }),
  false,
  "Flagstangen mÃ¥ ikke afslutte banen, efter Mario er passeret"
);
const camera = new Camera();
camera.reset(10);
assert.equal(camera.x, 9, "Kameraet skal snappe til 3 px-grid ved reset");
camera.update({ x: 900, w: 34, vx: 300 }, 4000, 1);
const cameraAfterForwardMove = camera.x;
assert.equal(cameraAfterForwardMove % 3, 0, "Kameraet skal blive på 3 px-grid");
camera.update({ x: 100, w: 34, vx: -200 }, 4000, 1);
assert.ok(camera.x < cameraAfterForwardMove, "Mario World-kameraet skal kunne følge spilleren tilbage");

let questionCoins = 0;
const tileGame = {
  audio: { play() {} },
  level: { powerUps: [] },
  showToast() {},
  collectCoin() {
    questionCoins += 1;
  },
  addScore() {},
  addParticle() {},
};
const tileMap = new TileMap(
  {
    map: [".......", ".MISLT?", "XXXXXXX"],
  },
  tileGame
);
tileMap.hitBlock(1, 1, { powered: false });
tileMap.hitBlock(1, 1, { powered: false });
tileMap.hitBlock(2, 1, { powered: true });
tileMap.hitBlock(3, 1, { powered: false });
tileMap.hitBlock(4, 1, { powered: false });
tileMap.hitBlock(5, 1, { powered: false });
tileMap.hitBlock(5, 1, { powered: false });
tileMap.hitBlock(6, 1, { powered: false });
tileMap.hitBlock(6, 1, { powered: false });
assert.equal(tileGame.level.powerUps.length, 5, "Power-up-blokke må kun udløse ét item hver");
assert.equal(questionCoins, 1, "En ?-blok må kun udløse én mønt");
assert.deepEqual(
  Array.from(tileGame.level.powerUps, (powerUp) => powerUp.type),
  ["mushroom", "flower", "star", "life", "feather"],
  "Power-up-blokke skal have deres korrekte indhold"
);

const worldPlayer = new Player(0, 0);
worldPlayer.grounded = true;
worldPlayer.grantCape();
assert.equal(worldPlayer.cape, true, "Kappefjeren skal aktivere Marios kappe");
worldPlayer.update(1 / 60, {
  axis: 0,
  run: false,
  down: false,
  jump: false,
  jumpPressed: false,
  jumpReleased: false,
  spinPressed: true,
}, { worldWidth: 2000, resolveHorizontal: () => false, resolveVertical: () => false }, { play() {} });
assert.equal(worldPlayer.spinJumping, true, "Spinhop skal kunne startes fra jorden");
assert.ok(worldPlayer.vy < 0, "Spinhoppet skal sende Mario opad");

{
  const dt = game.constants.FIXED_STEP;
  const floor = 200;
  const level = {
    worldWidth: 2000,
    resolveHorizontal: () => false,
    resolveVertical(player) {
      player.grounded = player.y + player.h >= floor;
      if (player.grounded) {
        player.y = floor - player.h;
        player.vy = 0;
      }
    },
  };
  const neutral = { axis: 0, run: false, down: false, jump: false,
    jumpPressed: false, jumpReleased: false, spinPressed: false };
  function measureJump({ held = false, spin = false, buffered = false, quick = false } = {}) {
    const floorY = floor - 44;
    const player = new Player(0, floorY - 3 - (buffered ? 28 : 0));
    player.grounded = !buffered;
    if (buffered) player.vy = 320;
    const played = [];
    let highest = floorY;
    for (let frame = 0; frame < 60; frame += 1) {
      player.update(dt, { ...neutral,
        jump: !spin && (held || (frame === 0 && !quick)),
        jumpPressed: !spin && frame === 0,
        jumpReleased: !spin && !held && frame === Number(!quick),
        spinPressed: spin && frame === 0,
      }, level, { play: (sound) => played.push(sound) });
      if (played.length) highest = Math.min(highest, player.y);
    }
    assert.deepEqual(played, [spin ? "spin" : "jump"], "Ét tryk giver ét hop");
    return floorY - highest;
  }
  const short = measureJump({ buffered: true });
  const held = measureJump({ buffered: true, held: true });
  assert.ok(short < held * 0.55, "Et hurtigt tryk før landing giver et lavt, ikke et højt hop");
  assert.ok(Math.abs(short - measureJump({ quick: true })) < 0.01,
    "Et kort hop skal have samme højde med og uden ventetid før afsæt");
  assert.ok(measureJump({ spin: true, buffered: true }) > short,
    "Et forudbestilt spinhop afkortes ikke som et almindeligt hop");
}

{
  const dt = game.constants.FIXED_STEP;
  const input = { axis: 1, run: false, down: false, jump: false,
    jumpPressed: false, jumpReleased: false, spinPressed: false };
  for (const grounded of [true, false]) {
    const runner = new Player(1000, 0);
    runner.vx = 450;
    runner.grounded = grounded;
    const floor = {
      worldWidth: 10000,
      resolveHorizontal: () => false,
      resolveVertical: player => { player.grounded = grounded; },
    };
    const tick = (controls = input) => runner.update(dt, controls, floor, { play() {} });
    tick();
    assert.ok(runner.vx > 430 && runner.vx < 450, "Man mister ikke løbefarten brat, når Y slippes");
    const coast = runner.vx;
    tick({ ...input, axis: -1 });
    assert.ok(runner.vx < coast && runner.vx > 350, "Retningsskift bremser løberen uden et spring i fart");
    for (let frame = 0; frame < 120; frame += 1) tick();
    assert.equal(runner.vx, 285, "Efter nedbremsningen gælder den normale gangfart");
  }
}

const koopaEnemy = new Enemy(0, 0, "koopa");
const firstKoopaStomp = koopaEnemy.stomp(-50);
assert.equal(firstKoopaStomp.defeated, false, "Et Koopa-hop skal fÃ¸rst efterlade et skjold");
assert.equal(koopaEnemy.shell, true, "Koopaen skal trÃ¦kke sig ind i skjoldet");
assert.equal(koopaEnemy.vx, 0, "Et nyt skjold skal ligge stille");
koopaEnemy.stomp(-50);
assert.ok(koopaEnemy.vx > 300, "Skjoldet skal sparkes vÃ¦k fra Mario");

{
  const { Level } = game.testHooks;
  const dt = game.constants.FIXED_STEP;
  const flat = Array.from({ length: 14 }, (_, row) => (row === 11 ? "X" : ".").repeat(24));
  function setup() {
    const player = new Player(80, 478);
    player.facing = 1;
    const match = {
      player, input: { run: true, down: false }, camera: { x: 0 }, fireballs: [],
      audio: { play() {} }, burst() {}, addScore() {},
      damagePlayer() { this.touches = (this.touches || 0) + 1; },
    };
    const level = new Level({ map: flat, entities: [] }, match);
    const shell = new Enemy(105, 480, "koopa");
    shell.stomp();
    level.enemies.push(shell);
    return { player, match, level, shell };
  }

  const { player, match, level, shell } = setup();
  level.update(dt);
  assert.equal(level.carriedShell?.enemy, shell, "Hold løb for at løfte en stille skal");
  const x = shell.x;
  player.x += 50;
  level.update(dt);
  assert.equal(shell.x, x + 50, "Skallen følger med uden at ramme spilleren");
  assert.equal(match.touches, undefined);
  player.facing = -1;
  level.update(dt);
  assert.ok(shell.x < player.x, "Skallen skifter side, når spilleren vender sig");
  match.input.run = false;
  level.update(dt);
  assert.equal(level.carriedShell, null);
  assert.ok(shell.vx < -300, "Når løb slippes, kastes skallen i spillerens retning");
  assert.equal(match.touches, undefined, "Spilleren rammes ikke af sit eget kast med det samme");

  const kick = setup();
  kick.match.input.run = false;
  kick.level.update(dt);
  assert.equal(kick.level.carriedShell, null);
  assert.ok(kick.shell.vx > 300, "En stille skal sparkes stadig, når løb ikke holdes");

  const drop = setup();
  drop.level.update(dt);
  drop.level.releaseCarriedShell();
  drop.match.input.run = false;
  drop.level.update(dt);
  assert.equal(drop.shell.vx, 0, "Tab ved pause/damage tæller ikke som et kast");
  assert.equal(drop.match.touches, undefined);
  drop.player.x -= 60;
  drop.level.update(dt);
  assert.equal(drop.shell.awaitingSeparation, false, "Skallen kan bruges igen efter spilleren går væk");
}

const buzzyEnemy = new Enemy(0, 0, "buzzy");
buzzyEnemy.stomp(100);
assert.equal(buzzyEnemy.shell, true, "Buzzy Beetle skal ogsÃ¥ blive til et skjold");

const flyerEnemy = new Enemy(0, 0, "flyer");
flyerEnemy.stomp(0);
assert.equal(flyerEnemy.winged, false, "FÃ¸rste hop pÃ¥ en bevinget Koopa skal fjerne vingerne");
assert.equal(flyerEnemy.airborne, false, "Koopaen skal falde ned efter at have mistet vingerne");
assert.equal(flyerEnemy.shell, false, "Den bevingede Koopa skal ikke gÃ¥ direkte i skjoldet");

const piranhaEnemy = new Enemy(96, 384, "piranha", { range: 2 });
piranhaEnemy.awake = true;
piranhaEnemy.piranhaClock = 3.4;
piranhaEnemy.update(1 / 60, { worldWidth: 2000 }, 0, { x: piranhaEnemy.x, w: 34 });
assert.equal(piranhaEnemy.piranhaClock, 3.4, "RÃ¸rplanten skal vente i rÃ¸ret, mens Mario er tÃ¦t pÃ¥");
assert.equal(piranhaEnemy.hidden, true, "En ventende rÃ¸rplante skal vÃ¦re ufarlig og skjult");

assert.match(htmlSource, /data-control="spin"/, "Telefonstyringen skal have en særskilt spinhopknap");
assert.match(htmlSource, /viewport-fit=cover/, "Mobilvisningen skal respektere telefonens safe areas");
assert.match(cssSource, /height:\s*100dvh/, "Mobilspillet skal kunne bruge hele telefonhøjden");
assert.match(cssSource, /\.touch-actions/, "Telefonstyringen skal have en ergonomisk handlingsgruppe");
assert.match(cssSource, /max-width:\s*900px[^}]*orientation:\s*landscape/s, "Brede telefoner skal bruge landskabskontroller");

{
  const match = Object.create(Game.prototype);
  const input = new game.testHooks.InputManager();
  const shown = [];
  const music = [];
  let steps = 0;
  let renders = 0;
  Object.assign(match, {
    state: "playing", transition: 0, input, lastTime: 1000, accumulator: 0.01,
    ui: { showOnly: screen => shown.push(screen), hideAll: () => shown.push(null) },
    audio: { stopMusic: () => music.push("stop"), startMusic: biome => music.push(biome) },
    level: { definition: { biome: "overworld" } },
    update: () => { steps += 1; },
    render: () => { renders += 1; },
  });
  const visibility = (hidden) => {
    sandbox.document.hidden = hidden;
    match.handleVisibilityChange();
  };
  rightButton.emit("pointerdown", { pointerId: 7 });
  assert.equal(input.right, true);
  visibility(true);
  assert.equal(match.state, "paused", "Skjult side sætter en aktiv bane på pause");
  assert.equal(input.right, false, "Touch slippes, også uden pointerup");
  assert.deepEqual(shown, ["pause"]);
  assert.deepEqual(music, ["stop"]);
  match.loop(1300);
  assert.equal(steps, 0, "Ingen spiltid går, mens siden er skjult");
  assert.equal(renders, 0);
  match.resume();
  assert.equal(match.state, "paused", "Spillet kan ikke genoptages, mens siden er skjult");

  visibility(false);
  assert.equal(match.state, "paused", "Spillet venter på Fortsæt efter appskift");
  assert.equal(match.accumulator, 0);
  match.resume();
  assert.equal(match.state, "playing");
  assert.deepEqual(music, ["stop", "overworld"]);
  match.loop(1517);
  assert.equal(steps, 1, "Tiden i baggrunden indhentes ikke ved genoptagelse");
  assert.equal(input.right, false);

  match.state = "ready";
  visibility(true);
  match.loop(1800);
  assert.equal(match.state, "ready", "En skjult intro skifter ikke skærm");
  assert.equal(steps, 1);
  visibility(false);
  match.loop(1517);
  assert.equal(steps, 2, "Introens ur fortsætter fra samme sted");
}

{
  const { Level } = game.testHooks;
  const touchLayout = { matches: false };
  const labels = [];
  const ctx = { fillRect() {}, strokeRect() {}, fillText: label => labels.push(label) };
  const level = { game: { touchLayout } };
  const draw = () => {
    labels.length = 0;
    Level.prototype.drawTutorial.call(level, ctx, { x: 0 });
    return [...labels];
  };
  assert.deepEqual(draw(), ["A / D", "Bevæg dig", "SPACE", "Hold for højde"]);
  touchLayout.matches = true;
  assert.deepEqual(draw(), ["←  →", "Bevæg dig", "B · HOP", "Hold for højde"]);
  for (const [keyboard, touch] of [["Shift / X", "Y"], ["Z", "Y"], ["Space", "B"], ["C", "A"], ["Esc", "Ⅱ"]]) {
    assert.ok(htmlSource.includes(`class="keyboard-hint">${keyboard}</span><span class="touch-hint">${touch}</span>`));
  }
  assert.match(cssSource, /\.touch-hint\s*\{\s*display:\s*none/);
  assert.match(cssSource, /\.keyboard-hint\s*\{\s*display:\s*none/);
}

{
  const match = Object.create(Game.prototype);
  const overworld = { definition: game.LEVEL_DEFINITIONS[0], releaseCarriedShell() {} };
  const oldCheckpoint = { x: 200, y: 440 };
  Object.assign(match, {
    level: overworld, respawnPoint: oldCheckpoint, player: new Player(0, 0), timeLeft: 81,
    score: 1200, coins: 7, subareaContext: null, camera: { reset() {} }, showToast() {},
  });
  const pipe = { target: overworld.definition.subareas[0].id, x: 400, y: 430, w: 96 };
  match.player.grantFire();
  match.player.starTimer = 4;
  match.enterSubarea(pipe);
  assert.notEqual(match.level, overworld, "Røret åbner bonusrummet");
  assert.equal(match.player.fire, true, "Ildkraft følger med ind");
  assert.equal(match.player.starTimer, 4);
  match.player.grantCape();
  match.player.starTimer = 1;
  match.score += 200;
  match.coins += 1;
  match.timeLeft -= 3;
  match.exitSubarea();
  assert.equal(match.level, overworld, "Spilleren vender tilbage til samme instans af banen");
  assert.deepEqual({ ...match.respawnPoint }, oldCheckpoint, "Checkpoint bevares");
  assert.equal(match.player.cape, true, "Kappen fra bonusrummet følger med ud");
  assert.equal(match.player.fire, false, "Ildkraft vender ikke tilbage oven i en ny form");
  assert.equal(match.player.starTimer, 1, "Stjernen får ikke sine brugte sekunder tilbage");
  assert.equal(match.score, 1400);
  assert.equal(match.coins, 8);
  assert.equal(match.timeLeft, 78);

  match.enterSubarea(pipe);
  match.player.shrink();
  match.player.starTimer = 0;
  match.exitSubarea();
  assert.equal(match.player.powered, false, "Tabt power-up gives ikke tilbage ved udgangen");
  assert.equal(match.player.starTimer, 0, "Udløbet stjernekraft genoplives ikke");
}

{
  const match = Object.create(Game.prototype);
  const dt = game.constants.FIXED_STEP;
  const gate = { x: 600, y: 408, w: 45, h: 120 };
  const elements = new Map();
  sandbox.document.getElementById = id => {
    if (!elements.has(id)) elements.set(id, {});
    return elements.get(id);
  };
  Object.assign(match, {
    state: "playing", transition: 0, levelIndex: 0, timeLeft: 52.3, score: 100,
    level: { finish: gate, definition: { name: "Første bane" } },
    player: new Player(gate.x - 25, 117), particles: [], totalCoins: 4, shake: 0, pipeCooldown: 0,
    input: { releaseAll() {} }, audio: { play() {}, stopMusic() {} },
    ui: { showOnly(screen) { match.screen = screen; } },
    addScore(score) { this.score += score; },
    unlockLevel(index) { this.nextUnlocked = index; },
    burst() {},
  });
  const startX = match.player.x;
  match.completeLevel();
  match.completeLevel();
  assert.equal(match.score, 2750, "Tidsbonus tildeles kun én gang");
  for (let frame = 0; frame < 52; frame += 1) match.update(dt);
  assert.ok(Math.abs(match.player.x - startX) < 38, "Et højt hop går ikke videre i luften");
  assert.equal(match.player.grounded, false, "Spilleren er stadig på vej ned");
  for (let frame = 0; frame < 38; frame += 1) match.update(dt);
  assert.equal(match.player.y + match.player.h, gate.y + gate.h);
  assert.equal(match.player.grounded, true);
  assert.ok(match.player.x > startX + 25, "Spilleren går videre efter at have ramt jorden");
  for (let frame = 0; frame < 90; frame += 1) match.update(dt);
  assert.equal(match.state, "complete");
  assert.equal(match.screen, "complete");
  assert.equal(match.nextUnlocked, 1, "Målet låser næste bane op");
  assert.equal(match.score, 2750, "Efter animationen er tidsbonus stadig den samme");
  delete sandbox.document.getElementById;
}

{
  const { Level } = game.testHooks;
  const intro = game.LEVEL_DEFINITIONS[0];
  const actors = intro.entities.filter(entity => ["goomba", "koopa", "flyer", "buzzy"].includes(entity.type))
    .sort((a, b) => a.x - b.x);
  const gap = intro.map[11].indexOf(".");
  const landing = intro.map[11].indexOf("X", gap);
  assert.equal(actors[0].type, "goomba", "En enkel fjende skal komme før første hul");
  assert.ok(actors[0].x < gap);
  assert.ok(actors[1].x > intro.entities.find(entity => entity.type === "pipe").x + 1,
    "Den første skildpadde skal stå frit efter røret, ikke inde i det");
  const level = new Level(intro, {});
  for (const actor of level.enemies.filter(enemy => enemy.x < 36 * 48)) {
    assert.ok(!level.tileMap.getNearbySolidTiles(actor).some(tile =>
      actor.x < tile.x + tile.w && actor.x + actor.w > tile.x &&
      actor.y < tile.y + tile.h && actor.y + actor.h > tile.y),
      "Fjender i starten må ikke begynde inde i en solid blok");
  }
  const dt = game.constants.FIXED_STEP;
  const neutral = { axis: 0, run: false, down: false, jump: false,
    jumpPressed: false, jumpReleased: false, spinPressed: false };
  const audio = { play() {} };
  const blockX = intro.map[8].indexOf("M");
  assert.ok(blockX >= 5 && blockX < actors[0].x, "Første svampeblok står før fjenden");
  const gameStub = { level, audio, showToast() {} };
  level.tileMap.game = gameStub;
  const jumper = new Player(blockX * 48, 481);
  jumper.grounded = true;
  for (let frame = 0; frame < 25; frame += 1) {
    jumper.update(dt, { ...neutral, jump: true, jumpPressed: frame === 0 }, level.tileMap, audio);
  }
  assert.equal(level.powerUps[0]?.type, "mushroom", "Et hop fra jorden kan udløse den første svamp");
  const runner = new Player(gap * 48 - 90, 481);
  runner.vx = 285;
  runner.grounded = true;
  let crossed = false;
  for (let frame = 0; frame < 63; frame += 1) {
    runner.update(dt, { ...neutral, axis: 1, jump: true, jumpPressed: frame === 0 }, level.tileMap, audio);
    if (runner.grounded && runner.x >= landing * 48) crossed = true;
  }
  assert.ok(crossed, "Det første hul kan klares med et almindeligt hop uden sprint");
}

{
  const { Level } = game.testHooks;
  const dt = game.constants.FIXED_STEP;
  const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y;

  for (const definition of game.LEVEL_DEFINITIONS.slice(0, 4)) {
    const level = new Level(definition, {});
    for (const enemy of level.enemies.filter(enemy => !enemy.anchored)) {
      assert.ok(!level.tileMap.getNearbySolidTiles(enemy).some(tile => overlaps(enemy, tile)),
        `Verden 1: ${definition.id} må ikke placere ${enemy.type} inde i terrænet`);
    }
  }

  const level = new Level(game.LEVEL_DEFINITIONS[2], {});
  const flyer = level.enemies.find(enemy => enemy.type === "flyer");
  const pipe = level.pipes[0];
  const start = flyer.x;
  flyer.phase = 0;
  let changedDirection = false;
  let minX = start;
  for (let frame = 0; frame < 12 * 60; frame += 1) {
    flyer.update(dt, level.tileMap, start - 300);
    changedDirection ||= flyer.vx > 0;
    minX = Math.min(minX, flyer.x);
    assert.ok(!level.tileMap.getNearbySolidTiles(flyer).some(tile => overlaps(flyer, tile)),
      "Den flyvende fjende i 1-3 skal blive i fri luft på hele patruljen");
    assert.ok(!overlaps(flyer, pipe), "Røret til bonusrummet skal forblive frit");
  }
  assert.ok(changedDirection && minX < start - 48, "Fjenden både flyver frem og tilbage");
  flyer.stomp(flyer.x - 20);
  assert.equal(flyer.winged, false, "Første hop kan stadig fjerne vingerne");
}

{
  const { Level } = game.testHooks;
  const { TILE, FIXED_STEP } = game.constants;
  const match = Object.create(Game.prototype);
  const pickupSounds = [];
  Object.assign(match, {
    player: new Player(0, 0), camera: { x: 0 }, input: {}, fireballs: [],
    coins: 0, totalCoins: 0, score: 0,
    audio: { play: name => pickupSounds.push(name) },
    ui: { updateHud() {} }, burst() {},
  });
  const level = new Level(game.LEVEL_DEFINITIONS[3], match);

  // The bridge and regular platform meet here. Visit one tile at a time
  // through the actual collection and scoring code, including a held overlap.
  for (const x of [19, 20, 21]) {
    const coin = level.coins.find(coin => coin.x === (x + 0.5) * TILE && coin.y === 6.5 * TILE);
    assert.ok(coin, `Bromønt ${x} skal stadig ligge på ruten`);
    match.player.x = coin.x - match.player.w / 2;
    match.player.y = coin.y - match.player.h / 2;
    for (let frame = 0; frame < 3; frame += 1) level.update(FIXED_STEP);
    assert.equal(match.coins, x - 18, "Én synlig bromønt skal tælle én gang");
  }
  assert.equal(match.totalCoins, 3);
  assert.equal(match.score, 600);
  assert.deepEqual(pickupSounds.filter(name => name === "coin"), ["coin", "coin", "coin"]);
}

// Replay the normal exits of 1-1 through 1-3, then the approach to the castle boss.
// Frames count from startNewGame, including the intro. Each pair is a jump
// press frame and hold duration. Right stays held; sprint is never pressed.
const firstLevelRoute = [
  [118, 42], [222, 39], [274, 39], [326, 33], [368, 42], [459, 20],
  [570, 25], [649, 25], [708, 20], [807, 28], [919, 24], [1103, 26],
];

const secondLevelRoute = [
  [152, 27], [233, 41], [275, 21], [297, 30], [333, 30], [461, 35],
  [627, 24], [663, 30], [801, 24], [847, 24], [1004, 26],
];

const thirdLevelRoute = [
  [154, 29], [244, 41], [322, 43], [382, 33], [424, 43], [469, 32],
  [575, 23], [610, 29], [691, 28], [743, 25], [852, 42], [904, 20],
  [998, 33], [1091, 29], [1172, 37], [1251, 32],
];

const castleApproach = [
  [99, 30], [179, 39], [225, 41], [289, 33], [345, 20], [385, 31],
  [434, 43], [546, 42], [589, 23], [677, 29], [736, 30], [792, 24],
  [1020, 23], [1116, 31],
];

function replayCampaignOpening(controlMode) {
  const { InputManager } = game.testHooks;
  const { FIXED_STEP } = game.constants;
  const replayWindow = eventTarget();
  const buttons = ["right", "jump"].map(touchButton);
  const screens = new Map();
  const storage = new Map();
  const previous = { window: sandbox.window, document: sandbox.document, Math: sandbox.Math };
  let seed = 1;
  sandbox.Math = Object.create(Math);
  // Enemy phases and other random effects must not make the replay flaky.
  sandbox.Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  sandbox.window = {
    ...replayWindow,
    localStorage: { setItem: (key, value) => storage.set(key, value) },
  };
  sandbox.document = {
    querySelectorAll: () => buttons,
    getElementById(id) {
      if (!screens.has(id)) screens.set(id, eventTarget());
      return screens.get(id);
    },
  };
  try {
    const noop = () => {};
    const input = new InputManager();
    const activeGame = Object.assign(Object.create(Game.prototype), {
      input,
      camera: new Camera(),
      audio: { ensureContext: noop, play: noop, startMusic: noop, stopMusic: noop },
      ui: { hideAll: noop, updateHud: noop, showToast: noop, showOnly: noop },
      progress: { unlocked: 0, completed: [], bestScores: {} },
      shake: 0,
      assetsReady: true,
      selectedLevel: 0,
      saveKey: "route-regression",
    });
    const setControl = (control, held) => {
      const index = control === "right" ? 0 : 1;
      if (controlMode === "touch") {
        buttons[index].emit(held ? "pointerdown" : "pointerup", { pointerId: index + 1 });
      } else {
        replayWindow.emit(held ? "keydown" : "keyup", { code: index === 0 ? "ArrowRight" : "Space" });
      }
    };
    function playRoute(jumpSchedule, levelId, reached = () => activeGame.state === "complete") {
      const presses = new Set(jumpSchedule.map(([start]) => start));
      const releases = new Set(jumpSchedule.map(([start, duration]) => start + duration));
      let heldRight = false;
      assert.equal(activeGame.level.definition.id, levelId);
      assert.equal(activeGame.state, "ready", "Ruten starter i den normale baneintro");
      for (let frame = 0; frame < 1500 && !reached(); frame += 1) {
        if (activeGame.state === "playing" && !heldRight) {
          setControl("right", true);
          heldRight = true;
        }
        if (presses.has(frame)) setControl("jump", true);
        if (releases.has(frame)) setControl("jump", false);
        activeGame.update(FIXED_STEP);
        input.endFrame();
        if (activeGame.transitionKind === "death") {
          assert.fail(`${controlMode}: ${levelId} mistede et liv ved x=${Math.round(activeGame.player.x)}, frame ${frame}`);
        }
      }
      assert.ok(reached(), `${controlMode}: ${levelId} nåede ikke rutens slutpunkt`);
      assert.equal(activeGame.lives, 3, "Ingen genstart eller tabte liv på ruten");
    }

    function assertNormalClear() {
      assert.equal(activeGame.state, "complete");
      assert.equal(activeGame.secretClear, false, "Ruten skal bruge den normale udgang");
      assert.equal(screens.get("next-level-button").textContent, "Næste bane");
    }

    const routes = [firstLevelRoute, secondLevelRoute, thirdLevelRoute];
    const completed = [];
    activeGame.bindUI();
    for (const [index, route] of routes.entries()) {
      // Stabilize each level's random stream even if a prior route changes.
      seed = 1;
      const levelId = `1-${index + 1}`;
      const before = { score: activeGame.score, coins: activeGame.totalCoins };
      screens.get(index === 0 ? "start-button" : "next-level-button").emit("click");
      if (index > 0) {
        assert.equal(activeGame.score, before.score, `${levelId}: skiftet skal bevare score`);
        assert.equal(activeGame.totalCoins, before.coins, `${levelId}: skiftet skal bevare mønter`);
      }
      playRoute(route, levelId);
      assertNormalClear();
      if (index > 0) {
        const checkpoint = activeGame.level.checkpoints.find(mark => mark.active);
        assert.ok(checkpoint, `Ruten i ${levelId} skal aktivere et checkpoint`);
        assert.equal(activeGame.respawnPoint.x, checkpoint.x - 7);
        assert.equal(activeGame.respawnPoint.y, checkpoint.y + checkpoint.h - game.constants.TILE);
      }
      completed.push(levelId);
      const saved = JSON.parse(storage.get("route-regression"));
      assert.deepEqual(saved.completed, completed);
      assert.equal(saved.unlocked, index + 1, `1-${index + 2} skal låses op og gemmes`);
    }

    seed = 1;
    screens.get("next-level-button").emit("click");
    const boss = activeGame.level.enemies.find(enemy => enemy.isBoss);
    assert.ok(boss && !boss.awake, "Slotsherren starter uden for synsfeltet");
    playRoute(castleApproach, "1-4", () => boss.awake);
    assert.ok(activeGame.level.checkpoints.some(mark => mark.active), "Ruten til slotsherren når et checkpoint");
    assert.equal(activeGame.state, "playing", "At vække bossen afslutter ikke banen");
    assert.equal(boss.hitsRemaining, 4);
    assert.equal(activeGame.progress.unlocked, 3, "Verden 2 er endnu ikke låst op");

    // Stop input as the arena scrolls into view: the actual update loop must
    // show the first warning before emitting the ground volley.
    input.releaseAll();
    let warned = false;
    for (let frame = 0; frame < 150 && activeGame.level.enemyShots.length === 0; frame += 1) {
      activeGame.update(FIXED_STEP);
      input.endFrame();
      warned ||= boss.warning > 0;
      assert.notEqual(activeGame.transitionKind, "death", "Der skal være plads til at se det første angreb");
    }
    assert.ok(warned, "Første skudsalve skal varsles");
    assert.equal(activeGame.level.enemyShots.length, 2, "Første fase skal afgive to projektiler");
    assert.ok(activeGame.level.enemyShots.every(shot => shot.wave && shot.vx < 0));
  } finally {
    sandbox.window = previous.window;
    sandbox.document = previous.document;
    if (previous.Math === undefined) delete sandbox.Math;
    else sandbox.Math = previous.Math;
  }
}

replayCampaignOpening("keyboard");
replayCampaignOpening("touch");

const restartGame = Object.create(Game.prototype);
restartGame.levelIndex = 1;
restartGame.lives = 2;
restartGame.coins = 37;
restartGame.totalCoins = 58;
restartGame.score = 9400;
restartGame.levelStartSnapshot = {
  lives: 3,
  coins: 12,
  totalCoins: 24,
  score: 3600,
};
restartGame.loadLevel = (levelIndex) => {
  restartGame.loadedLevel = levelIndex;
};
restartGame.beginLevelIntro = () => {
  restartGame.introStarted = true;
};
restartGame.restartCurrentLevel();
assert.equal(restartGame.lives, 2, "Genstart må ikke give tabte liv tilbage");
assert.equal(restartGame.coins, 12, "Genstart skal gendanne banens møntsnapshot");
assert.equal(restartGame.totalCoins, 24, "Genstart skal fjerne farmede mønter");
assert.equal(restartGame.score, 3600, "Genstart skal fjerne farmet score");
assert.equal(restartGame.loadedLevel, 1, "Genstart skal indlæse den aktuelle bane");
assert.equal(restartGame.introStarted, true, "Genstart skal vise baneintroen");

const campaignGame = Object.create(Game.prototype);
campaignGame.levelIndex = 0;
campaignGame.score = 2200;
campaignGame.progress = { unlocked: 0, completed: [], bestScores: {} };
campaignGame.saveProgress = () => {
  campaignGame.saved = true;
};
campaignGame.unlockLevel(1);
assert.equal(campaignGame.progress.unlocked, 1, "Næste bane skal låses op efter gennemførsel");
assert.deepEqual(campaignGame.progress.completed, ["1-1"], "Gennemført bane skal gemmes");
assert.equal(campaignGame.progress.bestScores["1-1"], 2200, "Bedste score skal gemmes pr. bane");
assert.equal(campaignGame.saved, true, "Kampagnefremdrift skal gemmes");

console.log("Mario-test: kampagne, power-ups, kamera, blokke, genstart og progression bestået");
