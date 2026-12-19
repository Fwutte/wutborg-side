const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const campaignSource = fs.readFileSync(path.join(root, "js", "pips-skybound-data.js"), "utf8");
const source = fs.readFileSync(path.join(root, "js", "pips-skybound.js"), "utf8");
const htmlSource = fs.readFileSync(path.join(root, "pips-skybound.html"), "utf8");
const cssSource = fs.readFileSync(path.join(root, "css", "pips-skybound.css"), "utf8");
const browserWindow = {
  addEventListener() {},
};

const sandbox = {
  window: browserWindow,
  console,
};
vm.runInNewContext(campaignSource, sandbox);
// Expose the actual input handler to the replay without changing the shipped game.
vm.runInNewContext(source.replace("testHooks: { Camera", "testHooks: { InputManager, Camera"), sandbox);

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
  assert.equal(level.name, `${browserWindow.PipsSkyboundCampaign.worlds[level.world - 1].name} ${level.id}`);
  assert.equal(level.entities.filter((entity) => entity.type === "player").length, 1);
  assert.equal(level.entities.filter((entity) => entity.type === "finish").length, 1);
  assert.ok(level.entities.some((entity) => entity.type === "coin"), `Bane ${index + 1} mangler mønter`);
  assert.ok(level.entities.some((entity) => entity.type === "goomba" || entity.type === "koopa"), `Bane ${index + 1} mangler kernefjender`);
  level.entities.forEach((entity) => {
    assert.ok(allowedEntities.has(entity.type), `Bane ${index + 1} bruger ukendt entity: ${entity.type}`);
    assert.ok(entity.x >= 0 && entity.x < level.map[0].length, `Entity uden for bane ${index + 1}`);
  });
  level.entities.filter(({ type }) => type === "checkpoint").forEach(({ x, y }) => {
    assert.equal(level.map[y + 1][x], "X", `Checkpoint i ${level.id} skal stå på fast grund`);
    assert.equal(level.map[y][x], ".", `Checkpoint i ${level.id} skal have fri plads`);
    assert.equal(level.map[y - 1][x], ".", `Checkpoint i ${level.id} skal have fri plads over sig`);
  });
  for (const area of [level, ...level.subareas]) {
    const coinPositions = new Set();
    for (const { type, x, y } of area.entities) {
      if (type !== "coin") continue;
      const position = `${x},${y}`;
      assert.equal(area.map[y][x], ".", `Mønt i ${area.id} står i en blok`);
      assert.ok(!coinPositions.has(position), `Flere mønter deler positionen ${position} i ${area.id}`);
      coinPositions.add(position);
    }
  }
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

const { Camera, Enemy, Game, Level, Player, TileMap, touchesFinishPole } = game.testHooks;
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

const koopaEnemy = new Enemy(0, 0, "koopa");
const firstKoopaStomp = koopaEnemy.stomp(-50);
assert.equal(firstKoopaStomp.defeated, false, "Et Koopa-hop skal fÃ¸rst efterlade et skjold");
assert.equal(koopaEnemy.shell, true, "Koopaen skal trÃ¦kke sig ind i skjoldet");
assert.equal(koopaEnemy.vx, 0, "Et nyt skjold skal ligge stille");
koopaEnemy.stomp(-50);
assert.ok(koopaEnemy.vx > 300, "Skjoldet skal sparkes vÃ¦k fra Mario");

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
// Replay the normal exits from the first stage into World 2, using only input events.
// Frames count from startNewGame, including the intro. Each pair is a jump
// press frame and hold duration. Right stays held; sprint is never pressed.
const firstLevelRoute = [
  [118, 42], [274, 39], [326, 33], [368, 42], [459, 20],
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

const donutPlainsOpeningRoute = [
  [106, 32], [182, 32], [312, 14], [454, 14], [620, 22], [924, 22],
];

// Unlike 2-1, this recorded route holds run from the start.
const worldTwoSecondRoute = [
  [122, 14], [182, 14], [234, 14], [372, 14], [404, 14], [486, 22], [670, 22],
];

// Take the upper ledges to clear the low ceiling and pipe before the later checkpoint.
const worldTwoThirdRoute = [
  [86, 22], [150, 22], [210, 22], [292, 14], [438, 45], [484, 14], [512, 32], [714, 22],
];

// Sprint and use the ledge above the first wide gap on the way to the second castle boss.
const worldTwoCastleApproach = [
  [92, 22], [160, 35], [210, 14], [260, 14], [348, 14], [426, 14], [544, 14], [576, 14], [790, 40],
];

function replayCampaignOpening(controlMode) {
  const { InputManager } = game.testHooks;
  const { FIXED_STEP } = game.constants;
  const replayWindow = eventTarget();
  const buttons = ["right", "jump", "run", "left"].map(touchButton);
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
      const index = ["right", "jump", "run", "left"].indexOf(control);
      if (controlMode === "touch") {
        buttons[index].emit(held ? "pointerdown" : "pointerup", { pointerId: index + 1 });
      } else {
        replayWindow.emit(held ? "keydown" : "keyup", { code: ["ArrowRight", "Space", "ShiftLeft", "ArrowLeft"][index] });
      }
    };
    function playRoute(jumpSchedule, levelId, {
      reached = () => activeGame.state === "complete",
      sprint = false,
      expectedLives = 3,
    } = {}) {
      const presses = new Set(jumpSchedule.map(([start]) => start));
      const releases = new Set(jumpSchedule.map(([start, duration]) => start + duration));
      let heldRight = false;
      assert.equal(activeGame.level.definition.id, levelId);
      assert.equal(activeGame.state, "ready", "Ruten starter i den normale baneintro");
      for (let frame = 0; frame < 1500 && !reached(); frame += 1) {
        if (activeGame.state === "playing" && !heldRight) {
          setControl("right", true);
          if (sprint) setControl("run", true);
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
      assert.equal(activeGame.lives, expectedLives, "Antallet af liv efter ruten skal stemme");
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
    playRoute(castleApproach, "1-4", { reached: () => boss.awake });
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
    assert.ok(activeGame.level.enemyShots.length > 0, "Første fase skal afgive en salve");
    assert.ok(activeGame.level.enemyShots.every(shot => shot.wave && shot.vx < 0));
    // After watching the warning, cross the spikes at the arena entrance.
    // The approach above never sprints; this single crossing uses a run-up.
    const ahead = activeGame.level.hazards.filter(hazard => hazard.x > activeGame.player.x);
    assert.ok(ahead.length > 0, "Arenaen skal have pigge foran spilleren");
    const farEdge = Math.max(...ahead.map(hazard => hazard.x + hazard.w));
    assert.equal(activeGame.player.powered, false, "Ruten over piggene skal virke uden power-up");
    setControl("right", true);
    setControl("run", true);
    let landed = false;
    for (let frame = 0; frame < 110 && !landed; frame += 1) {
      if (frame === 21) setControl("jump", true);
      activeGame.update(FIXED_STEP);
      input.endFrame();
      assert.notEqual(activeGame.transitionKind, "death", `${controlMode}: Spiller skal lande på den anden side af piggene`);
      landed = activeGame.player.x > farEdge && activeGame.player.grounded;
    }
    input.releaseAll();
    assert.ok(landed, `${controlMode}: Spilleren nåede ikke over piggene`);
    assert.equal(activeGame.lives, 3);
    assert.equal(activeGame.state, "playing");
    assert.equal(boss.hitsRemaining, 4, "Spilleren er landet før første træffer");

    // Recorded inputs after landing, not direct position or damage changes.
    // Leave room for the boss to approach, then use descending jumps and the
    // bounce from each stomp to get through both phases.
    const castleFight = [
      [55, ["right"]], [17, ["right", "jump"]], [31, ["right"]],
      [30, ["left"]], [7, ["left", "jump", "run"]], [2, ["right", "run"]],
      [50, ["right"]], [89, ["left"]], [59, ["jump"]], [27, ["left", "run"]],
      [183, ["right", "jump"]], [88, []],
    ];
    const hitCounts = [];
    let lastHits = boss.hitsRemaining;
    for (const [duration, held] of castleFight) {
      if (activeGame.state === "complete") break;
      for (const control of ["right", "left", "jump", "run"]) {
        if (input[control] !== held.includes(control)) setControl(control, held.includes(control));
      }
      for (let frame = 0; frame < duration && activeGame.state !== "complete"; frame += 1) {
        activeGame.update(FIXED_STEP);
        input.endFrame();
        assert.notEqual(activeGame.transitionKind, "death", `${controlMode}: Slotskampen må ikke koste et liv`);
        if (boss.hitsRemaining !== lastHits) {
          lastHits = boss.hitsRemaining;
          hitCounts.push(lastHits);
        }
      }
    }
    assert.deepEqual(hitCounts, [3, 2, 1, 0], "Bossen skal igennem begge faser og alle fire træffere");
    assert.equal(boss.active, false);
    assertNormalClear();
    assert.equal(activeGame.lives, 3);
    const saved = JSON.parse(storage.get("route-regression"));
    assert.deepEqual(saved.completed, ["1-1", "1-2", "1-3", "1-4"]);
    assert.equal(saved.unlocked, 4, "Verden 2 er låst op og gemt");
    seed = 1;
    screens.get("next-level-button").emit("click");
    playRoute(donutPlainsOpeningRoute, "2-1");
    assertNormalClear();
    const worldTwoSave = JSON.parse(storage.get("route-regression"));
    assert.deepEqual(worldTwoSave.completed, [...saved.completed, "2-1"]);
    assert.equal(worldTwoSave.unlocked, 5, "2-2 er låst op og gemt");
    seed = 1;
    screens.get("next-level-button").emit("click");
    playRoute(worldTwoSecondRoute, "2-2", { sprint: true });
    assertNormalClear();
    const laterCheckpoint = activeGame.level.checkpoints.at(-1);
    assert.ok(laterCheckpoint?.active, "Ruten i 2-2 skal aktivere banens sidste checkpoint");
    assert.equal(activeGame.respawnPoint.x, laterCheckpoint.x - 7);
    assert.equal(activeGame.respawnPoint.y, laterCheckpoint.y + laterCheckpoint.h - game.constants.TILE);
    const secondWorldSave = JSON.parse(storage.get("route-regression"));
    assert.deepEqual(secondWorldSave.completed, [...worldTwoSave.completed, "2-2"]);
    assert.equal(secondWorldSave.unlocked, 6, "2-3 er låst op og gemt");
    seed = 1;
    screens.get("next-level-button").emit("click");
    playRoute(worldTwoThirdRoute, "2-3", { sprint: true, expectedLives: 4 });
    assertNormalClear();
    const thirdStageCheckpoint = activeGame.level.checkpoints.at(-1);
    assert.ok(thirdStageCheckpoint?.active, "Den øvre rute skal aktivere sidste checkpoint i 2-3");
    assert.equal(activeGame.respawnPoint.x, thirdStageCheckpoint.x - 7);
    assert.equal(activeGame.respawnPoint.y, thirdStageCheckpoint.y + thirdStageCheckpoint.h - game.constants.TILE);
    const thirdStageSave = JSON.parse(storage.get("route-regression"));
    assert.deepEqual(thirdStageSave.completed, [...secondWorldSave.completed, "2-3"]);
    assert.equal(thirdStageSave.unlocked, 7, "2-4 er låst op og gemt");
    seed = 1;
    screens.get("next-level-button").emit("click");
    const secondBoss = activeGame.level.enemies.find(enemy => enemy.isBoss);
    assert.ok(secondBoss && !secondBoss.awake);
    playRoute(worldTwoCastleApproach, "2-4", {
      reached: () => secondBoss.awake,
      sprint: true,
      expectedLives: 4,
    });
    const castleCheckpoint = activeGame.level.checkpoints.at(-1);
    assert.ok(castleCheckpoint?.active, "Ruten skal aktivere sidste checkpoint i 2-4");
    assert.equal(activeGame.respawnPoint.x, castleCheckpoint.x - 7);
    assert.equal(activeGame.respawnPoint.y, castleCheckpoint.y + castleCheckpoint.h - game.constants.TILE);
    assert.equal(secondBoss.hitsRemaining, 4);
    assert.equal(activeGame.progress.unlocked, 7, "Verden 3 må ikke åbne, når bossen vågner");

    input.releaseAll();
    let secondBossWarned = false;
    for (let frame = 0; frame < 150 && activeGame.level.enemyShots.length === 0; frame += 1) {
      activeGame.update(FIXED_STEP);
      input.endFrame();
      secondBossWarned ||= secondBoss.warning > 0;
      assert.notEqual(activeGame.transitionKind, "death", "Spilleren skal kunne se første angreb i 2-4");
    }
    assert.ok(secondBossWarned, "Første salve i 2-4 skal varsles");
    const openingShots = activeGame.level.enemyShots;
    assert.ok(openingShots.length > 0, "Første fase skal afgive en salve");
    assert.ok(openingShots.every(shot => !shot.wave && shot.vx < 0));
    assert.ok(openingShots.some(shot => shot.vy < 0), "Det første angreb er en luftsalve");
    // From the ledge, wait for the next wind-up and alternating ground attack.
    let groundAttackWarned = false;
    for (let frame = 0; frame < 190 && !activeGame.level.enemyShots.some(shot => shot.wave); frame += 1) {
      activeGame.update(FIXED_STEP);
      input.endFrame();
      groundAttackWarned ||= secondBoss.warning > 0;
      assert.notEqual(activeGame.transitionKind, "death", "Afsatsen skal give plads til at se jordangrebet");
    }
    assert.ok(groundAttackWarned, "Jordangrebet skal også varsles");
    assert.ok(activeGame.level.enemyShots.some(shot => shot.wave && shot.vx < 0 && shot.vy === 0));
    assert.equal(activeGame.lives, 4);

    // Leave the ledge, cross the spikes, and use the bounce after each stomp.
    const secondCastleFight = [
      [19, ["right"]], [19, ["right", "jump"]], [19, ["right", "run"]],
      [19, ["left", "run"]], [19, ["jump"]], [19, []],
      [76, ["right", "run"]], [19, ["right", "jump", "run"]], [114, []],
    ];
    const secondBossHits = [];
    let lastSecondBossHits = secondBoss.hitsRemaining;
    for (const [duration, held] of secondCastleFight) {
      if (activeGame.state === "complete") break;
      for (const control of ["right", "left", "jump", "run"]) {
        if (input[control] !== held.includes(control)) setControl(control, held.includes(control));
      }
      for (let frame = 0; frame < duration && activeGame.state !== "complete"; frame += 1) {
        activeGame.update(FIXED_STEP);
        input.endFrame();
        assert.notEqual(activeGame.transitionKind, "death", `${controlMode}: Slotskampen i 2-4 må ikke koste et liv`);
        if (secondBoss.hitsRemaining !== lastSecondBossHits) {
          lastSecondBossHits = secondBoss.hitsRemaining;
          secondBossHits.push(lastSecondBossHits);
        }
      }
    }
    assert.deepEqual(secondBossHits, [3, 2, 1, 0], "Bossen i 2-4 skal igennem begge faser");
    assert.equal(secondBoss.active, false);
    assertNormalClear();
    assert.equal(activeGame.lives, 4);
    const secondCastleSave = JSON.parse(storage.get("route-regression"));
    assert.deepEqual(secondCastleSave.completed, [...thirdStageSave.completed, "2-4"]);
    assert.equal(secondCastleSave.unlocked, 8, "Verden 3 skal låses op og gemmes");
    screens.get("next-level-button").emit("click");
    assert.equal(activeGame.level.definition.id, "3-1");
    assert.equal(activeGame.state, "ready");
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

const bonusGame = Object.create(Game.prototype);
bonusGame.camera = new Camera();
bonusGame.showToast = () => {};
bonusGame.level = new Level(game.LEVEL_DEFINITIONS[0], bonusGame);
bonusGame.respawnPoint = { ...bonusGame.level.spawn };
bonusGame.player = new Player(bonusGame.respawnPoint.x, bonusGame.respawnPoint.y);
bonusGame.player.grantFire();
bonusGame.player.grantStar();
bonusGame.enterSubarea(bonusGame.level.pipes[0]);
assert.equal(bonusGame.level.definition.isSubarea, true);
assert.equal(bonusGame.player.fire, true, "Ildkraft skal følge med ind i bonusrummet");
bonusGame.player.grantCape();
bonusGame.player.starTimer = 0;
bonusGame.exitSubarea();
assert.equal(bonusGame.level.definition.id, "1-1");
assert.equal(bonusGame.player.cape, true, "En kappe samlet i bonusrummet skal følge med ud");
assert.equal(bonusGame.player.fire, false, "Kappen skal erstatte ildkraften");
assert.equal(bonusGame.player.starTimer, 0, "Brugt stjernetid må ikke gendannes ved udgangen");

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
