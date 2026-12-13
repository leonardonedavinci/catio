const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Run, Replay, decodeReplay, route } = require('../run.js');

test('Daily routes repeat exactly and change with the date', () => {
  assert.deepEqual(route('20261217'), route('20261217'));
  assert.notDeepEqual(route('20261217'), route('20261218'));
});

test('Jump, double jump, then no third jump until landing', () => {
  const game = new Run('', () => {});
  game.step(12);
  for (let n = 0; n < 40; n++) game.step(4);
  const height = game.p.y;
  game.step(12);
  assert.ok(game.p.vy < -250);
  for (let n = 0; n < 20; n++) game.step(4);
  const speed = game.p.vy;
  game.step(12);
  assert.ok(game.p.y < height);
  assert.ok(game.p.vy > speed);
  for (let n = 0; n < 130; n++) game.step(0);
  assert.ok(game.p.grounded && game.p.extra);
});

test('Letting go at the ledge stops Catio on the roof, walking on still drops off', () => {
  for (const dir of [1, -1]) {
    for (const overhang of [-2, 0, 2, 4.9]) {
      const game = new Run('', () => {});
      const roof = game.roofs[1];
      const edge = dir === 1 ? roof.x + roof.w : roof.x;
      // Release the controls at full running speed with the paws over the edge.
      Object.assign(game.p, { x: edge + dir * overhang, y: roof.y, floor: roof, vx: dir * 152, dir, invuln: 99 });
      for (let n = 0; n < 240; n++) game.step(0);
      assert.equal(game.p.floor, roof, `dir ${dir}, overhang ${overhang}`);
      assert.equal(game.p.vx, 0);
      assert.equal(game.lives, 3);
    }
  }
  const walker = new Run('', () => {});
  const roof = walker.roofs[0];
  Object.assign(walker.p, { x: roof.x + roof.w - 2 });
  for (let n = 0; n < 12; n++) walker.step(2);
  assert.equal(walker.p.floor, null);
  // Version 2 links keep the old slide so their ghosts replay exactly.
  const old = new Run('', () => {}, { rules: 2 });
  while (old.p.x < roof.x + roof.w) old.step(2);
  for (let n = 0; n < 60; n++) old.step(0);
  assert.equal(old.p.floor, null);
});

test('A fall costs a life and returns to the last flag', () => {
  const game = new Run('', () => {});
  const flag = game.roofs[5];
  game.p.x = flag.x + 24;
  game.step(0);
  assert.equal(game.checkpoint, flag);
  game.p.y = 94;
  game.step(0);
  assert.equal(game.lives, 2);
  assert.equal(game.p.x, flag.x + 43);
  assert.ok(game.p.invuln > 0);
});

test('Three falls end the run and collecting the same bit twice is impossible', () => {
  const game = new Run('', () => {});
  for (let n = 0; n < 1200 && !game.done; n++) game.step(2);
  assert.equal(game.lives, 0);
  assert.equal(game.score, game.bits.filter((b) => b.taken).length * 10);
  assert.ok(game.done);
  const t = game.time;
  game.step(12);
  assert.equal(game.time, t);
});

test('Bounded decoding and score-only fallback for long runs', () => {
  for (const sample of [null, '', 'AAA', '_', '**', '___zA', 'AAAA', 'AA'.repeat(800)]) {
    assert.equal(decodeReplay(sample), null);
  }
  const rec = new Replay();
  for (let n = 0; n < 1000; n++) rec.record(n % 2);
  assert.equal(rec.data, null);
});

// This player sees only positions. It uses the same input bits as a human.
// Left = 1, right = 2, hold jump = 4, tap jump = 8, tap dash = 16.
function runner(r) {
  const p = r.p;
  let mask = 2 | 4;
  if (r.boss.active) {
    const dx = r.boss.x - p.x;
    mask = (Math.abs(dx) < 14 ? 0 : dx < 0 ? 1 : 2) | 4;
    if (Math.abs(dx) < 48 && !r.boss.hit && !p.cool && p.dir === Math.sign(dx) && Math.abs(r.boss.y - p.y) < 15)
      mask |= 16;
    return mask;
  }
  const roof = r.roofs.find((q) => q.x + q.w >= p.x);
  const nearest = r.bugs.find((b) => b.alive && b.x > p.x && b.x - p.x < 43);
  if (p.grounded && roof.x + roof.w - p.x <= 19) mask |= 8;
  else if (nearest && !p.cool && nearest.x - p.x < 41 && p.y > nearest.y - 25) mask |= 16;
  return mask;
}

test('Classic and 31 daily routes are winnable and replay identically', () => {
  const days = ['', ...Array.from({ length: 31 }, (_, i) => '202612' + String(i + 1).padStart(2, '0'))];
  for (const day of days) {
    const replay = new Replay();
    const events = [];
    const game = new Run(day, (name) => events.push(name));
    while (!game.done && replay.frame < 7200) {
      const mask = runner(game);
      replay.record(mask);
      game.step(mask);
    }
    assert.equal(events.at(-1), 'won', day);
    assert.equal(events.filter((name) => name === 'dragon').length, 3);
    const ghost = new Run(day, () => {});
    const changes = decodeReplay(replay.data);
    for (let n = 0; n < replay.frame; n++) ghost.step(changes.get(n) ?? ghost.lastMask ?? 0);
    for (const key of ['score', 'time', 'lives', 'p', 'boss', 'bits', 'done']) {
      assert.deepEqual(ghost[key], game[key], day + ' ' + key);
    }
  }
});
