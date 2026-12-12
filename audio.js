'use strict';

// Original eight-bar themes. Each cell is an eighth note. Upper case
// raises a note an octave, "-" holds it, and "." leaves a rest.
const songs = {
  1: {
    // Sunset Row
    bpm: 122,
    transpose: 0,
    swing: 0.09,
    lead: 'triangle',
    bass: '0..2.0.2',
    hats: '.x.x.x.x',
    bars: [
      ['C', 'g-e.gC-E'],
      ['G', 'D-b-g..d'],
      ['Am', 'e-gaC-E-'],
      ['F', 'a--g.f..'],
      ['Dm', 'f-af.D-C'],
      ['Em', 'b-g-e..g'],
      ['F', 'a-C-E-DC'],
      ['G', 'b--.g.de'],
    ],
  },
  2: {
    // Sorting Depot
    bpm: 136,
    transpose: 2,
    swing: 0.04,
    lead: 'square',
    bass: '0.20.2.1',
    hats: '.x.x.xxx',
    bars: [
      ['Am', 'a.ce.a-c'],
      ['Am', 'e.e-g.e.'],
      ['Dm', 'd.fa.d-f'],
      ['G', 'g-d.b.g.'],
      ['Am', 'a.Ca.e-g'],
      ['F', 'a.C-a.g.'],
      ['Dm', 'f.ad.fed'],
      ['E', 'e--.e.b.'],
    ],
  },
  3: {
    // Relay Room
    bpm: 112,
    transpose: -2,
    swing: 0,
    lead: 'sine',
    bass: '0..2..1.',
    hats: '...x.x.x',
    bars: [
      ['Am', 'e--.a..b'],
      ['F', 'C-.a..g.'],
      ['C', 'e--.g..a'],
      ['G', 'b-.g..d.'],
      ['Dm', 'a--.D..E'],
      ['Am', 'C-.a..e.'],
      ['F', 'f-ga.C..'],
      ['Em', 'b--.g-e.'],
    ],
  },
  4: {
    // Cooling Towers
    bpm: 104,
    transpose: 3,
    swing: 0.06,
    lead: 'triangle',
    bass: '0...2..1',
    hats: '.x...x.x',
    bars: [
      ['F', 'a--.g.aC'],
      ['C', 'E---.DC.'],
      ['Dm', 'f--.a.CD'],
      ['Am', 'E--C.a..'],
      ['F', 'C--.a.CE'],
      ['G', 'D---.ba.'],
      ['Em', 'g.b.e-g.'],
      ['Am', 'a---.C.g'],
    ],
  },
  5: {
    // Release Line
    bpm: 148,
    transpose: 2,
    swing: 0,
    lead: 'square',
    bass: '0.020.12',
    hats: '.xxx.x.x',
    bars: [
      ['Dm', 'd-a.fa-D'],
      ['F', 'C-a.f-Ca'],
      ['C', 'g-eg.C-E'],
      ['G', 'D--b.g..'],
      ['Dm', 'd.faD-a.'],
      ['Am', 'e-a.C-E.'],
      ['F', 'F-E.C-a.'],
      ['G', 'b.g-D-..'],
    ],
  },
  6: {
    // Cache Dragon
    bpm: 156,
    transpose: -3,
    swing: 0,
    lead: 'square',
    bass: '002.0.21',
    hats: '.x.xxx.x',
    bars: [
      ['Am', 'a.e.a-Cb'],
      ['E', 'b-e.b.e.'],
      ['F', 'a.f.a-EC'],
      ['E', 'b--.e.e.'],
      ['Dm', 'D-a.f-ad'],
      ['Am', 'C-a.e-a.'],
      ['F', 'f.ag.C-a'],
      ['E', 'b.e.b---'],
    ],
  },
  classic: {
    bpm: 132,
    transpose: -2,
    swing: 0.08,
    lead: 'triangle',
    bass: '0.2.0..2',
    hats: '.x.x.x.x',
    bars: [
      ['C', 'e.ge.C-g'],
      ['Dm', 'a-f-d..f'],
      ['G', 'g.bd.g-b'],
      ['C', 'C--.g.e.'],
      ['F', 'f.aC.a-f'],
      ['Em', 'g-e-b..g'],
      ['Dm', 'a.Ca.f-d'],
      ['G', 'g--.b.d.'],
    ],
  },
  daily: {
    bpm: 126,
    transpose: 1,
    swing: 0.11,
    lead: 'sine',
    bass: '0..2.1.2',
    hats: '...x.xxx',
    bars: [
      ['F', 'c-fa.C-a'],
      ['G', 'b.g-d.g.'],
      ['Am', 'e--.a-CE'],
      ['C', 'G-E.C...'],
      ['F', 'a-Ca.f-a'],
      ['G', 'b-Db.g-b'],
      ['Em', 'E-bg.e-g'],
      ['Am', 'a--.C-a.'],
    ],
  },
};
const triads = {
  C: [0, 4, 7],
  Dm: [2, 5, 9],
  E: [4, 8, 11],
  Em: [4, 7, 11],
  F: [5, 9, 12],
  G: [-5, -1, 2],
  Am: [-3, 0, 4],
};
const scaleNotes = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, C: 12, D: 14, E: 16, F: 17, G: 19 };
const pitch = (semitones) => 261.625565 * 2 ** (semitones / 12);
const BOOST = 10 ** (12 / 20);

class GameAudio {
  constructor(effectsEnabled, musicEnabled) {
    this.effectsEnabled = effectsEnabled;
    this.musicEnabled = musicEnabled;
    this.playing = false;
    this.step = 0;
  }
  // Called on user gestures only. Queue the first notes even if Firefox is
  // still resuming the context. Its clock starts when playback is allowed.
  unlock() {
    if (!this.effectsEnabled && !this.musicEnabled) return;
    try {
      if (!this.ctx) {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const master = ctx.createDynamicsCompressor();
        master.threshold.value = -6;
        master.knee.value = 3;
        master.ratio.value = 12;
        master.attack.value = 0.002;
        master.release.value = 0.12;
        master.connect(ctx.destination);
        const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        this.ctx = ctx;
        this.master = master;
        this.noise = noise;
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch {
      /* The game is also playable without Web Audio. */
    }
  }
  bus(gain) {
    const node = this.ctx.createGain();
    node.gain.value = gain;
    node.connect(this.master);
    return node;
  }
  // Fade the old bus, including any scheduled notes. A new bus prevents
  // a quick unmute or retry from bringing back the previous notes.
  fade(bus) {
    if (!bus) return;
    const t = this.ctx.currentTime;
    bus.gain.setTargetAtTime(0, t, 0.004);
    bus.gain.setValueAtTime(0, t + 0.03);
  }
  setScene(mode, track) {
    this.playing = mode === 'play';
    if (track) {
      this.song = songs[track];
      this.step = 0;
    }
    if (!this.playing || track) {
      this.fade(this.band);
      this.band = null;
      if (mode !== 'won' && mode !== 'lost') {
        this.fade(this.fx);
        this.fx = null;
      }
    }
    if (this.playing) this.enable();
  }
  enable() {
    this.unlock();
    if (!this.ctx) return;
    if (this.effectsEnabled && !this.fx) this.fx = this.bus(BOOST);
    if (this.musicEnabled && this.playing && !this.band) {
      this.band = this.bus(1);
      this.next = this.ctx.currentTime + 0.05;
      this.schedule();
    }
  }
  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) this.enable();
    else {
      this.fade(this.band);
      this.band = null;
    }
  }
  toggleEffects() {
    this.effectsEnabled = !this.effectsEnabled;
    if (this.effectsEnabled) {
      this.enable();
      this.effect('unmute');
    } else {
      this.fade(this.fx);
      this.fx = null;
    }
  }
  // The short attack avoids clicks. The body and release give small
  // speakers time to reproduce the pitch before it fades out.
  tone(bus, time, type, hz, duration, level, endHz = hz) {
    const osc = this.ctx.createOscillator(),
      amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, time);
    if (endHz !== hz) osc.frequency.exponentialRampToValueAtTime(endHz, time + duration * 0.82);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(level, time + 0.004);
    amp.gain.exponentialRampToValueAtTime(level * 0.46, time + duration * 0.47);
    amp.gain.exponentialRampToValueAtTime(0.00005, time + duration);
    osc.connect(amp).connect(bus);
    osc.start(time);
    osc.stop(time + duration);
  }
  hiss(bus, time, hz, duration, level) {
    const src = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      amp = this.ctx.createGain();
    src.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(level, time + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    src.connect(filter).connect(amp).connect(bus);
    src.start(time);
    src.stop(time + duration);
  }
  // Schedule ahead on the audio clock instead of timing music with frames.
  schedule() {
    if (!this.band) return;
    const now = this.ctx.currentTime,
      song = this.song,
      eighth = 30 / song.bpm;
    if (this.next < now) this.next = now + 0.01;
    while (this.next < now + 0.22) {
      this.beat(this.next, this.step, eighth);
      this.next += eighth * (1 + (this.step % 2 ? -1 : 1) * song.swing);
      this.step = (this.step + 1) % (16 * 8);
    }
  }
  beat(t, step, unit) {
    const song = this.song,
      bus = this.band,
      i = step % 8,
      bar = Math.floor(step / 8);
    // Answer the opening eight bars with a reordered phrase, a countermelody
    // and a little drum fill on the turnaround.
    const [chord, line] = song.bars[[0, 1, 2, 3, 4, 5, 6, 7, 4, 5, 2, 3, 0, 1, 6, 7][bar]];
    const notes = triads[chord],
      freq = (n) => pitch(n + song.transpose);
    const bass = song.bass[i];
    if (bass !== '.') this.tone(bus, t, 'triangle', freq(notes[bass] - 12), unit * 1.52, 0.066);
    if (i === 0 || i === 4 || (i === 7 && bar % 4 === 3)) this.tone(bus, t, 'sine', 158, 0.145, 0.082, 52);
    if (i === 2 || i === 6) {
      this.hiss(bus, t, 1860, 0.132, 0.058);
      this.tone(bus, t, 'triangle', 238, 0.093, 0.028, 140);
    }
    if (song.hats[i] === 'x' || (i >= 5 && bar === 15)) this.hiss(bus, t, 6200, 0.063, 0.032);
    if (i % 2 === 1) {
      const n = notes[[1, 2, 0, 2][(i - 1) / 2]];
      this.tone(bus, t, 'triangle', freq(n + (bar >= 8 ? 12 : 0)), unit * 1.35, 0.025);
    }
    if (line[i] in scaleNotes) {
      let count = 1;
      while (line[i + count] === '-') count++;
      const hz = freq(scaleNotes[line[i]]),
        length = (count + 0.45) * unit;
      const level = song.lead === 'square' ? 0.021 : song.lead === 'sine' ? 0.058 : 0.061;
      this.tone(bus, t, song.lead, hz, length, level);
      if (song.lead === 'sine') this.tone(bus, t, 'triangle', hz * 2, length * 0.58, 0.017);
      if (song.lead !== 'square') this.tone(bus, t, 'square', hz, length * 0.65, 0.005);
      if (song === songs[3] || bar >= 8) this.tone(bus, t + unit * 1.5, 'sine', hz, unit, 0.012);
    }
  }
  effect(name, chain = 1) {
    const bus = this.fx;
    if (!bus) return;
    const t = this.ctx.currentTime;
    const tuning = 2 ** ((this.song?.transpose || 0) / 12);
    const tone = (hz, end, duration, level = 0.032, wave = 'triangle', delay = 0) =>
      this.tone(bus, t + delay, wave, hz, duration, level, end);
    const noise = (hz, duration, level, delay = 0) => this.hiss(bus, t + delay, hz, duration, level);
    const notes = (freqs, spacing = 0.08, level = 0.025, wave = 'square') => {
      freqs.forEach((f, i) => this.tone(bus, t + i * spacing, wave, f * tuning, spacing * 1.94, level));
    };
    switch (name) {
      case 'start':
        notes([330, 494, 660, 988], 0.078, 0.024);
        break;
      case 'unmute':
        notes([523, 784], 0.08, 0.026);
        break;
      case 'jump':
        tone(254, 625, 0.165, 0.035);
        tone(295, 590, 0.108, 0.012, 'square');
        break;
      case 'double':
        tone(456, 930, 0.148, 0.038);
        notes([659, 988], 0.055, 0.019);
        break;
      case 'land':
        tone(185, 78, 0.115, 0.036);
        noise(1150, 0.072, 0.022);
        break;
      case 'metal':
        tone(282, 140, 0.13);
        tone(737, 730, 0.134, 0.015, 'sine', 0.023);
        noise(2780, 0.078, 0.018);
        break;
      case 'dash':
        noise(2600, 0.212, 0.048);
        tone(620, 114, 0.184, 0.039);
        break;
      case 'belt':
        notes([175, 131, 175, 131], 0.05, 0.029, 'triangle');
        noise(1990, 0.06, 0.04);
        noise(1760, 0.055, 0.034, 0.1);
        break;
      case 'windup':
        tone(205, 710, 0.335, 0.027, 'sine');
        break;
      case 'spring':
        tone(178, 910, 0.255, 0.045);
        tone(458, 1140, 0.16, 0.017, 'square', 0.065);
        break;
      case 'fan':
        noise(1240, 0.43, 0.062);
        tone(175, 765, 0.436, 0.034);
        notes([330, 494, 660], 0.064, 0.025, 'sine');
        break;
      case 'echo':
        notes([523, 660, 784], 0.078, 0.039, 'triangle');
        tone(660 * tuning, 660 * tuning, 0.19, 0.02, 'sine', 0.275);
        tone(784 * tuning, 784 * tuning, 0.21, 0.014, 'sine', 0.352);
        break;
      case 'stamp':
        notes([440, 660, 880, 1108, 1319], 0.083, 0.024);
        break;
      case 'wave':
        noise(520, 0.394, 0.071);
        tone(230, 70, 0.46, 0.046);
        tone(126, 66, 0.31, 0.017, 'square', 0.08);
        break;
      case 'charge':
        tone(123, 330, 0.52, 0.021, 'square');
        break;
      case 'rush':
        noise(890, 0.41, 0.059);
        break;
      case 'open':
        notes([659, 988], 0.095, 0.031, 'triangle');
        break;
      case 'stun':
        notes([131, 196, 262], 0.082, 0.031);
        break;
      case 'bit': {
        const f = [660, 784, 880, 988, 1175, 1320, 1568, 1760][(chain - 1) % 8] * tuning;
        tone(f, f, 0.115, 0.036);
        if (chain % 8 === 0) tone(f * 0.5, f * 0.5, 0.16, 0.018, 'sine', 0.062);
        break;
      }
      case 'squash':
        tone(483, 87, 0.156, 0.033, 'square');
        noise(1300, 0.128, 0.045);
        break;
      case 'dragon':
        tone(242, 66, 0.31, 0.053);
        noise(790, 0.28, 0.079);
        notes([392, 330, 262], 0.068, 0.022);
        break;
      case 'checkpoint':
        notes([523, 660, 784, 1047], 0.076, 0.023);
        break;
      case 'hurt':
        notes([233, 175, 117], 0.09, 0.032);
        break;
      case 'lost':
        notes([196, 165, 123, 98], 0.16, 0.045, 'triangle');
        break;
      case 'won':
        notes([262, 330, 392, 523, 659, 784, 1047, 1319], 0.115, 0.026);
        break;
    }
  }
}

if (typeof module !== 'undefined') module.exports = { GameAudio, songs };
