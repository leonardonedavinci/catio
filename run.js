/* Simulation units are logical pixels and seconds. Y = 0 is the first roof.
   A fixed step keeps jumps consistent across displays and input devices. */
const STEP = 1 / 120;
// Challenge links store their rules version so old ghosts replay the physics they were recorded with.
const RULES = 3;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function route(day) {
  const rand = seededRandom(day ? Number(day) : 1841);
  const roofs = [],
    bits = [],
    bugs = [];
  let x = 0,
    y = 0;
  function addBit(x, y) {
    bits.push({ x, y, taken: false });
  }
  for (let i = 0; i < 16; i++) {
    const zone = Math.floor(i / 5);
    const checkpoint = i % 5 === 0;
    const w = i === 0 ? 265 : i === 15 ? 370 : 153 + Math.floor(rand() * 53);
    const gap = 32 + zone * 10 + Math.floor(rand() * 19);
    const nextY = (i + 1) % 5 === 0 ? 0 : Math.round(-rand() * 24);
    roofs.push({ x, y, w, zone, checkpoint });
    if (i === 15) break;
    const hasBug = i > 0 && !checkpoint && (i === 1 || rand() < 0.52 + zone * 0.17);
    if (hasBug) {
      bugs.push({ base: x + w * 0.55, x: x + w * 0.55, range: w * 0.22, y, phase: rand() * 6.28, alive: true });
    }
    for (let n = 0; n < 3; n++) {
      addBit(x + w * (0.34 + 0.13 * n), y - 13 - (hasBug ? 33 : 0));
    }
    // The arc shows where to jump. The last bit can be reached from either side.
    for (let n = 0; n < 5; n++) {
      const t = n / 4;
      addBit(x + w - 14 + (gap + 28) * t, y + (nextY - y) * t - 24 - Math.sin(t * Math.PI) * 34);
    }
    x += w + gap;
    y = nextY;
  }
  return { roofs, bits, bugs, arena: x, end: x + 370 };
}

class Run {
  constructor(day, emit, { course = route(day), rules = RULES } = {}) {
    Object.assign(this, course);
    this.rules = rules;
    this.day = day;
    this.emit = emit;
    this.score = 0;
    this.chain = 0;
    this.multiplier = 1;
    this.comboTime = 0;
    this.time = 0;
    this.lives = 3;
    this.checkpoint = this.roofs[0];
    this.highWater = 0;
    this.done = false;
    this.boss = { x: this.arena + 275, y: 0, dir: 1, hp: 3, hit: 0, age: 0, active: false };
    this.spawn();
  }
  spawn() {
    this.p = {
      x: this.checkpoint.x + 43,
      y: this.checkpoint.y,
      floor: this.checkpoint,
      launch: 0,
      vx: 0,
      vy: 0,
      dir: 1,
      grounded: true,
      coyote: 0.09,
      extra: true,
      dash: 0,
      cool: 0,
      invuln: this.time ? 1.5 : 0,
    };
    this.jumpBuffer = this.dashBuffer = 0;
    this.boss.active = this.boss.grace = false;
    this.boss.hit = 0;
    this.boss.x = this.arena + 275;
    this.boss.y = this.boss.age = 0;
  }
  hurt() {
    this.lives--;
    this.chain = this.comboTime = 0;
    this.multiplier = 1;
    this.emit('hurt', this.p);
    if (this.lives === 0) {
      this.done = true;
      this.emit('lost');
    } else this.spawn();
  }
  award(amount, pos, kind) {
    this.chain++;
    this.comboTime = 1.6;
    this.multiplier = Math.min(5, 1 + Math.floor(this.chain / 8));
    const total = amount * this.multiplier;
    this.score += total;
    this.emit(kind, pos, total);
  }
  step(mask) {
    if (this.done) return;
    this.lastMask = mask;
    if (mask & 8) this.jumpBuffer = 0.13;
    if (mask & 16) this.dashBuffer = 0.1;
    const p = this.p,
      dt = STEP;
    this.time += dt;
    this.comboTime -= dt;
    if (this.comboTime <= 0) {
      this.chain = 0;
      this.multiplier = 1;
    }
    p.invuln = Math.max(0, p.invuln - dt);
    p.cool = Math.max(0, p.cool - dt);
    p.launch = Math.max(0, p.launch - dt);
    // Let a grounded jump interrupt a dash, including presses one tick apart.
    // Version 1 is reserved for old ghost links that recorded the original controls.
    if (this.rules >= 2 && p.dash && this.jumpBuffer > 0 && p.coyote > 0) {
      p.dash = 0;
      p.vx = p.dir * 152;
    }
    if (p.dash > 0 && p.dash <= dt) p.vx = p.dir * 152;
    p.dash = Math.max(0, p.dash - dt);
    const direction = ((mask >> 1) & 1) - (mask & 1);
    const prevY = p.y;
    if (!p.dash) {
      if (direction) p.dir = direction;
      const accel = (p.grounded ? 1750 : 1100) * dt;
      p.vx += clamp(direction * 152 - p.vx, -accel, accel);
      if (this.jumpBuffer > 0 && (p.coyote > 0 || p.extra)) {
        const second = p.coyote <= 0;
        if (second) p.extra = false;
        this.jumpBuffer = p.coyote = 0;
        p.vy = second ? -270 : -300;
        if (this.rules >= 2) p.launch = 0.065;
        p.grounded = false;
        this.emit(second ? 'double' : 'jump', p);
      }
      if (this.dashBuffer > 0 && !p.cool && !p.launch) {
        this.dashBuffer = 0;
        p.dash = 0.125;
        p.cool = 0.83;
        this.emit('dash', p);
      }
    }
    this.jumpBuffer -= dt;
    this.dashBuffer -= dt;
    if (p.dash) {
      p.vx = p.dir * 378;
      p.vy = 0;
    } else {
      p.vy = Math.min(416, p.vy + dt * (p.vy < 0 && !(mask & 4) ? 1600 : 795));
    }
    const startX = p.x,
      ledge = p.floor;
    p.x = clamp(p.x + p.vx * dt, this.checkpoint.x + 7, this.end - 9);
    // Version 3: once the controls are released, leftover speed stops Catio at the
    // ledge instead of carrying the cat off it. Walking, dashing and belts still can.
    if (this.rules >= 3 && ledge && p.grounded && !direction && !p.dash && !ledge.belt) {
      // Same bounds as the landing test below, so a held courier is always supported.
      const left = ledge.x - 5,
        right = ledge.x + ledge.w + 5;
      if (startX > left - 1 && startX < right + 1) {
        const from = Math.max(left, Math.min(startX, ledge.x)),
          to = Math.min(right, Math.max(startX, ledge.x + ledge.w)),
          held = clamp(p.x, from, to);
        if (held !== p.x) {
          p.x = held;
          p.vx = 0;
        }
      }
    }
    this.highWater = Math.max(p.x, this.highWater);
    p.y += p.vy * dt;
    p.grounded = false;
    const support = p.floor;
    p.floor = null;
    for (const roof of this.roofs) {
      const top = support === roof ? roof.y : (roof.prevY ?? roof.y);
      if (roof.off || p.x < roof.x - 5 || p.x > roof.x + roof.w + 5 || prevY > top || p.y < roof.y) continue;
      if (!support && p.vy > 115 && !roof.belt) {
        this.emit(['lift', 'shuttle', 'bridge', 'walkway'].includes(roof.kind) ? 'metal' : 'land', p);
      }
      p.y = roof.y;
      p.grounded = true;
      p.floor = roof;
      p.vy = 0;
      p.coyote = 0.09;
      p.extra = true;
      if (roof.checkpoint && roof.x > this.checkpoint.x) {
        this.checkpoint = roof;
        this.emit('checkpoint', roof);
      }
      break;
    }
    if (!p.grounded) p.coyote -= dt;
    if (p.y > 92) return this.hurt();
    for (const bit of this.bits) {
      if (!bit.taken && Math.abs(p.x - bit.x) < 13 && Math.abs(p.y - 11 - bit.y) < 17) {
        bit.taken = true;
        this.award(10, bit, 'bit');
      }
    }
    for (const bug of this.bugs) {
      if (!bug.alive) continue;
      bug.x = bug.base + bug.range * Math.sin(this.time * 2.7 + bug.phase);
      if (bug.flight) bug.y = bug.altitude + Math.cos(this.time * 2.7 + bug.phase) * bug.flight;
      if (Math.abs(p.x - bug.x) > 15 || p.y < bug.y - 15 || p.y > bug.y + 17) continue;
      const stomp = p.vy >= 0 && prevY < bug.y - 8;
      if (stomp || p.dash) {
        bug.alive = false;
        this.award(60, bug, 'squash');
        if (stomp && !p.dash) {
          p.vy = -208;
          p.extra = true;
        }
      } else if (!p.invuln) return this.hurt();
    }
    if (p.x >= this.arena || this.boss.active) this.atArena(prevY);
  }
  atArena(prevY) {
    const b = this.boss,
      p = this.p;
    b.active = true;
    b.age += STEP;
    b.hit = Math.max(0, b.hit - STEP);
    // A long ground sweep alternates with a short hop near the far edge.
    const phase = b.age * 1.52;
    b.x = this.arena + 185 + 119 * Math.cos(phase);
    b.dir = Math.sin(phase) >= 0 ? 1 : -1;
    b.y = -Math.max(0, Math.cos(phase) * 2 - 1) * 32;
    const overlap = Math.abs(p.x - b.x) <= 24 && p.y >= b.y - 23 && p.y <= b.y + 19;
    // Do not damage a player who is still touching the dragon as it recovers.
    if (!overlap) b.grace = false;
    if (b.hit || !overlap) {
      if (b.hit) b.grace = overlap;
      return;
    }
    if (p.dash || (p.vy >= 0 && prevY < b.y - 11)) {
      b.hp--;
      b.hit = 1.15;
      b.grace = true;
      p.dash = 0;
      p.vx = p.x < b.x ? -175 : 175;
      p.vy = -236;
      p.extra = true;
      p.cool = 0;
      this.award(100, b, 'dragon');
      if (!b.hp) {
        this.score += 500 + this.lives * 100 + Math.max(0, 900 - Math.floor(this.time * 15));
        this.done = true;
        this.emit('won');
      }
    } else if (!p.invuln && !b.grace) this.hurt();
  }
}
// A challenge link contains only changes in controls. Each delta in ticks uses
// base-32 groups with a continuation bit, followed by one five-bit input mask.
// Bound both work and URL length. Long runs still share the score and route.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
class Replay {
  constructor() {
    this.frame = 0;
    this.lastFrame = 0;
    this.lastMask = 0;
    this.data = '';
  }
  record(mask) {
    if (this.data !== null && mask !== this.lastMask) {
      let delta = this.frame - this.lastFrame;
      while (delta >= 32) {
        this.data += alphabet[32 + (delta & 31)];
        delta = Math.floor(delta / 32);
      }
      this.data += alphabet[delta] + alphabet[mask];
      this.lastFrame = this.frame;
      this.lastMask = mask;
    }
    if (this.frame >= 72000 || this.data?.length > 1450) this.data = null;
    this.frame++;
  }
}
function decodeReplay(data) {
  if (!data || data.length > 1450 || /[^A-Za-z0-9_-]/.test(data)) return null;
  const changes = new Map();
  let tick = 0;
  for (let i = 0; i < data.length; ) {
    let factor = 1,
      delta = 0,
      part;
    do {
      if (i >= data.length || factor > 32768) return null;
      part = alphabet.indexOf(data[i++]);
      delta += (part & 31) * factor;
      factor *= 32;
    } while (part >= 32);
    tick += delta;
    if (i === data.length || tick > 72000 || changes.has(tick)) return null;
    const mask = alphabet.indexOf(data[i++]);
    if (mask > 31) return null;
    changes.set(tick, mask);
  }
  return changes;
}
// The same simulation is usable in the browser and in Node's test runner.
if (typeof module !== 'undefined') module.exports = { Run, Replay, decodeReplay, route, STEP, RULES };
