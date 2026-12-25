/* ==========================================================================
   跨年烟花 · 导演 / 时间轴 / UI
   0–3s opening · 3–8s countdown 5·4·3·2·1 · 8–10s 张凤文
   10–24.7s five particle messages · 24.7–26.3s afterglow · endless sky
   ========================================================================== */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + (b - a) * Math.random();
  const randi = (a, b) => Math.floor(rand(a, b + 1));

  const DEBUG = new URLSearchParams(location.search).has('debug');

  /* ---------- Script of the show ---------- */

  const PHASES = [
    { id: 'count-5', text: '5', style: 'count', variant: 0, start: 3.0, end: 4.0 },
    { id: 'count-4', text: '4', style: 'count', variant: 1, start: 4.0, end: 5.0 },
    { id: 'count-3', text: '3', style: 'count', variant: 2, start: 5.0, end: 6.0 },
    { id: 'count-2', text: '2', style: 'count', variant: 3, start: 6.0, end: 7.0 },
    { id: 'count-1', text: '1', style: 'count', variant: 4, start: 7.0, end: 8.0 },
    { id: 'name', text: '张凤文', style: 'us', variant: 1, start: 8.0, end: 10.0 },
    { id: 'year', text: '2027', style: 'year', start: 10.0, end: 13.0 },
    { id: 'joy', text: '新年快乐', style: 'joy', start: 13.0, end: 15.8 },
    { id: 'us', text: '愿我们', style: 'us', start: 15.8, end: 17.8 },
    { id: 'bless1', text: '在新的一年 健康快乐 幸福美满 平安喜乐', style: 'bless1', start: 17.8, end: 21.3 },
    { id: 'bless2', text: '万事顺意 2027 越来越好', style: 'bless2', start: 21.3, end: 24.7 }
  ];
  const SHOW_END = 24.7;
  const UI_RETURN_AT = 26.3;
  const WISH_DURATION = 4.7;
  const WISH_GRACE = 1.15;
  const WISH_MAX_CHARS = 24;

  const GESTURE_PALETTE_ORDER = ['red', 'gold', 'blue', 'purple'];
  const GESTURE_PALETTE_META = {
    red: { label: '红', hex: '#ff6475' },
    gold: { label: '金', hex: '#ffd58c' },
    blue: { label: '蓝', hex: '#7fd4ff' },
    purple: { label: '紫', hex: '#c89cff' }
  };
  const GESTURE_LABELS = {
    open: '张开 · 爆开',
    fist: '握拳 · 聚拢',
    point: '食指 · 星尘',
    victory: '双指 · 换色'
  };
  const ALT_PALETTE = { red: 'gold', gold: 'red', blue: 'purple', purple: 'blue' };
  const SETTINGS_KEY = 'nyf_settings_v1';
  const QUALITY_TIERS = ['auto', 'smooth', 'quality'];
  const QUALITY_LABELS = { auto: '自动', smooth: '流畅', quality: '高清' };

  /* ---------- Shell choreography ---------- */

  const OPENING = [
    { t: 0.02, shots: [{ x: 0.16, y: 0.30, p: 'red', type: 'peony', mul: 1.04 }, { x: 0.84, y: 0.31, p: 'blue', type: 'peony', mul: 1.04 }] },
    { t: 0.30, shots: [{ x: 0.50, y: 0.19, p: 'gold', type: 'chrysanthemum', mul: 1.08 }] },
    { t: 0.68, shots: [{ x: 0.27, y: 0.24, p: 'purple', type: 'ring', mul: 1.0 }] },
    { t: 1.02, shots: [{ x: 0.10, y: 0.41, p: 'gold', type: 'willow', mul: 1.0 }, { x: 0.90, y: 0.41, p: 'blue', type: 'ring', mul: 0.96 }] },
    { t: 1.38, shots: [{ x: 0.24, y: 0.21, p: 'blue', type: 'ring', mul: 1.0 }, { x: 0.76, y: 0.22, p: 'purple', type: 'peony', mul: 1.03 }] },
    { t: 1.74, shots: [{ x: 0.50, y: 0.17, p: 'red', type: 'peony', mul: 1.06 }] },
    { t: 2.10, shots: [{ x: 0.35, y: 0.17, p: 'gold', type: 'ring', mul: 1.0 }, { x: 0.65, y: 0.18, p: 'blue', type: 'chrysanthemum', mul: 1.0 }] },
    { t: 2.48, shots: [{ x: 0.08, y: 0.44, p: 'red', type: 'peony', mul: 0.96 }, { x: 0.92, y: 0.43, p: 'purple', type: 'peony', mul: 0.96 }] }
  ];

  // Each countdown digit / message gets its own mini-sky around the lettering.
  const PHASE_CELEBRATIONS = [
    [{ x: 0.12, y: 0.32, p: 'red', type: 'peony', mul: 1.0 }, { x: 0.88, y: 0.27, p: 'gold', type: 'ring', mul: 0.9 }],
    [{ x: 0.86, y: 0.32, p: 'gold', type: 'chrysanthemum', mul: 0.98 }, { x: 0.13, y: 0.26, p: 'blue', type: 'peony', mul: 1.0 }],
    [{ x: 0.11, y: 0.37, p: 'blue', type: 'peony', mul: 1.0 }, { x: 0.88, y: 0.30, p: 'purple', type: 'ring', mul: 0.92 }],
    [{ x: 0.86, y: 0.33, p: 'purple', type: 'chrysanthemum', mul: 0.98 }, { x: 0.14, y: 0.27, p: 'red', type: 'peony', mul: 1.0 }],
    [{ x: 0.09, y: 0.30, p: 'gold', type: 'willow', mul: 1.0 }, { x: 0.91, y: 0.30, p: 'gold', type: 'peony', mul: 1.02 }, { x: 0.24, y: 0.18, p: 'red', type: 'peony', mul: 0.95 }, { x: 0.76, y: 0.18, p: 'purple', type: 'ring', mul: 0.9 }],
    [{ x: 0.08, y: 0.32, p: 'gold', type: 'willow', mul: 1.0 }, { x: 0.92, y: 0.32, p: 'gold', type: 'willow', mul: 1.0 }, { x: 0.24, y: 0.18, p: 'red', type: 'peony', mul: 1.0 }, { x: 0.76, y: 0.18, p: 'blue', type: 'peony', mul: 1.0 }, { x: 0.50, y: 0.14, p: 'purple', type: 'ring', mul: 0.92 }],
    [{ x: 0.09, y: 0.35, p: 'red', type: 'peony', mul: 1.1 }, { x: 0.91, y: 0.35, p: 'blue', type: 'peony', mul: 1.1 }, { x: 0.50, y: 0.15, p: 'gold', type: 'chrysanthemum', mul: 1.08 }],
    [{ x: 0.09, y: 0.31, p: 'red', type: 'peony', mul: 1.0 }, { x: 0.27, y: 0.17, p: 'gold', type: 'ring', mul: 1.0 }, { x: 0.73, y: 0.17, p: 'blue', type: 'peony', mul: 1.03 }, { x: 0.91, y: 0.31, p: 'purple', type: 'chrysanthemum', mul: 1.0 }],
    [{ x: 0.09, y: 0.35, p: 'gold', type: 'willow', mul: 1.02 }, { x: 0.90, y: 0.33, p: 'purple', type: 'peony', mul: 1.03 }, { x: 0.50, y: 0.14, p: 'blue', type: 'ring', mul: 0.92 }],
    [{ x: 0.07, y: 0.28, p: 'red', type: 'peony', mul: 1.0 }, { x: 0.93, y: 0.29, p: 'purple', type: 'ring', mul: 0.98 }, { x: 0.50, y: 0.13, p: 'gold', type: 'chrysanthemum', mul: 1.02 }],
    [{ x: 0.08, y: 0.31, p: 'gold', type: 'willow', mul: 1.05 }, { x: 0.91, y: 0.29, p: 'blue', type: 'peony', mul: 1.05 }, { x: 0.23, y: 0.17, p: 'red', type: 'peony', mul: 1.0 }, { x: 0.77, y: 0.18, p: 'purple', type: 'ring', mul: 0.95 }, { x: 0.50, y: 0.12, p: 'gold', type: 'peony', mul: 1.1 }]
  ];

  const FINALE = [
    { t: 24.82, shots: [{ x: 0.50, y: 0.24, p: 'gold', type: 'peony', mul: 1.18 }, { x: 0.22, y: 0.29, p: 'red', type: 'peony', mul: 1.04 }, { x: 0.78, y: 0.29, p: 'blue', type: 'peony', mul: 1.04 }] },
    { t: 25.24, shots: [{ x: 0.14, y: 0.24, p: 'purple', type: 'chrysanthemum', mul: 1.0 }, { x: 0.86, y: 0.23, p: 'gold', type: 'willow', mul: 1.0 }] },
    { t: 25.72, shots: [{ x: 0.28, y: 0.25, p: 'red', type: 'ring', mul: 0.98 }, { x: 0.72, y: 0.26, p: 'blue', type: 'chrysanthemum', mul: 1.0 }, { x: 0.50, y: 0.17, p: 'gold', type: 'peony', mul: 1.04 }] },
    { t: 26.16, shots: [{ x: 0.50, y: 0.27, p: 'gold', type: 'chrysanthemum', mul: 1.08 }, { x: 0.30, y: 0.37, p: 'blue', type: 'peony', mul: 0.96 }, { x: 0.70, y: 0.37, p: 'purple', type: 'peony', mul: 0.96 }] }
  ];

  const WISH_EVENTS = [
    { t: 0.05, shots: [{ x: 0.12, y: 0.29, p: 'gold', type: 'willow', mul: 1.02 }, { x: 0.88, y: 0.30, p: 'purple', type: 'peony', mul: 1.02 }] },
    { t: 0.72, shots: [{ x: 0.50, y: 0.15, p: 'blue', type: 'chrysanthemum', mul: 1.02 }] },
    { t: 1.75, shots: [{ x: 0.10, y: 0.36, p: 'red', type: 'peony', mul: 1.0 }, { x: 0.90, y: 0.34, p: 'gold', type: 'ring', mul: 1.0 }] },
    { t: 2.95, shots: [{ x: 0.50, y: 0.15, p: 'red', type: 'chrysanthemum', mul: 1.08 }, { x: 0.20, y: 0.24, p: 'gold', type: 'peony', mul: 1.0 }, { x: 0.80, y: 0.25, p: 'purple', type: 'ring', mul: 0.95 }] }
  ];

  /* ---------- DOM ---------- */

  const $ = id => document.getElementById(id);
  const dom = {};

  const state = {
    w: 0, h: 0, rawDpr: 0, dpr: 1,
    mode: 'idle', // idle | show | afterglow | wish | final
    uiMode: 'idle',
    modalOpen: false,
    soundOn: true,
    fullscreen: false,
    debugFrozen: false,
    frozenAt: 0,
    showStartMs: 0,
    events: [],
    eventCursor: 0,
    phaseIdx: -1,
    activePhase: null,
    activeTextStartMs: 0,
    afterglowReturnAt: 0,
    phaseLog: [],
    wishStartMs: 0,
    wishReturnAt: 0,
    wishPhase: null,
    wishEvents: [],
    wishEventCursor: 0,
    nextAmbientAt: 0,
    ambientFirstDone: false,
    ambientEnabled: true,
    paletteBag: [],
    typeBag: [],
    audioKicked: false,
    lastFocused: null,
    modalCloseTimer: 0,
    gestureController: null,
    gestureLayout: false,
    gestureActive: false,
    gestureStarting: false,
    gestureAutoStarting: false,
    gestureTipTimer: 0,
    gestureLoadTimer: 0,
    gestureProgress: null,
    gesturePalette: null,
    gestureNoticeOpen: false,
    gestureNotice: { primary: null, secondary: null },
    gestureLastFocused: null,
    gestureFpsAt: 0,
    gestureFists: new Map(),
    gestureLastWandAt: new Map(),
    gestureCameraPreview: false,
    gestureHudCollapsed: false,
    gestureGuideSeen: false,
    gestureCoachStep: 'invite',
    gestureCoachHandGoneAt: 0,
    gestureGuideTimer: 0,
    gestureCameras: 0,
    gestureCameraIndex: 0,
    gestureComboArmed: true,
    gestureComboUntil: 0,
    gestureComboNextAt: 0,
    gestureSparkleAt: 0,
    gesturePreviewAt: 0,
    qualityTier: 'auto',
    settings: null,
    recording: false,
    recorder: null,
    recordChunks: [],
    recordStream: null,
    recordMime: '',
    recordStartedAt: 0,
    recordChipAt: 0,
    lastRecording: null,
    metrics: { fps: 60, frameMs: 16.7, frames: 0, slowFrames: 0, lastFpsAt: 0 },
    stats: {
      userShots: 0, lastUserTarget: null, explosions: 0, phaseStarts: 0,
      starts: 0, replays: 0, wishes: 0, uiReturns: 0, flyTime: 0,
      gestureBursts: 0, gestureFistPops: 0, gestureCycles: 0, gestureStarts: 0,
      gestureCombos: 0, gestureOks: 0, recordings: 0
    },
    engine: null,
    lastFrameAt: 0,
    resizeQueued: false,
    resizeCount: 0,
    textPrewarmTimer: 0
  };

  const FONT_SERIF = '"NY Serif", "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif';

  /* ---------- Small helpers ---------- */

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function refillBag(bag, values) {
    bag.length = 0;
    for (let i = 0; i < values.length; i++) bag.push(values[i]);
    shuffle(bag);
    return bag;
  }

  function nextAmbientPalette() {
    if (state.gesturePalette && Math.random() < 0.58) return state.gesturePalette;
    if (!state.paletteBag.length) {
      refillBag(state.paletteBag, ['red', 'red', 'gold', 'gold', 'gold', 'blue', 'blue', 'purple', 'purple']);
    }
    return state.paletteBag.pop();
  }

  function nextAmbientType() {
    if (!state.typeBag.length) {
      refillBag(state.typeBag, ['peony', 'peony', 'chrysanthemum', 'chrysanthemum', 'ring', 'ring', 'willow', 'palm', 'crossette']);
    }
    return state.typeBag.pop();
  }

  function nextUserType() {
    if (!state.userTypeBag || !state.userTypeBag.length) {
      state.userTypeBag = shuffle(['peony', 'ring', 'chrysanthemum', 'crossette', 'palm', 'willow', 'peony', 'ring']);
    }
    return state.userTypeBag.pop();
  }

  function nextUserPalette() {
    if (state.gesturePalette) return state.gesturePalette;
    if (!state.userPaletteBag || !state.userPaletteBag.length) {
      state.userPaletteBag = shuffle(['red', 'gold', 'blue', 'purple']);
    }
    return state.userPaletteBag.pop();
  }

  /* ---------- Tiny, local-only memory (wish / palette / sound / HUD/quality) ---------- */

  function normalizeWishText(value) {
    const clean = String(value == null ? '' : value)
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return Array.from(clean).slice(0, WISH_MAX_CHARS).join('');
  }

  function loadSettings() {
    const defaults = {
      wish: '', soundOn: true, gesturePalette: null, cameraPreview: false,
      hudCollapsed: false, quality: 'auto', coachDone: false
    };
    let saved = {};
    try {
      const raw = window.localStorage ? window.localStorage.getItem(SETTINGS_KEY) : null;
      if (raw) saved = JSON.parse(raw) || {};
    } catch (e) { saved = {}; }
    const s = Object.assign({}, defaults);
    if (typeof saved.wish === 'string') s.wish = normalizeWishText(saved.wish);
    if (typeof saved.soundOn === 'boolean') s.soundOn = saved.soundOn;
    if (saved.gesturePalette && GESTURE_PALETTE_META[saved.gesturePalette]) s.gesturePalette = saved.gesturePalette;
    s.cameraPreview = saved.cameraPreview === true;
    s.hudCollapsed = saved.hudCollapsed === true;
    s.quality = QUALITY_LABELS[saved.quality] ? saved.quality : 'auto';
    // v2 intentionally uses a new flag: existing players who saw the old
    // hand-raising coach should still get the new OK-gesture welcome once.
    s.coachDone = saved.coachDone === true;
    state.settings = s;
    state.gesturePalette = s.gesturePalette;
    state.gestureCameraPreview = s.cameraPreview;
    state.gestureHudCollapsed = s.hudCollapsed;
    state.gestureGuideSeen = s.coachDone;
    state.qualityTier = s.quality;
  }

  function saveSettings() {
    if (!state.settings) return;
    const s = state.settings;
    s.soundOn = !!state.soundOn;
    s.gesturePalette = state.gesturePalette || null;
    s.cameraPreview = !!state.gestureCameraPreview;
    s.hudCollapsed = !!state.gestureHudCollapsed;
    s.quality = state.qualityTier || 'auto';
    s.coachDone = !!state.gestureGuideSeen;
    try {
      if (window.localStorage) window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch (e) { /* private mode / localStorage disabled: session-only is fine */ }
  }

  function inRect(r, x, y, pad) {
    const p = pad || 0;
    return x > r.x - p && x < r.x + r.w + p && y > r.y - p && y < r.y + r.h + p;
  }

  function getAvoidRect() {
    const ex = state.engine.getTextExclusion();
    if (ex) return { x: ex.x - 8, y: ex.y - 8, w: ex.w + 16, h: ex.h + 16 };
    if (state.mode === 'idle') {
      return { x: state.w * 0.24, y: state.h * 0.27, w: state.w * 0.52, h: state.h * 0.4 };
    }
    return null;
  }

  function randomSkyTarget() {
    const W = state.w, H = state.h;
    const avoid = getAvoidRect();
    const ex = state.engine.getTextExclusion();

    // While a particle message is on stage, keep fresh blooms outside a
    // generous margin around the glyphs. The safety radius is larger than a
    // typical shell so the words stay clean and readable while the sky lives.
    if (ex) {
      const U = state.engine.u || Math.min(H, W * 1.65);
      const safety = U * 0.145;
      const gx0 = ex.x + 26, gy0 = ex.y + 26;
      const gx1 = ex.x + ex.w - 26, gy1 = ex.y + ex.h - 26;
      const regions = [];
      const leftMax = gx0 - safety;
      if (leftMax > W * 0.075) regions.push({ x0: W * 0.075, x1: leftMax, y0: H * 0.24, y1: H * 0.54 });
      const rightMin = gx1 + safety;
      if (rightMin < W * 0.925) regions.push({ x0: rightMin, x1: W * 0.925, y0: H * 0.24, y1: H * 0.54 });
      const topMax = gy0 - safety;
      if (topMax > H * 0.045) regions.push({ x0: W * 0.12, x1: W * 0.88, y0: H * 0.045, y1: topMax });
      const bottomMin = gy1 + safety;
      if (bottomMin < H * 0.92) {
        regions.push({ x0: W * 0.05, x1: W * 0.27, y0: bottomMin, y1: H * 0.92 });
        regions.push({ x0: W * 0.73, x1: W * 0.95, y0: bottomMin, y1: H * 0.92 });
      }
      if (regions.length) {
        const r = regions[(Math.random() * regions.length) | 0];
        return { x: rand(r.x0, r.x1), y: rand(r.y0, r.y1) };
      }
      return { x: W * rand(0.16, 0.84), y: H * rand(0.045, 0.08) };
    }

    for (let i = 0; i < 46; i++) {
      let x, y;
      const r = Math.random();
      if (r < 0.27) {
        const side = Math.random() < 0.5 ? -1 : 1;
        x = W * (0.5 + side * (0.375 - Math.random() * 0.115));
        y = H * (0.28 + Math.random() * 0.28);
      } else if (r < 0.38) {
        x = W * (0.24 + Math.random() * 0.52);
        y = H * (0.10 + Math.random() * 0.11);
      } else {
        x = W * (0.09 + Math.random() * 0.82);
        y = H * (0.11 + Math.random() * 0.35);
      }
      if (!avoid || !inRect(avoid, x, y, 6)) return { x, y };
    }
    return { x: W * (Math.random() < 0.5 ? 0.11 : 0.89), y: H * (0.18 + Math.random() * 0.14) };
  }

  function showTarget(t) {
    return { x: clamp(t.x, 0, 1) * state.w, y: clamp(t.y, 0, 1) * state.h };
  }

  function celebrationStrength(mul) {
    return clamp(0.66 + (((mul == null ? 1 : mul) - 0.86) * 0.32), 0.62, 0.88);
  }

  function launchShots(shots, opts) {
    const o = opts || {};
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      const pt = showTarget(s);
      state.engine.launch({
        tx: pt.x, ty: pt.y, palette: s.p, type: s.type,
        countMul: s.mul == null ? 1 : s.mul,
        user: !!o.user,
        strength: s.strength == null ? celebrationStrength(s.mul) : s.strength
      });
    }
  }

  function buildShowEvents() {
    const events = [];
    for (let i = 0; i < OPENING.length; i++) {
      const ev = OPENING[i];
      events.push({ t: ev.t, kind: 'opening', fn: () => launchShots(ev.shots) });
    }
    for (let i = 0; i < PHASES.length; i++) {
      const phase = PHASES[i];
      const shots = PHASE_CELEBRATIONS[i];
      // For the two wide, two-line blessings, let the lettering hold the stage
      // alone for a beat; the surrounding shells launch midway so they bloom
      // just as the particles begin to scatter.
      const launchDelay = phase.id === 'bless1' ? 1.95 : phase.id === 'bless2' ? 1.9 : 0.01;
      events.push({
        t: phase.start + launchDelay, kind: 'phase-fireworks', phase: i,
        fn: () => launchShots(shots)
      });
    }
    for (let i = 0; i < FINALE.length; i++) {
      const ev = FINALE[i];
      events.push({ t: ev.t, kind: 'finale', fn: () => launchShots(ev.shots) });
    }
    events.sort((a, b) => a.t - b.t);
    return events;
  }

  /* ---------- Audio hooks ---------- */

  function audioKick() {
    if (state.audioKicked) return;
    state.audioKicked = true;
    if (!state.soundOn) return;
    try {
      window.NYAudio.ensure();
      window.NYAudio.startMusic(false);
    } catch (e) { /* audio is an enhancement, never block the show */ }
  }

  function onExplosion(info) {
    state.stats.explosions++;
    if (!state.soundOn) return;
    try {
      const pan = clamp((info.x / state.w - 0.5) * 1.5, -0.8, 0.8);
      window.NYAudio.explosion({ strength: info.strength, pan });
    } catch (e) { /* ignored */ }
  }

  /* ---------- UI modes ---------- */

  function setUIMode(mode) {
    state.uiMode = mode;
    const cinematic = mode === 'hidden';
    dom.stage.classList.toggle('is-cinematic', cinematic);
    if (cinematic) hideGestureCursors();
    if (mode === 'hidden') {
      dom.ui.classList.add('is-hidden');
      dom.ui.inert = true;
    } else if (mode === 'final') {
      dom.ui.classList.remove('is-hidden');
      dom.ui.classList.add('is-final');
      dom.ui.inert = false;
    } else {
      dom.ui.classList.remove('is-hidden', 'is-final');
      dom.ui.inert = false;
    }
  }

  function syncSoundUI() {
    dom.soundBtn.dataset.muted = state.soundOn ? 'false' : 'true';
    dom.soundBtn.setAttribute('aria-pressed', state.soundOn ? 'true' : 'false');
    dom.soundBtn.title = state.soundOn ? '静音' : '开启声音';
  }

  function isFullscreenNow() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement) ||
      dom.viewport.classList.contains('is-pseudo-fullscreen');
  }

  function syncFullscreenUI() {
    const on = isFullscreenNow();
    state.fullscreen = on;
    dom.fullBtn.dataset.fullscreen = on ? 'true' : 'false';
    dom.fullBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    dom.fullBtn.title = on ? '退出全屏' : '全屏播放';
  }

  function updateWishCount() {
    const n = Array.from(dom.wishInput.value).length;
    dom.wishCount.textContent = n + ' / ' + WISH_MAX_CHARS;
  }

  function clearWishError() {
    dom.wishError.hidden = true;
    dom.wishField.classList.remove('is-invalid');
  }

  function showWishError(message) {
    dom.wishError.textContent = message;
    dom.wishError.hidden = false;
    dom.wishField.classList.remove('is-invalid');
    // Restart the tiny shake animation.
    void dom.wishField.offsetWidth;
    dom.wishField.classList.add('is-invalid');
  }

  /* ---------- Wish dialog ---------- */

  function focusableInModal() {
    return Array.from(dom.wishLayer.querySelectorAll('button, input, [href], [tabindex]:not([tabindex="-1"])'))
      .filter(el => !el.disabled && el.offsetParent !== null);
  }

  function openWish() {
    if (state.modalOpen) return;
    if (state.gestureNoticeOpen) return;
    if (state.mode === 'show' || state.mode === 'afterglow' || state.mode === 'wish') return;
    if (state.engine) state.engine.clearAttractor();
    state.modalOpen = true;
    state.lastFocused = document.activeElement && document.activeElement.focus ? document.activeElement : dom.wishBtn;
    dom.ui.inert = true;
    window.clearTimeout(state.modalCloseTimer);
    dom.wishLayer.hidden = false;
    dom.wishLayer.classList.remove('is-open');
    dom.wishInput.value = (state.settings && state.settings.wish) ? state.settings.wish : '';
    if (dom.wishInput.hasAttribute('aria-invalid')) dom.wishInput.removeAttribute('aria-invalid');
    clearWishError();
    updateWishCount();
    void dom.wishLayer.offsetWidth;
    dom.wishLayer.classList.add('is-open');
    window.setTimeout(() => {
      if (state.modalOpen) dom.wishInput.focus({ preventScroll: true });
    }, 50);
  }

  function closeWish(restoreFocus, immediate) {
    if (!state.modalOpen) return;
    state.modalOpen = false;
    dom.wishLayer.classList.remove('is-open');
    dom.ui.inert = false;
    window.clearTimeout(state.modalCloseTimer);
    if (immediate) {
      dom.wishLayer.hidden = true;
    } else {
      state.modalCloseTimer = window.setTimeout(() => { dom.wishLayer.hidden = true; }, 370);
    }
    if (restoreFocus !== false) {
      const target = (state.lastFocused && document.contains(state.lastFocused)) ? state.lastFocused : dom.wishBtn;
      window.setTimeout(() => { if (target && target.focus) target.focus({ preventScroll: true }); }, 30);
    }
  }

  function submitWish(e) {
    if (e) e.preventDefault();
    let raw = dom.wishInput.value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!raw) {
      showWishError('先写下一句祝福吧。');
      dom.wishInput.setAttribute('aria-invalid', 'true');
      dom.wishInput.focus({ preventScroll: true });
      return;
    }
    let chars = Array.from(raw);
    if (chars.length > WISH_MAX_CHARS) {
      raw = chars.slice(0, WISH_MAX_CHARS).join('');
    }
    if (state.settings) {
      state.settings.wish = raw;
      saveSettings();
    }
    dom.wishInput.removeAttribute('aria-invalid');
    clearWishError();
    dom.wishInput.value = '';
    updateWishCount();
    closeWish(false, true);
    beginWish(raw);
  }

  /* ---------- Resize ---------- */

  function handleResize(force) {
    const rect = dom.stage.getBoundingClientRect();
    const w = Math.max(240, rect.width);
    const h = Math.max(240, rect.height);
    const rawDpr = window.devicePixelRatio || 1;
    if (!force && Math.abs(w - state.w) < 0.5 && Math.abs(h - state.h) < 0.5 && rawDpr === state.rawDpr) return;

    const saved = state.engine.activeText
      ? { phase: state.engine.activeText.phase, startMs: state.engine.activeText.startMs }
      : null;

    state.w = w;
    state.h = h;
    state.rawDpr = rawDpr;
    state.engine.resize(w, h, rawDpr);
    state.dpr = state.engine.dpr;
    state.resizeCount++;

    if (saved) {
      if (state.mode === 'wish' && state.wishPhase) state.engine.startText(state.wishPhase, saved.startMs);
      else if (state.mode === 'show' && state.activePhase) state.engine.startText(state.activePhase, saved.startMs);
    }
    if (!state.nextAmbientAt || state.nextAmbientAt < performance.now()) {
      state.nextAmbientAt = performance.now() + 260;
    } else {
      state.nextAmbientAt = Math.min(state.nextAmbientAt, performance.now() + 320);
    }
    scheduleTextPrewarm(1100);
  }

  function scheduleResize() {
    if (state.resizeQueued) return;
    state.resizeQueued = true;
    window.requestAnimationFrame(() => {
      state.resizeQueued = false;
      handleResize(false);
    });
  }

  /* ---------- Fullscreen & sound controls ---------- */

  async function toggleFullscreen() {
    const vp = dom.viewport;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else if (vp.classList.contains('is-pseudo-fullscreen')) {
        vp.classList.remove('is-pseudo-fullscreen');
      } else if (vp.requestFullscreen) {
        await vp.requestFullscreen({ navigationUI: 'hide' });
      } else if (vp.webkitRequestFullscreen) {
        vp.webkitRequestFullscreen();
      } else {
        vp.classList.add('is-pseudo-fullscreen');
      }
    } catch (err) {
      // On iPhone / restrictive webviews the native API can be absent: use a
      // fixed, full-viewport stage as a graceful fallback.
      vp.classList.add('is-pseudo-fullscreen');
    }
    syncFullscreenUI();
    scheduleResize();
  }

  function toggleSound() {
    let on;
    try { on = window.NYAudio.toggleSound(); } catch (e) { on = !state.soundOn; }
    state.soundOn = !!on;
    syncSoundUI();
    saveSettings();
  }

  /* ---------- Gesture interaction ---------- */

  function focusableIn(container) {
    return Array.from(container.querySelectorAll('button, input, [href], [tabindex]:not([tabindex="-1"])'))
      .filter(el => !el.disabled && el.offsetParent !== null && !el.hidden);
  }

  function trapFocusIn(container, e) {
    const list = focusableIn(container);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function updateGesturePaletteUI() {
    if (!dom.gesturePalette) return;
    dom.gesturePalette.textContent = '调色：' + (state.gesturePalette ? GESTURE_PALETTE_META[state.gesturePalette].label : '随机');
  }

  function syncGestureButtons() {
    if (!dom.gestureBtn) return;
    const on = !!(state.gestureLayout || state.gestureActive);
    dom.gestureBtn.dataset.gestureActive = on ? 'true' : 'false';
    dom.gestureBtn.title = on ? '比出 OK 手势开始跨年 · 点击可重看引导' : '打开摄像头，比 OK 手势开始跨年';
  }

  function syncGesturePreviewUI() {
    const on = !!(state.gestureCameraPreview && state.gestureActive);
    if (dom.gestureView) dom.gestureView.classList.toggle('is-camera', on);
    if (dom.gesturePreviewBtn) dom.gesturePreviewBtn.setAttribute('aria-pressed', state.gestureCameraPreview ? 'true' : 'false');
    if (!state.gestureCameraPreview && dom.gestureCamPreview) {
      const c = dom.gestureCamPreview.getContext('2d');
      if (c) c.clearRect(0, 0, dom.gestureCamPreview.width, dom.gestureCamPreview.height);
    }
  }

  function drawGestureCameraPreview(now) {
    if (!state.gestureCameraPreview || !state.gestureActive || state.gestureHudCollapsed || state.uiMode === 'hidden') return;
    if (now - state.gesturePreviewAt < 32) return;
    state.gesturePreviewAt = now;
    const video = dom.gestureVideo;
    const canvas = dom.gestureCamPreview;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(64, Math.round(rect.width || 190));
    const cssH = Math.max(48, Math.round(rect.height || 126));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(cssW * dpr));
    const ch = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const c = canvas.getContext('2d');
    if (!c) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cw, ch);
    const vw = video.videoWidth, vh = video.videoHeight;
    const scale = Math.max(cw / vw, ch / vh);
    const dw = vw * scale, dh = vh * scale;
    const dx = (cw - dw) * 0.5, dy = (ch - dh) * 0.5;
    // Mirrored like a selfie, matching the skeleton coordinates.
    c.save();
    c.translate(cw, 0);
    c.scale(-1, 1);
    c.drawImage(video, dx, dy, dw, dh);
    c.restore();
  }

  function toggleGestureCameraPreview() {
    if (!state.gestureActive) { showGestureTip('摄像头手势开启后才能打开小窗', 1900); return; }
    state.gestureCameraPreview = !state.gestureCameraPreview;
    if (state.settings) state.settings.cameraPreview = state.gestureCameraPreview;
    saveSettings();
    syncGesturePreviewUI();
    if (state.gestureCameraPreview) showGestureTip('小窗只在本机显示 · 不会上传', 2300);
  }

  function syncGestureFlipUI() {
    if (dom.gestureFlipBtn) dom.gestureFlipBtn.hidden = !(state.gestureActive && state.gestureCameras > 1);
  }

  function onGestureCapabilities(caps) {
    if (!caps) return;
    state.gestureCameras = caps.count || 0;
    state.gestureCameraIndex = caps.index || 0;
    syncGestureFlipUI();
  }

  async function flipGestureCamera() {
    if (!state.gestureController || !state.gestureActive) return false;
    if (state.gestureCameras < 2) { showGestureTip('没有检测到第二个摄像头', 1900); return false; }
    if (dom.gestureFlipBtn) dom.gestureFlipBtn.disabled = true;
    try {
      const ok = await state.gestureController.switchCamera();
      if (!ok) showGestureTip('镜头没有切换成功，再试一次吧', 2200);
      return ok;
    } catch (err) {
      showGestureTip('镜头没有切换成功，再试一次吧', 2200);
      return false;
    } finally {
      if (dom.gestureFlipBtn) dom.gestureFlipBtn.disabled = false;
      syncGestureFlipUI();
    }
  }

  function syncGestureCollapseUI() {
    if (!dom.gestureHud || !dom.gestureCollapse) return;
    dom.gestureHud.classList.toggle('is-collapsed', !!state.gestureHudCollapsed);
    dom.gestureCollapse.setAttribute('aria-expanded', state.gestureHudCollapsed ? 'false' : 'true');
    const label = state.gestureHudCollapsed ? '展开手势面板' : '折叠手势面板';
    dom.gestureCollapse.title = label;
    dom.gestureCollapse.setAttribute('aria-label', label);
  }

  function toggleGestureHudCollapse() {
    state.gestureHudCollapsed = !state.gestureHudCollapsed;
    if (state.settings) state.settings.hudCollapsed = state.gestureHudCollapsed;
    saveSettings();
    syncGestureCollapseUI();
    if (!state.gestureHudCollapsed) state.gesturePreviewAt = 0;
  }

  function syncGestureQualityUI() {
    if (!dom.gestureQualityBtn) return;
    const label = QUALITY_LABELS[state.qualityTier] || '自动';
    dom.gestureQualityBtn.textContent = '画质·' + label;
    dom.gestureQualityBtn.title = '当前画质：' + label + '（点击切换 自动 / 流畅 / 高清）';
  }

  function cycleGestureQuality() {
    const idx = QUALITY_TIERS.indexOf(state.qualityTier);
    state.qualityTier = QUALITY_TIERS[(idx + 1) % QUALITY_TIERS.length];
    if (state.settings) state.settings.quality = state.qualityTier;
    if (state.engine) state.engine.qualityMode = state.qualityTier;
    saveSettings();
    syncGestureQualityUI();
    handleResize(true);
    showGestureTip('画质已切换：' + QUALITY_LABELS[state.qualityTier], 1700);
  }

  function syncGestureHudUI() {
    syncGesturePreviewUI();
    syncGestureFlipUI();
    syncGestureCollapseUI();
    syncGestureQualityUI();
    updateGesturePaletteUI();
  }

  function hideGestureCoach(markSeen) {
    window.clearTimeout(state.gestureGuideTimer);
    state.gestureGuideTimer = 0;
    if (dom.gestureCoach) {
      dom.gestureCoach.classList.remove('is-show');
      window.setTimeout(() => {
        if (dom.gestureCoach && !dom.gestureCoach.classList.contains('is-show')) dom.gestureCoach.hidden = true;
      }, 380);
    }
    if (markSeen !== false && !state.gestureGuideSeen) {
      state.gestureGuideSeen = true;
      if (state.settings) state.settings.coachDone = true;
      saveSettings();
    }
  }

  function setGestureCoachStep(step) {
    state.gestureCoachStep = step === 'ok' ? 'ok' : 'invite';
    if (!dom.gestureCoach) return;
    dom.gestureCoach.dataset.step = state.gestureCoachStep;
    if (dom.gestureCoachTitle) {
      dom.gestureCoachTitle.textContent = state.gestureCoachStep === 'ok'
        ? '请比出 OK 手势，开始跨年'
        : '把手举到画面中央';
    }
    if (dom.gestureCoachText) {
      dom.gestureCoachText.textContent = state.gestureCoachStep === 'ok'
        ? '大拇指和食指捏成小圆圈，其余三指伸直；别的手势照常玩 ✦'
        : '把手放进画面里，等镜头认出它；接着会告诉你怎么开始跨年 ✦';
    }
  }

  function showGestureCoach() {
    if (!dom.gestureCoach) return;
    window.clearTimeout(state.gestureGuideTimer);
    state.gestureGuideTimer = 0;
    setGestureCoachStep('invite');
    state.gestureCoachHandGoneAt = 0;
    dom.gestureCoach.hidden = false;
    dom.gestureCoach.classList.remove('is-show');
    void dom.gestureCoach.offsetWidth;
    dom.gestureCoach.classList.add('is-show');
  }

  function playGestureSfx(kind, opts) {
    if (!state.soundOn || !window.NYAudio) return false;
    try {
      if (kind === 'pull' && window.NYAudio.gesturePull) return window.NYAudio.gesturePull(opts);
      if (kind === 'sparkle' && window.NYAudio.gestureSparkle) return window.NYAudio.gestureSparkle(opts);
      if (kind === 'switch' && window.NYAudio.gestureSwitch) return window.NYAudio.gestureSwitch(opts);
      if (kind === 'combo' && window.NYAudio.combo) return window.NYAudio.combo(opts);
    } catch (e) { /* audio is always optional */ }
    return false;
  }

  function hideGestureCursors() {
    [dom.gestureCursor0, dom.gestureCursor1].forEach(el => {
      if (!el) return;
      el.classList.remove('is-on', 'is-open', 'is-fist', 'is-point', 'is-victory', 'is-ok');
    });
  }

  function setCursorState(el, hand) {
    if (!el) return;
    if (!hand) {
      el.classList.remove('is-on', 'is-open', 'is-fist', 'is-point', 'is-victory', 'is-ok');
      return;
    }
    const useTip = hand.gesture === 'point';
    const nx = clamp(useTip ? hand.tipX : hand.x, 0, 1);
    const ny = clamp(useTip ? hand.tipY : hand.y, 0, 1);
    el.style.transform = 'translate3d(' + Math.round(nx * state.w) + 'px,' + Math.round(ny * state.h) + 'px,0)';
    el.classList.remove('is-open', 'is-fist', 'is-point', 'is-victory', 'is-ok');
    el.classList.add('is-on');
    if (hand.gesture !== 'none') el.classList.add('is-' + hand.gesture);
  }

  function updateGestureCursors(hands) {
    const sorted = hands.slice().sort((a, b) => a.id - b.id);
    setCursorState(dom.gestureCursor0, sorted[0] || null);
    setCursorState(dom.gestureCursor1, sorted[1] || null);
  }

  function updateGestureHud(hands, now) {
    const activeHands = hands.filter(h => h.gesture !== 'none');
    let key = 'none';
    let text = '等待手势';
    if (now < state.gestureComboUntil && activeHands.length >= 2) {
      key = 'open';
      text = '双手 · 齐放 · 金雨';
    } else if (activeHands.length) {
      const priority = ['ok', 'open', 'fist', 'victory', 'point'];
      key = priority.find(g => activeHands.some(h => h.gesture === g)) || activeHands[0].gesture;
      const allSame = activeHands.length > 1 && activeHands.every(h => h.gesture === key);
      text = (allSame ? '双手 · ' : '') + (GESTURE_LABELS[key] || '等待手势');
    }
    dom.gestureNow.textContent = text;
    dom.gestureNow.dataset.gesture = key;
    dom.gestureEmpty.classList.toggle('is-hidden', hands.length > 0);
    if (!hands.length && state.gestureActive) dom.gestureEmpty.textContent = '把手放进画面';
    if (now - state.gestureFpsAt > 380) {
      state.gestureFpsAt = now;
      dom.gestureFps.textContent = String(Math.max(1, Math.round(state.metrics.fps)));
    }
  }

  function onGestureFrame(hands, meta) {
    if (!state.gestureLayout) return;
    const list = hands || [];
    const now = performance.now();
    updateGestureCursors(list);
    updateGestureHud(list, now);
    if (dom.gestureCoach && !dom.gestureCoach.hidden) {
      if (list.length > 0) {
        state.gestureCoachHandGoneAt = 0;
        if (state.gestureCoachStep !== 'ok') setGestureCoachStep('ok');
      } else if (state.gestureCoachStep === 'ok') {
        if (!state.gestureCoachHandGoneAt) state.gestureCoachHandGoneAt = now;
        else if (now - state.gestureCoachHandGoneAt > 1600) {
          setGestureCoachStep('invite');
          state.gestureCoachHandGoneAt = 0;
        }
      }
    }
    const openCount = list.filter(h => h.gesture === 'open').length;
    if (openCount >= 2) {
      if (state.gestureComboArmed && now >= state.gestureComboNextAt && !state.modalOpen && !state.gestureNoticeOpen) {
        state.gestureComboArmed = false;
        state.gestureComboNextAt = now + 1200;
        gestureCombo(now);
      }
    } else {
      state.gestureComboArmed = true;
    }
  }

  function spawnGestureBurstFx(x, y, colorHex, soft) {
    if (!dom.gestureBursts) return;
    if (dom.gestureBursts.childElementCount > 12) dom.gestureBursts.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = 'gesture-burst' + (soft ? ' is-soft' : '');
    el.style.setProperty('--gb', colorHex || '#ffd58c');
    el.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
    const ring = document.createElement('i');
    el.appendChild(ring);
    dom.gestureBursts.appendChild(el);
    window.setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 820);
  }

  function gestureStagePoint(nx, ny) {
    return {
      x: clamp(nx, 0.035, 0.965) * state.w,
      y: clamp(ny, 0.06, 0.92) * state.h
    };
  }

  function gestureBurst(nx, ny, paletteKey, scale) {
    const pt = gestureStagePoint(nx, ny);
    const pal = (paletteKey && GESTURE_PALETTE_META[paletteKey]) ? paletteKey
      : (state.gesturePalette || nextAmbientPalette());
    const alt = ALT_PALETTE[pal] || 'gold';
    const k = scale == null ? 1 : scale;
    state.engine.explode(pt.x, pt.y, 'ring', pal, { countMul: 0.86 * k, user: true });
    state.engine.explode(pt.x, pt.y, 'chrysanthemum', alt, { countMul: 0.58 * k, user: false });
    spawnGestureBurstFx(pt.x, pt.y, GESTURE_PALETTE_META[pal].hex, false);
    state.stats.gestureBursts++;
    if (state.soundOn) {
      try {
        window.NYAudio.explosion({ strength: 0.96, pan: clamp((pt.x / state.w - 0.5) * 1.4, -0.8, 0.8) });
      } catch (e) { /* ignored */ }
    }
  }

  function gestureFistPop(nx, ny) {
    const pt = gestureStagePoint(nx, ny);
    const pal = state.gesturePalette || nextAmbientPalette();
    const alt = ALT_PALETTE[pal] || 'gold';
    state.engine.explode(pt.x, pt.y, 'ring', pal, { countMul: 0.56, user: false });
    state.engine.explode(pt.x, pt.y, 'peony', alt, { countMul: 0.34, user: false });
    spawnGestureBurstFx(pt.x, pt.y, GESTURE_PALETTE_META[pal].hex, true);
    state.stats.gestureFistPops++;
    if (state.soundOn) {
      try {
        window.NYAudio.explosion({ strength: 0.58, pan: clamp((pt.x / state.w - 0.5) * 1.3, -0.8, 0.8) });
      } catch (e) { /* ignored */ }
    }
  }

  function gestureCombo(now) {
    state.stats.gestureCombos++;
    state.gestureComboUntil = now + 2000;
    state.gestureComboArmed = false;
    const shots = [
      { x: 0.50, y: 0.24, p: 'gold', type: 'willow', mul: 1.14, delay: 0 },
      { x: 0.24, y: 0.29, p: 'gold', type: 'chrysanthemum', mul: 0.92, delay: 110 },
      { x: 0.76, y: 0.29, p: 'gold', type: 'chrysanthemum', mul: 0.92, delay: 110 },
      { x: 0.35, y: 0.20, p: 'red', type: 'peony', mul: 0.88, delay: 310 },
      { x: 0.65, y: 0.20, p: 'gold', type: 'peony', mul: 0.9, delay: 310 },
      { x: 0.15, y: 0.34, p: 'gold', type: 'willow', mul: 0.82, delay: 520 },
      { x: 0.85, y: 0.34, p: 'purple', type: 'ring', mul: 0.82, delay: 520 },
      { x: 0.50, y: 0.17, p: 'gold', type: 'willow', mul: 1.05, delay: 780 }
    ];
    spawnGestureBurstFx(state.w * 0.5, state.h * 0.25, '#ffd58c', false);
    if (state.soundOn) playGestureSfx('combo');
    shots.forEach((s, i) => {
      window.setTimeout(() => {
        if (!state.engine) return;
        const x = s.x * state.w, y = s.y * state.h;
        state.engine.explode(x, y, s.type, s.p, { countMul: s.mul, user: false });
        if (i === 0 || i === 1 || i === 3 || i === 5) {
          spawnGestureBurstFx(x, y, GESTURE_PALETTE_META[s.p].hex, true);
        }
        if (state.soundOn && (i === 0 || i === 2 || i === 3 || i === 5 || i === 7)) {
          try { window.NYAudio.explosion({ strength: 0.52, pan: clamp((s.x - 0.5) * 1.4, -0.8, 0.8) }); } catch (e) { /* ignored */ }
        }
      }, s.delay);
    });
    showGestureTip('双手齐放 · 漫天金雨 ✦', 2300);
  }

  function gestureOkStart() {
    if (state.modalOpen || state.gestureNoticeOpen || state.uiMode === 'hidden') return;
    if (state.mode !== 'idle' && state.mode !== 'final') return;
    state.stats.gestureOks++;
    hideGestureCoach(true);
    startShow('gesture');
  }

  function cycleGesturePalette(nx, ny) {
    const idx = GESTURE_PALETTE_ORDER.indexOf(state.gesturePalette);
    state.gesturePalette = GESTURE_PALETTE_ORDER[(idx + 1) % GESTURE_PALETTE_ORDER.length];
    state.stats.gestureCycles++;
    const pal = state.gesturePalette;
    const meta = GESTURE_PALETTE_META[pal];
    if (state.settings) {
      state.settings.gesturePalette = pal;
      saveSettings();
    }
    updateGesturePaletteUI();
    playGestureSfx('switch', { palette: pal, pan: nx != null ? clamp((nx - 0.5) * 1.4, -0.8, 0.8) : 0 });
    if (nx != null && ny != null) {
      const pt = gestureStagePoint(nx, ny);
      state.engine.explode(pt.x, pt.y, 'ring', pal, { countMul: 0.56, user: true });
      spawnGestureBurstFx(pt.x, pt.y, meta.hex, true);
      if (state.soundOn) {
        try {
          window.NYAudio.explosion({ strength: 0.6, pan: clamp((pt.x / state.w - 0.5) * 1.4, -0.8, 0.8) });
        } catch (e) { /* ignored */ }
      }
    }
  }

  function handleGestureEvent(ev) {
    if (!ev || state.modalOpen || state.gestureNoticeOpen) return;
    const type = ev.type || 'none';
    const action = ev.action || 'hold';
    const nx = Number.isFinite(ev.x) ? ev.x : 0.5;
    const ny = Number.isFinite(ev.y) ? ev.y : 0.5;
    const now = ev.now || performance.now();
    if (type === 'ok' && action === 'start') {
      gestureOkStart();
      return;
    }
    if (type === 'open' && action === 'start') {
      gestureBurst(nx, ny, null, 1);
    } else if (type === 'fist') {
      const pt = gestureStagePoint(nx, ny);
      if (action === 'start') {
        state.gestureFists.set(ev.id, now);
        state.engine.setAttractor(pt.x, pt.y);
        playGestureSfx('pull', { pan: clamp((nx - 0.5) * 1.4, -0.8, 0.8) });
      } else if (action === 'hold') {
        state.engine.setAttractor(pt.x, pt.y);
      } else if (action === 'end') {
        const started = state.gestureFists.get(ev.id) || now;
        state.gestureFists.delete(ev.id);
        state.engine.clearAttractor();
        if (now - started > 180) gestureFistPop(nx, ny);
      }
    } else if (type === 'point') {
      if (action === 'start' || action === 'hold') {
        const last = state.gestureLastWandAt.get(ev.id) || 0;
        if (now - last > 26) {
          state.gestureLastWandAt.set(ev.id, now);
          const px = clamp(nx, 0.01, 0.99) * state.w;
          const py = clamp(ny, 0.02, 0.95) * state.h;
          state.engine.emitWandSpark(px, py, state.gesturePalette || 'gold', 2);
          if (now - state.gestureSparkleAt > 140) {
            state.gestureSparkleAt = now;
            playGestureSfx('sparkle', { pan: clamp((nx - 0.5) * 1.4, -0.8, 0.8) });
          }
        }
      } else if (action === 'end') {
        state.gestureLastWandAt.delete(ev.id);
      }
    } else if (type === 'victory' && action === 'start') {
      cycleGesturePalette(nx, ny);
    }
  }

  function setGestureLayout(on) {
    state.gestureLayout = !!on;
    dom.ui.classList.toggle('is-gesture', !!on);
    dom.stage.classList.toggle('is-gesture-mode', !!on);
    dom.gestureHud.hidden = !on;
    if (!on) {
      clearGestureLoadTimer();
      hideGestureLoader();
      state.gestureProgress = null;
      hideGestureCoach(false);
      state.gestureComboUntil = 0;
      state.gestureComboArmed = true;
      state.gestureCameras = 0;
      state.gestureCameraIndex = 0;
      hideGestureCursors();
      state.gestureFists.clear();
      state.gestureLastWandAt.clear();
      if (state.engine) state.engine.clearAttractor();
    }
    syncGestureHudUI();
    updateGesturePaletteUI();
    syncGestureButtons();
  }

  function setGestureStatusLine(text, warn) {
    dom.gestureStatus.textContent = text;
    dom.gestureStatus.classList.toggle('is-warn', !!warn);
  }

  function showGestureTip(text, ms) {
    if (!dom.gestureTip) return;
    window.clearTimeout(state.gestureTipTimer);
    dom.gestureTip.textContent = text;
    dom.gestureTip.hidden = false;
    dom.gestureTip.classList.remove('is-show');
    void dom.gestureTip.offsetWidth;
    dom.gestureTip.classList.add('is-show');
    state.gestureTipTimer = window.setTimeout(() => {
      dom.gestureTip.classList.remove('is-show');
      window.setTimeout(() => { if (!dom.gestureTip.classList.contains('is-show')) dom.gestureTip.hidden = true; }, 320);
    }, ms || 4600);
  }

  function clearGestureLoadTimer() {
    window.clearTimeout(state.gestureLoadTimer);
    state.gestureLoadTimer = 0;
  }

  function showGestureLoader() {
    if (!dom.gestureLoader) return;
    dom.gestureLoaderTitle.textContent = '正在准备手势模型';
    dom.gestureLoaderPct.textContent = '0%';
    dom.gestureLoaderFill.style.width = '0%';
    dom.gestureLoaderSub.textContent = (location.protocol === 'file:' || window.__NYGestureForceEmbedded)
      ? '正在解压内嵌的手势资源，马上就好…'
      : '正在加载手势资源，首次约需几秒，会自动选择最快的下载源…';
    dom.gestureLoader.hidden = false;
  }

  function hideGestureLoader() {
    if (dom.gestureLoader) dom.gestureLoader.hidden = true;
  }

  function updateGestureLoader(percent, phase) {
    if (!dom.gestureLoader) return;
    const pct = clamp(Math.round(percent || 0), 0, 100);
    dom.gestureLoaderPct.textContent = pct + '%';
    dom.gestureLoaderFill.style.width = pct + '%';
    if (phase === 'init' || pct >= 100) {
      dom.gestureLoaderTitle.textContent = '正在初始化手势模型';
      dom.gestureLoaderSub.textContent = '手势资源已就绪，马上就能比出 OK 开始跨年…';
    } else if (phase === 'slow') {
      dom.gestureLoaderTitle.textContent = '正在下载手势模型';
      dom.gestureLoaderSub.textContent = '网络有点慢，仍在努力加载中…请保持本页打开，马上就好';
    } else {
      dom.gestureLoaderTitle.textContent = '正在下载手势模型';
      dom.gestureLoaderSub.textContent = '正在从最快的镜像源下载手势资源（首次约 10 MB），马上就好…';
    }
  }

  function onGestureProgress(info) {
    if (!info || !state.gestureStarting || state.gestureActive || !dom.gestureEmpty) return;
    if (info.phase === 'init' || info.percent >= 100) {
      state.gestureProgress = 100;
      dom.gestureEmpty.textContent = '手势资源已就绪 · 正在初始化模型…';
      updateGestureLoader(100, 'init');
    } else {
      state.gestureProgress = clamp(Math.round(info.percent), 0, 99);
      dom.gestureEmpty.textContent = '正在下载手势资源 ' + state.gestureProgress + '%…';
      updateGestureLoader(state.gestureProgress, 'download');
    }
    dom.gestureEmpty.classList.remove('is-hidden');
  }

  // When the page is entered on a website address (HTTPS or localhost), the
  // camera is requested automatically — no button click and no .cmd needed.
  // If it is dismissed/denied, the hero stays untouched and a small tip offers
  // the manual retry button instead of a blocking dialog.
  function tryAutoGesture() {
    if (!state.gestureController || state.gestureAutoStarting || state.gestureActive || state.gestureStarting) return false;
    if (state.modalOpen || state.gestureNoticeOpen || state.uiMode === 'hidden') return false;
    if (state.mode !== 'idle') return false;
    if (document.hidden) return false;
    const q = new URLSearchParams(location.search);
    if (q.get('camera') === '0' || q.get('gesture') === '0' || q.get('autocamera') === '0') return false;
    // Plain LAN http pages cannot use the camera; skip the doomed prompt and
    // let the manual button explain how. file:// is a secure context in
    // desktop Chromium and now has embedded WASM/model, so it auto-starts too.
    if (!window.isSecureContext) return false;
    state.gestureAutoStarting = true;
    state.gestureStarting = true;
    syncGestureButtons();
    try {
      state.gestureController.start().catch(() => {
        if (state.gestureAutoStarting) {
          onGestureStatus('error', { code: 'unknown', message: '手势互动没有启动，请稍后再试。' });
        }
      });
    } catch (err) {
      onGestureStatus('error', { code: 'unknown', message: '手势互动没有启动，请稍后再试。' });
      return false;
    }
    return true;
  }

  function onGestureStatus(status, detail) {
    if (status === 'requesting') {
      clearGestureLoadTimer();
      hideGestureLoader();
      state.gestureStarting = true;
      state.gestureActive = false;
      setGestureStatusLine('请求摄像头');
      dom.gestureEmpty.textContent = '请在弹窗中允许使用摄像头…';
      dom.gestureEmpty.classList.remove('is-hidden');
      syncGestureButtons();
    } else if (status === 'loading') {
      clearGestureLoadTimer();
      state.gestureStarting = true;
      state.gestureActive = false;
      state.gestureProgress = null;
      showGestureLoader();
      setGestureStatusLine('加载模型');
      dom.gestureEmpty.textContent = '正在加载手势模型…首次约需下载 10 MB，请稍候';
      dom.gestureEmpty.classList.remove('is-hidden');
      // Show the HUD while the model downloads (auto-start otherwise leaves
      // the opening screen unchanged for a long time on a slow connection).
      if (!state.gestureLayout) setGestureLayout(true);
      syncGestureButtons();
      state.gestureLoadTimer = window.setTimeout(() => {
        if (!state.gestureStarting || state.gestureActive || !state.gestureLayout) return;
        setGestureStatusLine('加载较慢');
        if (state.gestureProgress == null) {
          dom.gestureEmpty.textContent = '模型还在加载…网络较慢时可能要几分钟，请保持本页打开';
        } else if (state.gestureProgress >= 100) {
          dom.gestureEmpty.textContent = '资源下载完成 · 正在初始化手势模型…';
        } else {
          dom.gestureEmpty.textContent = '正在下载手势资源 ' + state.gestureProgress + '%…网络较慢，请保持本页打开';
        }
        dom.gestureEmpty.classList.remove('is-hidden');
        if (state.gestureProgress >= 100) updateGestureLoader(100, 'init');
        else updateGestureLoader(state.gestureProgress == null ? 0 : state.gestureProgress, 'slow');
      }, 9000);
    } else if (status === 'ready') {
      clearGestureLoadTimer();
      hideGestureLoader();
      const wasActive = state.gestureActive;
      state.gestureProgress = null;
      state.gestureStarting = false;
      state.gestureAutoStarting = false;
      state.gestureActive = true;
      if (!wasActive) state.stats.gestureStarts++;
      setGestureStatusLine(detail && detail.cpu ? '追踪中 · CPU' : '追踪中');
      dom.gestureEmpty.textContent = '把手放进画面';
      dom.gestureEmpty.classList.remove('is-hidden');
      if (!state.gestureLayout) setGestureLayout(true);
      syncGestureHudUI();
      updateGesturePaletteUI();
      syncGestureButtons();
      if (!state.gestureGuideSeen && state.uiMode !== 'hidden') showGestureCoach();
    } else if (status === 'error') {
      clearGestureLoadTimer();
      hideGestureLoader();
      const wasAuto = state.gestureAutoStarting;
      state.gestureProgress = null;
      state.gestureAutoStarting = false;
      state.gestureStarting = false;
      state.gestureActive = false;
      setGestureLayout(false);
      syncGestureButtons();
      if (wasAuto) {
        if (state.uiMode !== 'hidden') showGestureTip('未自动开启摄像头 · 点「比 OK 开始跨年」重试');
      } else {
        showGestureError(detail || { code: 'unknown', message: '手势互动没有启动，请稍后再试。' });
      }
    } else if (status === 'idle') {
      clearGestureLoadTimer();
      hideGestureLoader();
      state.gestureProgress = null;
      state.gestureAutoStarting = false;
      state.gestureStarting = false;
      state.gestureActive = false;
      setGestureLayout(false);
      syncGestureButtons();
    }
  }

  function openGestureNotice(cfg) {
    state.gestureNoticeOpen = true;
    state.gestureNotice.primary = cfg.primary || null;
    state.gestureNotice.secondary = cfg.secondary || null;
    dom.gestureNoticeKicker.textContent = cfg.kicker || '手势互动';
    dom.gestureNoticeTitle.textContent = cfg.title || '手势互动';
    dom.gestureNoticeMessage.textContent = cfg.message || '';
    dom.gestureNoticePrimary.textContent = cfg.primaryLabel || '好的';
    dom.gestureNoticeSecondary.textContent = cfg.secondaryLabel || '关闭';
    dom.gestureNoticePrimary.hidden = !(cfg.primary || cfg.primaryLabel);
    dom.gestureNoticeSecondary.hidden = !(cfg.secondary || cfg.secondaryLabel);
    dom.ui.inert = true;
    dom.gestureNotice.hidden = false;
    window.setTimeout(() => {
      if (!state.gestureNoticeOpen) return;
      const f = cfg.primary ? dom.gestureNoticePrimary : dom.gestureNoticeSecondary;
      if (f && f.focus) f.focus({ preventScroll: true });
    }, 40);
  }

  function closeGestureNotice(restoreFocus) {
    if (!state.gestureNoticeOpen) return;
    state.gestureNoticeOpen = false;
    state.gestureNotice.primary = null;
    state.gestureNotice.secondary = null;
    dom.gestureNotice.hidden = true;
    dom.ui.inert = state.uiMode === 'hidden';
    if (restoreFocus !== false) {
      const target = state.gestureLastFocused || dom.gestureBtn;
      if (target && target.focus) window.setTimeout(() => target.focus({ preventScroll: true }), 30);
    }
  }

  function noticePrimary() {
    const fn = state.gestureNotice.primary;
    closeGestureNotice(false);
    if (typeof fn === 'function') fn();
  }

  function noticeSecondary() {
    closeGestureNotice(true);
  }

  function openGestureIntro() {
    if (state.gestureNoticeOpen) return;
    state.gestureLastFocused = (document.activeElement && document.activeElement.focus) ? document.activeElement : dom.gestureBtn;
    openGestureNotice({
      kicker: '手势互动 · 摄像头',
      title: '用双手，点亮夜空',
      message: '开启前置摄像头后，所有画面只在你的设备上实时分析，不上传、不保存，也不会显示你的人像。\n\n张开手掌  →  粒子爆开\n握紧拳头  →  引力聚拢\n伸出食指  →  星尘跟随\n食指 + 中指  →  切换烟花主色',
      primaryLabel: '开启摄像头',
      primary: () => startGestureFlow(),
      secondaryLabel: '先不用'
    });
  }

  function showGestureError(detail) {
    const code = detail.code || 'unknown';
    const titles = {
      file: '请用本地服务器打开',
      insecure: '需要 HTTPS 才能用摄像头',
      camera: '摄像头没有启动成功',
      model: '手势模型加载失败',
      infer: '手势追踪中断了',
      unsupported: '这个浏览器不支持摄像头',
      single: '单文件版不含手势互动',
      unknown: '手势互动没有启动'
    };
    const retryable = ['camera', 'model', 'infer', 'unsupported', 'unknown'].includes(code);
    state.gestureLastFocused = dom.gestureBtn;
    openGestureNotice({
      kicker: '手势互动',
      title: titles[code] || titles.unknown,
      message: detail.message || '请稍后再试。',
      primaryLabel: retryable ? '重新尝试' : null,
      primary: retryable ? () => startGestureFlow() : null,
      secondaryLabel: '知道了'
    });
  }

  async function startGestureFlow() {
    if (!state.gestureController || state.gestureActive || state.gestureStarting) return;
    if (state.modalOpen || state.gestureNoticeOpen) return;
    state.gestureAutoStarting = false;
    state.gestureStarting = true;
    setGestureLayout(true);
    setGestureStatusLine('正在启动');
    dom.gestureNow.textContent = '等待手势';
    dom.gestureNow.dataset.gesture = 'none';
    dom.gestureEmpty.textContent = '正在请求摄像头…';
    dom.gestureEmpty.classList.remove('is-hidden');
    syncGestureButtons();
    try {
      await state.gestureController.start();
    } catch (err) {
      onGestureStatus('error', { code: 'unknown', message: '手势互动没有启动，请稍后再试。' });
    }
    state.gestureStarting = false;
    syncGestureButtons();
    if (state.gestureActive && state.uiMode !== 'hidden' && state.mode === 'idle') showGestureCoach();
  }

  function toggleGestureMode() {
    if (state.gestureNoticeOpen) return;
    if (state.gestureActive) {
      if (state.mode === 'show' || state.mode === 'afterglow' || state.mode === 'wish') return;
      if (!state.gestureLayout) setGestureLayout(true);
      showGestureCoach();
      return;
    }
    if (state.gestureStarting) {
      showGestureTip('摄像头或模型正在加载，请再稍等一下…', 1900);
      return;
    }
    if (state.modalOpen) return;
    if (!state.gestureController) {
      showGestureError({
        code: 'single',
        message: '这个离线单文件版只包含烟花、粒子祝福和音乐，不包含手势模型。\n\n想玩手势互动：把完整的 new-year-fireworks 文件夹部署到 HTTPS 网站后用手机打开；电脑上请双击「手势互动.cmd」打开完整版。'
      });
      return;
    }
    openGestureIntro();
  }

  function disableGestureMode() {
    if (state.gestureController) state.gestureController.stop();
  }

  /* ---------- In-page video recording (canvas + Web Audio mix) ---------- */

  function recordingSupported() {
    return typeof window.MediaRecorder !== 'undefined' && typeof window.MediaStream !== 'undefined' &&
      !!(dom.canvas && typeof dom.canvas.captureStream === 'function');
  }

  function pickRecordingMime() {
    if (!window.MediaRecorder || typeof window.MediaRecorder.isTypeSupported !== 'function') return '';
    const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm', 'video/mp4'];
    for (let i = 0; i < types.length; i++) {
      try { if (window.MediaRecorder.isTypeSupported(types[i])) return types[i]; } catch (e) { /* ignored */ }
    }
    return '';
  }

  function syncRecordUI() {
    if (!dom.recordBtn) return;
    const on = !!state.recording;
    dom.recordBtn.dataset.recording = on ? 'true' : 'false';
    dom.recordBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    dom.recordBtn.setAttribute('aria-label', on ? '停止录制烟花视频' : '录制烟花视频');
    dom.recordBtn.title = on ? '停止录制（R）' : '录制烟花视频（R）';
    if (dom.recordChip) dom.recordChip.hidden = !on;
  }

  function updateRecordChip(now) {
    if (!state.recording || !dom.recordTime) return;
    state.recordChipAt = now;
    const sec = Math.max(0, Math.floor((now - state.recordStartedAt) / 1000));
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    dom.recordTime.textContent = mm + ':' + ss;
    if (dom.recordChip) dom.recordChip.hidden = false;
  }

  function cleanupRecorderSession() {
    if (state.recordStream) {
      try { state.recordStream.getVideoTracks().forEach(t => t.stop()); } catch (e) { /* ignored */ }
      state.recordStream = null;
    }
    state.recorder = null;
    state.recordChunks = [];
  }

  function finishRecording() {
    const chunks = state.recordChunks.slice();
    const mime = state.recordMime || 'video/webm';
    const duration = Math.max(0, Math.round((performance.now() - state.recordStartedAt) / 1000));
    cleanupRecorderSession();
    if (!chunks.length) {
      showGestureTip('没有录到画面，再试一次吧', 2600);
      return;
    }
    try {
      const blob = new Blob(chunks, { type: mime.split(';')[0] || 'video/webm' });
      const ext = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
      const d = new Date();
      const pad = n => String(n).padStart(2, '0');
      const name = '跨年烟花-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.' + ext;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 20000);
      state.lastRecording = { name, mime, size: blob.size, duration };
      showGestureTip('录制完成 · 已保存到下载文件夹（' + duration + ' 秒）', 3600);
    } catch (err) {
      showGestureTip('视频保存失败，请再试一次', 2800);
    }
  }

  async function startRecording() {
    if (state.recording) return true;
    if (state.recorder) {
      showGestureTip('上一段还在保存，稍等一下再录～', 1600);
      return false;
    }
    if (!recordingSupported()) {
      showGestureTip('这个浏览器暂不支持网页内录制，可以用系统录屏代替', 3200);
      return false;
    }
    let videoStream;
    try { videoStream = dom.canvas.captureStream(60); }
    catch (err) { showGestureTip('录制没有启动成功，请再试一次', 2800); return false; }
    let audioStream = null;
    try {
      audioKick();
      if (window.NYAudio && window.NYAudio.getRecordingAudioStream) audioStream = window.NYAudio.getRecordingAudioStream();
    } catch (e) { audioStream = null; }
    const stream = new MediaStream(videoStream.getVideoTracks());
    if (audioStream) {
      try { audioStream.getAudioTracks().forEach(t => stream.addTrack(t)); } catch (e) { /* ignored */ }
    }
    const mime = pickRecordingMime();
    let recorder;
    try {
      recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000, audioBitsPerSecond: 128000 })
        : new MediaRecorder(stream);
    } catch (err) {
      try { recorder = new MediaRecorder(stream); }
      catch (err2) {
        try { videoStream.getVideoTracks().forEach(t => t.stop()); } catch (e) { /* ignored */ }
        showGestureTip('录制没有启动成功，请再试一次', 2800);
        return false;
      }
    }
    state.recorder = recorder;
    state.recordStream = videoStream;
    state.recordChunks = [];
    state.recordMime = mime || recorder.mimeType || 'video/webm';
    state.recordStartedAt = performance.now();
    state.recordChipAt = 0;
    state.recording = true;
    state.stats.recordings++;
    recorder.ondataavailable = e => { if (e.data && e.data.size) state.recordChunks.push(e.data); };
    recorder.onstop = finishRecording;
    recorder.onerror = () => {
      state.recording = false;
      cleanupRecorderSession();
      syncRecordUI();
      showGestureTip('录制遇到问题，已停止', 2600);
    };
    try { recorder.start(1000); }
    catch (err) {
      state.recording = false;
      cleanupRecorderSession();
      syncRecordUI();
      showGestureTip('录制没有启动成功，请再试一次', 2800);
      return false;
    }
    syncRecordUI();
    updateRecordChip(performance.now());
    return true;
  }

  function stopRecording() {
    if (!state.recording || !state.recorder) return false;
    state.recording = false;
    syncRecordUI();
    try {
      if (state.recorder.state !== 'inactive') state.recorder.stop();
      else cleanupRecorderSession();
    } catch (err) {
      cleanupRecorderSession();
    }
    return true;
  }

  function toggleRecording() {
    if (state.recording) stopRecording();
    else startRecording();
  }

  /* ---------- The show timeline ---------- */

  function startShow(origin) {
    if (state.modalOpen) closeWish(false, true);
    if (state.gestureNoticeOpen) closeGestureNotice(false);
    hideGestureCoach(false);
    const now = performance.now();
    state.debugFrozen = false;
    state.frozenAt = 0;
    state.engine.clearScene(true);
    state.mode = 'show';
    state.showStartMs = now;
    state.events = buildShowEvents();
    state.eventCursor = 0;
    state.phaseIdx = -1;
    state.activePhase = null;
    state.activeTextStartMs = 0;
    state.phaseLog = [];
    state.afterglowReturnAt = 0;
    state.wishPhase = null;
    state.wishEvents = [];
    state.nextAmbientAt = now + 1550;
    state.ambientFirstDone = true;
    state.stats.starts++;
    if (origin === 'replay') state.stats.replays++;
    setUIMode('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (state.soundOn) {
      try {
        window.NYAudio.ensure();
        window.NYAudio.restartMusic();
      } catch (e) { /* ignored */ }
    }
  }

  function tickShow(now) {
    const elapsed = (now - state.showStartMs) / 1000;

    while (state.eventCursor < state.events.length && state.events[state.eventCursor].t <= elapsed) {
      const ev = state.events[state.eventCursor++];
      try { ev.fn(); } catch (e) { /* one bad prop must never stop the show */ }
    }

    if (state.mode === 'show') {
      if (elapsed >= SHOW_END) {
        state.mode = 'afterglow';
        state.phaseIdx = -1;
        state.activePhase = null;
        state.engine.activeText = null;
        state.afterglowReturnAt = state.showStartMs + UI_RETURN_AT * 1000;
        state.stats.phaseStarts++;
      } else {
        let idx = -1;
        for (let i = 0; i < PHASES.length; i++) {
          if (elapsed >= PHASES[i].start && elapsed < PHASES[i].end) { idx = i; break; }
        }
        if (idx !== state.phaseIdx) {
          state.phaseIdx = idx;
          if (idx >= 0) {
            state.activePhase = PHASES[idx];
            state.activeTextStartMs = state.showStartMs + PHASES[idx].start * 1000;
            state.engine.startText(PHASES[idx], state.activeTextStartMs);
            state.phaseLog.push(PHASES[idx].id);
            state.stats.phaseStarts++;
          } else {
            state.activePhase = null;
            state.engine.activeText = null;
          }
        }
      }
    }

    if (state.mode === 'afterglow' && now >= state.afterglowReturnAt) {
      state.mode = 'final';
      state.activePhase = null;
      state.phaseIdx = -1;
      state.engine.activeText = null;
      setUIMode('final');
      state.stats.uiReturns++;
      state.nextAmbientAt = Math.min(state.nextAmbientAt || now, now + 90);
    }
  }

  function beginWish(text) {
    if (state.gestureNoticeOpen) closeGestureNotice(false);
    const now = performance.now();
    state.debugFrozen = false;
    state.frozenAt = 0;
    state.engine.clearScene(true);
    state.mode = 'wish';
    state.phaseIdx = -1;
    state.activePhase = null;
    state.wishStartMs = now;
    state.wishReturnAt = now + (WISH_DURATION + WISH_GRACE) * 1000;
    state.wishEvents = WISH_EVENTS;
    state.wishEventCursor = 0;
    state.wishPhase = { id: 'wish', text: text, style: 'wish', duration: WISH_DURATION, start: 0, end: WISH_DURATION };
    state.nextAmbientAt = now + 900;
    state.ambientFirstDone = true;
    state.stats.wishes++;
    setUIMode('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    state.engine.startText(state.wishPhase, now);
    if (state.soundOn) {
      try { window.NYAudio.ensure(); } catch (e) { /* ignored */ }
    }
  }

  function tickWish(now) {
    const elapsed = (now - state.wishStartMs) / 1000;
    while (state.wishEventCursor < state.wishEvents.length && state.wishEvents[state.wishEventCursor].t <= elapsed) {
      const ev = state.wishEvents[state.wishEventCursor++];
      launchShots(ev.shots);
    }
    if (elapsed >= WISH_DURATION && state.engine.activeText) {
      state.engine.activeText = null;
    }
    if (now >= state.wishReturnAt) {
      state.mode = 'final';
      state.wishPhase = null;
      state.engine.activeText = null;
      setUIMode('final');
      state.stats.uiReturns++;
      state.nextAmbientAt = Math.min(state.nextAmbientAt || now, now + 90);
    }
  }

  /* ---------- Ambient fireworks (never stop) ---------- */

  function ambientInterval() {
    switch (state.mode) {
      case 'show': return rand(1.26, 1.9);
      case 'afterglow': return rand(0.7, 1.1);
      case 'wish': return rand(1.06, 1.68);
      case 'final': return rand(0.82, 1.3);
      default: return rand(0.68, 1.08);
    }
  }

  function launchAmbient(first) {
    if (!state.engine.W) return;
    if (first && !state.ambientFirstDone && state.mode === 'idle') {
      state.ambientFirstDone = true;
      launchShots([
        { x: 0.17, y: 0.31, p: 'red', type: 'peony', mul: 1.02, strength: 0.7 },
        { x: 0.83, y: 0.32, p: 'blue', type: 'peony', mul: 1.02, strength: 0.7 }
      ]);
      return;
    }
    state.ambientFirstDone = true;
    const target = randomSkyTarget();
    const pal = nextAmbientPalette();
    const type = nextAmbientType();
    state.engine.launch({
      tx: target.x, ty: target.y, palette: pal, type,
      countMul: rand(0.86, 1.04), strength: 0.66
    });

    // Occasional paired shell gives the sky a festive rhythm.
    let doubleChance = 0;
    if (state.mode === 'idle') doubleChance = 0.13;
    else if (state.mode === 'final') doubleChance = 0.08;
    else if (state.mode === 'wish') doubleChance = 0.07;
    if (Math.random() < doubleChance) {
      const t2 = randomSkyTarget();
      state.engine.launch({
        tx: t2.x, ty: t2.y, palette: nextAmbientPalette(), type: nextAmbientType(),
        countMul: rand(0.8, 0.98), strength: 0.62
      });
    }
  }

  /* ---------- User fireworks ---------- */

  function fireUserShot(x, y) {
    const W = state.w, H = state.h;
    const px = clamp(x, 0, W);
    const py = clamp(y, 0, H);
    state.stats.userShots++;
    state.stats.lastUserTarget = { x: Math.round(px), y: Math.round(py), targetX: px, targetY: py };
    state.engine.launch({
      tx: px, ty: py,
      palette: nextUserPalette(),
      type: nextUserType(),
      countMul: 1.14,
      user: true,
      strength: 1.0
    });
  }

  function isInteractiveTarget(target) {
    if (!target || !target.closest) return false;
    return !!target.closest('button, a, input, textarea, select, label, option, .wish-layer, .actions, .top-controls, .gesture-hud, .gesture-notice, .gesture-cursors, .gesture-bursts, .gesture-cursor, .gesture-burst, .gesture-coach, .record-chip');
  }

  function handleStagePointer(clientX, clientY, target, fallbackRect) {
    if (state.modalOpen || state.gestureNoticeOpen) return;
    if (isInteractiveTarget(target)) return;
    const rect = fallbackRect || dom.stage.getBoundingClientRect();
    fireUserShot(clientX - rect.left, clientY - rect.top);
  }

  /* ---------- Frame loop ---------- */

  function frame(now) {
    window.requestAnimationFrame(frame);

    if (state.debugFrozen) {
      state.engine.frame(state.frozenAt, 0);
      return;
    }

    const last = state.lastFrameAt || now;
    let dtRaw = (now - last) / 1000;
    if (!Number.isFinite(dtRaw) || dtRaw < 0) dtRaw = 0.016;
    state.lastFrameAt = now;
    const dt = clamp(dtRaw, 0.0005, 0.045);

    // Lightweight FPS estimate for QA and optional diagnostics.
    if (dtRaw > 0 && dtRaw < 0.24) {
      const fps = 1 / dtRaw;
      state.metrics.fps = state.metrics.fps * 0.94 + fps * 0.06;
      state.metrics.frameMs = state.metrics.frameMs * 0.94 + dtRaw * 1000 * 0.06;
      state.metrics.frames++;
      if (dtRaw > 0.028) state.metrics.slowFrames++;
    }

    if (state.mode === 'show' || state.mode === 'afterglow') tickShow(now);
    else if (state.mode === 'wish') tickWish(now);

    if (state.ambientEnabled && now >= state.nextAmbientAt) {
      if (state.mode === 'afterglow') {
        // The finale volley already owns this short stretch.
        state.nextAmbientAt = now + 320;
      } else if (state.engine.sparks.length > 900 || state.engine.rockets.length >= 4) {
        // Load-aware breathing room: don't stack random shells on top of a
        // dense volley; keep the frame rate smooth and the lettering readable.
        state.nextAmbientAt = now + 240;
      } else {
        if (!state.ambientFirstDone && state.mode === 'idle') {
          launchAmbient(true);
        } else {
          launchAmbient(false);
        }
        state.nextAmbientAt = now + ambientInterval() * 1000;
      }
    }

    if (state.gestureController && state.gestureController.isActive) {
      state.gestureController.tick(now);
    }
    if (state.gestureLayout && now - state.gestureFpsAt > 380) {
      state.gestureFpsAt = now;
      dom.gestureFps.textContent = String(Math.max(1, Math.round(state.metrics.fps)));
    }

    state.engine.frame(now, dt);
    if (state.gestureCameraPreview && state.gestureActive) drawGestureCameraPreview(now);
    if (state.recording && now - state.recordChipAt > 240) updateRecordChip(now);
  }

  /* ---------- Debug / inspection API ---------- */

  function currentElapsed() {
    const clock = state.debugFrozen ? state.frozenAt : performance.now();
    if (state.mode === 'show' || state.mode === 'afterglow') {
      return (clock - state.showStartMs) / 1000;
    }
    if (state.mode === 'wish') return (clock - state.wishStartMs) / 1000;
    return null;
  }

  function snapshot() {
    const elapsed = currentElapsed();
    const a = state.engine ? state.engine.getActiveTextInfo() : null;
    const fontsSerif = document.fonts && document.fonts.check ? document.fonts.check('700 64px "NY Serif"') : null;
    const fontsSans = document.fonts && document.fonts.check ? document.fonts.check('400 16px "NY Sans"') : null;
    return {
      mode: state.mode,
      uiMode: state.uiMode,
      elapsed: elapsed == null ? null : Math.round(elapsed * 1000) / 1000,
      showEnd: SHOW_END,
      uiReturnAt: UI_RETURN_AT,
      phaseIndex: state.phaseIdx,
      phaseId: state.activePhase ? state.activePhase.id : null,
      phaseLog: state.phaseLog.slice(),
      expectedTexts: PHASES.map(p => p.text),
      text: a,
      counts: state.engine ? state.engine.getCounts() : null,
      stage: { w: Math.round(state.w), h: Math.round(state.h), dpr: state.dpr, rawDpr: state.rawDpr },
      highQuality: state.engine ? state.engine.highQuality : null,
      metrics: {
        fps: Math.round(state.metrics.fps * 10) / 10,
        frameMs: Math.round(state.metrics.frameMs * 10) / 10,
        frames: state.metrics.frames,
        slowFrames: state.metrics.slowFrames
      },
      fonts: { serif: fontsSerif, sans: fontsSans },
      modalOpen: state.modalOpen,
      fullscreen: isFullscreenNow(),
      soundOn: state.soundOn,
      gesture: {
        active: state.gestureActive,
        starting: state.gestureStarting,
        progress: state.gestureProgress,
        loaderVisible: !!(dom.gestureLoader && !dom.gestureLoader.hidden),
        loaderPct: dom.gestureLoaderPct ? dom.gestureLoaderPct.textContent : null,
        layout: state.gestureLayout,
        palette: state.gesturePalette,
        noticeOpen: state.gestureNoticeOpen,
        attractor: !!(state.engine && state.engine.attractor),
        bursts: state.stats.gestureBursts,
        fistPops: state.stats.gestureFistPops,
        cycles: state.stats.gestureCycles,
        combos: state.stats.gestureCombos,
        comboLabel: dom.gestureNow ? dom.gestureNow.textContent : null,
        wandSparks: state.engine ? state.engine.sparks.filter(s => s.wand).length : 0,
        controller: state.gestureController ? state.gestureController.getDebugInfo() : null,
        cameraPreview: state.gestureCameraPreview,
        previewActive: !!(dom.gestureView && dom.gestureView.classList.contains('is-camera')),
        hudCollapsed: state.gestureHudCollapsed,
        guideSeen: state.gestureGuideSeen,
        coachStep: state.gestureCoachStep,
        oks: state.stats.gestureOks,
        coachVisible: !!(dom.gestureCoach && !dom.gestureCoach.hidden && dom.gestureCoach.classList.contains('is-show')),
        cameras: state.gestureCameras,
        cameraIndex: state.gestureCameraIndex,
        noticeTitle: state.gestureNoticeOpen ? dom.gestureNoticeTitle.textContent : null,
        noticeMessage: state.gestureNoticeOpen ? dom.gestureNoticeMessage.textContent : null,
        nowLabel: dom.gestureNow ? dom.gestureNow.textContent : null,
        fpsLabel: dom.gestureFps ? dom.gestureFps.textContent : null,
        cursorOn: [dom.gestureCursor0, dom.gestureCursor1].map(el => !!(el && el.classList.contains('is-on')))
      },
      audio: window.NYAudio ? window.NYAudio.getDebugInfo() : null,
      stats: {
        userShots: state.stats.userShots,
        lastUserTarget: state.stats.lastUserTarget,
        explosions: state.stats.explosions,
        starts: state.stats.starts,
        replays: state.stats.replays,
        wishes: state.stats.wishes,
        uiReturns: state.stats.uiReturns,
        gestureStarts: state.stats.gestureStarts,
        gestureBursts: state.stats.gestureBursts,
        gestureCombos: state.stats.gestureCombos,
        gestureOks: state.stats.gestureOks,
        recordings: state.stats.recordings
      },
      quality: {
        tier: state.qualityTier,
        mode: state.engine ? state.engine.qualityMode : null,
        label: dom.gestureQualityBtn ? dom.gestureQualityBtn.textContent : null
      },
      recording: {
        supported: recordingSupported(),
        active: state.recording,
        chunks: state.recordChunks.length,
        last: state.lastRecording,
        chip: dom.recordTime ? dom.recordTime.textContent : null
      },
      settings: state.settings ? Object.assign({}, state.settings) : null,
      afterglowReturnAt: state.afterglowReturnAt ? Math.round((state.afterglowReturnAt - state.showStartMs) / 10) / 100 : null,
      wishReturnAt: state.wishReturnAt ? Math.round((state.wishReturnAt - state.wishStartMs) / 10) / 100 : null,
      resizeCount: state.resizeCount
    };
  }

  // QA / preview helper: jump straight to a point in the timeline. Only
  // exposed with ?debug=1 and never called by the page itself.
  function jumpTo(seconds, freeze) {
    if (!DEBUG) return false;
    let s = Number(seconds);
    if (!Number.isFinite(s)) s = 0;
    s = clamp(s, 0, UI_RETURN_AT + 2.5);
    if (state.mode !== 'show' && state.mode !== 'afterglow') startShow('debug');
    const now = performance.now();
    state.debugFrozen = false;
    state.frozenAt = 0;
    state.engine.clearScene(true);
    state.engine.activeText = null;
    state.mode = 'show';
    state.showStartMs = now - s * 1000;
    state.events = buildShowEvents();
    state.eventCursor = 0;
    while (state.eventCursor < state.events.length && state.events[state.eventCursor].t <= s + 1e-6) state.eventCursor++;
    let idx = -1;
    if (s < SHOW_END) {
      for (let i = 0; i < PHASES.length; i++) {
        if (s >= PHASES[i].start && s < PHASES[i].end) { idx = i; break; }
      }
    }
    state.phaseIdx = idx;
    state.activePhase = idx >= 0 ? PHASES[idx] : null;
    state.phaseLog = idx >= 0 ? [PHASES[idx].id] : [];
    state.afterglowReturnAt = state.showStartMs + UI_RETURN_AT * 1000;
    state.ambientFirstDone = true;
    state.nextAmbientAt = now + 130;
    setUIMode('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (idx >= 0) {
      state.activeTextStartMs = state.showStartMs + PHASES[idx].start * 1000;
    }

    // Seed visual fireworks, then pre-warm 0.52s so the shells have opened
    // into photogenic mid-air blooms before we freeze (or continue). When a
    // message is on stage the seeds use the same safe-sky placement as the
    // live ambient scheduler, so the text stays readable in every frame.
    if (idx >= 0) state.engine.startText(PHASES[idx], state.activeTextStartMs);
    const seedBase = idx >= 0
      ? PHASE_CELEBRATIONS[idx]
      : (s >= SHOW_END ? FINALE[1].shots : OPENING[0].shots.concat(OPENING[2].shots));
    for (let i = 0; i < 3; i++) {
      const sh = seedBase[i % seedBase.length];
      let px, py;
      if (idx >= 0) {
        const pt = randomSkyTarget();
        px = pt.x; py = pt.y;
      } else {
        const pt = showTarget(sh);
        px = pt.x; py = pt.y;
      }
      state.engine.explode(px, py, sh.type, sh.p, { countMul: idx >= 0 ? (sh.mul || 1) * 0.8 : 0.95, user: false });
    }
    state.engine.activeText = null; // pre-warm only the firework field
    const vt = now - 520;
    for (let i = 1; i <= 26; i++) state.engine.frame(vt + i * 20, 0.02);

    if (s >= SHOW_END) {
      state.phaseIdx = -1;
      state.activePhase = null;
      state.engine.activeText = null;
      if (s >= UI_RETURN_AT) {
        state.mode = 'final';
        setUIMode('final');
        state.afterglowReturnAt = now;
      } else {
        state.mode = 'afterglow';
        setUIMode('hidden');
      }
    } else if (idx >= 0) {
      state.engine.startText(PHASES[idx], state.activeTextStartMs);
    }

    if (freeze !== false) {
      state.debugFrozen = true;
      state.frozenAt = now;
      state.engine._now = now;
      state.engine.frame(now, 0);
    }
    return true;
  }

  function installDebugApi() {
    const api = {
      snapshot,
      startShow: () => startShow('api'),
      replay: () => startShow('replay'),
      openWish,
      closeWish: () => closeWish(true),
      submitWishText: text => beginWish(String(text == null ? '' : text)),
      launchAt: (x, y) => fireUserShot(x, y),
      fireAtNormalized: (nx, ny) => fireUserShot(nx * state.w, ny * state.h),
      toggleSound,
      toggleFullscreen,
      audioOfflinePreview: (seconds, opts) => window.NYAudio.renderOfflinePreview(seconds, opts),
      getAudio: () => window.NYAudio.getDebugInfo(),
      getEngine: () => state.engine,
      setAmbientEnabled: enabled => { state.ambientEnabled = enabled !== false; },
      gestureToggle: toggleGestureMode,
      gestureStart: startGestureFlow,
      autoGesture: tryAutoGesture,
      gestureStop: disableGestureMode,
      gestureIntro: openGestureIntro,
      getGesture: () => state.gestureController ? state.gestureController.getDebugInfo() : null,
      injectGestureLandmarks: (landmarksList, now) => state.gestureController
        ? state.gestureController.injectLandmarks(landmarksList, now == null ? performance.now() : now) : false,
      simulateGesture: (type, action, nx, ny, id) => {
        handleGestureEvent({
          type, action: action || 'start',
          x: nx == null ? 0.5 : nx, y: ny == null ? 0.48 : ny,
          tipX: nx == null ? 0.5 : nx, tipY: ny == null ? 0.48 : ny,
          id: id == null ? 1 : id, now: performance.now(), hands: 1
        });
        return snapshot().gesture;
      },
      simulateGestureFrame: hands => { onGestureFrame(hands || [], null); return snapshot().gesture; },
      gestureCyclePalette: () => { cycleGesturePalette(0.5, 0.46); return state.gesturePalette; },
      gestureTogglePreview: toggleGestureCameraPreview,
      gestureFlipCamera: flipGestureCamera,
      gestureRefreshCameras: () => state.gestureController ? state.gestureController.refreshCameras() : null,
      gestureCycleQuality: cycleGestureQuality,
      gestureToggleCollapse: toggleGestureHudCollapse,
      gestureShowCoach: showGestureCoach,
      gestureCombo: () => { gestureCombo(performance.now()); return state.stats.gestureCombos; },
      getSettings: () => (state.settings ? Object.assign({}, state.settings) : null),
      getQuality: () => ({ tier: state.qualityTier, highQuality: state.engine.highQuality, settings: Object.assign({}, state.engine.settings), dpr: state.engine.dpr }),
      toggleRecording,
      startRecording,
      stopRecording,
      constants: { SHOW_END, UI_RETURN_AT, WISH_DURATION, WISH_GRACE, PHASES: PHASES.map(p => ({ id: p.id, text: p.text, start: p.start, end: p.end })) }
    };
    if (DEBUG) {
      api.jumpTo = jumpTo;
      api.resume = () => {
        if (!state.debugFrozen) return false;
        const now = performance.now();
        const delta = now - state.frozenAt;
        if (state.mode === 'show' || state.mode === 'afterglow' || state.mode === 'wish') {
          state.showStartMs += delta;
          state.wishStartMs += delta;
          state.afterglowReturnAt += delta;
          state.wishReturnAt += delta;
          if (state.engine.activeText) state.engine.activeText.startMs += delta;
          state.nextAmbientAt = now + 200;
        }
        state.debugFrozen = false;
        state.frozenAt = 0;
        state.lastFrameAt = now;
        return true;
      };
    }
    window.__newYearFireworks = api;
  }

  /* ---------- Events ---------- */

  function onKeyDown(e) {
    if (state.gestureNoticeOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeGestureNotice(true);
        return;
      }
      if (e.key === 'Tab') {
        trapFocusIn(dom.gestureNotice, e);
        return;
      }
      return;
    }
    if (state.modalOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWish(true);
        return;
      }
      if (e.key === 'Tab') {
        const list = focusableInModal();
        if (!list.length) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea') return;

    if (e.key === 'Escape' && dom.viewport.classList.contains('is-pseudo-fullscreen')) {
      dom.viewport.classList.remove('is-pseudo-fullscreen');
      syncFullscreenUI();
      scheduleResize();
      return;
    }
    if (e.key === 'Escape' && (document.fullscreenElement || document.webkitFullscreenElement)) {
      // Browser handles native Esc itself.
      return;
    }
    const key = e.key.toLowerCase();
    if (key === 'f' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      toggleFullscreen();
    } else if (key === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      toggleSound();
    } else if (key === 'g' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (state.uiMode !== 'hidden') {
        e.preventDefault();
        toggleGestureMode();
      }
    } else if (key === 'r' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      toggleRecording();
    }
  }

  function bindEvents() {
    // Audio needs a first user gesture; pointerdown capture catches every
    // button and sky interaction before click handlers run.
    document.addEventListener('pointerdown', audioKick, { capture: true, passive: true });
    document.addEventListener('keydown', audioKick, { capture: true, passive: true });
    document.addEventListener('keydown', onKeyDown);

    // Fireworks from anywhere on the empty sky (also right through the hidden UI).
    if (window.PointerEvent) {
      dom.stage.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (isInteractiveTarget(e.target)) return;
        e.preventDefault();
        handleStagePointer(e.clientX, e.clientY, e.target);
      });
    } else {
      dom.stage.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        handleStagePointer(e.clientX, e.clientY, e.target);
      });
      dom.stage.addEventListener('touchstart', e => {
        if (e.touches && e.touches.length) {
          const t = e.touches[0];
          handleStagePointer(t.clientX, t.clientY, e.target);
        }
      }, { passive: true });
    }

    dom.startBtn.addEventListener('click', e => { e.preventDefault(); startShow('start'); });
    dom.replayBtn.addEventListener('click', e => { e.preventDefault(); startShow('replay'); });
    dom.wishBtn.addEventListener('click', e => { e.preventDefault(); openWish(); });

    dom.soundBtn.addEventListener('click', e => { e.stopPropagation(); toggleSound(); });
    dom.fullBtn.addEventListener('click', e => { e.stopPropagation(); toggleFullscreen(); });
    dom.recordBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleRecording(); });
    dom.gestureBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleGestureMode(); });
    dom.gestureClose.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); disableGestureMode(); });
    dom.gestureCollapse.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleGestureHudCollapse(); });
    dom.gesturePreviewBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleGestureCameraPreview(); });
    dom.gestureFlipBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); flipGestureCamera(); });
    dom.gestureQualityBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); cycleGestureQuality(); });
    dom.gesturePalette.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); cycleGesturePalette(); });
    dom.gestureNoticePrimary.addEventListener('click', e => { e.preventDefault(); noticePrimary(); });
    dom.gestureNoticeSecondary.addEventListener('click', e => { e.preventDefault(); noticeSecondary(); });
    dom.gestureNoticeBackdrop.addEventListener('click', e => { e.preventDefault(); closeGestureNotice(true); });

    dom.wishClose.addEventListener('click', () => closeWish(true));
    dom.wishCancel.addEventListener('click', () => closeWish(true));
    dom.wishBackdrop.addEventListener('click', () => closeWish(true));
    dom.wishForm.addEventListener('submit', submitWish);
    dom.wishInput.addEventListener('input', () => {
      clearWishError();
      dom.wishInput.removeAttribute('aria-invalid');
      updateWishCount();
    });
    dom.wishInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitWish(e);
      }
    });

    let fullTimer = 0;
    const onFullscreenChange = () => {
      syncFullscreenUI();
      window.clearTimeout(fullTimer);
      fullTimer = window.setTimeout(scheduleResize, 60);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    window.addEventListener('resize', scheduleResize, { passive: true });
    window.addEventListener('orientationchange', () => window.setTimeout(scheduleResize, 120), { passive: true });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', scheduleResize, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(scheduleResize);
      ro.observe(dom.stage);
      state.resizeObserver = ro;
    }

    // Stop any accidental browser gestures from interrupting a touch show.
    dom.stage.addEventListener('contextmenu', e => { if (!isInteractiveTarget(e.target)) e.preventDefault(); });
    dom.stage.addEventListener('dragstart', e => e.preventDefault());
  }

  function cacheDom() {
    dom.viewport = $('viewport');
    dom.stage = $('stage');
    dom.canvas = $('fireworks');
    dom.ui = $('ui');
    dom.startBtn = $('startBtn');
    dom.replayBtn = $('replayBtn');
    dom.wishBtn = $('wishBtn');
    dom.soundBtn = $('soundBtn');
    dom.fullBtn = $('fullBtn');
    dom.recordBtn = $('recordBtn');
    dom.recordChip = $('recordChip');
    dom.recordTime = $('recordTime');
    dom.wishLayer = $('wishLayer');
    dom.wishBackdrop = dom.wishLayer.querySelector('.wish-backdrop');
    dom.wishClose = $('wishClose');
    dom.wishCancel = $('wishCancel');
    dom.wishForm = $('wishForm');
    dom.wishInput = $('wishInput');
    dom.wishCount = $('wishCount');
    dom.wishError = $('wishError');
    dom.wishField = $('wishField');
    dom.wishSubmit = $('wishSubmit');
    dom.gestureBtn = $('gestureBtn');
    dom.gestureHud = $('gestureHud');
    dom.gestureClose = $('gestureClose');
    dom.gestureCollapse = $('gestureCollapse');
    dom.gestureCamPreview = $('gestureCamPreview');
    dom.gesturePreviewBtn = $('gesturePreviewBtn');
    dom.gestureFlipBtn = $('gestureFlipBtn');
    dom.gestureQualityBtn = $('gestureQualityBtn');
    dom.gestureCoach = $('gestureCoach');
    dom.gestureCoachTitle = $('gestureCoachTitle');
    dom.gestureCoachText = $('gestureCoachText');
    dom.gestureStatus = $('gestureStatus');
    dom.gestureEmpty = $('gestureEmpty');
    dom.gestureNow = $('gestureNow');
    dom.gestureFps = $('gestureFps');
    dom.gesturePalette = $('gesturePalette');
    dom.gestureTip = $('gestureTip');
    dom.gestureLoader = $('gestureLoader');
    dom.gestureLoaderTitle = $('gestureLoaderTitle');
    dom.gestureLoaderFill = $('gestureLoaderFill');
    dom.gestureLoaderPct = $('gestureLoaderPct');
    dom.gestureLoaderSub = $('gestureLoaderSub');
    dom.gestureView = $('gestureView');
    dom.gestureCanvas = $('gestureCanvas');
    dom.gestureVideo = $('gestureVideo');
    dom.gestureCursors = $('gestureCursors');
    dom.gestureCursor0 = $('gestureCursor0');
    dom.gestureCursor1 = $('gestureCursor1');
    dom.gestureBursts = $('gestureBursts');
    dom.gestureNotice = $('gestureNotice');
    dom.gestureNoticeBackdrop = dom.gestureNotice.querySelector('.gn-backdrop');
    dom.gestureNoticeKicker = $('gestureNoticeKicker');
    dom.gestureNoticeTitle = $('gestureNoticeTitle');
    dom.gestureNoticeMessage = $('gestureNoticeMessage');
    dom.gestureNoticePrimary = $('gestureNoticePrimary');
    dom.gestureNoticeSecondary = $('gestureNoticeSecondary');
  }

  function scheduleTextPrewarm(delay) {
    window.clearTimeout(state.textPrewarmTimer);
    state.textPrewarmTimer = window.setTimeout(() => {
      if (!state.engine || typeof state.engine.prewarmTexts !== 'function') return;
      const run = () => { if (state.engine) state.engine.prewarmTexts(PHASES); };
      try {
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(run, run);
        else run();
      } catch (e) { run(); }
    }, delay == null ? 350 : delay);
  }

  function preloadFonts() {
    if (!document.fonts || !document.fonts.load) return;
    const text = '2027 新年快乐 愿我们 在新的一年 健康快乐 幸福美满 平安喜乐 万事顺意 越来越好 开始跨年 输入祝福 把心愿放上夜空';
    Promise.all([
      document.fonts.load('700 64px "NY Serif"', text),
      document.fonts.load('400 16px "NY Sans"', '跨年之夜 开始跨年 再放一次 输入祝福 全屏播放 把祝福写进夜空')
    ]).catch(() => {});
  }

  function init() {
    cacheDom();
    // The standalone single-file phone build has no gesture module: let its
    // opening screen show replay / wish instead of a camera OK call-to-action.
    if (!window.NYGesture) document.body.classList.add('is-single-file');
    loadSettings();
    state.soundOn = !!state.settings.soundOn;
    if (window.NYAudio && !state.soundOn) {
      try { window.NYAudio.setSound(false); } catch (e) { /* ignored */ }
    }
    state.engine = new window.NYEngine.Engine(dom.canvas, { onExplode: onExplosion });
    state.engine.qualityMode = state.qualityTier;
    if (window.NYGesture) {
      state.gestureController = window.NYGesture.create({
        video: dom.gestureVideo,
        preview: dom.gestureCanvas,
        onStatus: onGestureStatus,
        onGesture: handleGestureEvent,
        onFrame: onGestureFrame,
        onCapabilities: onGestureCapabilities,
        onProgress: onGestureProgress,
        getRenderFps: () => state.metrics.fps
      });
    }
    bindEvents();
    setUIMode('idle');
    syncSoundUI();
    syncFullscreenUI();
    syncRecordUI();
    if (dom.recordBtn) dom.recordBtn.hidden = !recordingSupported();
    syncGestureHudUI();
    preloadFonts();
    handleResize(true);
    scheduleTextPrewarm(320);
    state.ambientFirstDone = false;
    state.nextAmbientAt = performance.now() + 360;
    installDebugApi();
    window.requestAnimationFrame(frame);
    // Entering the website on localhost/HTTPS requests the computer camera
    // automatically. No .cmd, no extra click; a permission prompt is enough.
    const autoDelayParam = parseInt(new URLSearchParams(location.search).get('cameraDelay') || '650', 10);
    const autoDelay = Number.isFinite(autoDelayParam) ? clamp(autoDelayParam, 0, 15000) : 650;
    window.setTimeout(tryAutoGesture, autoDelay);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
