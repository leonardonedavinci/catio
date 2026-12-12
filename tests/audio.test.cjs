const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GameAudio, songs } = require('../audio.js');

// Record scheduled voices in place of speaker output. The musical clock is
// independent of animation frames and may initially be suspended.
function instrument() {
  const mixer = new GameAudio(true, true);
  const output = [];
  mixer.ctx = { currentTime: 0, state: 'suspended', resume: async () => {} };
  mixer.bus = (gain) => ({
    level: gain,
    gain: {
      setTargetAtTime() {},
      setValueAtTime(v) {
        this.value = v;
      },
    },
  });
  mixer.tone = (bus, t, type, hz, duration, level) => output.push({ bus, t, type, hz, duration, level });
  mixer.hiss = (bus, t, hz, duration, level) => mixer.tone(bus, t, 'noise', hz, duration, level);
  return { mixer, output };
}

test('All eight scores loop with finite notes, swing and distinct melodies', () => {
  const melodies = new Set();
  for (const id of [1, 2, 3, 4, 5, 6, 'classic', 'daily']) {
    const { mixer, output } = instrument();
    mixer.setScene('play', id);
    assert.equal(mixer.song, songs[id]);
    const cycle = (128 * 30) / mixer.song.bpm;
    for (let i = 1; i < 128; i++) {
      mixer.ctx.currentTime = mixer.next - 0.1;
      mixer.schedule();
    }
    assert.equal(mixer.step, 0);
    assert.ok(Math.abs(mixer.next - 0.05 - cycle) < 1e-6);
    for (const n of output) {
      assert.equal(n.bus, mixer.band);
      assert.ok(n.t >= 0 && n.t < cycle + 1 && n.level > 0 && n.hz > 0 && n.hz < 12000 && n.duration > 0);
    }
    melodies.add(mixer.song.bars.map((b) => b[1]).join(''));
  }
  assert.equal(melodies.size, 8);
});

test('Start queues during audio unlock, channels mute independently, and pausing stops scheduling', () => {
  const { mixer, output } = instrument();
  mixer.setScene('play', 2);
  const first = mixer.band;
  mixer.effect('start');
  assert.equal(output.filter((n) => n.bus === mixer.fx).length, 4);
  assert.ok(Math.abs(20 * Math.log10(mixer.fx.level) - 12) < 1e-6);
  mixer.toggleEffects();
  output.length = 0;
  mixer.effect('jump');
  assert.equal(output.length, 0);
  assert.equal(mixer.band, first);
  mixer.toggleMusic();
  assert.equal(first.gain.value, 0);
  mixer.toggleEffects();
  mixer.effect('jump');
  assert.ok(output.length > 0 && output.every((n) => n.bus === mixer.fx));
  mixer.toggleMusic();
  mixer.setScene('paused');
  output.length = 0;
  mixer.ctx.currentTime = 20;
  mixer.schedule();
  assert.equal(output.length, 0);
  mixer.setScene('play');
  assert.ok(output.length > 0 && output.every((n) => n.t >= 20 && n.bus === mixer.band));
  assert.equal(mixer.song, songs[2]);
  mixer.setScene('won');
  assert.equal(mixer.band, null);
  mixer.effect('won');
  assert.equal(output.at(-1).bus, mixer.fx);
  mixer.setScene('home');
  assert.equal(mixer.fx, null);
});

test('A muted start needs no audio device and blocked audio does not stop play', () => {
  const mixer = new GameAudio(false, false);
  mixer.setScene('play', 'daily');
  mixer.effect('start');
  assert.equal(mixer.ctx, undefined);
  mixer.toggleMusic();
  mixer.toggleEffects();
  mixer.schedule();
  mixer.effect('jump');
  assert.equal(mixer.ctx, undefined);
});
