'use strict';
const $ = (id) => document.getElementById(id);
const scene = $('scene'),
  c = scene.getContext('2d', { alpha: false });
const keys = new Set(),
  held = new Map();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
let width, height, portrait, scale, ground;
let run = null,
  ghost = null,
  replay = null,
  pending = 0,
  screenMode = 'home',
  camera = 0,
  homeTime = 0;
let effects = [],
  noticeEnd = 0,
  shake = 0;

function read(key) {
  try {
    return localStorage.getItem('cr.' + key);
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem('cr.' + key, String(value));
  } catch {}
}
let lang = read('lang') === 'uk' ? 'uk' : 'en';
const tr = (uk, en) => (lang === 'uk' ? uk : en);
const today = () => new Date().toISOString().slice(0, 10).replaceAll('-', '');
const query = new URLSearchParams(location.search);
const date = query.get('day');
const parsedDay = new Date((date || '').replace(/^(20\d{2})(\d{2})(\d{2})$/, '$1-$2-$3') + 'T00:00:00Z');
const validDay =
  /^20\d{6}$/.test(date) &&
  !isNaN(parsedDay.getTime()) &&
  parsedDay.toISOString().slice(0, 10).replaceAll('-', '') === date;
const challengeDay = validDay ? date : '';
const challengeScore = /^\d{1,7}$/.test(query.get('score')) ? Number(query.get('score')) : null;
const hasChallenge = challengeScore !== null;
const recording = hasChallenge ? decodeReplay(query.get('ghost')) : null;
const dateLabel = (d) => d.slice(6) + '.' + d.slice(4, 6) + '.' + d.slice(0, 4);
const bestKey = (day) => 'best.' + (day || 'classic');
const best = (day) => Number(read(bestKey(day))) || 0;
const points = (n) => String(n).padStart(5, '0');

let audio,
  sound = read('sound') !== 'off';
function enableAudio() {
  if (!sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}
function notes(freqs, duration = 0.08, volume = 0.032, wave = 'square') {
  if (!sound || !audio || audio.state !== 'running') return;
  freqs.forEach((f, i) => {
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      start = audio.currentTime + i * duration;
    osc.type = wave;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration * 1.6);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration * 1.7);
  });
}

function resize() {
  const w = $('stage').clientWidth,
    h = $('stage').clientHeight;
  portrait = w / h <= 1.1;
  const unit = Math.min(w / (portrait ? 254 : 500), h / (portrait ? 395 : 276));
  const style = $('stage').style;
  style.setProperty('--unit', unit + 'px');
  style.setProperty('--home-x', w * (portrait ? 0.5 : 0.285) + 'px');
  style.setProperty('--home-y', h * (portrait ? 0.678 : 0.515) + 'px');
  scale = run ? Math.min(w / 263, h / 242, Math.max(h / 286, w / 508)) : unit;
  width = scene.width = Math.round(w / scale);
  height = scene.height = Math.round(h / scale);
  ground = Math.round(height * (portrait ? 0.695 : touch ? 0.735 : 0.766));
  c.imageSmoothingEnabled = false;
  if (run) camera = targetCam();
  render();
}
function label(id, str) {
  $(id).title = str;
  $(id).setAttribute('aria-label', str);
}
function button(id, str) {
  $(id).querySelector('span').textContent = str;
}
const zones = () =>
  tr(['Дахи', 'Тестовий сервер', 'Продакшн', 'Дракон кешу'], ['Rooftops', 'Staging', 'Production', 'Cache dragon']);
function localize() {
  document.documentElement.lang = lang;
  button('start', hasChallenge ? tr('Виклик', 'Challenge') : tr('Грати', 'Play'));
  button('daily', tr('Забіг дня', 'Daily run'));
  $('challenge').hidden = !hasChallenge;
  $('home').classList.toggle('has-challenge', hasChallenge);
  $('challenge').textContent =
    (challengeDay ? dateLabel(challengeDay) + ' · ' : '') + tr('Побий ', 'Beat ') + challengeScore;
  $('bestLabel').textContent = tr('Рекорд ', 'Best ');
  $('bestText').textContent = points(best(''));
  const newTab = tr(' (відкриється в новій вкладці)', ' (opens in a new tab)');
  label('github', tr('Catio на GitHub', 'Catio on GitHub') + newTab);
  const treat = tr('Пригостити Catio', 'Buy Catio a Treat');
  button('donate', treat);
  label('donate', treat + tr(' на Ko-fi', ' on Ko-fi') + newTab);
  $('lang').textContent = tr('EN', 'UA');
  label('lang', tr('English', 'Українська'));
  label('sound', sound ? tr('Вимкнути звук', 'Mute') : tr('Увімкнути звук', 'Unmute'));
  Art.icon($('sound').firstElementChild, sound ? 'sound' : 'muted');
  label('help', tr('Як грати', 'How to play'));
  label('pause', tr('Пауза', 'Pause'));
  $('instructions').innerHTML = touch
    ? tr('Подвійний стрибок · Ривок', 'Double jump · Dash')
    : '<span><kbd>← →</kbd> ' +
      tr('Рух', 'Move') +
      '</span><span><kbd>' +
      tr('Пробіл', 'Space') +
      '</kbd> ' +
      tr('Стрибок ×2', 'Jump ×2') +
      '</span><span><kbd>X</kbd> ' +
      tr('Ривок', 'Dash') +
      '</span>';
  const labels = tr(['Ліворуч', 'Праворуч', 'Ривок', 'Стрибок'], ['Left', 'Right', 'Dash', 'Jump']);
  document.querySelectorAll('#pad button').forEach((el, i) => el.setAttribute('aria-label', labels[i]));
  if (run) hud();
}
function clearInput() {
  keys.clear();
  held.clear();
  document.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
  pending = 0;
}
function setMode(mode) {
  screenMode = mode;
  $('stage').dataset.screen = mode;
  clearInput();
  const playing = mode === 'play',
    modal = !playing && mode !== 'home';
  $('home').hidden = $('instructions').hidden = $('best').hidden = !!run;
  $('hud').hidden = $('meter').hidden = !run;
  $('links').hidden = $('lang').hidden = $('help').hidden = !!run;
  $('pause').hidden = !run;
  $('pad').hidden = !playing || !touch;
  $('overlay').hidden = !modal;
  $('top').inert = $('home').inert = modal;
  $('notice').hidden = !playing;
  if (modal) $('primary').focus({ preventScroll: true });
  else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function notice(msg, seconds = 2) {
  $('notice').textContent = msg;
  noticeEnd = run.time + seconds;
}
function start(day = '') {
  enableAudio();
  run = new Run(day, onEvent);
  replay = new Replay();
  ghost = recording && day === challengeDay ? new Run(day, () => {}) : null;
  effects = [];
  shake = 0;
  setMode('play');
  resize();
  hud();
  notice(
    ghost
      ? tr('Наздожени привида! Ціль · ', 'Race the ghost! Target · ') + challengeScore
      : day
        ? tr('Забіг дня · ', 'Daily run · ') + dateLabel(day)
        : tr('П’ятниця, 17:59. Останній деплой!', 'Friday, 5:59 PM. One last deploy!')
  );
  notes([330, 494, 660, 988]);
}
function home() {
  run = ghost = replay = null;
  setMode('home');
  localize();
  resize();
}
function showPanel(mode) {
  const help = mode === 'help',
    paused = mode === 'paused',
    won = mode === 'won';
  const finished = !help && !paused;
  const day = run?.day;
  const caption = day ? tr('Забіг дня · ', 'Daily run · ') + dateLabel(day) : 'Catio · Deploy Rush';
  $('eyebrow').textContent = caption;
  $('heading').textContent = help
    ? tr('Як грати', 'How to play')
    : paused
      ? tr('Пауза', 'Paused')
      : won
        ? tr('Деплой вдався!', 'Deployed!')
        : tr('Відкат!', 'Rolled back!');
  if (help) {
    $('body').innerHTML = tr(
      '<p>Збери біти на дахах і здолай дракона кешу. Довша серія дає до ×5 очок.</p><p><b>← → або A D</b> — рух. <b>Пробіл</b> — стрибок. Натисни ще раз у повітрі, щоб стрибнути вдруге.</p><p><b>X або Shift</b> — ривок. Стрибай на баги або пробивай їх ривком. Дракон витримає три удари.</p><p>На телефоні користуйся кнопками внизу екрана. Забіг дня оновлюється о 00:00 UTC.</p>',
      '<p>Collect bits on the rooftops and beat the cache dragon. Chain pickups for up to ×5 points.</p><p><b>← → or A D</b> to move. <b>Space</b> to jump. Press again in midair to double jump.</p><p><b>X or Shift</b> to dash. Stomp bugs or dash through them. Hit the dragon three times.</p><p>On mobile, use the buttons at the bottom. Daily runs reset at midnight UTC.</p>'
    );
  } else {
    const target = challengeDay === day && hasChallenge;
    const result =
      target && finished
        ? run.score > challengeScore
          ? tr('Виклик пройдено!', 'Challenge beaten!')
          : tr('Ціль · ', 'Target · ') + challengeScore
        : won
          ? tr('Кеш очищено. Можна на вихідні.', 'Cache cleared. Weekend unlocked.')
          : paused
            ? tr('Час зупинено.', 'Timer stopped.')
            : tr('А локально ж працювало…', 'But it worked on my machine…');
    const record = best(day),
      improved = run.score > record;
    if (finished && improved) save(bestKey(day), run.score);
    $('body').innerHTML =
      '<p>' +
      result +
      '</p><p><b>' +
      run.score +
      tr(' очок', ' pts') +
      ' · ' +
      run.time.toFixed(1) +
      tr(' с', ' s') +
      '</b></p><p>' +
      (finished && improved ? tr('Новий рекорд!', 'New best!') : tr('Рекорд · ', 'Best · ') + record) +
      '</p>';
  }
  $('share').hidden = !finished;
  button('share', tr('Кинути виклик', 'Challenge a friend'));
  button('primary', help ? tr('Грати', 'Play') : paused ? tr('Продовжити', 'Resume') : tr('Ще раз', 'Try again'));
  $('back').textContent = tr('У меню', 'Main menu');
  setMode(mode);
  $('panel').scrollTop = 0;
}
function primary() {
  if (screenMode === 'paused') setMode('play');
  else start(run?.day ?? challengeDay);
}
let timeout;
function toast(message) {
  $('toast').textContent = message;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($('toast').textContent = ''), 2500);
}
async function share() {
  const url = new URL('https://leonardonedavinci.github.io/claudio/');
  if (run.day) url.searchParams.set('day', run.day);
  url.searchParams.set('score', run.score);
  if (replay.data) url.searchParams.set('ghost', replay.data);
  const text = tr(
    'У мене ' + run.score + ' очок у Catio. Поб’єш?',
    'I scored ' + run.score + ' in Catio. Can you beat me?'
  );
  try {
    if (navigator.share && touch)
      return await navigator.share({ title: document.title, text, url: url.href });
  } catch (e) {
    if (e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text + ' ' + url.href);
    toast(tr('Виклик скопійовано!', 'Challenge copied!'));
  } catch {
    window.prompt(tr('Скопіюй посилання', 'Copy challenge link'), url.href);
  }
}
function setText(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value;
}
function hud() {
  const life = $('hearts');
  if (life.dataset.count !== String(run.lives)) {
    life.dataset.count = run.lives;
    life.replaceChildren();
    for (let i = 0; i < 3; i++) {
      const heart = document.createElement('i');
      Art.icon(heart, 'heart', i >= run.lives);
      life.append(heart);
    }
  }
  life.setAttribute('aria-label', tr('Життя · ', 'Lives · ') + run.lives);
  setText('points', points(run.score));
  setText('combo', run.multiplier > 1 ? '×' + run.multiplier : '');
  $('progress').style.width =
    (run.boss.active ? 94 + 2 * (3 - run.boss.hp) : (94 * run.highWater) / run.arena) + '%';
  setText('sector', zones()[run.checkpoint.zone]);
  document.querySelector('[data-control=dash]').classList.toggle('charging', run.p.cool > 0);
  if (run.time >= noticeEnd && $('notice').textContent) $('notice').textContent = '';
}

function particles(pos, color, count, amount = 0) {
  if (reduceMotion.matches) return;
  for (let i = 0; i < count; i++)
    effects.push({
      x: pos.x,
      y: pos.y - 5,
      dx: Math.random() * 106 - 53,
      dy: Math.random() * -85,
      life: 0.23 + Math.random() * 0.23,
      color,
    });
  if (amount) effects.push({ x: pos.x, y: pos.y - 26, dx: 0, dy: -27, life: 0.59, color: '#fff7a4', amount });
}
function onEvent(name, pos, amount) {
  switch (name) {
    case 'jump':
      notes([294, 392], 0.056);
      break;
    case 'double':
      particles(pos, '#ffeec7', 7);
      notes([440, 660], 0.055);
      break;
    case 'dash':
      notes([550, 350, 195, 120], 0.035, 0.04, 'triangle');
      break;
    case 'bit':
      notes([[660, 784, 880, 988, 1175, 1320, 1568, 1760][(run.chain - 1) % 8]], 0.058, 0.048, 'triangle');
      particles(pos, '#ffec73', 5);
      break;
    case 'squash':
    case 'dragon':
      notes([185, 277, 415, 622], 0.05);
      particles(pos, '#ff5b90', 19, amount);
      shake = reduceMotion.matches ? 0 : 0.14;
      break;
    case 'checkpoint':
      notes([523, 660, 784, 1047]);
      notice(
        pos.zone === 3
          ? tr('Стрибай на дракона або роби ривок!', 'Stomp or dash through the dragon!')
          : tr('Збережено · ', 'Saved · ') + zones()[pos.zone]
      );
      break;
    case 'hurt':
      shake = reduceMotion.matches ? 0 : 0.23;
      notes([233, 175, 117], 0.09);
      notice(
        run.lives === 2
          ? tr('Ще раз у повітрі — подвійний стрибок!', 'Jump again in the air to double jump!')
          : tr('Останнє життя!', 'Last life!'),
        1.65
      );
      break;
    case 'lost':
      notes([196, 165, 123, 98], 0.16, 0.045, 'triangle');
      showPanel('lost');
      break;
    case 'won':
      notes([262, 330, 392, 523, 659, 784, 1047, 1319], 0.115);
      showPanel('won');
      break;
  }
}
function targetCam() {
  return clamp(run.p.x - width * 0.305, 0, Math.max(0, run.end - width + 18));
}
function update() {
  const mask = Number(keys.has('left')) + 2 * Number(keys.has('right')) + 4 * Number(keys.has('jump')) + pending;
  pending = 0;
  if (ghost) ghost.step(recording.get(replay.frame) ?? ghost.lastMask ?? 0);
  replay.record(mask);
  run.step(mask);
  const target = targetCam();
  camera = Math.abs(target - camera) > width * 0.5 ? target : camera + (target - camera) * 0.102;
  shake = Math.max(0, shake - STEP);
  for (const item of effects) {
    item.x += item.dx * STEP;
    item.y += item.dy * STEP;
    if (!item.amount) item.dy += 240 * STEP;
    item.life -= STEP;
  }
  if (effects.length) effects = effects.filter((e) => e.life > 0);
}
function marker(x, y, active) {
  Art.box(c, '#240f32', x, y - 40, 4, 40);
  Art.box(c, '#ffeaa0', x + 1, y - 39, 1, 39);
  for (let i = 0; i < 16; i++) {
    Art.box(c, active ? '#5effca' : '#ffb83d', x + 3, y - 38 + i, 23 - Math.min(i, 15 - i), 1);
  }
  Art.pixelLine(c, '#22142a', x + 7, y - 32, x + 10, y - 29, 2);
  Art.pixelLine(c, '#22142a', x + 10, y - 29, x + 14, y - 34, 2);
}
function render() {
  if (!width) return;
  if (!run) return Art.menu(c, width, height, homeTime, portrait);
  const t = run.time,
    p = run.p,
    offset = Math.round(camera);
  Art.skyline(c, width, height, t, offset, false, portrait);
  c.save();
  c.translate(-offset, ground + Math.round(shake * 9 * Math.sin(t * 90)));
  for (const roof of run.roofs) {
    if (roof.x + roof.w < offset - 30 || roof.x > offset + width + 30) continue;
    if (roof.checkpoint && roof.x !== 0) marker(roof.x + 15, roof.y, run.checkpoint.x >= roof.x);
    Art.roof(c, roof.x, roof.y, roof.w, height, roof.zone % 3);
  }
  for (const bit of run.bits) {
    if (bit.taken || bit.x < offset - 10 || bit.x > offset + width + 10) continue;
    Art.bit(c, bit.x, bit.y + Math.sin(t * 4 + bit.x * 0.1) * 1.6);
    if (Math.sin(t * 3 + bit.x * 0.2) > 0.93) Art.sparkle(c, bit.x + 4, bit.y - 5, 1, '#fffcd6');
  }
  for (const bug of run.bugs) {
    if (bug.alive && bug.x >= offset - 20 && bug.x < offset + width + 20) Art.bug(c, bug.x, bug.y, t);
  }
  const boss = run.boss;
  if (boss.hp && boss.x < offset + width + 80) {
    c.globalAlpha = boss.hit > 0 ? 0.52 : 1;
    Art.dragon(c, boss.x, boss.y, t, boss.dir, boss.hp);
    c.globalAlpha = 1;
  }
  if (ghost && !ghost.done) {
    const g = ghost.p;
    if (Math.abs(p.x - g.x) > 6 || Math.abs(g.y - p.y) > 7) {
      c.globalAlpha = 0.46;
      Art.drawCat(
        c,
        g.x,
        g.y,
        0.39,
        Math.floor(t * 14) % 8,
        g.dash ? 'dash' : !g.grounded ? 'jump' : g.vx ? 'run' : 'idle',
        g.dir
      );
      c.globalAlpha = 1;
      Art.box(c, '#66ffcd', g.x - 4, g.y - 35, 9, 2);
      Art.box(c, '#66ffcd', g.x - 2, g.y - 33, 5, 2);
    }
  }
  const frame = Math.floor(t * (p.grounded && p.vx ? 17 : 8)) % 8;
  const pose = p.dash ? 'dash' : !p.grounded ? 'jump' : p.vx ? 'run' : 'idle';
  if (p.dash && !reduceMotion.matches) {
    for (let i = 3; i > 0; i--) {
      c.globalAlpha = 0.48 / i;
      Art.drawCat(c, p.x - p.dir * i * 11, p.y, 0.39, frame, pose, p.dir);
    }
  }
  c.globalAlpha = p.invuln > 0 && Math.floor(t * 13) % 2 ? 0.46 : 1;
  Art.drawCat(c, p.x, p.y, 0.39, frame, pose, p.dir, t % 4 > 3.9);
  c.globalAlpha = 1;
  if (p.cool > 0) {
    Art.box(c, '#281237', p.x - 9, p.y - 33, 18, 3);
    Art.box(c, '#8ff5d0', p.x - 8, p.y - 32, 16 * (1 - p.cool / 0.83), 1);
  }
  for (const item of effects) {
    if (item.amount) {
      c.font = 'bold 11px Pixelify, monospace';
      c.fillStyle = '#280e30';
      c.fillText('+' + item.amount, item.x - 9, item.y + 1);
      c.fillStyle = item.color;
      c.fillText('+' + item.amount, item.x - 9, item.y);
    } else Art.box(c, item.color, item.x, item.y, item.life * 5 + 1, 2);
  }
  c.restore();
}

function control(key, action, down) {
  if (down) {
    if (!keys.has(action)) pending |= action === 'jump' ? 8 : action === 'dash' ? 16 : 0;
    held.set(key, action);
    keys.add(action);
  } else {
    held.delete(key);
    if (!Array.from(held.values()).includes(action)) keys.delete(action);
  }
}
const bindings = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  KeyW: 'jump',
  ArrowUp: 'jump',
  KeyX: 'dash',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
};
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.repeat) {
    if (bindings[e.code] || e.code === 'Enter') e.preventDefault();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (screenMode === 'play') showPanel('paused');
    else if (screenMode === 'paused') setMode('play');
    else if (screenMode === 'help' || e.code === 'Escape') home();
    return;
  }
  if (e.code === 'KeyR' && run) {
    start(run.day);
    return;
  }
  if (screenMode !== 'play') {
    if ((e.code === 'Space' || e.code === 'Enter') && document.activeElement === document.body) {
      e.preventDefault();
      primary();
    }
    return;
  }
  if (bindings[e.code]) {
    e.preventDefault();
    control(e.code, bindings[e.code], true);
  }
});
window.addEventListener('keyup', (e) => {
  if (bindings[e.code]) control(e.code, bindings[e.code], false);
});
document.querySelectorAll('#pad button').forEach((el) => {
  const action = el.dataset.control;
  el.addEventListener('pointerdown', (e) => {
    if (screenMode !== 'play') return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('pressed');
    control(e.pointerId, action, true);
  });
  el.addEventListener('lostpointercapture', (e) => {
    control(e.pointerId, action, false);
    if (!keys.has(action)) el.classList.remove('pressed');
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
});
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && !touch) {
    touch = true;
    localize();
    $('pad').hidden = screenMode !== 'play';
    resize();
  }
});
function autoPause() {
  if (screenMode === 'play') showPanel('paused');
}
window.addEventListener('blur', autoPause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) autoPause();
});
window.addEventListener('resize', resize);
$('lang').onclick = () => {
  lang = tr('en', 'uk');
  save('lang', lang);
  localize();
};
$('sound').onclick = () => {
  sound = !sound;
  save('sound', sound ? 'on' : 'off');
  enableAudio();
  if (sound) notes([523, 784]);
  localize();
  $('sound').blur();
};
$('help').onclick = () => showPanel('help');
$('start').onclick = () => start(challengeDay);
$('daily').onclick = () => start(today());
$('primary').onclick = primary;
$('share').onclick = share;
$('back').onclick = home;
$('pause').onclick = autoPause;

let previous = 0,
  accumulator = 0;
function tick(now) {
  const dt = previous ? Math.min(0.075, (now - previous) / 1000) : 0;
  previous = now;
  if (screenMode === 'play') {
    accumulator += dt;
    while (accumulator >= STEP && screenMode === 'play') {
      update();
      accumulator -= STEP;
    }
    hud();
    render();
  } else {
    accumulator = 0;
    if (screenMode === 'home' && !reduceMotion.matches) {
      homeTime += dt;
      render();
    }
  }
  requestAnimationFrame(tick);
}
document.querySelectorAll('[data-icon]').forEach((el) => Art.icon(el));
home();
requestAnimationFrame(tick);
