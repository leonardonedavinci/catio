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
  cameraY = 0,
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
const challengeRules = clamp(parseInt(query.get('v'), 10) || 1, 1, RULES);
const progress = {
  completed: clamp(parseInt(read('delivered'), 10) || 0, 0, 6),
  stamps: (Number(read('stamps')) || 0) & 31,
};
Art.setScarf(progress.stamps === 31);
const stampCount = () => progress.stamps.toString(2).split('1').length - 1;
const levelName = (n) => Campaign.levels[n - 1][lang === 'uk' ? 1 : 0];
const levelKey = (n) => 'campaign-' + n;
const collected = (n) => (progress.stamps & (1 << (n - 1))) !== 0;
const dateLabel = (d) => d.slice(6) + '.' + d.slice(4, 6) + '.' + d.slice(0, 4);
const bestKey = (day) => 'best.' + (day || 'classic');
const best = (day) => Number(read(bestKey(day))) || 0;
const points = (n) => String(n).padStart(5, '0');

// A returning player who previously muted the whole game starts with both channels muted.
const effectsOn = read('sound') !== 'off';
const mixer = new GameAudio(effectsOn, (read('music') ?? read('sound')) !== 'off');
function audioLabels() {
  label(
    'sound',
    mixer.effectsEnabled ? tr('Вимкнути ефекти', 'Mute effects') : tr('Увімкнути ефекти', 'Unmute effects')
  );
  label('music', mixer.musicEnabled ? tr('Вимкнути музику', 'Mute music') : tr('Увімкнути музику', 'Unmute music'));
  $('music').setAttribute('aria-pressed', String(mixer.musicEnabled));
  $('sound').setAttribute('aria-pressed', String(mixer.effectsEnabled));
  Art.icon($('sound').firstElementChild, mixer.effectsEnabled ? 'sound' : 'muted');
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
  const minWidth = run?.level === 6 ? 360 : run?.level ? 302 : 263;
  scale = run ? Math.min(w / minWidth, h / 242, Math.max(h / 286, w / 508)) : unit;
  width = scene.width = Math.round(w / scale);
  height = scene.height = Math.round(h / scale);
  ground = Math.round(height * (portrait ? 0.695 : touch ? 0.735 : 0.766));
  c.imageSmoothingEnabled = false;
  if (run) camera = targetCam();
  if (screenMode === 'map') paintMap();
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
  button('campaign', tr('Кампанія', 'Campaign'));
  button('start', hasChallenge ? tr('Виклик', 'Challenge') : tr('Класика', 'Classic'));
  button('daily', tr('Забіг дня', 'Daily'));
  label('daily', tr('Забіг дня', 'Daily run'));
  if (hasChallenge) {
    $('home').insertBefore($('start'), $('campaign'));
    $('start').classList.remove('secondary');
    $('campaign').classList.add('secondary');
    Art.icon($('start').firstElementChild, 'play');
    Art.icon($('campaign').firstElementChild, 'bag');
  }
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
  audioLabels();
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
function setMode(mode, track) {
  screenMode = mode;
  $('toast').textContent = '';
  mixer.setScene(mode, track);
  $('stage').dataset.screen = mode;
  clearInput();
  const playing = mode === 'play',
    modal = !playing && mode !== 'home';
  $('home').hidden = $('instructions').hidden = $('best').hidden = !!run;
  $('hud').hidden = $('meter').hidden = !run;
  $('links').hidden = $('lang').hidden = $('help').hidden = !!run;
  $('pause').hidden = !run;
  $('pad').hidden = !playing || !touch;
  $('stage').classList.toggle('delivery', !!run?.level);
  $('overlay').hidden = !modal;
  $('top').inert = $('home').inert = modal;
  $('notice').hidden = !playing;
  if (modal)
    (mode === 'map' ? $('atlas').querySelector('[aria-current]') : $('primary')).focus({ preventScroll: true });
  else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function notice(msg, seconds = 2) {
  $('notice').textContent = msg;
  noticeEnd = run.time + seconds;
}
const shownTips = new Set();
function dragonHint(cue) {
  const dash = touch ? '⚡' : 'X';
  const jump = touch ? '↑' : tr('Пробіл', 'Space');
  switch (cue) {
    case 'waitWave':
      return tr('Чекай хвилю. Стрибок · ', 'Wait for the wave. Jump · ') + jump;
    case 'jump':
      return tr('Стрибай зараз! · ', 'Jump now! · ') + jump;
    case 'closerLeft':
      return tr('← Ближче до дракона', '← Move closer');
    case 'closerRight':
      return tr('Ближче до дракона →', 'Move closer →');
    case 'recharge':
      return tr('Зачекай на ривок', 'Wait for dash to recharge');
    case 'landing':
      return tr('Приземлись біля дракона', 'Land beside the dragon');
    case 'dashRight':
      return tr('Ривок у дракона → ', 'Dash into the dragon → ') + dash;
    case 'dashLeft':
      return tr('← Ривок у дракона · ', '← Dash into the dragon · ') + dash;
    case 'fanRight':
      return tr('Стань на вентилятор →', 'Stand on the fan →');
    case 'fanLeft':
      return tr('← Повернися на вентилятор', '← Step back onto the fan');
    case 'lift':
      return tr('Піднімайся з потоком', 'Ride the updraft');
    case 'plateLeft':
      return tr('← Стань на жовту плиту', '← Stand on the gold plate');
    case 'plateRight':
      return tr('Стань на жовту плиту →', 'Stand on the gold plate →');
    case 'decoy':
      return tr('Ривок із плити для приманки → ', 'Dash off the plate for a decoy → ') + dash;
    case 'waitCharge':
      return tr('Стій! Приготуйся стрибати', 'Stop! Get ready to jump');
    case 'deliver':
      return tr('Віднеси пакунок у поштомат →', 'Take the parcel to the locker →');
  }
}
function phaseGuide(hp) {
  if (hp === 3)
    return tr(
      'Дочекайся підказки й перестрибни хвилю. Підійди ближче і зроби ривок у дракона.',
      'Wait for the jump cue. Clear the wave, move closer and dash into the dragon.'
    );
  if (hp === 2)
    return tr(
      'Стань на вентилятор. Він підніме й утримає тебе навпроти дракона. Зроби ривок праворуч.',
      'Step onto the fan. When it holds you level with the dragon, dash right.'
    );
  if (hp === 1)
    return tr(
      'Ривком праворуч залиш на плиті приманку. Зупинись і перестрибни дракона. Коли він оглушений, зроби ривок у його бік.',
      'Dash right off the plate to leave a decoy. Stop and jump over the charge. Turn and dash at the stunned dragon.'
    );
  return dragonHint('deliver');
}
function tips() {
  if (!run?.level || run.time < noticeEnd || screenMode !== 'play') return;
  const { p, level } = run;
  if (level === 6) {
    const cue = run.dragonCue();
    $('notice').classList.toggle('action', ['jump', 'dashLeft', 'dashRight', 'decoy'].includes(cue));
    setText('notice', dragonHint(cue));
    return;
  }
  const tipKey = (d) => (d.exposed ? 'crossing' : d.kind);
  const device = run.devices.find((d) => d.x > p.x - 25 && d.x < p.x + 185 && !shownTips.has(tipKey(d)));
  if (!device) return;
  shownTips.add(tipKey(device));
  if (device.exposed) notice(tr('Внизу прірва! Зроби ривок із плити', 'No walkway! Dash off the gold plate'), 2.4);
  else if (device.kind === 'plate') notice(briefing(run.roofs.some((r) => r.link === device.link) ? 3 : 5), 2.4);
  if (device.kind === 'spring') notice(tr('Приземлись на смугастий навіс', 'Land on the striped awning'), 2.2);
  if (device.kind === 'fan') notice(tr('Дочекайся потоку на решітці', 'Wait on the vent for the updraft'), 2.2);
}
function start(day = '', level = 0, rules = recording && day === challengeDay ? challengeRules : RULES) {
  if (level && level > progress.completed + 1) return;
  run = level ? new Campaign.Delivery(level, onEvent) : new Run(day, onEvent, { rules });
  if (level && collected(level)) run.stamped = true;
  replay = level ? null : new Replay();
  ghost = !level && recording && day === challengeDay ? new Run(day, () => {}, { rules }) : null;
  effects = [];
  shake = cameraY = 0;
  shownTips.clear();
  $('notice').classList.remove('action');
  setMode('play', level || (day ? 'daily' : 'classic'));
  resize();
  hud();
  notice(
    level
      ? briefing(level)
      : ghost
        ? tr('Наздожени привида! Ціль · ', 'Race the ghost! Target · ') + challengeScore
        : day
          ? tr('Забіг дня · ', 'Daily run · ') + dateLabel(day)
          : tr('Затисни стрибок, щоб злетіти вище!', 'Hold Jump to go higher!'),
    level === 6 ? 0 : level ? 3.2 : 2
  );
  mixer.effect('start');
}
function home() {
  run = ghost = replay = null;
  setMode('home');
  localize();
  resize();
}
function paintMap() {
  $('atlas')
    .querySelectorAll('canvas')
    .forEach((thumb, i) => {
      thumb.height = 46;
      thumb.width = Math.max(108, Math.round((46 * thumb.clientWidth) / Math.max(1, thumb.clientHeight)));
      StageArt.preview(thumb, i + 1);
    });
}
function openMap() {
  const current = run?.level || Math.min(6, progress.completed + 1);
  home();
  $('eyebrow').textContent = tr('П’ятниця, 17:59', 'Friday, 5:59 PM');
  $('heading').textContent = tr('Доставки', 'Deliveries');
  $('body').textContent =
    progress.stamps === 31
      ? tr('Усі марки зібрано! Новий шарф одягнено.', 'All stamps collected! New scarf equipped.')
      : tr('Марки для нового шарфа · ', 'Stamps for a new scarf · ') + stampCount() + '/5';
  $('atlas').replaceChildren();
  Campaign.levels.forEach((_, i) => {
    const n = i + 1,
      locked = i > progress.completed;
    const item = document.createElement('button');
    item.disabled = locked;
    if (n === current) item.setAttribute('aria-current', 'step');
    const thumb = document.createElement('canvas');
    const name = document.createElement('b');
    name.textContent = n + '. ' + levelName(n);
    const status = document.createElement('small');
    status.textContent = locked
      ? tr('Закрито', 'Locked')
      : i < progress.completed
        ? tr('Доставлено', 'Delivered')
        : tr('Грати', 'Play');
    if (collected(n)) status.textContent += tr(' · Марка ✓', ' · Stamp ✓');
    item.append(thumb, name, status);
    item.onclick = () => start('', n);
    $('atlas').appendChild(item);
  });
  $('primary').hidden = $('map').hidden = $('share').hidden = $('weekend').hidden = true;
  $('atlas').hidden = false;
  $('back').textContent = tr('У меню', 'Main menu');
  setMode('map');
  paintMap();
}
function briefing(n) {
  return [
    tr('Затисни стрибок, щоб злетіти вище!', 'Hold Jump to go higher!'),
    tr('Стрілки показують напрям стрічки', 'Watch the arrows on the belts'),
    tr('Ривок із жовтої плити вмикає міст', 'Dash from the gold plate to power the bridge'),
    tr('Стань на вентилятор і затисни стрибок', 'Stand on a fan and hold Jump as you rise'),
    tr('Ривок із плити вмикає вентилятор', 'Dash from the plate to power the fan'),
    tr('Перестрибни хвилю, тоді бий ривком', 'Jump over the wave, then dash at the dragon'),
  ][n - 1];
}
function showPanel(mode) {
  const help = mode === 'help',
    paused = mode === 'paused',
    won = mode === 'won';
  const finished = !help && !paused;
  const day = run?.day;
  const level = run?.level,
    final = level === 6 && won;
  $('atlas').hidden = true;
  $('primary').hidden = false;
  $('weekend').hidden = !final;
  if (final) StageArt.weekend($('weekend'), progress.stamps === 31);
  const caption = level
    ? level + '/6 · ' + levelName(level)
    : day
      ? tr('Забіг дня · ', 'Daily run · ') + dateLabel(day)
      : 'Catio · Deploy Rush';
  $('eyebrow').textContent = caption;
  $('heading').textContent = help
    ? tr('Як грати', 'How to play')
    : paused
      ? tr('Пауза', 'Paused')
      : won
        ? level && !final
          ? tr('Доставлено!', 'Delivered!')
          : tr('Деплой вдався!', 'Deployed!')
        : tr('Відкат!', 'Rolled back!');
  if (help) {
    $('body').innerHTML = tr(
      '<p>Достав п’ять пакунків і здолай дракона. Знайди на кожному маршруті конверт із маркою для нового шарфа.</p><p><b>← → або A D</b> — рух. Затисни <b>пробіл</b> для високого стрибка. Натисни ще раз у повітрі для подвійного.</p><p><b>X або Shift</b> — ривок крізь багів. Ривок із жовтої плити залишає відлуння на 2,5 с. На телефоні користуйся кнопками внизу.</p><p>У класиці та забігу дня збирай біти серіями до ×5 і кидай виклик друзям. Новий забіг щодня о 00:00 UTC.</p>',
      '<p>Deliver five parcels and beat the cache dragon. Find a stamped envelope on each route to unlock a scarf.</p><p><b>← → or A D</b> to move. Hold <b>Space</b> to jump higher. Press again in midair to double jump.</p><p><b>X or Shift</b> to dash through bugs. Dash off a gold plate to leave an echo for 2.5 seconds. On mobile, use the buttons below.</p><p>In Classic and Daily, chain bits for up to ×5 points and race friends. Daily runs reset at midnight UTC.</p>'
    );
  } else {
    const target = !level && challengeDay === day && hasChallenge;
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
    const key = level ? levelKey(level) : day;
    const record = best(key),
      improved = run.score > record;
    if (finished && improved) save(bestKey(key), run.score);
    let message = result;
    if (level === 6 && !won) message = phaseGuide(run.boss.hp);
    if (level && won) {
      progress.completed = Math.max(progress.completed, level);
      save('delivered', progress.completed);
      if (!final)
        message = run.stamped
          ? tr('Марка в колекції · ', 'Stamp collected · ') + stampCount() + '/5'
          : tr('Спробуй ще раз заради марки!', 'Replay to find the hidden stamp!');
      if (level === 5 && progress.stamps === 31) message = tr('Новий шарф одягнено!', 'New scarf equipped!');
    }
    $('body').innerHTML =
      '<p>' +
      message +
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
  $('share').hidden = !finished || !!level;
  $('map').hidden = !level;
  button('map', tr('Вибір рівня', 'Level select'));
  button('share', tr('Кинути виклик', 'Challenge a friend'));
  button(
    'primary',
    help
      ? tr('Грати', 'Play')
      : paused
        ? tr('Продовжити', 'Resume')
        : level && won
          ? final
            ? tr('Вихідні!', 'Weekend!')
            : tr('Далі', 'Next delivery')
          : tr('Ще раз', 'Try again')
  );
  $('back').textContent = tr('У меню', 'Main menu');
  setMode(mode);
  $('panel').scrollTop = 0;
}
function primary() {
  if (screenMode === 'paused') setMode('play');
  else if (screenMode === 'map') $('atlas').querySelector('[aria-current]').click();
  else if (run?.level && screenMode === 'won') run.level === 6 ? home() : start('', run.level + 1);
  else if (run) start(run.day, run.level, run.rules);
  else if (hasChallenge) start(challengeDay, 0, challengeRules);
  else openMap();
}
let timeout;
function toast(message) {
  $('toast').textContent = message;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($('toast').textContent = ''), 2500);
}
async function share() {
  const url = new URL('https://leonardonedavinci.github.io/catio/');
  if (run.rules >= 2) url.searchParams.set('v', run.rules);
  if (run.day) url.searchParams.set('day', run.day);
  url.searchParams.set('score', run.score);
  if (replay.data) url.searchParams.set('ghost', replay.data);
  const text = tr(
    'У мене ' + run.score + ' очок у Catio. Поб’єш?',
    'I scored ' + run.score + ' in Catio. Can you beat me?'
  );
  try {
    if (navigator.share && touch) return await navigator.share({ title: document.title, text, url: url.href });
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
  const percent =
    run.level === 6
      ? (3 - run.boss.hp) * 32
      : run.level
        ? (100 * run.highWater) / (run.locker - 14)
        : run.boss.active
          ? 94 + 2 * (3 - run.boss.hp)
          : (94 * run.highWater) / run.arena;
  $('progress').style.width = clamp(run.done && run.lives ? 100 : percent, 0, 100) + '%';
  setText(
    'sector',
    run.level === 6 && run.boss.hp
      ? levelName(6) + tr(' · Фаза ', ' · Phase ') + (4 - run.boss.hp) + '/3'
      : run.level
        ? run.level + '/6 · ' + levelName(run.level)
        : zones()[run.checkpoint.zone]
  );
  $('deliveryStamp').hidden = !run.stamp;
  $('deliveryStamp').classList.toggle('collected', !!run.stamped);
  document.querySelector('[data-control=dash]').classList.toggle('charging', run.p.cool > 0);
  if (run.level !== 6 && run.time >= noticeEnd) setText('notice', '');
  tips();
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
  mixer.effect(name, run.chain);
  switch (name) {
    case 'double':
      particles(pos, '#ffeec7', 7);
      break;
    case 'spring':
    case 'fan':
      particles(pos, '#8ffbd9', 10);
      break;
    case 'echo':
      particles(pos, '#ffdc63', 10);
      if (run.level !== 6) notice(tr('Відлуння · 2,5 с', 'Echo · 2.5 s'), 1);
      break;
    case 'stamp':
      progress.stamps |= 1 << (run.level - 1);
      save('stamps', progress.stamps);
      Art.setScarf(progress.stamps === 31);
      particles(pos, '#ffdc63', 22, amount);
      notice(
        progress.stamps === 31
          ? tr('Новий шарф!', 'New scarf unlocked!')
          : tr('Марка · ', 'Stamp · ') + stampCount() + '/5'
      );
      break;
    case 'phase':
      noticeEnd = 0;
      break;
    case 'stun':
      particles(pos, '#76ffd1', 18);
      break;
    case 'bit':
      particles(pos, '#ffec73', 5);
      break;
    case 'squash':
    case 'dragon':
      particles(pos, '#ff5b90', 19, amount);
      shake = reduceMotion.matches ? 0 : 0.14;
      break;
    case 'checkpoint':
      if (run.level) {
        notice(tr('Прапорець · ', 'Checkpoint · ') + pos.zone + '/3', 1.2);
        break;
      }
      notice(
        pos.zone === 3
          ? tr('Стрибай на дракона або роби ривок!', 'Stomp or dash through the dragon!')
          : tr('Збережено · ', 'Saved · ') + zones()[pos.zone]
      );
      break;
    case 'hurt':
      shake = reduceMotion.matches ? 0 : 0.23;
      if (run.level === 6) {
        noticeEnd = 0;
        break;
      }
      notice(
        pos.y <= 92
          ? tr('Ривок або стрибок на бага!', 'Dash through a bug or land on it!')
          : run.lives === 2
            ? tr('Ще раз у повітрі — подвійний стрибок!', 'Jump again in the air to double jump!')
            : tr('Останнє життя!', 'Last life!'),
        1.65
      );
      break;
    case 'lost':
      showPanel('lost');
      break;
    case 'won':
      showPanel('won');
      break;
  }
}
function targetCam() {
  if (run.level === 6) return (run.end - width) / 2;
  return clamp(run.p.x - width * 0.305, 0, Math.max(0, run.end - width + 18));
}
function update() {
  const mask = Number(keys.has('left')) + 2 * Number(keys.has('right')) + 4 * Number(keys.has('jump')) + pending;
  pending = 0;
  if (ghost) ghost.step(recording.get(replay.frame) ?? ghost.lastMask ?? 0);
  replay?.record(mask);
  run.step(mask);
  const target = targetCam();
  camera = Math.abs(target - camera) > width * 0.5 ? target : camera + (target - camera) * 0.102;
  if (run.level) {
    const offset = Math.max(0, -run.p.y - Math.min(70, height * 0.21)) - clamp(run.p.y, 0, 20);
    cameraY += (offset - cameraY) * 0.085;
  }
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
  StageArt.background(c, width, height, t, offset, portrait, run.level);
  c.save();
  c.translate(-offset, ground + Math.round(cameraY + shake * 9 * Math.sin(t * 90)));
  for (const roof of run.roofs) {
    if (roof.x + roof.w < offset - 30 || roof.x > offset + width + 30) continue;
    if (roof.checkpoint && roof.x !== 0) marker(roof.x + 15, roof.y, run.checkpoint.x >= roof.x);
    StageArt.platform(c, roof, height, t, run.level);
  }
  if (run.level) StageArt.props(c, run, t, offset, width);
  for (const bit of run.bits) {
    if (bit.taken || bit.x < offset - 10 || bit.x > offset + width + 10) continue;
    Art.bit(c, bit.x, bit.y + Math.sin(t * 4 + bit.x * 0.1) * 1.6);
    if (Math.sin(t * 3 + bit.x * 0.2) > 0.93) Art.sparkle(c, bit.x + 4, bit.y - 5, 1, '#fffcd6');
  }
  for (const bug of run.bugs) {
    if (bug.alive && bug.x >= offset - 20 && bug.x < offset + width + 20) Art.bug(c, bug.x, bug.y, t);
  }
  const boss = run.boss;
  if ((!run.level || run.level === 6) && boss.hp && boss.x < offset + width + 80) {
    if (run.level === 6) StageArt.battle(c, boss, t);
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
    start(run.day, run.level, run.rules);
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
for (const id of ['music', 'sound']) {
  $(id).onclick = () => {
    if (id === 'music') mixer.toggleMusic();
    else mixer.toggleEffects();
    save('sound', mixer.effectsEnabled ? 'on' : 'off');
    save('music', mixer.musicEnabled ? 'on' : 'off');
    audioLabels();
    if (!run)
      toast(
        id === 'music'
          ? mixer.musicEnabled
            ? tr('Музика у грі ввімкнена', 'In-game music on')
            : tr('Музика вимкнена', 'Music off')
          : mixer.effectsEnabled
            ? tr('Ефекти ввімкнені', 'Effects on')
            : tr('Ефекти вимкнені', 'Effects off')
      );
    $(id).blur();
  };
}
$('help').onclick = () => showPanel('help');
$('campaign').onclick = $('map').onclick = openMap;
$('start').onclick = () => start(hasChallenge ? challengeDay : '', 0, hasChallenge ? challengeRules : RULES);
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
    mixer.schedule();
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
