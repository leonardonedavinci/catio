'use strict';

// The campaign uses the same fixed-step controls and scoring as the two race modes.
const Campaign = (({ Run: Base, STEP: dt }) => {
  const levels = [
    ['Sunset Row', 'Вечірні дахи'],
    ['Sorting Depot', 'Сортувальна станція'],
    ['Relay Room', 'Зала реле'],
    ['Cooling Towers', 'Вежі охолодження'],
    ['Release Line', 'Лінія релізу'],
    ['Cache Dragon', 'Дракон кешу'],
  ];
  // Each line starts at a flag. A star puts the delivery stamp on the high route.
  const layouts = [
    [
      'walk bug step spring walk bug',
      'step spring bug shelf step bug',
      'spring* shelf fly step spring bug',
      'bug step fly spring shelf bug',
    ],
    [
      'belt walk lift bug belt lift',
      'reverse bug shuttle step belt fly',
      'lift* reverse step shuttle bug lift',
      'belt shuttle fly reverse lift bug',
    ],
    [
      'relay walk bug step relay',
      'step relay shelf bug fly',
      'relay* step bug relay fly',
      'bug shelf relay fly step relay',
    ],
    [
      'fan step fly fan rise walk',
      'fly fan rise lift fan shelf',
      'fan* fly step lift fan rise',
      'fan rise fly spring fan rise',
    ],
    [
      'belt power fly lift step',
      'reverse relay shuttle fan rise',
      'belt power* bug reverse lift',
      'shuttle fly power belt relay',
    ],
  ];
  const ECHO_SECONDS = 2.5;
  const STRIKE_SECONDS = 4;
  const WAVE_SPEED = 136;
  const CHARGE_SPEED = 210;
  function course(level) {
    if (!Number.isInteger(level) || !levels[level - 1]) throw new RangeError('Unknown delivery');
    const roofs = [],
      bugs = [],
      bits = [],
      devices = [],
      lifts = [];
    let x = 0,
      zone = 0,
      stamp = null,
      previousEdge = 0;
    const floor = (x, y, w, kind = 'roof') => {
      const r = { x, y, w, kind, zone };
      roofs.push(r);
      return r;
    };
    const bit = (x, y) => bits.push({ x, y, taken: false });
    function device(kind, x, y, w, roof, link) {
      const part = { kind, x, y, w, roof, link, on: false };
      devices.push(part);
      return part;
    }
    function patrol(r, airborne) {
      const base = r.x + r.w * 0.59,
        altitude = r.y - (airborne ? 35 : 0);
      bugs.push({
        base,
        x: base,
        y: altitude,
        altitude,
        flight: airborne ? 17 : 0,
        range: r.w * 0.19,
        phase: r.x * 0.03,
        alive: true,
      });
    }
    function finish(arena, end) {
      return { level, roofs, bits, bugs, lifts, devices, stamp, arena, end, locker: end - 46 };
    }
    if (level === 6) {
      const stage = floor(0, 0, 350);
      stage.checkpoint = true;
      device('plate', 48, 0, 78, stage, 'dragon');
      device('fan', 134, 0, 80, stage, 'dragon');
      return finish(0, stage.w);
    }
    function gap(from, size, landingY = 0) {
      // A broken arc over a lift would suggest a fixed landing height.
      const lift = from.kind === 'lift';
      const count = lift ? 2 : 4;
      for (let k = 0; k < count; k++) {
        const t = k / 3;
        const height = from.y + (landingY - from.y) * t;
        bit(x - 15 + (size + 30) * t, height - 24 - Math.sin(Math.PI * t) * 32);
      }
      previousEdge = x;
      x += size;
    }
    const elevation = (kind) => (kind === 'step' ? -32 : kind === 'rise' ? -86 : 0);
    for (const section of layouts[level - 1]) {
      const tokens = section.split(' ');
      const flag = floor(x, 0, 216);
      flag.checkpoint = true;
      for (let i = 0; i < 4; i++) bit(x + 76 + 24 * i, -15);
      x += flag.w;
      gap(flag, 37, elevation(tokens[0]));
      for (const [index, token] of tokens.entries()) {
        const kind = token.replace('*', '');
        const high = token.endsWith('*');
        const y = elevation(kind),
          landingY = elevation(tokens[index + 1]);
        const w = kind === 'shuttle' ? 119 : kind === 'lift' ? 134 : 166 + (x % 41);
        const r = floor(x, y, w, kind === 'shelf' ? 'roof' : kind);
        if (kind === 'relay' || kind === 'power') {
          const id = x,
            edge = x + w,
            far = edge + 214;
          const plate = device('plate', edge - 113, 0, 90, r, id);
          // Teach the echo over a service path before asking for a full crossing.
          plate.exposed = level === 3 && zone === 3;
          const safety = plate.exposed ? null : floor(edge - 5, 37, 224, 'walkway');
          const landing = floor(far, 0, 158);
          if (kind === 'relay') {
            const bridge = floor(edge, 0, 214, 'bridge');
            bridge.link = id;
            bridge.off = true;
            for (let i = 1; i < 6; i++) bit(edge + i * 36, -16);
            if (high) stamp = { x: edge + 114, y: -89 };
          } else {
            device('fan', edge + 42, 37, 90, safety, id);
            floor(edge + 153, -60, 127, 'shelf').belt = 89;
            for (let k = 0; k < 4; k++) bit(edge + 89 + k * 23, 8 - k * 25);
            for (let k = 0; k < 4; k++) bit(edge + 179 + k * 26, -76);
            if (high) stamp = { x: edge + 148, y: -101 };
          }
          if (safety) for (let i = 0; i < 3; i++) bit(edge + 43 + i * 59, 22);
          x = far + landing.w;
          gap(landing, 46, landingY);
          continue;
        }
        if (kind === 'lift' || kind === 'shuttle') {
          Object.assign(r, { home: x, vertical: kind === 'lift' });
          lifts.push(r);
          if (level === 2 && ((zone === 0 && lifts.length === 1) || high)) {
            const left = previousEdge - 4;
            floor(left, 49, x - left + 86, 'walkway');
            floor(x + 84, 31, w - 84 + 42, 'walkway');
            for (let i = 0; i < 3; i++) bit(x + 6 + 26 * i, 34);
          }
          if (high) stamp = { x: x + w / 2, y: -119 };
        } else if (kind === 'belt' || kind === 'reverse') {
          r.belt = kind === 'belt' ? 66 : -58;
        } else if (kind === 'spring' || kind === 'fan') {
          const d = device(kind, x + 48, 0, kind === 'fan' ? 84 : 55, r);
          if (kind === 'spring' || high) floor(x + 138, -64, 86, 'shelf');
          for (let i = 0; i < 4; i++) bit(d.x + 19 + 21 * i, -21 - 21 * i);
          if (high) stamp = { x: x + 169, y: -118 };
        } else if (kind === 'shelf') {
          floor(x + 49, -42, 94, 'shelf');
          for (let k = 0; k < 4; k++) bit(x + 60 + k * 23, -58);
        } else if (kind === 'bug' || kind === 'fly') patrol(r, kind === 'fly');
        if (!['spring', 'fan', 'lift', 'shuttle'].includes(kind)) {
          for (let j = 0; j < 3; j++) bit(x + w * (0.32 + j * 0.15), y - (kind === 'bug' ? 46 : 14));
        }
        x += w;
        const distance = kind === 'shuttle' ? 56 : 37 + (x % 27);
        if (level === 2 && !zone && !index) floor(x - 4, 27, distance + 8, 'walkway');
        gap(r, distance, landingY);
      }
      zone++;
    }
    floor(x, 0, 210, 'finish');
    return finish(x, x + 210);
  }

  class Delivery extends Base {
    constructor(level, emit) {
      super('', emit, { course: course(level) });
      this.stamped = false;
      this.resetDevices();
    }
    resetDevices() {
      this.echo = null;
      this.gust = 0;
      this.pad = null;
      for (const d of this.devices) d.latched = false;
      if (this.level === 6) {
        // Start the last phase on the switch, ready to leave a decoy.
        if (this.boss.hp === 1) this.p.x = 78;
        Object.assign(this.boss, {
          active: true,
          x: 265,
          y: 0,
          age: 0,
          dir: 1,
          hit: 0,
          wave: null,
          vulnerable: 0,
          lifting: false,
          charging: false,
          stunned: false,
          grace: false,
        });
      }
    }
    hurt() {
      super.hurt();
      if (!this.done) this.resetDevices();
    }
    movePlatforms() {
      const p = this.p;
      for (const r of this.lifts) {
        const before = r.x;
        r.prevY = r.y;
        const wave = Math.sin((this.time + dt) * 2.25 + r.home);
        if (r.vertical) r.y = -24 + 36 * wave;
        else r.x = r.home + 25 * wave;
        if (p.floor === r) {
          p.x += r.x - before;
          p.y = r.y;
        }
      }
      if (p.floor?.belt && !p.dash) p.x += p.floor.belt * dt;
    }
    updateDevices() {
      const p = this.p;
      if (this.echo && (this.echo.life -= dt * this.attackPace()) <= 0) this.echo = null;
      this.pad = null;
      for (const d of this.devices) {
        if (d.link === 'dragon') {
          d.hidden = this.boss.hp !== (d.kind === 'fan' ? 2 : 1);
          d.on = !d.hidden && d.kind === 'fan';
        } else if (d.kind === 'fan' && d.link === undefined) {
          const before = d.phase;
          d.phase = (this.time + d.x / 152) % 2.8;
          d.on = d.phase < 1.65;
          if (before < 2.45 && d.phase >= 2.45 && Math.abs(p.x - d.x - d.w / 2) < 112) this.emit('windup', d);
        } else d.on = d.kind === 'spring' || this.echo?.link === d.link;
        if (d.hidden) continue;
        const onTop = p.floor === d.roof && p.x >= d.x && p.x <= d.x + d.w;
        if (!onTop) d.latched = false;
        else if (d.kind === 'plate') this.pad = d;
        else if (d.on && !d.latched && !p.dash) {
          d.latched = true;
          p.grounded = false;
          p.floor = null;
          p.vy = d.kind === 'spring' ? -401 : -431;
          p.coyote = this.jumpBuffer = 0;
          p.extra = true;
          this.gust = 0.36;
          if (d.link === 'dragon') this.boss.lifting = true;
          this.emit(d.kind, p);
        }
      }
      for (const r of this.roofs) if (r.kind === 'bridge') r.off = r.link !== this.echo?.link;
    }
    // The arena fan lines Catio up for a deliberate dash. A missed window
    // drops the courier back onto the fan for another try.
    rideFan(mask) {
      const p = this.p,
        b = this.boss;
      p.x += Math.sign(182 - p.x) * Math.min(Math.abs(182 - p.x), 180 * dt);
      p.y = Math.max(-70, p.y - 245 * dt);
      p.vx = p.vy = 0;
      this.jumpBuffer = this.dashBuffer = 0;
      if (!b.vulnerable && p.y === -70 && p.x === 182) {
        b.vulnerable = STRIKE_SECONDS;
        this.emit('open', b);
      }
      if (b.vulnerable && mask & 16 && !p.cool) {
        b.lifting = false;
        return mask;
      }
      return 0;
    }
    step(mask) {
      if (this.done) return;
      this.movePlatforms();
      this.updateDevices();
      const p = this.p,
        pad = this.pad,
        wasDashing = p.dash,
        support = p.floor;
      // Springs give a minimum boost. Holding Jump extends the ascent.
      this.gust = Math.max(0, this.gust - dt);
      // Even a quick tap on the jump cue should clear the entire attack.
      if (this.level === 6 && p.grounded && mask & 8 && this.dragonCue() === 'jump') this.gust = 0.52;
      if (this.boss.lifting) mask = this.rideFan(mask);
      super.step(this.gust > 0.14 ? mask | 4 : mask);
      if (this.done || this.p !== p) return;
      if (p.floor?.belt && p.floor !== support) this.emit('belt', p);
      if (pad && !wasDashing && p.dash) {
        this.echo = { x: p.x, y: pad.y, dir: p.dir, link: pad.link, life: ECHO_SECONDS };
        this.emit('echo', this.echo);
      }
      if (this.stamp && !this.stamped && Math.abs(p.x - this.stamp.x) < 16 && Math.abs(p.y - 11 - this.stamp.y) < 19) {
        this.stamped = true;
        this.award(200, this.stamp, 'stamp');
      }
    }
    // Slow the incoming hazard during the cue. Restore its normal speed as
    // soon as Catio takes off so it clears the landing spot in time.
    attackPace() {
      return this.level === 6 && this.p.grounded && this.dragonCue() === 'jump' ? 0.4 : 1;
    }
    // Keep instructions in sync with the same distances and timers as the fight.
    dragonCue() {
      const { boss: b, p } = this;
      if (!b.hp) return 'deliver';
      if (b.vulnerable && (b.hp !== 2 || b.lifting || p.dash)) {
        const dx = b.x - p.x;
        if (Math.abs(dx) > 66) return dx > 0 ? 'closerRight' : 'closerLeft';
        if (p.y < b.y - 20) return 'landing';
        if (p.cool && !p.dash) return 'recharge';
        return dx > 0 ? 'dashRight' : 'dashLeft';
      }
      if (b.hp === 3) {
        if (!b.wave || b.wave.passed) return 'waitWave';
        return b.wave.x - p.x < 12 + WAVE_SPEED * 0.47 ? 'jump' : 'waitWave';
      }
      if (b.hp === 2) {
        if (b.lifting) return 'lift';
        const fan = this.devices.find((d) => d.kind === 'fan');
        return p.x > fan.x + fan.w ? 'fanLeft' : 'fanRight';
      }
      if (b.charging || this.echo) {
        if (!b.charging) return 'waitCharge';
        const impact = Math.max(0, b.delay) + (b.x - p.x - 24) / CHARGE_SPEED;
        return impact <= 0.42 ? 'jump' : 'waitCharge';
      }
      const plate = this.devices.find((d) => d.kind === 'plate');
      if (p.x < plate.x) return 'plateRight';
      if (p.x > plate.x + plate.w) return 'plateLeft';
      return 'decoy';
    }
    atArena() {
      const b = this.boss,
        p = this.p;
      if (this.level !== 6 || !b.hp) {
        if (p.grounded && p.x >= this.locker - 14) {
          this.done = true;
          this.score += 500 + 100 * this.lives;
          this.emit('won');
        }
        return;
      }
      b.age += dt;
      if (b.vulnerable > 0) {
        b.vulnerable = Math.max(0, b.vulnerable - dt);
        if (!b.vulnerable) b.lifting = false;
      }
      if (b.hp === 3) {
        // A ground wave must pass underneath the courier to open the shield.
        b.x = 267 + Math.sin(b.age * 2) * 12;
        const phase = b.age % 7.25;
        b.warning = phase < 1.65;
        if (phase >= 1.65 && phase - dt < 1.65) {
          b.wave = { x: b.x - 26 };
          this.emit('wave', b);
        }
        if (b.wave) {
          b.wave.x -= WAVE_SPEED * dt * this.attackPace();
          if (Math.abs(b.wave.x - p.x) < 12 && p.y > -17 && !p.invuln) return this.hurt();
          if (b.wave.x < p.x - 12 && !b.wave.passed) {
            b.wave.passed = true;
            b.vulnerable = STRIKE_SECONDS;
            this.emit('open', b);
          }
          if (b.wave.x < -12) b.wave = null;
        }
      } else if (b.hp === 2) {
        b.x = 228 + Math.cos(b.age * 1.6) * 3;
        b.y = -70 + Math.sin(b.age * 2.4) * 6;
      } else {
        if (!b.charging && !b.stunned && this.echo) {
          b.charging = true;
          b.lock = this.echo.x;
          b.delay = 1.25;
          this.emit('charge', b);
        }
        if (b.charging && (b.delay -= dt) <= 0) {
          if (b.delay > -dt) this.emit('rush', b);
          b.x = Math.max(b.lock, b.x - CHARGE_SPEED * dt * this.attackPace());
          if (b.x === b.lock) {
            b.charging = false;
            b.stunned = true;
            b.vulnerable = STRIKE_SECONDS;
            this.echo = null;
            this.emit('stun', b);
          }
        }
        if (b.stunned && !b.vulnerable) {
          b.stunned = false;
          b.x = 265;
        }
      }
      const close = Math.abs(p.x - b.x) < 24 && p.y >= b.y - 23 && p.y <= b.y + 17;
      if (!close) return;
      if (!b.vulnerable || !(p.dash || (p.vy >= 0 && p.y < b.y - 9))) {
        // Walking up to an exposed dragon stops at its side. A player with a
        // slower reaction should not run through it and reverse the dash cue.
        if (b.vulnerable && p.grounded) {
          p.x = b.x + (p.x < b.x ? -25 : 25);
          p.vx = 0;
        }
        if (!p.invuln && !b.vulnerable) this.hurt();
        return;
      }
      b.hp--;
      this.award(150, b, 'dragon');
      if (b.hp) {
        this.spawn();
        this.resetDevices();
      } else {
        p.invuln = 1;
        b.wave = null;
        b.active = false;
      }
      this.emit('phase', b);
    }
  }
  return { Delivery, course, levels, ECHO_SECONDS, STRIKE_SECONDS };
})(typeof module === 'undefined' ? { Run, STEP } : require('./run.js'));
if (typeof module !== 'undefined') module.exports = Campaign;
