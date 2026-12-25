/* ==========================================================================
   跨年烟花 · 声音
   Everything is synthesised live with the Web Audio API — no audio files.
   - a warm, festive 16-bar loop in D major (112 BPM): celesta, airy lead,
     pads, bass, soft kit and sleigh-bell glints
   - light, airy firework booms with a low thump and a delayed crackle
   ========================================================================== */
(function () {
  'use strict';

  const MASTER_GAIN = 1.0;
  const MUSIC_BUS_GAIN = 1.0;
  const SFX_BUS_GAIN = 0.92;
  const REVERB_RETURN_GAIN = 0.27;
  const BPM = 112;
  const STEP_DUR = 60 / BPM / 4; // 16th note
  const BAR_STEPS = 16;
  const BARS = 16;
  const LOOP_STEPS = BAR_STEPS * BARS;
  const LOOP_DUR = LOOP_STEPS * STEP_DUR;

  const LEVELS = {
    pad: 0.029,
    celesta: 0.068,
    flute: 0.075,
    bass: 0.12,
    kick: 0.185,
    snare: 0.072,
    hat: 0.032,
    shaker: 0.010,
    sleigh: 0.026
  };

  const CHORDS = {
    D: { pad: [50, 57, 62, 66, 69], bass: 38, fifth: 45, arp: [74, 78, 81, 86, 81, 78, 81, 86] },
    Bm: { pad: [47, 54, 59, 62, 66], bass: 35, fifth: 42, arp: [71, 74, 78, 83, 78, 74, 78, 83] },
    G: { pad: [43, 50, 55, 59, 62, 66], bass: 43, fifth: 50, arp: [67, 71, 74, 79, 74, 71, 74, 79] },
    A: { pad: [45, 52, 57, 61, 64, 66], bass: 45, fifth: 52, arp: [69, 73, 76, 81, 76, 73, 76, 81] },
    'F#m': { pad: [42, 49, 54, 57, 61, 64], bass: 42, fifth: 49, arp: [66, 69, 73, 78, 73, 69, 73, 78] },
    Em: { pad: [40, 47, 55, 62, 64], bass: 40, fifth: 47, arp: [64, 67, 71, 76, 71, 67, 71, 76] }
  };

  const PROG = ['D', 'Bm', 'G', 'A', 'F#m', 'Bm', 'Em', 'A', 'D', 'Bm', 'G', 'A', 'F#m', 'Bm', 'G', 'A'];

  // [midi, beats] for each of the 16 bars; every bar adds up to 4 beats.
  const MELODY = [
    [[81, 2], [78, 1], [81, 1]],
    [[83, 2], [81, 1], [78, 1]],
    [[79, 2], [83, 1], [81, 1]],
    [[76, 2], [73, 1], [76, 1]],
    [[78, 2], [81, 1], [85, 1]],
    [[83, 2], [81, 1], [78, 1]],
    [[79, 2], [76, 1], [74, 1]],
    [[76, 2], [81, 1], [85, 1]],
    [[86, 1], [81, 1], [78, 1], [81, 1]],
    [[83, 1], [86, 1], [83, 2]],
    [[79, 1], [83, 1], [86, 1], [83, 1]],
    [[81, 1], [76, 1], [73, 1], [76, 1]],
    [[78, 1], [81, 1], [85, 1], [81, 1]],
    [[83, 1], [78, 1], [74, 1], [78, 1]],
    [[79, 1], [83, 1], [86, 1], [83, 1]],
    [[81, 1.5], [76, 0.5], [73, 1], [76, 1]]
  ];

  // Precompute where each lead phrase begins, in 16th-note steps.
  const LEAD_EVENTS = MELODY.map(notes => {
    let step = 0;
    return notes.map(([midi, beats]) => {
      const ev = { step: Math.round(step * 4), midi, beats };
      step += beats;
      return ev;
    });
  });

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Reusable noise / space buffers ---------- */

  function makeNoiseBuffer(ctx, seconds) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    const r = rng(7731);
    for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
    return buf;
  }

  function makeImpulse(ctx, seconds, decay) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    const r = rng(2027);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Sparse, slightly darkened tail: a large quiet hall, not a cathedral.
        const n = r() * 2 - 1;
        d[i] = n * Math.pow(1 - t, decay) * (0.56 + 0.44 * Math.sin(t * 13.0 + ch));
      }
      // Let the very first milliseconds breathe so transients stay crisp.
      for (let i = 0; i < Math.min(len, 300); i++) d[i] *= i / 300;
    }
    return buf;
  }

  /* ---------- Graph ---------- */

  function buildGraph(ctx, offline) {
    const master = ctx.createGain();
    master.gain.value = offline ? 1 : 0.0001;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 16;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.006;
    comp.release.value = 0.22;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.5;

    master.connect(comp);
    comp.connect(ctx.destination);
    comp.connect(analyser);

    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx, 2.6, 3.0);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = REVERB_RETURN_GAIN;
    convolver.connect(reverbReturn);
    reverbReturn.connect(master);

    const musicVerbIn = ctx.createGain();
    musicVerbIn.gain.value = 0.88;
    musicVerbIn.connect(convolver);

    const sfxVerbIn = ctx.createGain();
    sfxVerbIn.gain.value = 0.52;
    sfxVerbIn.connect(convolver);

    const musicBus = ctx.createGain();
    musicBus.gain.value = MUSIC_BUS_GAIN;
    musicBus.connect(master);

    const sfxBus = ctx.createGain();
    sfxBus.gain.value = SFX_BUS_GAIN;
    sfxBus.connect(master);

    return {
      ctx, offline: !!offline, master, comp, analyser, convolver, reverbReturn,
      musicVerbIn, sfxVerbIn, musicBus, sfxBus,
      noiseBuffer: makeNoiseBuffer(ctx, 2),
      meterArray: new Float32Array(analyser.fftSize)
    };
  }

  /* ---------- Connecting helpers ---------- */

  function panNode(ctx, pan) {
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan || 0, -1, 1);
      return p;
    }
    return ctx.createGain();
  }

  function routeMusic(g, source, pan) {
    const p = panNode(g.ctx, pan || 0);
    source.connect(p);
    p.connect(g.musicBus);
    p.connect(g.musicVerbIn);
    return p;
  }

  function routeSfx(g, source, pan) {
    const p = panNode(g.ctx, pan || 0);
    source.connect(p);
    p.connect(g.sfxBus);
    p.connect(g.sfxVerbIn);
    return p;
  }

  /* ---------- Music instruments ---------- */

  function playCelesta(g, midi, t, velocity, pan) {
    const ctx = g.ctx;
    const f = midiHz(midi);
    const out = ctx.createGain();
    const peak = LEVELS.celesta * velocity;

    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.003;
    const o3 = ctx.createOscillator(); o3.type = 'triangle'; o3.frequency.value = f * 3.012;
    const g1 = ctx.createGain(); g1.gain.value = 1;
    const g2 = ctx.createGain(); g2.gain.value = 0.22;
    const g3 = ctx.createGain(); g3.gain.value = 0.055;
    o1.connect(g1); o2.connect(g2); o3.connect(g3);
    g1.connect(out); g2.connect(out); g3.connect(out);

    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(peak, t + 0.006);
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.34), t + 0.16);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);

    routeMusic(g, out, pan || 0);
    const stop = t + 1.42;
    [o1, o2, o3].forEach(o => { o.start(t); o.stop(stop); });
  }

  function playFlute(g, midi, t, dur, velocity, pan) {
    const ctx = g.ctx;
    const f = midiHz(midi);
    const out = ctx.createGain();
    const peak = LEVELS.flute * velocity;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2700;
    lp.Q.value = 0.35;

    const s1 = ctx.createOscillator(); s1.type = 'triangle'; s1.frequency.value = f;
    const s2 = ctx.createOscillator(); s2.type = 'sine'; s2.frequency.value = f * 2.001;
    const g1 = ctx.createGain(); g1.gain.value = 0.78;
    const g2 = ctx.createGain(); g2.gain.value = 0.16;
    s1.connect(g1); s2.connect(g2);
    g1.connect(lp); g2.connect(lp); lp.connect(out);

    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(peak, t + 0.055);
    out.gain.linearRampToValueAtTime(peak * 0.8, t + 0.22);
    const holdEnd = Math.max(t + 0.26, t + dur - 0.12);
    out.gain.setValueAtTime(peak * 0.8, holdEnd);
    out.gain.exponentialRampToValueAtTime(0.0001, holdEnd + 0.24);

    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 4.8;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 5.5;
    lfo.connect(lfoGain);
    lfoGain.connect(s1.detune);
    lfoGain.connect(s2.detune);

    routeMusic(g, out, pan || 0);
    const stop = holdEnd + 0.28;
    [s1, s2, lfo].forEach(o => { o.start(t); o.stop(stop); });
  }

  function playPad(g, notes, t, dur) {
    const ctx = g.ctx;
    const count = notes.length;
    const peak = LEVELS.pad * (4.8 / Math.sqrt(count));
    for (let i = 0; i < count; i++) {
      const f = midiHz(notes[i]);
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 980;
      lp.Q.value = 0.4;

      const a = ctx.createOscillator(); a.type = 'triangle'; a.frequency.value = f; a.detune.value = -4;
      const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = f * 1.002; b.detune.value = 4;
      const ga = ctx.createGain(); ga.gain.value = 0.58;
      const gb = ctx.createGain(); gb.gain.value = 0.46;
      a.connect(ga); b.connect(gb); ga.connect(lp); gb.connect(lp); lp.connect(out);

      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(peak, t + 0.52);
      out.gain.setValueAtTime(peak, Math.max(t + 0.54, t + dur - 0.25));
      out.gain.linearRampToValueAtTime(0.0001, t + dur + 0.55);

      const pan = ((i / Math.max(1, count - 1)) - 0.5) * 0.65;
      routeMusic(g, out, pan);
      [a, b].forEach(o => { o.start(t); o.stop(t + dur + 0.62); });
    }
  }

  function playBass(g, midi, t, dur, velocity) {
    const ctx = g.ctx;
    const f = midiHz(midi);
    const peak = LEVELS.bass * (velocity == null ? 1 : velocity);
    const out = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 250;
    lp.Q.value = 0.3;

    const s1 = ctx.createOscillator(); s1.type = 'sine'; s1.frequency.value = f;
    const s2 = ctx.createOscillator(); s2.type = 'triangle'; s2.frequency.value = f * 2.001;
    const g1 = ctx.createGain(); g1.gain.value = 0.9;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    s1.connect(g1); s2.connect(g2); g1.connect(lp); g2.connect(lp); lp.connect(out);

    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(peak, t + 0.018);
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.7), t + 0.14);
    out.gain.setValueAtTime(peak * 0.68, Math.max(t + 0.15, t + dur - 0.06));
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);

    routeMusic(g, out, 0);
    [s1, s2].forEach(o => { o.start(t); o.stop(t + dur + 0.14); });
  }

  function noiseSource(g, t, dur, offset) {
    const src = g.ctx.createBufferSource();
    src.buffer = g.noiseBuffer;
    src.start(t, offset == null ? 0 : offset, dur);
    return src;
  }

  function playKick(g, t, velocity) {
    const ctx = g.ctx;
    const v = velocity == null ? 1 : velocity;
    const peak = LEVELS.kick * v;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.13);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(peak, t + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(out);
    routeMusic(g, out, 0);
    o.start(t); o.stop(t + 0.38);

    // A barely-there felt click gives the soft kick some definition.
    const n = noiseSource(g, t, 0.035, 0.3);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1300;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(peak * 0.13, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    n.connect(hp); hp.connect(ng); routeMusic(g, ng, 0);
  }

  function playSnare(g, t, velocity) {
    const ctx = g.ctx;
    const v = velocity == null ? 1 : velocity;
    const peak = LEVELS.snare * v;

    const n = noiseSource(g, t, 0.24, 0.45);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1650; bp.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(peak, t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    n.connect(bp); bp.connect(ng); routeMusic(g, ng, 0.04);

    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.07);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(peak * 0.55, t + 0.006);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.105);
    o.connect(og); routeMusic(g, og, -0.04);
    o.start(t); o.stop(t + 0.12);
  }

  function playHat(g, t, velocity, open) {
    const ctx = g.ctx;
    const v = velocity == null ? 1 : velocity;
    const dur = open ? 0.14 : 0.045;
    const n = noiseSource(g, t, dur + 0.015, 0.7);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7400;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(LEVELS.hat * v, t + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(hp); hp.connect(ng); routeMusic(g, ng, 0.24);
  }

  function playShaker(g, t, velocity) {
    const ctx = g.ctx;
    const v = velocity == null ? 1 : velocity;
    const n = noiseSource(g, t, 0.065, 1.1);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(LEVELS.shaker * v, t + 0.008);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(hp); hp.connect(ng); routeMusic(g, ng, -0.28);
  }

  function playSleigh(g, t, pan, velocity) {
    const ctx = g.ctx;
    const v = velocity == null ? 1 : velocity;
    const out = ctx.createGain();
    const peak = LEVELS.sleigh * v;
    const partials = [2980, 3970, 4910];
    const gains = [1, 0.52, 0.3];
    for (let i = 0; i < partials.length; i++) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = partials[i];
      const og = ctx.createGain(); og.gain.value = gains[i];
      o.connect(og); og.connect(out);
      o.start(t + i * 0.007); o.stop(t + 0.58);
    }
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(peak, t + 0.005);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
    routeMusic(g, out, pan || 0.26);
  }

  /* ---------- Sequencer: one 16th-note step of the loop ---------- */

  function scheduleMusicStep(g, step, t) {
    const bar = Math.floor(step / BAR_STEPS) % BARS;
    const s = step % BAR_STEPS;
    const chord = CHORDS[PROG[bar]];

    if (s === 0) {
      playPad(g, chord.pad, t, BAR_STEPS * STEP_DUR);
    }

    // Bass: root on 1 & 3 with a gentle fifth pickup.
    if (s === 0) playBass(g, chord.bass, t, 0.42, 1.0);
    else if (s === 4) playBass(g, chord.bass, t, 0.24, 0.82);
    else if (s === 6) playBass(g, chord.fifth, t, 0.21, 0.7);
    else if (s === 8) playBass(g, chord.bass, t, 0.4, 0.96);
    else if (s === 12) playBass(g, chord.bass, t, 0.24, 0.82);
    else if (s === 14) playBass(g, chord.fifth, t, 0.21, 0.7);

    // Celesta arpeggio on the 8th notes.
    if (s % 2 === 0) {
      const idx = s / 2;
      const midi = chord.arp[idx];
      const accent = idx === 0 || idx === 4 ? 1.0 : (idx === 2 || idx === 6 ? 0.82 : 0.7);
      const lift = (bar === 0 && idx === 0) ? 1.14 : 1;
      playCelesta(g, midi, t + 0.002, accent * lift, (idx % 2 === 0 ? -0.26 : 0.24));
    }

    // Airy lead; the first bar leaves space for the arpeggio to introduce itself.
    if (bar >= 1) {
      const evs = LEAD_EVENTS[bar];
      for (let i = 0; i < evs.length; i++) {
        if (evs[i].step === s) {
          playFlute(g, evs[i].midi, t + 0.004, evs[i].beats * 4 * STEP_DUR * 0.94, bar >= 8 ? 0.95 : 0.88, 0.08);
        }
      }
    }

    // Soft kit.
    if (s === 0 || s === 8) playKick(g, t, s === 0 ? 1.0 : 0.86);
    if (s === 4 || s === 12) playSnare(g, t, s === 4 ? 0.9 : 1.0);
    if (s === 2 || s === 6 || s === 10 || s === 14) playHat(g, t, s === 14 ? 0.95 : 0.8, s === 14);
    if (bar >= 4 && (s % 2 === 1)) playShaker(g, t, 0.75 + (s % 4 === 3 ? 0.25 : 0));
    if (s === 4 || s === 12) {
      playSleigh(g, t + 0.01, s === 4 ? 0.28 : -0.28, bar % 2 === 0 ? 0.9 : 0.7);
    }
    if (bar >= 8 && s === 10) playSleigh(g, t + 0.01, 0.18, 0.42);
  }

  /* ---------- Firework sound effect ---------- */

  function playExplosion(g, opts) {
    const ctx = g.ctx;
    const o = opts || {};
    const strength = o.strength == null ? 1 : o.strength;
    const t = o.at != null ? o.at : ctx.currentTime + 0.012;
    const pan = clamp(o.pan == null ? 0 : o.pan, -1, 1);
    const offset = (Math.random() * 1.1);

    const p = panNode(ctx, pan);
    p.connect(g.sfxBus);
    p.connect(g.sfxVerbIn);

    // Airy low boom.
    const boomSrc = noiseSource(g, t, 0.78, offset);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(540, t);
    lp.frequency.exponentialRampToValueAtTime(140, t + 0.45);
    lp.Q.value = 0.45;
    const boomG = ctx.createGain();
    boomG.gain.setValueAtTime(0.0001, t);
    boomG.gain.linearRampToValueAtTime(0.19 * strength, t + 0.008);
    boomG.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    boomSrc.connect(lp); lp.connect(boomG); boomG.connect(p);

    // Low, soft thump.
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(112, t);
    thump.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const thumpG = ctx.createGain();
    thumpG.gain.setValueAtTime(0.0001, t);
    thumpG.gain.linearRampToValueAtTime(0.15 * strength, t + 0.014);
    thumpG.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    thump.connect(thumpG); thumpG.connect(p);
    thump.start(t); thump.stop(t + 0.42);

    // Delayed papery crackle scatter.
    const crack = noiseSource(g, t + 0.065, 0.5, offset + 0.5);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1450;
    const crackG = ctx.createGain();
    crackG.gain.setValueAtTime(0.0001, t + 0.065);
    crackG.gain.linearRampToValueAtTime(0.065 * strength, t + 0.082);
    crackG.gain.exponentialRampToValueAtTime(0.0001, t + 0.57);
    crack.connect(hp); hp.connect(crackG); crackG.connect(p);

    // A whisper of bright sparkle, never a harsh tick.
    const fizz = noiseSource(g, t + 0.11, 0.38, offset + 0.9);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3600; bp.Q.value = 1.1;
    const fizzG = ctx.createGain();
    fizzG.gain.setValueAtTime(0.0001, t + 0.11);
    fizzG.gain.linearRampToValueAtTime(0.034 * strength, t + 0.135);
    fizzG.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    fizz.connect(bp); bp.connect(fizzG); fizzG.connect(p);
  }

  /* ---------- Gesture feedback sounds (kept deliberately quiet) ---------- */

  function playGesturePull(g, opts) {
    const ctx = g.ctx;
    const t = ctx.currentTime + 0.012;
    const pan = clamp((opts && opts.pan) || 0, -1, 1);
    const p = panNode(ctx, pan);
    p.connect(g.sfxBus);
    p.connect(g.sfxVerbIn);
    // Air drawn toward the palm: a soft, rising band-passed breath.
    const src = noiseSource(g, t, 0.7, Math.random() * 0.4);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.3;
    bp.frequency.setValueAtTime(180, t);
    bp.frequency.exponentialRampToValueAtTime(760, t + 0.5);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(0.075, t + 0.22);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.66);
    src.connect(bp); bp.connect(ng); ng.connect(p);
    // A low, quiet hum gives the pull some weight.
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(62, t);
    o.frequency.exponentialRampToValueAtTime(102, t + 0.44);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.055, t + 0.16);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    o.connect(og); og.connect(p);
    o.start(t); o.stop(t + 0.68);
  }

  function playGestureSparkle(g, opts) {
    const ctx = g.ctx;
    const t = ctx.currentTime + 0.008;
    const pan = clamp((opts && opts.pan) || 0, -1, 1);
    const p = panNode(ctx, pan);
    p.connect(g.sfxBus);
    p.connect(g.sfxVerbIn);
    const base = [2093, 2349.3, 2637, 3136][Math.floor(Math.random() * 4)];
    [1, 1.5].forEach((mul, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.value = base * mul;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.linearRampToValueAtTime(i === 0 ? 0.018 : 0.008, t + 0.012);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + (i === 0 ? 0.42 : 0.24));
      o.connect(gn); gn.connect(p);
      o.start(t); o.stop(t + 0.45);
    });
  }

  function playGestureSwitch(g, opts) {
    const ctx = g.ctx;
    const t = ctx.currentTime + 0.01;
    const pan = clamp((opts && opts.pan) || 0, -1, 1);
    const p = panNode(ctx, pan);
    p.connect(g.sfxBus);
    p.connect(g.sfxVerbIn);
    const pal = (opts && opts.palette) || 'red';
    const roots = { red: 64, gold: 67, blue: 69, purple: 72 };
    const root = roots[pal] || 64;
    [0, 4, 7, 12].forEach((semi, i) => {
      const at = t + i * 0.055;
      const f = midiHz(root + semi);
      const o = ctx.createOscillator();
      o.type = i === 3 ? 'sine' : 'triangle';
      o.frequency.value = f;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.0001, at);
      gn.gain.linearRampToValueAtTime(0.055 / (1 + i * 0.15), at + 0.012);
      gn.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * 2.004;
      const g2 = ctx.createGain();
      g2.gain.value = 0.25;
      o2.connect(g2); g2.connect(gn);
      o.connect(gn); gn.connect(p);
      o.start(at); o2.start(at); o.stop(at + 0.5); o2.stop(at + 0.5);
    });
  }

  function playGestureCombo(g, opts) {
    const ctx = g.ctx;
    const t = ctx.currentTime + 0.01;
    const notes = [60, 64, 67, 72, 76, 79, 84];
    notes.forEach((m, i) => {
      const at = t + i * 0.075;
      const f = midiHz(m + 12);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = f * 2.002;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.0001, at);
      gn.gain.linearRampToValueAtTime(0.036, at + 0.015);
      gn.gain.exponentialRampToValueAtTime(0.0001, at + 0.8);
      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      o2.connect(g2); g2.connect(gn);
      o.connect(gn); gn.connect(g.sfxBus); gn.connect(g.sfxVerbIn);
      o.start(at); o2.start(at); o.stop(at + 0.85); o2.stop(at + 0.85);
    });
  }

  /* ---------- Live state ---------- */

  const live = {
    graph: null,
    soundOn: true,
    musicScheduled: false,
    timer: null,
    stepIndex: 0,
    nextStepTime: 0,
    lastExplosionAt: -10,
    lastExplosionStrength: 0,
    started: false,
    recordDest: null
  };

  function rampMaster(target, seconds) {
    if (!live.graph) return;
    const g = live.graph.master.gain;
    const now = live.graph.ctx.currentTime;
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.exponentialRampToValueAtTime(Math.max(0.0001, target), now + seconds);
    } catch (e) {
      g.value = target;
    }
  }

  function ensureAudio() {
    if (!live.graph) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        const ctx = new AC({ latencyHint: 'interactive' });
        live.graph = buildGraph(ctx, false);
        rampMaster(live.soundOn ? MASTER_GAIN : 0.0001, 0.45);
      } catch (e) {
        try {
          const ctx = new AC();
          live.graph = buildGraph(ctx, false);
          rampMaster(live.soundOn ? MASTER_GAIN : 0.0001, 0.45);
        } catch (e2) {
          live.graph = null;
          return null;
        }
      }
    }
    const ctx = live.graph.ctx;
    if (ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e) { /* ignored */ }
    }
    return live.graph;
  }

  function musicTick() {
    const g = live.graph;
    if (!g || !live.musicScheduled) return;
    const ctx = g.ctx;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (live.nextStepTime < now - 0.15) live.nextStepTime = now + 0.06;
    let guard = 0;
    while (live.nextStepTime < now + 0.32 && guard++ < 12) {
      scheduleMusicStep(g, live.stepIndex, live.nextStepTime);
      live.stepIndex = (live.stepIndex + 1) % LOOP_STEPS;
      live.nextStepTime += STEP_DUR;
    }
  }

  function startMusic(restart) {
    if (!live.soundOn) return;
    const g = ensureAudio();
    if (!g) return;
    const ctx = g.ctx;
    if (!live.timer) live.timer = setInterval(musicTick, 70);
    if (!restart && live.musicScheduled) return;
    live.started = true;
    live.musicScheduled = true;
    live.stepIndex = 0;
    live.nextStepTime = ctx.currentTime + 0.1;
    if (ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e) { /* ignored */ }
    }
    musicTick();
  }

  function restartMusic() {
    startMusic(true);
  }

  function stopMusic() {
    live.musicScheduled = false;
  }

  function setSound(on) {
    const next = !!on;
    if (next === live.soundOn) {
      if (next) { ensureAudio(); startMusic(false); rampMaster(MASTER_GAIN, 0.4); }
      return live.soundOn;
    }
    live.soundOn = next;
    if (next) {
      const g = ensureAudio();
      if (g) {
        try { g.ctx.resume(); } catch (e) { /* ignored */ }
        if (!live.started) startMusic(false);
        rampMaster(MASTER_GAIN, 0.45);
      }
    } else {
      rampMaster(0.0001, 0.12);
    }
    return live.soundOn;
  }

  function toggleSound() {
    return setSound(!live.soundOn);
  }

  function playLiveExplosion(opts) {
    const g = live.graph;
    if (!g || !live.soundOn || g.ctx.state !== 'running') return false;
    const now = g.ctx.currentTime;
    if (now - live.lastExplosionAt < 0.055) return false;
    live.lastExplosionAt = now;
    const strength = (opts && opts.strength != null) ? opts.strength : 0.8;
    live.lastExplosionStrength = strength;
    playExplosion(g, { strength, pan: opts && opts.pan != null ? opts.pan : 0 });
    return true;
  }

  function gestureSfx(kind, opts) {
    const g = live.graph;
    if (!g || !live.soundOn || g.ctx.state !== 'running') return false;
    if (kind === 'pull') playGesturePull(g, opts || {});
    else if (kind === 'sparkle') playGestureSparkle(g, opts || {});
    else if (kind === 'switch') playGestureSwitch(g, opts || {});
    else if (kind === 'combo') playGestureCombo(g, opts || {});
    return true;
  }

  // Tap the final mix (post-compressor) into a MediaStream for video recording.
  function getRecordingAudioStream() {
    const g = ensureAudio();
    if (!g) return null;
    if (g.ctx.state === 'suspended') {
      try { g.ctx.resume(); } catch (e) { /* ignored */ }
    }
    if (!live.recordDest) {
      if (typeof g.ctx.createMediaStreamDestination !== 'function') return null;
      try {
        live.recordDest = g.ctx.createMediaStreamDestination();
        g.comp.connect(live.recordDest);
      } catch (e) {
        live.recordDest = null;
        return null;
      }
    }
    return live.recordDest.stream;
  }

  function getMeter() {
    const g = live.graph;
    if (!g) return { rms: 0, peak: 0, state: 'uninitialised', soundOn: live.soundOn };
    const arr = g.meterArray;
    try {
      g.analyser.getFloatTimeDomainData(arr);
    } catch (e) {
      return { rms: 0, peak: 0, state: g.ctx.state, soundOn: live.soundOn };
    }
    let sum = 0, peak = 0;
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      sum += v * v;
      const av = v < 0 ? -v : v;
      if (av > peak) peak = av;
    }
    return {
      rms: Math.sqrt(sum / arr.length),
      peak,
      state: g.ctx.state,
      soundOn: live.soundOn,
      musicScheduled: live.musicScheduled,
      currentTime: g.ctx.currentTime
    };
  }

  function debugInfo() {
    const meter = getMeter();
    return {
      supported: !!(window.AudioContext || window.webkitAudioContext),
      initialised: !!live.graph,
      state: live.graph ? live.graph.ctx.state : 'none',
      soundOn: live.soundOn,
      musicScheduled: live.musicScheduled,
      stepIndex: live.stepIndex,
      loopDuration: LOOP_DUR,
      bpm: BPM,
      masterGain: live.graph ? live.graph.master.gain.value : 0,
      analyzer: meter
    };
  }

  /* ---------- Offline diagnostic mixdown (used only for QA; no UI impact) ---------- */

  async function renderOfflinePreview(seconds, opts) {
    const o = opts || {};
    const sampleRate = 44100;
    const length = Math.ceil((seconds || 8) * sampleRate);
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtx) throw new Error('OfflineAudioContext is not available');
    const ctx = new OfflineCtx(2, length, sampleRate);
    const g = buildGraph(ctx, true);
    const start = 0.08;
    const endAt = seconds || 8;
    let step = 0;
    let time = start;
    while (time < endAt - 0.12) {
      scheduleMusicStep(g, step % LOOP_STEPS, time);
      step++;
      time += STEP_DUR;
    }
    if (o.withSfx !== false) {
      playExplosion(g, { at: 1.25, strength: 0.82, pan: -0.35 });
      playExplosion(g, { at: 2.0, strength: 0.7, pan: 0.35 });
    }
    const buf = await ctx.startRendering();
    const dataL = buf.getChannelData(0);
    const dataR = buf.getChannelData(1);
    let sum = 0, peak = 0, nan = 0;
    for (let i = 0; i < dataL.length; i++) {
      const l = dataL[i], r = dataR[i];
      if (!Number.isFinite(l) || !Number.isFinite(r)) { nan++; continue; }
      sum += l * l + r * r;
      const av = Math.max(Math.abs(l), Math.abs(r));
      if (av > peak) peak = av;
    }
    const rms = Math.sqrt(sum / (dataL.length * 2));
    const db = v => 20 * Math.log10(Math.max(1e-9, v));
    document.documentElement.dataset.audioPreview = 'done';
    return {
      seconds: endAt,
      sampleRate,
      frames: dataL.length,
      peak,
      rms,
      peakDb: db(peak),
      rmsDb: db(rms),
      nonFiniteSamples: nan,
      clippedSamples: (() => { let c = 0; for (let i = 0; i < dataL.length; i++) if (Math.abs(dataL[i]) >= 0.999 || Math.abs(dataR[i]) >= 0.999) c++; return c; })(),
      loopDuration: LOOP_DUR
    };
  }

  /* ---------- Page lifecycle & public API ---------- */

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      const g = live.graph;
      if (!g) return;
      try {
        if (document.hidden) g.ctx.suspend();
        else if (live.soundOn) {
          g.ctx.resume();
          if (!live.musicScheduled) live.musicScheduled = true;
        }
      } catch (e) { /* ignored */ }
    });
  }

  window.NYAudio = {
    ensure: ensureAudio,
    startMusic,
    restartMusic,
    stopMusic,
    setSound,
    toggleSound,
    isSoundOn: () => live.soundOn,
    explosion: playLiveExplosion,
    gesturePull: opts => gestureSfx('pull', opts),
    gestureSparkle: opts => gestureSfx('sparkle', opts),
    gestureSwitch: opts => gestureSfx('switch', opts),
    combo: opts => gestureSfx('combo', opts),
    getRecordingAudioStream,
    getDebugInfo: debugInfo,
    renderOfflinePreview
  };
})();
