/* All sprites are drawn here on an integer pixel grid. */
const Art = (() => {
  const ink = '#200f2d';
  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    return c;
  }
  function box(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function pixelLine(c, color, x, y, x1, y1, width = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x), Math.abs(y1 - y))));
    for (let i = 0; i <= n; i++) {
      box(c, color, x + ((x1 - x) * i) / n, y + ((y1 - y) * i) / n, width, width);
    }
  }
  function poly(c, color, points) {
    const ys = points.filter((_, i) => i % 2);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const row = [];
      for (let i = 0; i < points.length; i += 2) {
        const j = (i + 2) % points.length;
        const a = points[i + 1],
          b = points[j + 1];
        if ((a <= y && b > y) || (b <= y && a > y)) {
          row.push(Math.round(points[i] + ((points[j] - points[i]) * (y - a)) / (b - a)));
        }
      }
      row.sort((a, b) => a - b);
      for (let i = 0; i < row.length; i += 2) box(c, color, row[i], y, row[i + 1] - row[i], 1);
    }
  }
  function oval(c, color, x, y, rx, ry) {
    for (let i = -ry; i <= ry; i++) {
      const r = Math.round(rx * Math.sqrt(1 - (i * i) / (ry + 0.24) ** 2));
      box(c, color, x - r, y + i, r * 2 + 1, 1);
    }
  }
  function sparkle(c, x, y, size, color) {
    box(c, color, x - size, y, 2 * size + 1, 1);
    box(c, color, x, y - size, 1, 2 * size + 1);
    if (size >= 3) box(c, color, x - 1, y - 1, 3, 3);
  }
  const glyphs = {
    C: ['0111110', '1111111', '1100011', '1100000', '1100000', '1100000', '1100011', '1111111', '0111110'],
    A: ['0011100', '0111110', '1110111', '1100011', '1100011', '1111111', '1111111', '1100011', '1100011'],
    T: ['1111111', '1111111', '0011100', '0011100', '0011100', '0011100', '0011100', '0011100', '0011100'],
    I: ['11111', '11111', '01110', '01110', '01110', '01110', '01110', '11111', '11111'],
    O: ['0111110', '1111111', '1100011', '1100011', '1100011', '1100011', '1100011', '1111111', '0111110'],
  };
  function wordmark() {
    const c = surface(245, 86);
    const cells = [];
    const cellWidth = 6;
    let x = 14;
    for (const letter of 'CATIO') {
      const lines = glyphs[letter];
      lines.forEach((row, i) => {
        [...row].forEach((value, j) => {
          if (value === '1') cells.push([x + j * cellWidth, 11 + i * 5, lines[i - 1]?.[j] !== '1', row[j - 1] !== '1']);
        });
      });
      x += lines[0].length * cellWidth + 5;
    }
    const layer = (edge, dy, color) => {
      for (const [px, py] of cells) box(c, color, px - edge, py + dy - edge, cellWidth + edge * 2, 5 + edge * 2);
    };
    layer(5, 6, '#1c102c');
    layer(5, 2, '#1c102c');
    layer(4, 0, '#1c102c');
    layer(3, 5, '#80224d');
    layer(3, 3, '#b32c50');
    layer(2, 2, '#491839');
    for (const [px, py, top, left] of cells) {
      const color = [
        '#fff5b2',
        '#ffe989',
        '#ffdf69',
        '#ffcf4b',
        '#ffb438',
        '#ff9d29',
        '#ff8928',
        '#ff722c',
        '#ff5936',
      ][(py - 11) / 5];
      box(c, color, px, py, cellWidth, 5);
      if (top) box(c, '#fffbd9', px, py, cellWidth, 2);
      if (left) box(c, '#fff196', px, py, 1, 5);
    }
    const small = {
      D: '11110/10001/10001/10001/10001/10001/11110',
      E: '11111/10000/10000/11110/10000/10000/11111',
      P: '11110/10001/10001/11110/10000/10000/10000',
      L: '10000/10000/10000/10000/10000/10000/11111',
      O: '01110/10001/10001/10001/10001/10001/01110',
      Y: '10001/10001/01010/00100/00100/00100/00100',
      R: '11110/10001/10001/11110/10100/10010/10001',
      U: '10001/10001/10001/10001/10001/10001/01110',
      S: '01111/10000/10000/01110/00001/00001/11110',
      H: '10001/10001/10001/11111/10001/10001/10001',
    };
    const subtitle = [];
    x = 50;
    for (const letter of 'DEPLOY RUSH') {
      if (letter === ' ') {
        x += 7;
        continue;
      }
      small[letter].split('/').forEach((row, i) =>
        [...row].forEach((s, j) => {
          if (s === '1') subtitle.push([x + j * 2 + Math.floor((7 - i) * 0.6), 59 + i * 2]);
        })
      );
      x += 14;
    }
    for (const [x, y] of subtitle) box(c, ink, x - 3, y - 3, 9, 10);
    for (const [x, y] of subtitle) box(c, '#a6275c', x, y + 2, 3, 3);
    for (const [x, y] of subtitle) box(c, y < 65 ? '#ffe9e6' : '#ff9bba', x, y, 3, 2);
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const w = 17 - 4 * i;
        const x = dir < 0 ? 43 - w : 204;
        box(c, ink, x - 2, 57 + i * 6, w + 4, 7);
        box(c, i === 0 ? '#ffeb89' : i === 1 ? '#ff9c4b' : '#fb5273', x, 59 + i * 6, w, 3);
      }
    }
    sparkle(c, 38, 10, 5, '#fffce2');
    sparkle(c, 212, 51, 4, '#fffce2');
    return c.canvas;
  }
  const logo = wordmark();
  function drawLogo(c, x, y, w) {
    const h = Math.round((w * logo.height) / logo.width);
    c.drawImage(logo, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), h);
  }

  // Catio is a courier cat. His visor, swinging plug tail and long scarf
  // are separate layers so the same sprite can idle, jump, sprint and brake.
  const sprites = new Map();
  let specialScarf = false;
  function setScarf(enabled) {
    if (enabled !== specialScarf) sprites.clear();
    specialScarf = enabled;
  }
  function cat(frame, pose, blink) {
    const key = [frame, pose, blink].join(':');
    if (sprites.has(key)) return sprites.get(key);
    const c = surface(112, 82);
    c.translate(73, 55);
    const p = (color, ...points) => poly(c, color, points);
    const b = (color, ...args) => box(c, color, ...args);
    const o = (color, ...args) => oval(c, color, ...args);
    const gold = '#ffb530',
      bright = '#fff199',
      orange = '#ff7827',
      red = '#d53a38',
      shade = '#8d2846';
    const berry = specialScarf ? '#54f4bd' : '#f23967',
      dark = '#501834',
      mid = specialScarf ? '#20968a' : '#aa2049';
    const lift = [0, -2, -3, -1, 1, 3, 2, 1][frame];
    const leap = pose === 'jump' || pose === 'dash';
    const stride = pose === 'run' ? [0, 4, 7, 5, 0, -4, -7, -4][frame] : 0;
    const delta = leap ? 0 : lift;
    // Curved striped tail with a three-pin connector.
    const tip = -2 + lift;
    for (const [color, r] of [
      [ink, 5],
      [red, 3],
      [orange, 2],
    ]) {
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        o(color, Math.round(-13 - 35 * t), Math.round(6 + 9 * Math.sin(t * 3.14) + t * (tip - 6)), r, r);
      }
    }
    b(ink, -54, tip - 6, 13, 9);
    b(ink, -52, tip - 11, 3, 7);
    b(ink, -46, tip - 11, 3, 7);
    b('#ffdc71', -51, tip - 10, 1, 4);
    b('#ffdc71', -45, tip - 10, 1, 4);
    b('#683157', -52, tip - 4, 9, 5);
    b('#b26572', -51, tip - 4, 6, 1);
    b(shade, -38, 7 + Math.round(lift / 2), 3, 6);
    b(shade, -31, 10 + Math.round(lift / 2), 3, 6);
    // Scarf, split into two free ends.
    const wind = pose === 'dash' ? -4 : lift;
    p(
      ink,
      -9,
      -9,
      -26,
      -9,
      -39,
      -18 + wind,
      -57,
      -16 + wind,
      -68,
      -23 + wind,
      -66,
      -12 + wind,
      -59,
      -6 + wind,
      -41,
      -5 + wind,
      -28,
      3,
      -12,
      6
    );
    p(
      berry,
      -12,
      -6,
      -26,
      -6,
      -39,
      -15 + wind,
      -56,
      -13 + wind,
      -65,
      -18 + wind,
      -62,
      -11 + wind,
      -57,
      -9 + wind,
      -40,
      -8 + wind,
      -28,
      0,
      -12,
      2
    );
    const trim = specialScarf ? '#eaffaa' : '#ff9386';
    p(trim, -31, -7, -40, -14 + wind, -58, -13 + wind, -62, -16 + wind, -57, -10 + wind, -40, -11 + wind);
    if (specialScarf) {
      for (const x of [-55, -47, -39]) pixelLine(c, gold, x, -14 + wind, x - 3, -9 + wind, 2);
    }
    p(ink, -19, -5, -36, -5, -44, 0 - wind, -57, -1 - wind, -53, 7 - wind, -42, 8 - wind, -34, 3, -18, 4);
    const fold = specialScarf ? mid : '#bb2354';
    p(fold, -20, -3, -35, -3, -43, 2 - wind, -53, 2 - wind, -51, 5 - wind, -43, 6 - wind, -34, 1, -19, 2);

    function foot(x, y, forward) {
      c.save();
      c.translate(x, y);
      if (!forward) c.scale(-1, 1);
      p(ink, -6, -7, 4, -6, 8, 0, 9, 8, 3, 11, -7, 10, -10, 5, -10, -1);
      p(shade, -4, -4, 2, -4, 5, 1, 5, 6, 1, 8, -6, 7, -8, 3, -7, 0);
      b(orange, -6, -4, 8, 8);
      b(gold, -5, -4, 7, 3);
      b('#ffde93', 1, -2, 5, 6);
      b(bright, 2, -2, 4, 3);
      b(dark, 3, 2, 1, 2);
      c.restore();
    }
    foot(leap ? -21 : -7 + stride, leap ? 6 : 11 - Math.max(0, stride), false);
    // Jacket with a tiny terminal prompt.
    o(ink, -2, 1, 15, 14);
    o(shade, -2, 2, 12, 10);
    o(orange, 1, 1, 10, 9);
    o('#ffda78', 4, 1, 8, 8);
    b(dark, -12, 6, 21, 4);
    b('#772744', -8, 6, 8, 2);
    b(ink, 0, 5, 6, 6);
    b('#9dffd8', 1, 6, 4, 3);
    foot(leap ? 13 : 7 - stride, leap ? 9 : 11 + Math.min(0, stride), true);
    // Far paw reaches forward.
    o(ink, 21, -4 + delta, 9, 9);
    o(red, 21, -4 + delta, 6, 6);
    o('#ffc659', 22, -5 + delta, 6, 5);
    b('#fff1aa', 22, -9 + delta, 5, 5);
    b('#a6333e', 24, -4 + delta, 4, 1);
    // Neck wrap and scarf knot.
    o(ink, -4, -6, 21, 8);
    o(mid, -3, -6, 18, 6);
    p(berry, -20, -9, 12, -10, 12, -5, -6, -2, -17, -3);
    b('#ff7978', -16, -5, 9, 2);
    o(ink, -18, -5, 6, 6);
    o(berry, -18, -6, 4, 4);
    b('#ffad85', -20, -9, 4, 2);
    // Near paw.
    o(ink, -16, 3, 8, 8);
    o(red, -16, 3, 6, 6);
    o(gold, -17, 1, 5, 4);
    b(orange, -20, 1, 7, 4);
    b(bright, -20, -2, 6, 2);
    b(shade, -15, 2, 1, 3);
    // A broad, four-colour helmet and pointed ears.
    c.save();
    c.translate(0, pose === 'run' ? (Math.abs(stride) > 4 ? -1 : 0) : 0);
    p(
      ink,
      -23,
      -10,
      -27,
      -21,
      -25,
      -33,
      -24,
      -48,
      -20,
      -49,
      -8,
      -41,
      6,
      -41,
      17,
      -49,
      21,
      -48,
      23,
      -34,
      27,
      -28,
      27,
      -14,
      22,
      -9,
      12,
      -6,
      -12,
      -6
    );
    p(
      shade,
      -21,
      -12,
      -24,
      -22,
      -22,
      -44,
      -10,
      -37,
      9,
      -38,
      18,
      -45,
      21,
      -33,
      24,
      -28,
      24,
      -15,
      19,
      -11,
      11,
      -9,
      -11,
      -9
    );
    p(orange, -20, -14, -22, -24, -21, -45, -9, -38, 8, -38, 18, -45, 20, -32, 24, -28, 24, -16, 17, -12, -10, -11);
    p(gold, -20, -30, -21, -45, -9, -38, 7, -38, 18, -45, 20, -32, 23, -28, 21, -18, -4, -16, -15, -24);
    p(
      bright,
      -20,
      -45,
      -8,
      -38,
      8,
      -38,
      18,
      -45,
      20,
      -32,
      22,
      -29,
      18,
      -30,
      16,
      -40,
      10,
      -35,
      -9,
      -35,
      -19,
      -41,
      -19,
      -31
    );
    p(shade, -19, -41, -12, -35, -19, -31);
    p('#ff6e61', -18, -38, -14, -35, -18, -33);
    p(shade, 11, -35, 16, -40, 18, -32);
    p('#ff7c68', 14, -35, 16, -38, 17, -34);
    b(orange, -7, -37, 3, 5);
    b(orange, -2, -37, 3, 4);
    b(orange, 3, -37, 3, 5);
    b('#fff6b8', 9, -34, 7, 2);
    b('#fff6b8', 16, -32, 3, 2);
    // Stripe markings on the cheek.
    b(shade, -23, -26, 6, 3);
    b(red, -22, -26, 6, 2);
    b(shade, -22, -20, 5, 3);
    b(red, -22, -20, 5, 1);
    b('#ffdb84', -15, -14, 5, 2);
    // Smoked glass visor, eyes and muzzle.
    p(ink, -15, -25, -10, -31, 18, -31, 24, -27, 25, -17, 20, -12, 12, -10, -7, -10, -15, -16);
    p('#432048', -12, -24, -9, -28, 17, -28, 22, -25, 22, -18, 18, -15, 11, -13, -6, -13, -12, -18);
    p('#25112f', -12, -20, -4, -27, 13, -27, 21, -23, 21, -17, 16, -14, -7, -14);
    b('#9e5277', -9, -28, 11, 1);
    b('#6c365e', -11, -26, 6, 2);
    b('#552458', 11, -27, 7, 1);
    const eyes = pose === 'dash' ? 'dash' : blink ? 'blink' : 'open';
    for (const x of [-6, 13]) {
      if (eyes === 'open') {
        b('#36d6a9', x, -23, 5, 7);
        b('#beffcc', x + 1, -25, 3, 10);
        b('#fbffcf', x, -24, 5, 6);
        b('#ffffff', x + 1, -24, 3, 3);
      } else if (eyes === 'dash') {
        pixelLine(c, '#e1ffbf', x, -24, x + 4, -20, 2);
        pixelLine(c, '#e1ffbf', x, -16, x + 4, -20, 2);
      } else b('#bfffd1', x, -20, 5, 2);
      b('#fa5470', x - 3, -17, 2, 2);
      b('#fa5470', x - 1, -17, 1, 1);
    }
    b('#ffdb8d', 5, -20, 3, 2);
    b('#ffa486', 4, -17, 2, 2);
    b('#ffa486', 7, -17, 2, 2);
    b('#ffa486', 2, -18, 2, 1);
    b('#ffa486', 9, -18, 2, 1);
    c.restore();
    if (pose === 'echo') {
      c.resetTransform();
      c.globalCompositeOperation = 'source-atop';
      box(c, '#ffbe3d7d', 0, 0, 112, 82);
      for (let y = 0; y < 82; y += 6) box(c, '#fff0a752', 0, y, 112, 2);
    }
    sprites.set(key, c.canvas);
    return c.canvas;
  }
  function drawCat(c, x, feet, scale, frame = 0, pose = 'idle', dir = 1, blink = false) {
    c.save();
    c.translate(Math.round(x), Math.round(feet));
    c.scale(dir, 1);
    const img = cat(frame, pose, blink);
    c.drawImage(
      img,
      -Math.round(73 * scale),
      -Math.round(76 * scale),
      Math.round(112 * scale),
      Math.round(82 * scale)
    );
    c.restore();
  }
  // The sunset and the three repeating city layers are rebuilt only on resize.
  const scenery = {};
  function city(w, h, depth) {
    const c = surface(w, h),
      rnd = seededRandom(9427 + depth);
    const [base, side, trim, light] = [
      ['#b84269', '#d45368', '#ed6670', '#ffa070'],
      ['#69295f', '#8a3569', '#af3d6c', '#ff8467'],
      ['#331c49', '#4a2156', '#762960', '#f64a80'],
    ][depth];
    const scale = 1 + depth * 0.45;
    for (let x = 0; x < w; ) {
      const width = Math.floor((10 + rnd() * 18) * scale);
      const top = Math.round(h * (0.5 + depth * 0.088 + rnd() * 0.23));
      const b = (...args) => box(c, ...args);
      const shadow = Math.floor(width * 0.24);
      b(base, x, top, width, h - top);
      b(side, x, top, shadow, h - top);
      b(trim, x, top, width, 1);
      const apex = top - 3 - Math.floor(rnd() * 8);
      b(side, x + 2, apex, width - 7, top - apex);
      b(base, x + 5, apex, width - 10, top - apex);
      if (rnd() < 0.7) {
        const a = x + Math.floor(width * 0.42),
          len = 6 + Math.floor(rnd() * 17);
        b(base, a, apex - len, 1, len);
        b(base, a - 1, apex - len / 2, 3, Math.ceil(len / 2));
        b('#ffad91', a - 1, apex - len, 3, 2);
        b('#fff5b4', a, apex - len, 1, 1);
        b(base, a + 4, apex - 5, 1, 5);
      }
      const cols = 2 + Math.floor(rnd() * 3);
      for (let y = top + 4; y < h; y += depth + 4) {
        if (rnd() < 0.3) continue;
        for (let i = 2; i < width - cols; i += cols + 2) {
          const k = rnd();
          if (k < 0.34) continue;
          b(k > 0.91 ? '#ffbf74' : k > 0.78 ? light : trim, x + i, y, cols, depth === 2 ? 2 : 1);
        }
      }
      if (depth === 2 && rnd() < 0.5) {
        const a = x + width - 9,
          tint = rnd() < 0.45 ? '#44e8c1' : '#ff699a';
        b(ink, a - 2, top + 6, 10, 26);
        b(tint, a - 1, top + 7, 8, 24);
        b(side, a, top + 8, 6, 22);
        for (let k = 0; k < 4; k++) {
          b(tint, a + 1, top + 10 + k * 5, 4, 1);
          b(tint, a + (k % 2 ? 1 : 4), top + 11 + k * 5, 1, 2);
        }
      }
      x += width + Math.floor(rnd() * 4);
    }
    return c.canvas;
  }
  function background(w, h, menu, portrait) {
    const c = surface(w, h);
    const rnd = seededRandom(92);
    const grad = c.createLinearGradient(0, 0, 0, h * 0.82);
    [
      [0, '#271339'],
      [0.17, '#5d225c'],
      [0.32, '#ab3565'],
      [0.49, '#f45768'],
      [0.7, '#ff934b'],
      [0.91, '#ffd56d'],
      [1, '#fff291'],
    ].forEach(([stop, color]) => grad.addColorStop(stop, color));
    box(c, grad, 0, 0, w, h);
    for (let k = 0; k < (w * h) / 1150; k++) {
      const x = rnd() * w,
        y = rnd() * h * 0.46;
      if (rnd() > 0.88) sparkle(c, x, y, 1, '#ffddaf');
      else box(c, rnd() > 0.5 ? '#ffb79b' : '#cb6c8c', x, y, 1, 1);
    }
    const sx = Math.round(w * (menu ? (portrait ? 0.55 : 0.746) : 0.75));
    const sy = Math.round(h * (menu ? (portrait ? 0.485 : 0.424) : 0.39));
    const r = Math.round(Math.min(w * (portrait ? 0.31 : 0.2), h * (portrait ? 0.203 : 0.302)));
    for (let i = 2; i > 0; i--) {
      oval(c, '#ffb03b24', sx, sy, r + i * 8, r + i * 8);
    }
    for (let i = -r; i <= r; i++) {
      const edge = Math.round(Math.sqrt(r * r - i * i));
      const p = i / r;
      if (p > 0.04 && i % Math.max(4, Math.round(r * 0.09)) < Math.floor(p * 4 + 1)) continue;
      box(
        c,
        p < -0.6 ? '#fffbd0' : p < -0.26 ? '#fff5a0' : p < 0.04 ? '#ffef87' : p < 0.33 ? '#ffdc62' : '#ffb34e',
        sx - edge,
        sy + i,
        edge * 2 + 1,
        1
      );
    }
    for (let k = 0; k < 30; k++) {
      const x = Math.floor(rnd() * 1.14 * w - w * 0.1),
        y = Math.floor(h * (0.18 + rnd() * 0.46));
      if (Math.abs(x - sx) < r * 0.83 && y < sy + r * 0.4) continue;
      const len = Math.floor(12 + rnd() * 77);
      const color = y < h * 0.38 ? '#bc416c' : y < h * 0.52 ? '#ef556a' : '#ff8760';
      c.globalAlpha = 0.4 + rnd() * 0.4;
      for (let n = 0; n < 6; n++) {
        const u = x + len * rnd() * 0.75,
          v = y - rnd() * 8;
        box(c, color, u, v, len * (0.11 + rnd() * 0.27), y - v + 1);
      }
      box(c, color, x, y, len, 2);
      box(c, '#ffad68', x + len * 0.28, y + 2, len * 0.8, 1);
      box(c, '#ffca73', x + len * 0.49, y + 4, len * 0.42, 1);
    }
    c.globalAlpha = 1;
    scenery.sky = c.canvas;
    scenery.layers = [0, 1, 2].map((d) => city(Math.max(550, w), h, d));
    scenery.stars = Array.from({ length: Math.ceil(w / 29) }, () => [rnd() * w, rnd() * h * 0.43, rnd() * 7]);
  }
  function skyline(c, w, h, t, cam, menu, portrait) {
    const key = [w, h, menu, portrait].join('/');
    if (key !== scenery.key) {
      background(w, h, menu, portrait);
      scenery.key = key;
    }
    c.drawImage(scenery.sky, 0, 0);
    for (const [x, y, k] of scenery.stars) {
      const v = Math.sin(k + t * 2);
      if (v > 0.25) sparkle(c, x, y, v > 0.91 ? 2 : 1, '#ffebc5');
    }
    scenery.layers.forEach((layer, i) => {
      const offset = Math.round((cam * [0.07, 0.17, 0.33][i]) % layer.width);
      for (let x = -offset; x < w; x += layer.width) c.drawImage(layer, x, 0);
    });
  }
  function roof(c, x, y, w, h, tint = 0) {
    const [highlight, edge, trim] = [
      ['#ffda80', '#ff7552', '#ce345d'],
      ['#fff0af', '#ff8bd6', '#be409a'],
      ['#c5ffb4', '#5ce8bf', '#189484'],
    ][tint];
    const b = (...args) => box(c, ...args);
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    b('#170e27', x, y, w, h);
    b('#301740', x + 3, y + 10, w - 6, h);
    b('#221434', x + 6, y + 14, w - 12, h);
    for (let i = 7; i < w - 8; i += 23) {
      b('#180f29', x + i, y + 14, 2, h);
      b('#412046', x + i + 1, y + 15, 1, 7);
      if (i + 20 < w) {
        b('#170c25', x + i + 4, y + 16, 15, 7);
        b('#482044', x + i + 5, y + 17, 12, 1);
        if ((i - 7) % 69 === 0) {
          b(edge, x + i + 6, y + 19, 2, 1);
          b(trim, x + i + 10, y + 19, 2, 1);
        }
      }
    }
    b(trim, x + 1, y + 1, w - 2, 5);
    b(edge, x + 1, y, w - 2, 3);
    b(highlight, x + 1, y, w - 2, 1);
    b('#6f2b51', x + 2, y + 7, w - 4, 2);
    b(edge, x + 4, y + 7, 8, 1);
    b(edge, x + w - 12, y + 7, 8, 1);
    for (let i = 17; i < w; i += 18) b(ink, x + i, y + 1, 1, 3);
    for (let i = 9; i < w - 8; i += 14) b('#985178', x + i, y + 11, 2, 1);
  }
  function bit(c, x, y, s = 1) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(s, s);
    poly(c, '#8e2846', [0, -7, 6, 0, 0, 8, -6, 0]);
    poly(c, '#ffa228', [0, -6, 5, 0, 0, 6, -5, 0]);
    poly(c, '#ffef57', [0, -6, 5, 0, 0, 0, 0, 6, -5, 0]);
    pixelLine(c, '#fffdd1', -3, 0, 0, -4, 2);
    box(c, '#ffcf32', 0, -2, 2, 4);
    box(c, '#fff2ad', 0, 4, 1, 1);
    c.restore();
  }
  function menu(c, w, h, t, portrait) {
    skyline(c, w, h, t, 0, true, portrait);
    const edge = Math.floor(h * (portrait ? 0.78 : 0.819));
    for (let i = 0; i < w; i++) {
      const sag = 1 - Math.pow((i / w - 0.5) * 2, 2);
      box(c, ink, i, edge - h * (0.125 - 0.22 * sag), 1, 2);
      box(c, ink, i, edge - h * (0.105 - 0.23 * sag), 1, 1);
    }
    roof(c, -5, edge, w + 10, h);
    const x = Math.round(w * (portrait ? 0.573 : 0.753)),
      feet = h * (portrait ? 0.617 : 0.703);
    const s = Math.min(w * (portrait ? 0.012 : 0.0042), h * (portrait ? 0.00369 : 0.00675));
    const logoW = Math.min(w * (portrait ? 0.922 : 0.483), h * (portrait ? 0.585 : 0.914));
    drawLogo(c, w * (portrait ? 0.5 : 0.285), h * (portrait ? 0.21 : 0.318), logoW);
    const bob = Math.round(Math.sin(t * 3) * 2);
    const r = portrait ? 0.83 : 1;
    for (const [i, j, k] of [
      [37, -62, 1.3],
      [46, -48, 1.75],
      [-49, -5, 1.2],
    ]) {
      bit(c, x + i * s * r, feet + j * s + bob, Math.max(1, Math.round(k * s * (portrait ? 0.57 : 0.81))));
    }
    drawCat(c, x, feet + bob, s, Math.floor(t * 8) % 8, 'jump', 1, t % 5 > 4.87);
    for (const [i, j, k] of [
      [-36, -59, 3],
      [30, -31, 2],
      [-61, -9, 2],
      [24, -70, 3],
      [-38, -15, 2],
      [42, -38, 3],
      [9, 0, 2],
    ]) {
      sparkle(c, x + i * s, feet + j * s + bob, Math.round(k + Math.sin(t * 3 + i)), '#fff6b8');
    }
  }
  function bug(c, x, y, t) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    const s = Math.floor(t * 9) % 2;
    for (const d of [-1, 1]) {
      pixelLine(c, ink, d * 4, -12, d * 8, -18 + s, 2);
      box(c, '#f44992', d * 8, -18 + s, 2, 2);
      pixelLine(c, ink, d * 4, -5, d * (10 - s * 2), -2, 2);
      pixelLine(c, ink, d * 5, -8, d * 11, -10 + s, 2);
    }
    oval(c, ink, 0, -8 + s, 9, 7);
    oval(c, '#bf1c62', 0, -8 + s, 7, 5);
    box(c, '#ff4384', -6, -11 + s, 13, 6);
    box(c, '#ffbcac', -4, -12 + s, 6, 1);
    for (const d of [-1, 1]) {
      box(c, ink, d * 3 - 2, -9 + s, 5, 4);
      pixelLine(c, '#fff78a', d, -8 + s, d * 4, -10 + s, 2);
    }
    c.restore();
  }
  function dragon(c, x, y, t, dir, hp) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(dir, 1);
    const purple = '#993f9d',
      rose = '#f05ba0',
      light = '#ff9475';
    for (let i = 8; i >= 1; i--) {
      const px = i * 6,
        py = Math.round(Math.sin(i * 0.68 + t * 5) * i * 1.7) - 10;
      const r = 12 - i;
      poly(c, ink, [px - r, py, px + r, py - r - 6, px + r, py]);
      oval(c, ink, px, py, r + 2, r + 2);
      oval(c, purple, px, py, r, r);
      box(c, rose, px - 2, py - r, 4, 2);
      box(c, '#ffae79', px - 2, py + r - 2, 4, 2);
    }
    poly(c, ink, [1, -16, 11, -37, 32, -40, 24, -30, 29, -19, 16, -24, 14, -16]);
    poly(c, rose, [5, -20, 12, -34, 27, -38, 20, -30, 24, -24, 16, -28]);
    poly(c, ink, [-17, -19, -14, -30, -7, -23, 10, -23, 20, -34, 16, -19, 12, -11, 8, -2, -18, -2, -23, -9]);
    poly(c, light, [8, -19, 17, -29, 14, -19]);
    oval(c, ink, -4, -12, 16, 13);
    oval(c, purple, -4, -13, 14, 10);
    box(c, rose, -15, -19, 23, 6);
    box(c, ink, -14, -16, 21, 9);
    for (const i of [-11, 0]) {
      pixelLine(c, '#ffeba0', i, -14, i + 4, -11, 2);
      pixelLine(c, '#ffeba0', i, -10, i + 4, -14, 2);
    }
    box(c, ink, -22, -9, 26, 10);
    box(c, '#e25b91', -20, -8, 14, 5);
    box(c, ink, -18, -7, 2, 2);
    for (const i of [-15, -5]) poly(c, '#fff0c1', [i, -4, i + 4, -4, i + 2, 1]);
    for (let i = 0; i < 3; i++) {
      box(c, ink, i * 10 - 15, -46, 10, 6);
      box(c, i < hp ? '#ff6480' : '#623758', i * 10 - 14, -45, 8, 4);
    }
    c.restore();
  }
  const icons = {
    mail: '11111111111/11000000011/10100000101/10010001001/10001110001/10000000001/11111111111',
    bag: '00011111000/00010001000/11111111111/11111111111/11110001111/00000000000/11110001111/11111111111/11111111111',
    map: '11100000111/10111000101/10101111101/10100100101/10100100101/10100100101/11100100111/00111111100',
    cup: '00111111100/11111111111/10111111101/10111111101/01111111110/00011111000/00001110000/00000100000/00001110000/00111111100',
    calendar: '001000100/111111111/100000001/111111111/100000001/101010101/100000001/101010101/111111111',
    play: '1100000/1110000/1111100/1111110/1111111/1111110/1111100/1110000/1100000',
    music: '00000000111/00000111111/00111111111/00111100011/00110000011/00110000011/00110000011/00110001111/11110001111/11110001110/11100000000',
    sound:
      '00001000000/00011000100/00111010010/11111001001/11111001001/11111001001/00111010010/00011000100/00001000000',
    muted:
      '00001000000/00011000000/00111010001/11111001010/11111000100/11111001010/00111010001/00011000000/00001000000',
    pause: '11100111/'.repeat(8) + '11100111',
    left: '0001100/0011100/0111000/1111111/1111111/0111000/0011100/0001100',
    right: '0011000/0011100/0001110/1111111/1111111/0001110/0011100/0011000',
    bolt: '0000111/0001110/0011100/0111111/1111110/0001100/0011000/0110000/0100000',
    up: '00011000/00111100/01111110/11111111/11011011/00011000/00011000/00011000',
    share: '000000111/000001111/000110111/111000000/111000000/111000000/000110111/000001111/000000111',
    heart: '01100110/11111111/11111111/11111111/01111110/00111100/00011000',
  };
  function icon(el, type = el.dataset.icon, dead = false) {
    const rows = icons[type].split('/'),
      n = Math.max(rows[0].length, rows.length);
    const c = surface(n + 2, n + 2);
    const color =
      type === 'cup'
        ? '#ffdb4f'
        : (type === 'bag' || type === 'play') && el.closest('.big:not(.secondary)')
          ? '#3a1328'
          : type === 'heart'
            ? dead
              ? '#764365'
              : '#ff4767'
            : '#ffead2';
    rows.forEach((row, i) =>
      [...row].forEach((v, j) => {
        if (v === '1') box(c, color, j + 1, i + 1, 1, 1);
      })
    );
    if (type === 'cup' || (type === 'heart' && !dead)) box(c, '#fff9d6', type === 'cup' ? 4 : 2, 2, 2, 1);
    el.replaceChildren(c.canvas);
  }
  return {
    surface,
    box,
    pixelLine,
    oval,
    sparkle,
    drawCat,
    drawLogo,
    menu,
    skyline,
    roof,
    bit,
    bug,
    dragon,
    icon,
    setScarf,
  };
})();
