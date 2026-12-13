const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Run, STEP, Replay, decodeReplay } = require('../run.js');
const { Delivery, course, ECHO_SECONDS, STRIKE_SECONDS } = require('../campaign.js');

test('Jump and Dash on the same tick or one tick apart clear the first gap', () => {
  for (const delay of [-1, 0, 1]) {
    const events = [];
    const r = new Run('', (e) => events.push(e));
    while (r.p.x < 251) r.step(2);
    for (let n = 0; n < 106; n++) {
      const jumpTick = Math.max(0, -delay);
      r.step(2 | (n >= jumpTick ? 4 : 0) | (n === jumpTick ? 8 : 0) | (n === Math.max(0, delay) ? 16 : 0));
    }
    assert.equal(r.lives, 3);
    assert.equal(r.p.floor, r.roofs[1]);
    for (const name of ['jump', 'dash']) assert.equal(events.filter((x) => x === name).length, 1);
  }
});

test('Old links retain the original simultaneous dash and its exact replay', () => {
  const record = new Replay();
  const old = new Run('', () => {}, { rules: 1 });
  while (old.p.x < 251) {
    record.record(2);
    old.step(2);
  }
  record.record(30);
  old.step(30);
  for (let n = 0; n < 84; n++) {
    record.record(6);
    old.step(6);
  }
  assert.equal(old.lives, 2);
  const changes = decodeReplay(record.data);
  const ghost = new Run('', () => {}, { rules: 1 });
  for (let n = 0; n < record.frame; n++) ghost.step(changes.get(n) ?? ghost.lastMask ?? 0);
  assert.deepEqual(ghost.p, old.p);
  assert.equal(ghost.score, old.score);
  assert.equal(ghost.lives, old.lives);
});

test('Each route has three flags after spawn, one hidden stamp, and a distinct layout', () => {
  const maps = new Set();
  for (let i = 1; i <= 5; i++) {
    const c = course(i);
    assert.equal(c.roofs.filter((r) => r.checkpoint).length, 4);
    assert.ok(c.stamp && c.stamp.x > 0 && c.stamp.x < c.arena);
    assert.ok(c.end > 6000);
    maps.add(c.roofs.map((r) => r.kind).join('/'));
  }
  assert.equal(maps.size, 5);
  for (const n of [0, 7, -1, 1.3, NaN]) assert.throws(() => course(n), RangeError);
});

test('Riders follow the lift and shuttle until they jump', () => {
  for (const vertical of [true, false]) {
    const r = new Delivery(2, () => {});
    const lift = r.lifts.find((r) => r.vertical === vertical);
    r.step(0);
    Object.assign(r.p, { x: lift.x + 40, y: lift.y, floor: lift });
    for (let n = 0; n < 180; n++) {
      r.step(0);
      assert.equal(r.p.floor, lift);
      assert.ok(Math.abs(r.p.x - lift.x - 40) < 0.001);
      assert.equal(r.p.y, lift.y);
    }
    r.step(12);
    assert.equal(r.p.floor, null);
    assert.ok(r.p.vy < 0);
  }
});

test('An idle rider at the very edge of a lift or shuttle stays on board', () => {
  for (const level of [2, 5]) {
    for (let index = 0; index < course(level).lifts.length; index++) {
      for (const side of [-5, 5]) {
        const r = new Delivery(level, () => {});
        const lift = r.lifts[index];
        r.checkpoint = r.roofs.filter((q) => q.checkpoint && q.x < lift.x).at(-1);
        r.step(0);
        const x = side < 0 ? lift.x + side : lift.x + lift.w + side;
        Object.assign(r.p, { x, y: lift.y, floor: lift, vx: 0, invuln: 99 });
        for (let n = 0; n < 6 / STEP; n++) {
          r.step(0);
          assert.equal(r.p.floor, lift, `delivery ${level}, ${lift.kind} at ${lift.home}, side ${side}, tick ${n}`);
        }
      }
    }
  }
});

test('Belts move an idle courier in the marked direction and the first belt has a safety net', () => {
  for (const dir of [1, -1]) {
    const r = new Delivery(2, () => {});
    const belt = r.roofs.find((q) => Math.sign(q.belt) === dir);
    const origin = belt.x + belt.w / 2;
    Object.assign(r.p, { x: origin, y: belt.y, floor: belt });
    for (let i = 0; i < 60; i++) r.step(0);
    assert.ok(Math.abs(r.p.x - origin - belt.belt * 0.5) < 0.001);
    if (dir === 1) {
      for (let i = 0; i < 175; i++) r.step(0);
      assert.equal(r.p.floor.kind, 'walkway');
      assert.equal(r.lives, 3);
    }
  }
});

test('Missing an early relay drops onto the walkway, missing the final crossing costs a life', () => {
  for (const exposed of [false, true]) {
    const r = new Delivery(3, () => {});
    const plate = r.devices.find((d) => d.kind === 'plate' && d.exposed === exposed);
    Object.assign(r.p, { x: plate.roof.x + plate.roof.w - 8, floor: plate.roof });
    for (let i = 0; i < 80; i++) r.step(2);
    assert.equal(r.lives, exposed ? 2 : 3);
    if (!exposed) assert.equal(r.p.floor.kind, 'walkway');
  }
});

test('A timed fan warns a waiting courier before launching them', () => {
  const events = [];
  const r = new Delivery(4, (name) => events.push(name));
  const fan = r.devices.find((d) => d.kind === 'fan');
  for (let i = 0; i < 360 && !(fan.phase >= 1.65 && fan.phase < 2); i++) r.step(0);
  assert.ok(fan.phase >= 1.65 && fan.phase < 2);
  Object.assign(r.p, { x: fan.x + fan.w / 2, floor: fan.roof });
  for (let i = 0; i < 160; i++) r.step(0);
  assert.deepEqual(
    events.filter((e) => e === 'windup' || e === 'fan'),
    ['windup', 'fan']
  );
  assert.ok(r.p.y < -35 && r.p.extra);
});

test('An echo powers only its own crossing and expires after 2.5 seconds', () => {
  for (const level of [3, 5]) {
    const r = new Delivery(level, () => {});
    const plate = r.devices.find((d) => d.kind === 'plate');
    const on = () =>
      level === 3
        ? !r.roofs.find((q) => q.link === plate.link).off
        : r.devices.find((q) => q.link === plate.link && q.kind === 'fan').on;
    Object.assign(r.p, { x: plate.x + 5, y: plate.y, floor: plate.roof });
    r.step(0);
    assert.equal(on(), false);
    r.step(18);
    r.step(0);
    assert.equal(r.echo.link, plate.link);
    assert.ok(on());
    assert.ok(r.roofs.filter((q) => q.kind === 'bridge' && q.link !== plate.link).every((q) => q.off));
    for (let i = 0; i < Math.round(ECHO_SECONDS / STEP); i++) r.step(0);
    assert.equal(r.echo, null);
    assert.equal(on(), false);
    assert.equal(r.lives, 3);
  }
});

test('Stamp and checkpoint survive a fall, temporary echoes do not', () => {
  const r = new Delivery(3, () => {});
  const flag = r.roofs.filter((r) => r.checkpoint)[1];
  r.p.x = flag.x + 22;
  r.step(0);
  assert.equal(r.checkpoint, flag);
  r.p.x = r.stamp.x;
  r.p.y = r.stamp.y + 11;
  r.step(0);
  assert.ok(r.stamped);
  r.echo = { link: 12, life: 1 };
  r.p.y = 94;
  r.step(0);
  assert.equal(r.echo, null);
  assert.equal(r.p.floor, flag);
  assert.ok(r.stamped);
});

test('The dragon shield blocks a direct dash and a lost life preserves the current phase', () => {
  const r = new Delivery(6, () => {});
  r.p.x = 251;
  r.step(18);
  assert.equal(r.boss.hp, 3);
  assert.equal(r.lives, 2);
  r.boss.hp = 2;
  r.hurt();
  assert.equal(r.boss.hp, 2);
  assert.equal(r.boss.vulnerable, 0);
  assert.equal(r.p.x, 43);
});

test('A new player can follow only the prompts with delayed input and short jump taps', () => {
  for (const delay of [0, 0.1, 0.25, 0.35, 0.5, 0.65, 0.75]) {
    const r = new Delivery(6, () => {});
    const cues = Array(Math.round(delay / STEP)).fill('waitWave');
    let last = '';
    const actions = { closerLeft: 1, closerRight: 2, fanLeft: 1, fanRight: 2, plateLeft: 1, plateRight: 2, deliver: 2 };
    const taps = { jump: 8, dashRight: 18, dashLeft: 17, decoy: 18 };
    for (let frame = 0; frame < 30 / STEP && !r.done; frame++) {
      cues.push(r.dragonCue());
      const current = cues.shift();
      r.step(actions[current] || (current !== last && taps[current]) || 0);
      last = current;
    }
    assert.ok(r.done && r.lives === 3 && !r.boss.hp, 'reaction delay ' + delay);
  }
});

test('The arena fan waits to signal a strike, holds Catio and retries a missed lift', () => {
  const events = [];
  const r = new Delivery(6, (name) => events.push(name));
  r.boss.hp = 2;
  for (let i = 0; i < 240 && !r.boss.lifting; i++) r.step(2);
  assert.equal(r.dragonCue(), 'lift');
  for (let i = 0; i < 100 && r.dragonCue() === 'lift'; i++) r.step(0);
  assert.equal(r.dragonCue(), 'dashRight');
  for (let i = 0; i < (STRIKE_SECONDS - 0.1) / STEP; i++) {
    r.step(0);
    assert.ok(Math.abs(r.p.y - r.boss.y) < 8);
    assert.equal(r.dragonCue(), 'dashRight');
  }
  for (let i = 0; i < 240 && events.filter((e) => e === 'open').length < 2; i++) r.step(0);
  assert.equal(events.filter((e) => e === 'open').length, 2);
  assert.equal(r.lives, 3);
});

// Input-only player. It reads the course and actor positions without mutating them.
function pilot(r) {
  const p = r.p,
    b = r.boss;
  let m = 6;
  if (r.level === 6) {
    if (!b.hp) return 2;
    if (b.hp === 3 && !b.vulnerable) {
      return (p.x < 111 ? 2 : 0) | 4 | (p.grounded && b.wave && b.wave.x - p.x < 63 ? 8 : 0);
    }
    if (b.hp === 1 && !b.stunned) {
      if (!b.charging && !r.echo) return 2 | (p.x > 75 ? 16 : 0);
      return 4 | (p.x < 157 ? 2 : 0) | (p.grounded && b.charging && b.x - p.x < 83 && b.x > p.x ? 8 : 0);
    }
    const dx = b.x - p.x;
    const go = Math.abs(dx) < 9 ? 0 : dx > 0 ? 2 : 1;
    return go | 4 | (Math.abs(dx) < 50 && !p.cool && p.dir === Math.sign(dx) && Math.abs(p.y - b.y) < 17 ? 16 : 0);
  }
  const stamp = !r.stamped && r.stamp;
  const dx = stamp ? stamp.x - p.x : Infinity;
  if (![1, 4].includes(r.level) && dx > 0 && dx < 55 && p.extra && !p.grounded && p.y > stamp.y + 24 && p.vy > -168)
    m |= 8;
  const near = r.bugs.find((b) => b.alive && b.x >= p.x && b.x - p.x < 40 && p.y > b.y - 20 && p.y < b.y + 21);
  const ahead = r.roofs.find(
    (q) => q.x > p.x - (r.level === 4 ? 20 : 0) && !q.off && q.kind !== 'shelf' && q.kind !== 'walkway'
  );
  if (p.grounded) {
    const roof = p.floor;
    const margin = roof.x + roof.w - p.x;
    if (roof.kind === 'fan' && p.x - roof.x > 62 && p.x - roof.x < 100 && !r.devices.find((d) => d.roof === roof).on)
      return 4;
    if (roof.kind === 'bridge' && dx > 0 && dx < 98) m |= 8;
    else if ((roof.kind === 'relay' || roof.kind === 'power') && margin < 81 && margin > 25 && !p.cool) m |= 16;
    else if (margin < 18 && roof.kind !== 'relay' && roof.kind !== 'bridge' && roof.kind !== 'power') m |= 8;
    else if (near && !p.cool) m |= 16;
  } else if (
    p.extra &&
    p.vy > (r.level === 4 ? -40 : 10) &&
    ahead &&
    ahead.x - p.x < 85 &&
    (ahead.y < p.y + 22 || p.y > 4)
  )
    m |= 8;
  else if (near && !p.cool) m |= 16;
  return m;
}

test('All deliveries can be completed using controls, including every stamp and each shield break', () => {
  for (let level = 1; level <= 6; level++) {
    const events = [];
    const r = new Delivery(level, (name) => events.push(name));
    let cooldown = 0;
    for (let frame = 0; frame < 120 * 90 && !r.done; frame++) {
      let m = pilot(r);
      if (cooldown > 0) m &= ~8;
      if (m & 8) cooldown = 4;
      cooldown--;
      r.step(m);
    }
    assert.equal(events.at(-1), 'won', 'delivery ' + level);
    assert.ok(r.lives > 0);
    assert.equal(events.filter((name) => name === 'stamp').length, level === 6 ? 0 : 1);
    if (level === 6) {
      assert.deepEqual(
        events.filter((e) => ['dragon', 'fan', 'echo', 'stun', 'wave', 'open', 'charge', 'rush'].includes(e)),
        ['wave', 'open', 'dragon', 'fan', 'open', 'dragon', 'echo', 'charge', 'rush', 'stun', 'dragon']
      );
      assert.equal(r.boss.hp, 0);
    } else {
      assert.equal(events.filter((e) => e === 'checkpoint').length, 3);
      if (level === 1) assert.ok(events.includes('spring'));
      if (level === 3 || level === 5) assert.ok(events.includes('echo'));
      if (level === 4 || level === 5) assert.ok(events.includes('fan'));
    }
  }
});
