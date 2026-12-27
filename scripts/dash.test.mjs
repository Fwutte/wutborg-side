import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../geometry-dash.html', import.meta.url), 'utf8');
const core = html.slice(html.indexOf('// Positions are defined'), html.indexOf('const SKINS'));
const { Run, LEVELS } = runInNewContext(core + '\n;({ Run, LEVELS })');
const routes = [[3,6,9,12,18,20,22,29,34,36,39,42,44],[3,5,7,13,19,21,23,26,28,34,36,38,40,46,50,52],[3,5,7,9,14,18,20,24,29,34,36,38,40,42,44,46,51,53,55,59,61]];

function play(run, taps, offset, end = run.level.beats) {
  while (run.status === 'running' && run.beat < end) {
    if (taps.includes((run.tick - offset) / 60)) run.press();
    run.step();
  }
}

for (const [i, level] of LEVELS.entries()) {
  const miss = new Run(level);
  play(miss, [], 0);
  assert.equal(miss.status, 'crash');

  // Covers a little over 93 ms on each side of the beat.
  for (let offset = -12; offset <= 12; offset++) {
    const run = new Run(level);
    play(run, routes[i], offset);
    assert.equal(run.status, 'clear', level.name + ' offset ' + offset);
    assert.equal(run.count, 3);
    assert.equal(run.score, Math.floor(level.distance(level.beats) / 7) + 375);
    assert.equal(run.percent, 100);
    assert.equal(run.inverted, false);
  }
  for (const checkpoint of level.checkpoints) {
    const practice = new Run(level, true);
    play(practice, routes[i], 0, checkpoint);
    assert.equal(practice.checkpoint, checkpoint);
    const {rate, gems, x} = practice;
    play(practice, [], 0);
    assert.equal(practice.status, 'crash');
    practice.respawn();
    assert.equal(practice.beat, checkpoint);
    assert.equal(practice.x, x);
    assert.equal(practice.rate, rate);
    assert.equal(practice.gems, gems);
    play(practice, routes[i], 0);
    assert.equal(practice.status, 'clear');
    assert.equal(practice.gems, 7);
  }
}
const buffered = new Run(LEVELS[0]);
const held = new Run(LEVELS[0]);
for (let n = 0; n < 96; n++) {
  if (n === 0 || n === 83) buffered.press();
  buffered.step();
  held.step(true);
}
assert(buffered.vy > 0);
assert.equal(held.vy, buffered.vy);
console.log('75 runs, all gems, all checkpoints, buffered and held jumps passed.');
