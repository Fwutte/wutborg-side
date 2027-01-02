const fs = require("fs");
const { spawnSync } = require("child_process");
const path = require("path");
const os = require("os");

const ROOT = path.resolve(__dirname, "..");
const TMP = path.join(os.tmpdir(), "madplan_validate");
fs.mkdirSync(TMP, { recursive: true });

let pass = 0;
let fail = 0;

function nodeCheck(file) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8",
    timeout: 15000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const error = new Error(result.stderr || result.stdout || `node --check exited ${result.status}`);
    error.stderr = result.stderr;
    throw error;
  }
}

function checkModule(rel, label) {
  const full = path.join(ROOT, rel);
  try {
    const code = fs.readFileSync(full, "utf8");
    const tmpFile = path.join(TMP, path.basename(rel).replace(/\.js$/, ".mjs"));
    fs.writeFileSync(tmpFile, code);
    nodeCheck(tmpFile);
    console.log(`  OK   ${label}`);
    pass += 1;
  } catch (err) {
    const msg = err.stderr ? err.stderr.toString().trim().split("\n").pop() : err.message;
    console.log(`  FAIL ${label}  (${rel})`);
    console.log(`       ${msg}`);
    fail += 1;
  }
}

function checkHtmlScript(rel, label) {
  const full = path.join(ROOT, rel);
  try {
    const html = fs.readFileSync(full, "utf8");
    const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
    if (!blocks.length) {
      console.log(`  WARN ${label} - no inline <script> found`);
      return;
    }

    blocks.forEach((match, index) => {
      const tmpFile = path.join(TMP, `html_script_${index}.js`);
      fs.writeFileSync(tmpFile, match[1]);
      try {
        nodeCheck(tmpFile);
        console.log(`  OK   ${label}  (script #${index}, ${match[1].length} chars)`);
        pass += 1;
      } catch (err) {
        const stderr = err.stderr ? err.stderr.toString().trim() : "";
        const lines = stderr.split("\n").filter((line) => line.trim());
        const msg = lines.length ? lines.slice(0, 3).join(" | ") : err.message;
        console.log(`  FAIL ${label}  (script #${index})`);
        console.log(`       ${msg}`);
        fail += 1;
      }
    });
  } catch (err) {
    console.log(`  FAIL ${label} - could not read: ${err.message}`);
    fail += 1;
  }
}

console.log("\n=== Server modules ===");
checkModule("functions/api/_helpers.js", "helpers");
checkModule("functions/api/freezer/index.js", "freezer GET/POST/DELETE");
checkModule("functions/api/freezer/[id].js", "freezer PATCH/DELETE :id");
checkModule("functions/api/prepper/_fields.js", "prepper validation");
checkModule("functions/api/prepper/index.js", "prepper GET/POST");
checkModule("functions/api/prepper/[id].js", "prepper PATCH/DELETE");
checkModule("functions/api/highscores/index.js", "highscores GET/POST");
checkModule("functions/api/shopping/index.js", "shopping GET/POST/DELETE");
checkModule("functions/api/shopping/[id].js", "shopping PATCH/DELETE :id");
checkModule("functions/api/plan/index.js", "plan GET");
checkModule("functions/api/plan/[date].js", "plan PUT/DELETE");
checkModule("functions/api/dishes/index.js", "dishes GET/POST");
checkModule("functions/api/dishes/[id].js", "dishes PATCH/DELETE");

console.log("\n=== Client JavaScript ===");
checkModule("js/highscores.js", "highscore client helper");
checkModule("madplan/prepper.js", "prepper client");
checkModule("madplan/prepper-model.js", "prepper readiness rules");
checkModule("js/sangquiz-data.js", "sangquiz song data");
checkModule("js/sangquiz.js", "sangquiz game");
checkModule("js/pips-skybound.js", "pips skybound game");
checkModule("js/kart-racer-data.js", "kart racer data");
checkModule("js/kart-racer.js", "kart racer game");
checkModule("js/kart-racer-3d.js", "kart racer 3d renderer");
checkModule("js/kart-racer-boost.js", "kart turbo pads");
checkModule("js/kart-racer-pulse.js", "kart pulse orbs");
checkModule("js/kart-racer-coins.js", "kart coins and magnet");
checkModule("js/kart-racer-shadow.js", "shared shadow skimmer");
checkModule("js/kart-racer-rocket.js", "kart rocket");
checkModule("js/kart-racer-aquarium.js", "kart reef tunnel");
checkModule("js/kart-racer-boxes.js", "kart crystal item boxes");
checkModule("js/kart-racer-shockwave.js", "kart pressure front");
checkModule("js/kart-racer-tornado.js", "kart tornado");
checkModule("js/kart-racer-circuit.js", "kart grandstands and racing lines");
checkModule("js/kart-racer-districts.js", "kart landmarks and gates");
checkModule("js/kart-racer-scenery.js", "kart racer scenery");
checkModule("js/kart-racer-world.js", "kart racer landscapes");
checkModule("js/game-art-3d.js", "shared 3d materials");
checkModule("js/battle-gates-art.js", "battlefield art");
checkModule("js/mario-art.js", "Mario illustration");
checkHtmlScript("scripts/game-expansion.browser-test.html", "game graphics browser QA");
checkModule("js/battle-gates-data.js", "borgstorm data");
checkModule("js/battle-gates-3d-logic.js", "borgstorm 3d logic");
checkModule("js/battle-gates-3d.js", "borgstorm 3d scene");
checkModule("js/battle-gates.js", "borgstorm game");
checkModule("js/borgstorm/core.mjs", "borgstorm v3 simulation");
checkModule("js/borgstorm/scene.mjs", "borgstorm v3 graphics");
checkModule("js/borgstorm/audio.mjs", "borgstorm v3 sound");
checkModule("js/borgstorm/game.mjs", "borgstorm v3 controller");
checkModule("js/pokemon/battle-ui.js", "pokemon battle UI");
checkModule("js/neon-breaker-view.js", "neon breaker renderer");
checkModule("js/neon-breaker-music.js", "neon breaker music");
checkHtmlScript("brick-breaker.html", "brick breaker client");
checkHtmlScript("fire-paa-stribe.html", "fire paa stribe client");
checkHtmlScript("geometry-dash.html", "geometry dash client");
checkHtmlScript("kalender.html", "kalender client");
checkHtmlScript("madplan/index.html", "madplan client");
checkModule("js/minispil.js", "minispil client");
checkModule("js/snake-engine.js", "snake simulation");
checkModule("js/snake-view.js", "snake renderer");
checkModule("js/snake.js", "snake client");
checkHtmlScript("tetris.html", "tetris client");

console.log("\n=== Migrations ===");
const migration = fs.readFileSync(path.join(ROOT, "migrations/0005_drop_freezer_quantity.sql"), "utf8");
const checks = [
  [/DROP TABLE freezer_items/, "DROP TABLE"],
  [/RENAME TO freezer_items/, "RENAME TO"],
  [/SET amount = 1/, "backfill amount=1"],
  [/ix_freezer_drawer_sort/, "recreate index"],
];

checks.forEach(([pattern, name]) => {
  const ok = pattern.test(migration);
  console.log(`  ${ok ? "OK " : "FAIL"} migration 0005: ${name}`);
  pass += ok ? 1 : 0;
  fail += ok ? 0 : 1;
});

const highscoreMigration = fs.readFileSync(path.join(ROOT, "migrations/0006_highscores.sql"), "utf8");
const highscoreChecks = [
  [/CREATE TABLE IF NOT EXISTS highscores/, "create highscores"],
  [/game_key\s+TEXT\s+NOT NULL/, "game_key"],
  [/score\s+INTEGER\s+NOT NULL/, "score"],
  [/ix_highscores_game_score/, "leaderboard index"],
];

highscoreChecks.forEach(([pattern, name]) => {
  const ok = pattern.test(highscoreMigration);
  console.log(`  ${ok ? "OK " : "FAIL"} migration 0006: ${name}`);
  pass += ok ? 1 : 0;
  fail += ok ? 0 : 1;
});

const prepperTests = spawnSync(process.execPath, [path.join(ROOT, "scripts/prepper.test.cjs")], {
  encoding: "utf8",
  timeout: 15000,
});
process.stdout.write(prepperTests.stdout || "");
process.stderr.write(prepperTests.stderr || "");
if (prepperTests.error || prepperTests.status !== 0) fail += 1;
else pass += 1;
console.log(`\n=== Result: ${pass} OK, ${fail} FAIL ===\n`);
process.exit(fail ? 1 : 0);
