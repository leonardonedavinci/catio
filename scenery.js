'use strict';

const StageArt = (() => {
  const { box, pixelLine: line, oval, sparkle } = Art;
  const ink = '#190f29',
    gold = '#ffdb62',
    cream = '#fff6bf',
    mint = '#76ffd1',
    rose = '#ff6591';
  const themes = [
    null,
    null,
    ['#331634', '#c34b45', '#ffb452', '#6c2c3f', '#431c36', '#e39044'],
    ['#1e1034', '#642369', '#dd5191', '#43194e', '#301539', '#ac4a97'],
    ['#112736', '#25786f', '#a8edac', '#215356', '#17363f', '#4eb7a2'],
    ['#321232', '#af2847', '#ff9352', '#791b3c', '#451437', '#f6595b'],
    ['#130c2b', '#562061', '#fa5776', '#431555', '#281038', '#95457e'],
  ];
  let backdrop;
  function paint(w, h, level) {
    const bg = Art.surface(w, h),
      layer = Art.surface(Math.max(w, 576), h);
    const [top, mid, light, far, near, trim] = themes[level];
    const rnd = seededRandom(431 + level);
    const grad = bg.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, top);
    grad.addColorStop(0.58, mid);
    grad.addColorStop(0.88, light);
    grad.addColorStop(1, far);
    box(bg, grad, 0, 0, w, h);
    for (let i = 0; i < (w * h) / 1320; i++) {
      const x = rnd() * w,
        y = rnd() * h * 0.65;
      if (i % 7 === 0) sparkle(bg, x, y, 1, trim);
      else box(bg, trim, x, y, 1, 1);
    }
    if (level === 6 || level === 5) {
      const x = Math.round(w * 0.73),
        y = Math.round(h * 0.37),
        r = Math.round(Math.min(w * 0.19, h * 0.22));
      oval(bg, '#ff997022', x, y, r + 7, r + 7);
      oval(bg, level === 6 ? '#ffc58f' : '#ff8754', x, y, r, r);
      for (let i = 0; i < 10; i++) box(bg, mid, x - r, y + (i * r) / 10, 2 * r, Math.floor(i / 3));
    }
    for (let x = 0; x < w; x += 16) {
      const y = Math.floor(h * (0.53 + rnd() * 0.26));
      box(bg, far, x, y, 16, h);
      box(bg, trim, x, y, 16, 1);
      for (let i = 2; i < 13; i += 4) box(bg, mid, x + i, y + 6, 2, 8);
    }
    for (let i = 0; i < layer.canvas.width; i += 96) {
      const x = i + 6,
        y = Math.round(h * (0.25 + rnd() * 0.19));
      if (level === 3) {
        box(layer, near, x, 0, 73, h);
        box(layer, far, x + 3, 0, 66, h);
        for (let k = 6; k < h; k += 28) {
          box(layer, near, x + 7, k, 58, 24);
          box(layer, trim, x + 9, k + 1, 54, 1);
          for (let u = 0; u < 9; u++) box(layer, far, x + 11 + 3 * u, k + 6, 2, 11);
          for (let u = 0; u < 3; u++) box(layer, rnd() < 0.2 ? '#f08c96' : trim, x + 45 + u * 6, k + 8, 3, 3);
        }
        for (let k = 0; k < 3; k++) box(layer, k === 1 ? trim : near, x + 78 + k * 4, 0, 2, h);
      } else if (level === 4) {
        box(layer, near, x + 9, y, 60, h);
        box(layer, far, x + 14, y, 50, h);
        box(layer, trim, x + 7, y, 64, 4);
        for (let k = 14; k < h; k += 60) {
          oval(layer, near, x + 38, y + k + 17, 22, 22);
          for (let j = 0; j < 5; j++) {
            const a = j * Math.PI * 0.4;
            line(layer, far, x + 35, y + k + 14, x + 34 + Math.sin(a) * 14, y + k + 14 + Math.cos(a) * 14, 7);
          }
          oval(layer, near, x + 38, y + k + 17, 5, 5);
        }
        for (let j = 0; j < 6; j++) box(layer, '#d6ffda42', x + 10 + rnd() * 52, y - 10 - rnd() * 31, 2, 8);
      } else if (level === 2 || level === 5) {
        box(layer, near, x, y, 7, h);
        box(layer, near, x - 6, y, 96, 7);
        box(layer, trim, x - 6, y, 96, 1);
        line(layer, far, x + 6, y + 41, x + 42, y + 6, 4);
        const load = y + 19 + rnd() * 33;
        box(layer, near, x + 59, y, 2, load - y);
        box(layer, near, x + 42, load, 36, 25);
        box(layer, far, x + 44, load + 2, 32, 21);
        if (level === 2) box(layer, trim, x + 56, load + 2, 6, 12);
        else for (let k = 0; k < 4; k++) line(layer, trim, x + 46 + k * 6, load + 15, x + 51 + k * 6, load + 8, 2);
      } else {
        const roof = Math.round(h * 0.36) + y / 2;
        box(layer, near, x + 7, roof, 69, h);
        box(layer, near, x + 22, roof - 26, 36, 32);
        box(layer, near, x + 40, roof - 55, 2, 40);
        box(layer, rose, x + 39, roof - 55, 4, 3);
        for (let k = 0; k < 5; k++) box(layer, trim, x + 13 + k * 12, roof + 4, 7, 2);
      }
    }
    return { sky: bg.canvas, layer: layer.canvas };
  }
  function background(c, w, h, t, offset, portrait, level) {
    if (!level || level === 1) return Art.skyline(c, w, h, t, offset, false, portrait);
    const key = [w, h, level].join('/');
    if (key !== backdrop?.key) backdrop = { key, ...paint(w, h, level) };
    c.drawImage(backdrop.sky, 0, 0);
    const tile = backdrop.layer;
    for (let x = -Math.round(Math.max(0, offset) * 0.39) % tile.width; x < w; x += tile.width) c.drawImage(tile, x, 0);
    for (let x = 0; x < w; x += 72) {
      const y = Math.floor((t * 15 + x * 31) % h);
      box(c, '#ffdfa468', x + 24, h - y, 1, 3);
    }
  }
  function platform(c, r, h, t, level) {
    const { x, y, w, kind } = r;
    if (kind === 'bridge') {
      for (let j = 0; j < w; j += 12) {
        if (r.off) box(c, '#ffb8ed99', x + j, y, 4, 1);
        else {
          box(c, ink, x + j, y, 12, 8);
          box(c, mint, x + j, y, 11, 3);
          box(c, '#349486', x + j + 2, y + 4, 7, 2);
        }
      }
      return;
    }
    if (kind === 'shelf' || kind === 'lift' || kind === 'shuttle' || kind === 'walkway') {
      const tint = kind === 'walkway' ? rose : kind === 'shelf' ? gold : mint;
      if (r.vertical) {
        for (const edge of [x + 7, x + w - 9]) {
          box(c, ink, edge, -80, 3, 122);
          box(c, '#956389', edge + 1, -80, 1, 122);
        }
      }
      if (kind === 'shuttle') box(c, ink, r.home - 25, y + 7, w + 50, 2);
      box(c, ink, x, y, w, 14);
      box(c, '#56315a', x + 3, y + 2, w - 6, 9);
      box(c, tint, x + 1, y, w - 2, 4);
      box(c, cream, x + 1, y, w - 2, 1);
      for (let j = 7; j < w - 6; j += 13) line(c, tint, x + j, y + 9, x + j + 3, y + 6, 2);
    } else Art.roof(c, x, y, w, h, level ? [0, 0, 0, 1, 2, 0, 1][level] : r.zone % 3);
    if (r.belt) {
      box(c, ink, x + 1, y + 1, w - 2, 15);
      const dir = Math.sign(r.belt);
      for (let j = 10 + (Math.floor(t * Math.abs(r.belt)) % 16); j < w - 6; j += 16) {
        const ax = x + (dir === 1 ? j : w - j);
        line(c, gold, ax - 4 * dir, y + 3, ax, y + 7, 2);
        line(c, gold, ax, y + 7, ax - 4 * dir, y + 11, 2);
      }
    }
  }
  function device(c, d, t) {
    if (d.hidden) return;
    const { x, y, w, kind, on } = d;
    const mid = x + w / 2;
    box(c, ink, x - 2, y - 4, w + 4, 12);
    if (kind === 'plate') {
      box(c, on ? mint : gold, x, y - 3, w, 7);
      box(c, cream, x, y - 3, w, 1);
      for (let k = -1; k <= 1; k++) {
        const ax = mid + k * 12;
        line(c, ink, ax - 2, y - 2, ax, y, 2);
        line(c, ink, ax, y, ax - 2, y + 2, 2);
      }
    } else if (kind === 'spring') {
      for (let k = 0; k < w - 3; k += 7) {
        const tint = k % 2 ? rose : cream;
        box(c, tint, x + k, y - 3, 7, 9);
        box(c, tint, x + k + 1, y + 6, 5, 2);
      }
      for (let j = 0; j < 2; j++) {
        const py = y - 13 + Math.round(2 * Math.sin(t * 6)) - j * 6;
        line(c, cream, mid - 5, py + 4, mid, py, 2);
        line(c, cream, mid, py, mid + 5, py + 4, 2);
      }
    } else {
      const fill = on ? 1 : d.phase === undefined ? 0 : (d.phase - 1.65) / 1.15;
      for (let i = 0; i < 10; i++) {
        const u = x + (w * i) / 10;
        box(c, i < fill * 10 ? (on ? mint : gold) : '#70466e', u, y - 2, w / 10 - 2, 5);
      }
      if (!on) return;
      for (let j = 0; j < 5; j++) {
        const py = y - 6 - ((t * 76 + j * 21) % 105);
        c.globalAlpha = 1 - (y - py) / 120;
        for (const k of [-1, 1]) {
          line(c, mint, mid + k * 6, py, mid, py - 5, 2);
          box(c, mint, mid + k * (19 + (j % 3)), py - 4, 1, 10);
        }
      }
      c.globalAlpha = 1;
    }
  }
  function letter(c, x, y) {
    box(c, ink, x - 12, y - 9, 25, 18);
    box(c, gold, x - 10, y - 7, 21, 14);
    box(c, cream, x - 10, y - 7, 21, 2);
    for (const i of [-1, 1]) line(c, '#bd3b48', x - 1, y + 1, x + i * 9, y - 6, 2);
    box(c, rose, x - 2, y, 5, 4);
  }
  function finish(c, run, t) {
    const x = run.locker;
    box(c, ink, x - 18, -50, 37, 51);
    box(c, '#6d3656', x - 15, -47, 31, 47);
    box(c, '#39204a', x - 12, -43, 25, 39);
    box(c, mint, x - 13, -46, 27, 3);
    box(c, ink, x - 10, -13, 21, 5);
    letter(c, x, -29);
    const y = -58 + Math.sin(t * 5) * 2;
    for (const i of [-1, 1]) line(c, mint, x - 1, y, x + i * 5 - 1, y - 5, 3);
  }
  function props(c, run, t, offset, w) {
    for (const part of run.devices) if (part.x < offset + w && part.x + part.w >= offset) device(c, part, t);
    const e = run.echo;
    if (e) {
      c.save();
      c.globalAlpha = 0.75;
      Art.drawCat(c, e.x, e.y, 0.39, 0, 'echo', e.dir);
      c.restore();
      box(c, ink, e.x - 13, e.y - 36, 27, 5);
      box(c, gold, e.x - 12, e.y - 35, (25 * e.life) / Campaign.ECHO_SECONDS, 3);
    }
    const s = run.stamp;
    if (s && !run.stamped) {
      letter(c, s.x, s.y + Math.sin(4 * t) * 2);
      sparkle(c, s.x - 13, s.y - 9, 2, cream);
      sparkle(c, s.x + 14, s.y + 8, 2, gold);
    }
    if (run.level !== 6 || !run.boss.hp) finish(c, run, t);
  }
  function battle(c, b, t) {
    if (b.wave) {
      const x = b.wave.x;
      for (let k = 0; k < 4; k++) {
        const h = 16 - k * 3;
        box(c, ink, x - 7 + k * 4, -h, 6, h);
        box(c, k < 2 ? rose : gold, x - 6 + k * 4, -h + 2, 4, h - 3);
      }
    }
    if (b.hp === 3 && b.warning) {
      for (let i = 0; i < 3; i++) box(c, gold, b.x - 36 - i * 6, -8, 3, 6);
    }
    if (b.charging && b.delay > 0) {
      for (let x = b.lock; x < b.x - 24; x += 10) box(c, rose, x, -9, 6, 2);
    }
    if (b.vulnerable > 0) {
      box(c, ink, b.x - 21, b.y - 54, 42, 5);
      box(c, mint, b.x - 20, b.y - 53, 40 * b.vulnerable / Campaign.STRIKE_SECONDS, 3);
      for (let j = 0; j < 3; j++) sparkle(c, b.x + Math.cos(t * 6 + j * 2) * 22, b.y - 35 + j * 6, 2, mint);
    } else {
      for (let i = 0; i < 16; i++) {
        const a = i * 0.39 + t;
        box(c, i % 2 ? cream : rose, b.x + Math.cos(a) * 31, b.y - 14 + Math.sin(a) * 27, 3, 3);
      }
    }
  }
  function weekend(canvas, specialScarf) {
    const c = canvas.getContext('2d');
    const w = canvas.width,
      h = canvas.height;
    c.imageSmoothingEnabled = false;
    Art.skyline(c, w, h, 0, 0, false, false);
    Art.roof(c, 0, h - 17, w, 17);
    oval(c, ink, 97, h - 19, 38, 6);
    oval(c, rose, 97, h - 21, 36, 5);
    // A curled-up courier on the roof, with the same visor and striped tail.
    const orange = '#ff922e',
      berry = specialScarf ? mint : rose;
    oval(c, ink, 86, 56, 23, 12);
    oval(c, orange, 86, 55, 20, 10);
    for (let i = 0; i < 3; i++) box(c, '#e34d3d', 75 + i * 6, 46, 3, 5);
    oval(c, ink, 101, 55, 17, 12);
    oval(c, berry, 100, 54, 15, 11);
    for (const dir of [-1, 1]) {
      const x = 109 + dir * 15;
      for (let i = 0; i < 12; i++) {
        box(c, ink, x - Math.round(i / 2), 29 + i, 3 + i, 3);
        if (i > 3) box(c, gold, x - Math.round(i / 2) + 2, 29 + i, i - 1, 2);
      }
    }
    oval(c, ink, 110, 48, 23, 16);
    oval(c, orange, 110, 48, 20, 13);
    box(c, gold, 102, 36, 16, 3);
    oval(c, ink, 111, 51, 18, 10);
    for (const x of [100, 115]) {
      box(c, mint, x, 51, 7, 2);
      box(c, mint, x + 1, 52, 5, 2);
      oval(c, ink, x + 1, 64, 7, 4);
      oval(c, gold, x + 1, 63, 5, 3);
    }
    box(c, rose, 109, 55, 4, 2);
    for (const r of [6, 4]) {
      for (let j = 0; j < 20; j++)
        oval(
          c,
          r === 6 ? ink : j % 8 < 3 ? gold : orange,
          68 + j,
          57 + Math.round(7 * Math.sin((j / 12) * 1.65)),
          r,
          r
        );
    }
    for (let i = 0; i < 3; i++) {
      const x = 132 + i * 11,
        y = 31 - i * 9;
      box(c, ink, x, y, 6, 2);
      line(c, ink, x + 5, y, x, y + 6, 2);
      box(c, ink, x, y + 6, 7, 2);
    }
  }
  function preview(canvas, level) {
    const c = canvas.getContext('2d');
    const { width: w, height: h } = canvas;
    background(c, w, h, 0, 0, false, level);
    c.save();
    c.translate(0, h - 9);
    if (level === 6) {
      Art.roof(c, -2, 0, w + 4, 12, 1);
      c.translate(w / 2 - 9, 0);
      c.scale(0.65, 0.65);
      Art.dragon(c, 0, 0, 0.3, 1, 3);
    } else {
      Art.roof(c, -1, 0, w / 2 - 17, 10, level % 3);
      Art.roof(c, w / 2 + 19, 0, w / 2, 10, level % 3);
      c.translate(Math.round(w / 2 - 62), 0);
      if (level === 1) Art.drawCat(c, 58, -4, 0.42, 2, 'jump');
      if (level === 2 || level === 5) platform(c, { x: 34, y: -3, w: 59, belt: 58 }, 15, 0, level);
      if (level === 3) platform(c, { x: 38, y: 0, w: 46, kind: 'bridge' }, 12, 0, level);
      if (level === 4) device(c, { x: 40, y: 2, w: 45, kind: 'fan', on: true }, 0.1);
      if (level === 3 || level === 5) letter(c, 64, -17);
      if (level === 2 || level === 4) Art.bug(c, 100, -1, 0);
    }
    c.restore();
  }
  return { background, platform, props, battle, weekend, preview };
})();
