/* ==========================================================================
   跨年烟花 · 粒子引擎
   - deterministic text layout, glyph sampling and particle lettering
   - rockets, six shell families, six-sprite-free glow rendering (cached sprites)
   - frame-blended trail layer for long, soft firework afterglow
   ========================================================================== */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    if (hex.charAt(0) === '#') hex = hex.slice(1);
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16)
    ];
  }

  function rgbToHex(rgb) {
    return '#' + rgb.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  }

  function mixRgb(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  function makeRamp(stops, count) {
    const rgb = stops.map(hexToRgb);
    const out = [];
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : i / (count - 1);
      const pos = u * (rgb.length - 1);
      const i0 = Math.min(rgb.length - 2, Math.floor(pos));
      const t = pos - i0;
      out.push(rgbToHex(mixRgb(rgb[i0], rgb[i0 + 1], t)));
    }
    return out;
  }

  let segmenter = null;
  try {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' });
    }
  } catch (e) { segmenter = null; }

  const graphemeCache = new Map();
  function splitGraphemes(text) {
    let res = graphemeCache.get(text);
    if (res) return res;
    if (segmenter) {
      res = Array.from(segmenter.segment(text), s => s.segment);
    } else {
      res = Array.from(text);
    }
    if (graphemeCache.size > 600) graphemeCache.clear();
    graphemeCache.set(text, res);
    return res;
  }

  function easeOutCubic(t) {
    const u = 1 - t;
    return 1 - u * u * u;
  }

  /* ------------------------------------------------------------------------
     Palettes · every shell is built from red, gold, blue or purple
     ------------------------------------------------------------------------ */

  const PALETTES = {
    red: {
      colors: ['#ff425c', '#ff6f7b', '#ffa09e', '#dc2246', '#ffd0bd'],
      warm: '#ffd7bf'
    },
    gold: {
      colors: ['#ffd26a', '#ffe5a8', '#ffbc4f', '#fff1cd', '#ff994a'],
      warm: '#ffe6b0'
    },
    blue: {
      colors: ['#52b9ff', '#8bdcff', '#3e8cff', '#c3f0ff', '#6b9dff'],
      warm: '#d1f1ff'
    },
    purple: {
      colors: ['#b47dff', '#d6aeff', '#9364f6', '#edd3ff', '#e283ff'],
      warm: '#ecd8ff'
    }
  };

  const PALETTE_NAMES = ['red', 'gold', 'blue', 'purple'];

  /* ------------------------------------------------------------------------
     Text looks · each "style" combines a graded ramp with a particle timing
     All timings are seconds relative to the beginning of a text phase.
     ------------------------------------------------------------------------ */

  const TEXT_RAMPS = {
    count: [
      { stops: ['#fff9e9', '#ffe6b3', '#ffce85', '#ffbc6a', '#ffe3a2'], accents: ['#ff8c88', '#ffecc1'], accentProb: 0.07 },
      { stops: ['#fff3e4', '#ffd0b8', '#ff9c95', '#ffbb88', '#ffe6bd'], accents: ['#ffdf9c', '#ffe8d2'], accentProb: 0.07 },
      { stops: ['#f7fdff', '#c2edff', '#83ceff', '#b1e1ff', '#e7faff'], accents: ['#c4b5ff', '#f8ffff'], accentProb: 0.07 },
      { stops: ['#fff5ff', '#e5ccff', '#c09bff', '#ddbcff', '#f4e3ff'], accents: ['#b9dcff', '#ffe7bd'], accentProb: 0.07 },
      { stops: ['#fff4dc', '#ffe0a0', '#ffcb78', '#ffe4ae', '#ffbc65'], accents: ['#ff9790', '#fff3d6'], accentProb: 0.07 }
    ],
    year: {
      stops: ['#fff1ce', '#ffe1a2', '#ffce7b', '#ffbc66', '#ffd079', '#ffe4ac'],
      accents: ['#ff7b7f', '#9edcff', '#c99cff', '#ffe6a8'], accentProb: 0.11
    },
    joy: {
      stops: ['#ffe8b2', '#ffd07c', '#ff9580', '#ffcb7f', '#93d8ff', '#c7a3ff'],
      accents: ['#fff2cf', '#ff7e86', '#8bd6ff', '#caa4ff'], accentProb: 0.075
    },
    us: {
      stops: ['#fff0cc', '#ffe0b2', '#ffc7a5', '#ffb0b3', '#cbbaff', '#ffe7bd'],
      accents: ['#ff9b91', '#c1b3ff', '#a9dcff', '#ffe0a3'], accentProb: 0.09
    },
    bless1: {
      stops: ['#fff0cc', '#ffe0aa', '#ffd095', '#ffc18c', '#f6d0b5', '#d8c5ff'],
      accents: ['#ff8c8f', '#9edcff', '#cbaaff', '#ffe5a8'], accentProb: 0.085
    },
    bless2: {
      stops: ['#fff0ce', '#ffe0a4', '#ffce84', '#ffc17a', '#ffb29b', '#cebaff'],
      accents: ['#ff8f91', '#9fdfff', '#c9a7ff', '#ffe8b4'], accentProb: 0.085
    },
    wish: {
      stops: ['#fff0cb', '#ffe1a8', '#ffd18e', '#ffbba5', '#dfc9ff', '#ffe9c1'],
      accents: ['#ffedc9', '#ff8f93', '#9bdcff', '#c9a8ff'], accentProb: 0.11
    }
  };

  const RAMPS = {
    count: TEXT_RAMPS.count.map(item => makeRamp(item.stops, 24)),
    year: makeRamp(TEXT_RAMPS.year.stops, 24),
    joy: makeRamp(TEXT_RAMPS.joy.stops, 24),
    us: makeRamp(TEXT_RAMPS.us.stops, 24),
    bless1: makeRamp(TEXT_RAMPS.bless1.stops, 24),
    bless2: makeRamp(TEXT_RAMPS.bless2.stops, 24),
    wish: makeRamp(TEXT_RAMPS.wish.stops, 24)
  };

  const TEXT_STYLES = {
    count: {
      maxSizeW: 0.62, maxSizeH: 0.58, maxBlockH: 0.62, maxLines: 1, lineHeight: 1.16,
      tracking: 0.03, centerY: 0.475, maxWidth: 0.94, targetN: 2500, seed: 1103,
      delayMax: 0.07, gatherMin: 0.25, gatherMax: 0.32, gatherEnd: 0.42, swirl: 0.68,
      scatterStart: 0.86, scatterDur: 0.105, scatterDelayMax: 0.025, converge: 'count'
    },
    year: {
      maxSizeW: 0.335, maxSizeH: 0.43, maxBlockH: 0.55, maxLines: 1, lineHeight: 1.16,
      tracking: 0.055, centerY: 0.472, maxWidth: 0.92, targetN: 3100, seed: 1207,
      delayMax: 0.20, gatherMin: 0.52, gatherMax: 0.64, gatherEnd: 0.86, swirl: 0.25,
      scatterStart: 2.38, scatterDur: 0.53, scatterDelayMax: 0.06
    },
    joy: {
      maxSizeW: 0.27, maxSizeH: 0.29, maxBlockH: 0.48, maxLines: 1, lineHeight: 1.2,
      tracking: 0.075, centerY: 0.472, maxWidth: 0.94, targetN: 2900, seed: 1319,
      delayMax: 0.18, gatherMin: 0.46, gatherMax: 0.6, gatherEnd: 0.82, swirl: 0.3,
      scatterStart: 2.18, scatterDur: 0.53, scatterDelayMax: 0.06
    },
    us: {
      maxSizeW: 0.25, maxSizeH: 0.26, maxBlockH: 0.46, maxLines: 1, lineHeight: 1.2,
      tracking: 0.08, centerY: 0.472, maxWidth: 0.94, targetN: 2500, seed: 1423,
      delayMax: 0.16, gatherMin: 0.44, gatherMax: 0.56, gatherEnd: 0.78, swirl: 0.36,
      scatterStart: 1.36, scatterDur: 0.56, scatterDelayMax: 0.05
    },
    bless1: {
      maxSizeW: 0.16, maxSizeH: 0.26, maxBlockH: 0.56, maxLines: 2, maxLinesPortrait: 4,
      lineHeight: 1.36, tracking: 0.07, centerY: 0.47, maxWidth: 0.88, targetN: 3600, seed: 1531,
      delayMax: 0.34, gatherMin: 0.56, gatherMax: 0.68, gatherEnd: 1.04, swirl: 0.22,
      scatterStart: 2.76, scatterDur: 0.62, scatterDelayMax: 0.09
    },
    bless2: {
      maxSizeW: 0.16, maxSizeH: 0.26, maxBlockH: 0.56, maxLines: 2, maxLinesPortrait: 4,
      lineHeight: 1.36, tracking: 0.07, centerY: 0.47, maxWidth: 0.88, targetN: 3600, seed: 1637,
      delayMax: 0.32, gatherMin: 0.54, gatherMax: 0.66, gatherEnd: 1.0, swirl: 0.22,
      scatterStart: 2.66, scatterDur: 0.62, scatterDelayMax: 0.09
    },
    wish: {
      maxSizeW: 0.24, maxSizeH: 0.28, maxBlockH: 0.58, maxLines: 4, maxLinesPortrait: 4,
      lineHeight: 1.35, tracking: 0.06, centerY: 0.47, maxWidth: 0.88, targetN: 3100, seed: 1741,
      delayMax: 0.3, gatherMin: 0.5, gatherMax: 0.64, gatherEnd: 0.94, swirl: 0.25,
      scatterStart: 3.96, scatterDur: 0.62, scatterDelayMax: 0.08
    }
  };

  const FONT_FAMILY = '"NY Serif", "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif';
  function fontString(size) {
    return '700 ' + size + 'px ' + FONT_FAMILY;
  }

  function measureTextWidth(ctx, text, trackingPx) {
    const gs = splitGraphemes(text);
    let w = 0;
    for (let i = 0; i < gs.length; i++) w += ctx.measureText(gs[i]).width;
    return w + Math.max(0, gs.length - 1) * trackingPx;
  }

  /* Wrap semantic tokens (already containing no spaces) and, only when a token
     itself is too wide, split it between graphemes. Keeps phrase spacing. */
  function wrapTokens(tokens, ctx, size, trackingPx, maxWidth) {
    const units = [];
    for (let ti = 0; ti < tokens.length; ti++) {
      const token = tokens[ti];
      if (!token) continue;
      if (measureTextWidth(ctx, token, trackingPx) <= maxWidth) {
        units.push({ text: token, sep: units.length > 0 });
        continue;
      }
      const gs = splitGraphemes(token);
      let cur = '';
      let first = true;
      for (let gi = 0; gi < gs.length; gi++) {
        const g = gs[gi];
        const trial = cur + g;
        if (cur && measureTextWidth(ctx, trial, trackingPx) > maxWidth) {
          units.push({ text: cur, sep: first ? units.length > 0 : false });
          first = false;
          cur = g;
        } else {
          cur = trial;
        }
      }
      if (cur) units.push({ text: cur, sep: first ? units.length > 0 : false });
    }
    const lines = [];
    let line = '';
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const joiner = line && u.sep ? ' ' : '';
      const cand = line ? line + joiner + u.text : u.text;
      if (!line || measureTextWidth(ctx, cand, trackingPx) <= maxWidth) {
        line = cand;
      } else {
        lines.push(line);
        line = u.text;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  /* ------------------------------------------------------------------------
     Engine
     ------------------------------------------------------------------------ */

  class FireworkEngine {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.callbacks = callbacks || {};
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.trail = document.createElement('canvas');
      this.tctx = this.trail.getContext('2d', { alpha: false });

      this.maskCanvas = document.createElement('canvas');
      this.maskCtx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
      this.measureCanvas = document.createElement('canvas');
      this.measureCtx = this.measureCanvas.getContext('2d');

      this.W = 0;
      this.H = 0;
      this.dpr = 1;
      this.u = 810;
      this.base = 1;
      this.fadeRate = 9.0;

      this.rockets = [];
      this.sparks = [];
      this.flashes = [];
      this.activeText = null;
      this.attractor = null;
      this._sprites = new Map();
      this._sparkSprites = new Map();
      this._colRgbCache = new Map();

      this.qualityMode = 'auto'; // auto | smooth | quality (set before resize)
      this._textCache = new Map();
      this._prewarmToken = 0;
      this.highQuality = true;
      this.settings = {
        textMax: 4500,
        textCap: 5600,
        sparkMul: 1,
        maxSparks: 6800
      };
      this._phaseSerial = 0;
      this._frameId = 0;
    }

    /* ---------- Sizing & scene management ---------- */

    resize(width, height, devicePixelRatio) {
      const w = Math.max(220, Math.round(width));
      const h = Math.max(220, Math.round(height));
      const requested = Math.max(0.75, devicePixelRatio || 1);
      const tier = this.qualityMode || 'auto';
      const autoHigh = (w * h >= 480000 && w >= 700);
      const high = tier === 'quality' ? true : tier === 'smooth' ? false : autoHigh;
      const pixelBudget = tier === 'smooth' ? 1200000 : tier === 'quality' ? 4500000 : 3200000;
      const dprCap = tier === 'smooth' ? 1 : 2;
      const dpr = Math.min(requested, dprCap, Math.max(0.75, Math.sqrt(pixelBudget / (w * h))));
      const pw = Math.max(1, Math.round(w * dpr));
      const ph = Math.max(1, Math.round(h * dpr));

      this.W = w;
      this.H = h;
      this.dpr = dpr;
      this.canvas.width = pw;
      this.canvas.height = ph;
      this.trail.width = pw;
      this.trail.height = ph;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.tctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.u = Math.min(h, w * 1.65);
      this.base = clamp(this.u / 810, 0.62, 1.25);
      this.highQuality = high;
      if (tier === 'smooth') {
        this.settings = { textMax: 1600, textCap: 2100, sparkMul: 0.58, maxSparks: 2800 };
      } else if (tier === 'quality') {
        this.settings = { textMax: 4500, textCap: 5600, sparkMul: 1, maxSparks: 6800 };
      } else if (high) {
        // Auto on desktop/laptop: comfortable default with more headroom.
        this.settings = { textMax: 3600, textCap: 4600, sparkMul: 0.86, maxSparks: 5600 };
      } else {
        this.settings = { textMax: 1900, textCap: 2600, sparkMul: 0.64, maxSparks: 3400 };
      }
      this._textCache.clear();
      this._prewarmToken++;

      this.clearScene(true);
      this._fillBlack(this.tctx, w, h);
      this._fillBlack(this.ctx, w, h);
    }

    _fillBlack(ctx, w, h) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    clearScene(clearTrails) {
      this.rockets.length = 0;
      this.sparks.length = 0;
      this.flashes.length = 0;
      this.activeText = null;
      this.attractor = null;
      if (clearTrails) {
        this._fillBlack(this.tctx, this.W, this.H);
        this._fillBlack(this.ctx, this.W, this.H);
      }
    }

    hasActiveText() {
      return !!this.activeText;
    }

    getTextExclusion() {
      const a = this.activeText;
      if (!a) return null;
      return a.exclusion;
    }

    /* ---------- Glow sprites ---------- */

    getSprite(hex) {
      const key = (hex || '#ffd26a').toLowerCase();
      let sprite = this._sprites.get(key);
      if (sprite) return sprite;

      const rgb = this._colRgbCache.get(key) || hexToRgb(key);
      this._colRgbCache.set(key, rgb);
      const light = mixRgb(rgb, [255, 255, 255], 0.62);

      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const g2 = c.getContext('2d');
      const grd = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0.00, 'rgba(255,255,255,1)');
      grd.addColorStop(0.06, 'rgba(255,255,255,0.98)');
      grd.addColorStop(0.14, 'rgba(' + light.map(v => Math.round(v)).join(',') + ',0.95)');
      grd.addColorStop(0.27, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0.86)');
      grd.addColorStop(0.5, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0.34)');
      grd.addColorStop(0.76, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0.085)');
      grd.addColorStop(0.92, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0.012)');
      grd.addColorStop(1.00, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0)');
      g2.fillStyle = grd;
      g2.fillRect(0, 0, 64, 64);
      this._sprites.set(key, c);
      return c;
    }

    /* Firework sparks use a tighter halo than lettering. Hundreds of additive
       stars in one bloom should read as crisp coloured rays, not a grey fog. */
    getSparkSprite(hex) {
      const key = (hex || '#ffd26a').toLowerCase();
      let sprite = this._sparkSprites.get(key);
      if (sprite) return sprite;
      const rgb = this._colRgbCache.get(key) || hexToRgb(key);
      this._colRgbCache.set(key, rgb);
      const light = mixRgb(rgb, [255, 255, 255], 0.55);
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const g2 = c.getContext('2d');
      const grd = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0.00, 'rgba(255,255,255,1)');
      grd.addColorStop(0.06, 'rgba(255,255,255,0.98)');
      grd.addColorStop(0.15, 'rgba(' + light.map(v => Math.round(v)).join(',') + ',0.95)');
      grd.addColorStop(0.29, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0.93)');
      grd.addColorStop(0.45, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0.5)');
      grd.addColorStop(0.63, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0.135)');
      grd.addColorStop(0.8, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0.026)');
      grd.addColorStop(0.94, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0)');
      grd.addColorStop(1.00, 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',0)');
      g2.fillStyle = grd;
      g2.fillRect(0, 0, 64, 64);
      this._sparkSprites.set(key, c);
      return c;
    }

    /* ---------- Rockets ---------- */

    launch(opts) {
      if (!this.W) return null;
      const o = opts || {};
      const paletteKey = PALETTES[o.palette] ? o.palette : 'gold';
      const pal = PALETTES[paletteKey];
      const type = o.type || 'peony';
      const tx = clamp(o.tx == null ? this.W * 0.5 : o.tx, 0, this.W);
      const ty = clamp(o.ty == null ? this.H * 0.3 : o.ty, 0, this.H);
      const user = !!o.user;
      const countMul = o.countMul == null ? 1 : o.countMul;
      const T = o.T != null ? o.T : clamp(0.52 + (this.H - ty) / this.H * 0.36 + Math.random() * 0.08, 0.54, 1.02);
      const startX = clamp(tx + (Math.random() * 2 - 1) * this.W * 0.055, this.W * 0.04, this.W * 0.96);
      const startY = this.H + 22;
      const gR = this.u * 0.11;
      const vx = (tx - startX) / T;
      const vy = (ty - startY) / T - 0.5 * gR * T;
      const head = (user ? 19.5 : 15.5) * this.base * (0.94 + Math.random() * 0.12);
      const rocket = {
        sx: startX, sy: startY, tx, ty, x: startX, y: startY, px: startX, py: startY,
        vx, vy, g: gR, T, age: 0, tailAcc: 0,
        color: pal.colors[1] || pal.colors[0],
        sparkColors: pal.colors.concat([pal.warm, '#ffebc2']),
        sprite: this.getSparkSprite(pal.colors[1] || pal.colors[0]),
        head, paletteKey, type, countMul, user,
        strength: o.strength == null ? (user ? 1 : 0.7) : o.strength
      };
      this.rockets.push(rocket);
      return rocket;
    }

    _emitTail(r) {
      if (this.sparks.length >= this.settings.maxSparks) return;
      const col = r.sparkColors[(Math.random() * r.sparkColors.length) | 0];
      const l = 0.18 + Math.random() * 0.26;
      this._pushSpark({
        x: r.x + (Math.random() - 0.5) * 4,
        y: r.y + (Math.random() - 0.5) * 4 + 3,
        vx: -r.vx * 0.045 + (Math.random() - 0.5) * 26,
        vy: 20 + Math.random() * 42,
        gravity: this.u * 0.05,
        drag: 2.5,
        life: l, maxLife: l,
        size: (3.3 + Math.random() * 2.2) * this.base,
        color: col, alpha: 0.36 + Math.random() * 0.22,
        flicker: 0, flickerDepth: 0, flickerPhase: 0, line: false
      });
    }

    _stepRockets(dt) {
      const tc = this.tctx;
      const rockets = this.rockets;
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        const prevX = r.x;
        const prevY = r.y;
        r.px = prevX;
        r.py = prevY;
        r.age += dt;
        r.x = r.sx + r.vx * r.age;
        r.y = r.sy + r.vy * r.age + 0.5 * r.g * r.age * r.age;
        r.tailAcc += dt;
        let emitN = 0;
        while (r.tailAcc >= 0.026 && emitN < 3) {
          r.tailAcc -= 0.026;
          this._emitTail(r);
          emitN++;
        }
        if (r.tailAcc > 0.06) r.tailAcc = 0.06;

        if (r.age >= r.T) {
          rockets.splice(i, 1);
          const info = {
            x: r.tx, y: r.ty, palette: r.paletteKey, type: r.type,
            user: r.user, strength: r.strength
          };
          this.explode(r.tx, r.ty, r.type, r.paletteKey, {
            countMul: r.countMul, user: r.user, strength: r.strength
          });
          if (this.callbacks.onExplode) this.callbacks.onExplode(info);
          continue;
        }

        if (tc.globalAlpha !== 0.2) tc.globalAlpha = 0.2;
        tc.strokeStyle = r.color;
        tc.lineWidth = 1.25 * this.base;
        tc.beginPath();
        tc.moveTo(prevX, prevY);
        tc.lineTo(r.x, r.y);
        tc.stroke();
      }
      tc.globalAlpha = 1;
    }

    /* ---------- Explosion shells ---------- */

    _pushSpark(s) {
      if (this.sparks.length >= this.settings.maxSparks) return false;
      if (!s.sprite) s.sprite = this.getSparkSprite(s.color);
      if (s.age == null) s.age = 0;
      if (s.px == null) s.px = s.x;
      if (s.py == null) s.py = s.y;
      if (s.alpha == null) s.alpha = 0.9;
      if (s.flicker == null) s.flicker = 0;
      if (s.flickerDepth == null) s.flickerDepth = 0;
      if (s.flickerPhase == null) s.flickerPhase = 0;
      if (s.line == null) s.line = true;
      this.sparks.push(s);
      return true;
    }

    _addGlitter(x, y, count, colors, baseB, paletteKey) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU;
        const sp = (0.035 + Math.random() * 0.085) * this.u;
        const l = 0.55 + Math.random() * 0.65;
        this._pushSpark({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - this.u * 0.025,
          gravity: this.u * (0.075 + Math.random() * 0.03),
          drag: 1.7 + Math.random() * 0.55,
          life: l, maxLife: l,
          size: (4.6 + Math.random() * 2.8) * baseB,
          color: i % 3 === 0 ? (colors[3] || colors[0]) : colors[(Math.random() * colors.length) | 0],
          alpha: 0.86 + Math.random() * 0.12,
          flicker: 13 + Math.random() * 20, flickerDepth: 0.72, flickerPhase: Math.random() * TAU,
          line: false
        });
      }
    }

    explode(x, y, type, paletteKey, opts) {
      const o = opts || {};
      const key = PALETTES[paletteKey] ? paletteKey : 'gold';
      const pal = PALETTES[key];
      const colors = pal.colors;
      const U = this.u;
      const B = this.base;
      const q = this.settings.sparkMul * (o.countMul == null ? 1 : o.countMul);
      const mul = o.countMul == null ? 1 : o.countMul;
      const kmul = Math.pow(mul, 0.28);
      const sizeB = B * (o.user ? 1.08 : 0.98);
      const rnd = Math.random;
      const rand = (a, b) => a + (b - a) * rnd();
      const col = () => colors[(Math.pow(rnd(), 1.5) * colors.length) | 0];
      const altPal = PALETTES[key === 'gold' ? 'red' : 'gold'];
      const altColor = () => altPal.colors[(Math.pow(rnd(), 1.35) * 3) | 0];
      const n = (base) => Math.max(8, Math.round(base * q));
      const add = (s) => {
        const l = s.life;
        s.maxLife = l;
        return this._pushSpark(s);
      };

      switch (type) {
        case 'ring': {
          const outer = n(102);
          const phi = rand(-0.62, 0.62);
          const ratio = rand(0.52, 0.74);
          const cphi = Math.cos(phi);
          const sphi = Math.sin(phi);
          const v0 = 0.325 * U * kmul;
          for (let i = 0; i < outer; i++) {
            const a = (i / outer) * TAU + rand(-0.035, 0.035);
            const cx = Math.cos(a);
            const cy = Math.sin(a) * ratio;
            const px = cx * cphi - cy * sphi;
            const py = cx * sphi + cy * cphi;
            const special = i % 9 === 0;
            const sp = v0 * (special ? 0.56 : 1) * rand(0.93, 1.06);
            const l = rand(1.3, 1.85);
            add({
              x, y, vx: px * sp, vy: py * sp,
              gravity: U * rand(0.12, 0.14), drag: rand(0.96, 1.1),
              life: l, size: (special ? 5.8 : 7.4 + rnd() * 3.2) * sizeB,
              color: i % 11 === 0 ? altColor() : col(),
              alpha: 0.84 + rnd() * 0.12, line: true
            });
          }
          const inner = n(40);
          for (let i = 0; i < inner; i++) {
            const a = rnd() * TAU;
            const sp = 0.175 * U * kmul * rand(0.55, 1.08);
            const l = rand(0.95, 1.45);
            add({
              x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              gravity: U * rand(0.12, 0.145), drag: rand(1.25, 1.55),
              life: l, size: (6.0 + rnd() * 2.8) * sizeB,
              color: rnd() < 0.6 ? altColor() : col(),
              alpha: 0.82 + rnd() * 0.12, line: true
            });
          }
          this._addGlitter(x, y, n(13), colors, sizeB, key);
          break;
        }

        case 'chrysanthemum': {
          const total = n(132);
          const v0 = 0.365 * U * kmul;
          for (let i = 0; i < total; i++) {
            const a = rnd() * TAU;
            const sp = v0 * rand(0.8, 1.06);
            const l = rand(1.58, 2.4);
            const glitter = i % 8 === 0;
            add({
              x, y, vx: Math.cos(a) * sp + rand(-0.006, 0.006) * U,
              vy: Math.sin(a) * sp + rand(-0.006, 0.006) * U,
              gravity: U * rand(0.13, 0.15), drag: rand(0.88, 1.06),
              life: l, size: (7.3 + rnd() * 3.7) * sizeB,
              color: i % 12 === 0 ? altColor() : col(),
              alpha: 0.82 + rnd() * 0.13,
              flicker: glitter ? 10 + rnd() * 8 : 0, flickerDepth: 0.42,
              flickerPhase: rnd() * TAU, line: true
            });
          }
          this._addGlitter(x, y, n(14), colors, sizeB, key);
          break;
        }

        case 'willow': {
          const total = n(110);
          const v0 = 0.25 * U * kmul;
          for (let i = 0; i < total; i++) {
            const a = rnd() * TAU;
            const sp = v0 * rand(0.8, 1.15);
            const l = rand(2.1, 3.2);
            const gold = rnd() < 0.3;
            const warm = key === 'gold' ? (gold ? '#ffe6a6' : col()) : (gold ? '#ffda8a' : col());
            add({
              x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - U * 0.012,
              gravity: U * rand(0.18, 0.21), drag: rand(0.72, 0.88),
              life: l, size: (6.7 + rnd() * 3.4) * sizeB,
              color: warm, alpha: 0.82 + rnd() * 0.12,
              flicker: rnd() < 0.22 ? 8 + rnd() * 7 : 0, flickerDepth: 0.28,
              flickerPhase: rnd() * TAU, line: true
            });
          }
          const crown = n(24);
          for (let i = 0; i < crown; i++) {
            const a = rnd() * TAU;
            const sp = 0.16 * U * kmul * rand(0.5, 1.1);
            const l = rand(1.05, 1.75);
            add({
              x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              gravity: U * 0.17, drag: 1.3, life: l,
              size: (6.4 + rnd() * 2.4) * sizeB,
              color: col(), alpha: 0.86, line: true
            });
          }
          break;
        }

        case 'palm': {
          const arms = 7 + ((rnd() * 3) | 0);
          const per = Math.max(5, Math.round(12 * q));
          const baseA = rnd() * TAU;
          const v0 = 0.345 * U * kmul;
          for (let arm = 0; arm < arms; arm++) {
            const a0 = baseA + (arm / arms) * TAU + rand(-0.12, 0.12);
            for (let j = 0; j < per; j++) {
              const f = (j + 1) / per;
              const a = a0 + rand(-0.035, 0.035);
              const sp = v0 * (0.28 + 0.72 * f) * rand(0.92, 1.05);
              const l = rand(1.4, 2.15);
              add({
                x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                gravity: U * rand(0.17, 0.195), drag: rand(0.8, 0.96),
                life: l, size: (6.5 + 2.3 * f + rnd() * 1.7) * sizeB,
                color: f > 0.85 && rnd() < 0.5 ? altColor() : col(),
                alpha: 0.83 + rnd() * 0.12, line: true
              });
            }
          }
          this._addGlitter(x, y, n(15), colors, sizeB, key);
          break;
        }

        case 'crossette': {
          const total = Math.max(8, n(13));
          const v0 = 0.255 * U * kmul;
          for (let i = 0; i < total; i++) {
            const a = (i / total) * TAU + rand(-0.1, 0.1);
            const sp = v0 * rand(0.93, 1.08);
            const l = rand(1.15, 1.32);
            add({
              x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              gravity: U * 0.14, drag: rand(1.3, 1.5), life: l,
              size: (9 + rnd() * 2.4) * sizeB, color: col(), alpha: 0.93,
              line: true, splitN: 4, splitAt: rand(0.4, 0.54), didSplit: false,
              paletteKey: key, baseB: sizeB, kmul
            });
          }
          const inner = n(26);
          for (let i = 0; i < inner; i++) {
            const a = rnd() * TAU;
            const sp = 0.14 * U * kmul * rand(0.5, 1.05);
            const l = rand(0.85, 1.35);
            add({
              x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              gravity: U * 0.14, drag: 1.35, life: l,
              size: (5.8 + rnd() * 2.6) * sizeB,
              color: rnd() < 0.45 ? altColor() : col(),
              alpha: 0.84, line: true
            });
          }
          this._addGlitter(x, y, n(14), colors, sizeB, key);
          break;
        }

        case 'peony':
        default: {
          const total = n(146);
          const v0 = 0.35 * U * kmul * rand(0.95, 1.06);
          for (let i = 0; i < total; i++) {
            const a = rnd() * TAU;
            const inner = i % 7 === 0;
            const sp = v0 * (inner ? 0.46 : rand(0.82, 1.06));
            const l = rand(1.12, 1.95);
            add({
              x, y,
              vx: Math.cos(a) * sp + rand(-0.007, 0.007) * U,
              vy: Math.sin(a) * sp + rand(-0.007, 0.007) * U,
              gravity: U * rand(0.135, 0.158), drag: rand(1.18, 1.4),
              life: l, size: (inner ? 6.0 : 7.5 + rnd() * 4.2) * sizeB,
              color: i % 11 === 0 ? altColor() : col(),
              alpha: 0.84 + rnd() * 0.12,
              flicker: i % 9 === 0 ? 9 + rnd() * 8 : 0,
              flickerDepth: 0.35, flickerPhase: rnd() * TAU, line: true
            });
          }
          // A handful of warm pistil sparks gives the burst a second depth.
          const pistil = n(18);
          for (let i = 0; i < pistil; i++) {
            const a = rnd() * TAU;
            const sp = v0 * rand(0.24, 0.52);
            const l = rand(0.9, 1.55);
            add({
              x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              gravity: U * 0.16, drag: 1.5, life: l,
              size: (5.8 + rnd() * 2.2) * sizeB,
              color: rnd() < 0.6 ? '#ffe2a2' : altColor(),
              alpha: 0.9, flicker: 11 + rnd() * 9, flickerDepth: 0.38,
              flickerPhase: rnd() * TAU, line: true
            });
          }
          this._addGlitter(x, y, n(17), colors, sizeB, key);
          break;
        }
      }

      this.flashes.push({
        x, y, age: 0, dur: 0.28,
        size: (205 + rnd() * 40) * B * Math.sqrt(Math.max(0.7, mul)),
        color: colors[1] || colors[0], alpha: o.user ? 0.26 : 0.22
      });
    }

    _splitSpark(p) {
      const pal = PALETTES[p.paletteKey] || PALETTES.gold;
      const count = p.splitN;
      const base = Math.atan2(p.vy, p.vx);
      const U = this.u;
      const B = p.baseB || this.base;
      for (let j = 0; j < count; j++) {
        const a = base + (j / count) * TAU + (Math.random() - 0.5) * 0.34;
        const sp = (0.095 + Math.random() * 0.045) * U * (p.kmul || 1);
        const l = 0.78 + Math.random() * 0.42;
        this._pushSpark({
          x: p.x, y: p.y,
          vx: p.vx * 0.38 + Math.cos(a) * sp,
          vy: p.vy * 0.38 + Math.sin(a) * sp,
          gravity: U * 0.145, drag: 1.45 + Math.random() * 0.25,
          life: l, maxLife: l,
          size: (7.0 + Math.random() * 2.3) * B,
          color: pal.colors[(Math.random() * 3) | 0],
          alpha: 0.88 + Math.random() * 0.08, line: true,
          flicker: 7 + Math.random() * 8, flickerDepth: 0.3, flickerPhase: Math.random() * TAU
        });
      }
      p.life = Math.min(p.life, 0.14);
    }

    _stepFlashes(dt) {
      const flashes = this.flashes;
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.age += dt;
        const k = f.age / f.dur;
        if (k >= 1) { flashes.splice(i, 1); continue; }
      }
    }

    _stepSparks(dt) {
      const tc = this.tctx;
      const sparks = this.sparks;
      const startLen = sparks.length;
      for (let i = startLen - 1; i >= 0; i--) {
        const p = sparks[i];
        p.age += dt;
        p.life -= dt;

        if (p.life <= 0 || p.y > this.H + 120 || p.x < -180 || p.x > this.W + 180) {
          sparks[i] = sparks[sparks.length - 1];
          sparks.pop();
          continue;
        }

        if (p.splitN && !p.didSplit && p.age >= p.splitAt) {
          p.didSplit = true;
          this._splitSpark(p);
        }

        // A held fist becomes a little gravity well: nearby sparks bend toward
        // the palm with a tangential swirl, then fly free when the hand opens.
        if (this.attractor && this.attractor.active) {
          const attr = this.attractor;
          const adx = attr.x - p.x;
          const ady = attr.y - p.y;
          const ad2 = adx * adx + ady * ady;
          if (ad2 < attr.radius * attr.radius) {
            const ad = Math.sqrt(ad2) || 1;
            const fall = 1 - ad / attr.radius;
            const inv = dt * fall / Math.max(27, ad);
            p.vx += (adx * attr.strength - ady * attr.swirl) * inv;
            p.vy += (ady * attr.strength + adx * attr.swirl) * inv;
          }
        }

        const dr = Math.exp(-p.drag * dt);
        p.vy += p.gravity * dt;
        p.vx *= dr;
        p.vy *= dr;
        p.px = p.x;
        p.py = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const q = clamp(p.life / p.maxLife, 0, 1);
        // The trail layer keeps only a thin, dim echo. Wide halos are drawn in
        // the fresh pass below, so they vanish with their particle and never
        // accumulate into grey fog.
        let a = p.alpha * Math.pow(q, 1.55) * 0.4;
        if (p.flicker > 0) {
          const fl = 0.5 + 0.5 * Math.sin(p.age * p.flicker + p.flickerPhase);
          a *= (1 - p.flickerDepth) + p.flickerDepth * fl;
          if (a < 0.022) continue;
        }

        const sz = p.size * (0.88 + 0.12 * q);
        if (p.line) {
          const dx = p.x - p.px;
          const dy = p.y - p.py;
          if (dx * dx + dy * dy > 0.5) {
            tc.globalAlpha = a;
            tc.strokeStyle = p.color;
            tc.lineWidth = Math.max(0.8, p.size * 0.13);
            tc.beginPath();
            tc.moveTo(p.px, p.py);
            tc.lineTo(p.x, p.y);
            tc.stroke();
          }
        } else {
          // Tiny glints / rocket ash: a small core mark, never a wide halo.
          const mark = sz * 0.5;
          tc.globalAlpha = a * 0.68;
          tc.drawImage(p.sprite, p.x - mark * 0.5, p.y - mark * 0.5, mark, mark);
        }
      }
      tc.globalAlpha = 1;
    }

    /* ---------- Hand-gesture hooks ---------- */

    setAttractor(x, y, opts) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const o = opts || {};
      const radius = this.u * (o.radiusFactor == null ? 0.48 : o.radiusFactor);
      this.attractor = {
        x, y, radius,
        strength: o.strength == null ? 1380 : o.strength,
        swirl: o.swirl == null ? 690 : o.swirl,
        active: true
      };
    }

    clearAttractor() {
      this.attractor = null;
    }

    emitWandSpark(x, y, paletteKey, count) {
      const pal = PALETTES[paletteKey] || PALETTES.gold;
      const n = count == null ? 2 : count;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const l = 0.46 + Math.random() * 0.58;
        this._pushSpark({
          x: x + (Math.random() - 0.5) * 9,
          y: y + (Math.random() - 0.5) * 9,
          vx: Math.cos(a) * (12 + Math.random() * 34),
          vy: Math.sin(a) * (12 + Math.random() * 34) - this.u * 0.03,
          gravity: this.u * 0.045,
          drag: 2.05 + Math.random() * 0.6,
          life: l, maxLife: l,
          size: (5.2 + Math.random() * 4.6) * this.base,
          color: i === 0 ? '#fff0cd' : pal.colors[(Math.random() * pal.colors.length) | 0],
          alpha: 0.72 + Math.random() * 0.2,
          flicker: 7 + Math.random() * 10,
          flickerDepth: 0.32,
          flickerPhase: Math.random() * TAU,
          line: true, wand: true
        });
      }
    }

    /* ---------- Particle text · layout & sampling ---------- */

    prepareTextPhase(phase) {
      const styleKey = TEXT_STYLES[phase.style] ? phase.style : 'wish';
      const style = TEXT_STYLES[styleKey];
      const tokens = String(phase.text == null ? '' : phase.text).trim().split(/\s+/).filter(Boolean);
      const text = tokens.join(' ');
      let ramp, rampSpec, variant = 0;
      if (styleKey === 'count') {
        variant = ((phase.variant == null ? 0 : phase.variant) % 5 + 5) % 5;
        ramp = RAMPS.count[variant];
        rampSpec = TEXT_RAMPS.count[variant];
      } else {
        ramp = RAMPS[styleKey];
        rampSpec = TEXT_RAMPS[styleKey];
      }
      const duration = phase.duration != null ? phase.duration
        : (phase.end != null && phase.start != null ? phase.end - phase.start : 3);
      return {
        id: phase.id || ('text-' + (++this._phaseSerial)),
        text, tokens, styleKey, style, ramp, accents: rampSpec.accents,
        accentProb: rampSpec.accentProb, targetN: style.targetN, variant, duration,
        seed: style.seed + (phase.seedOffset || 0) + variant * 97
      };
    }

    layoutText(spec) {
      const ctx = this.measureCtx;
      const W = this.W, H = this.H;
      const style = spec.style;
      const landscapeWide = W / H > 1.45;
      const maxLines = landscapeWide
        ? style.maxLines
        : (style.maxLinesPortrait || style.maxLines);
      const maxW = W * style.maxWidth;
      const maxSize = Math.min(H * style.maxSizeH, W * style.maxSizeW);
      const minSize = Math.max(14, Math.min(20, H * 0.024));
      const cx = W * 0.5;
      const cy = H * style.centerY;

      let chosen = null;
      let chosenLines = null;
      let chosenTracking = 0;
      let chosenLineH = 0;

      for (let s = Math.max(12, Math.floor(maxSize)); s >= minSize; s -= 1) {
        ctx.font = fontString(s);
        const trackingPx = s * style.tracking;
        const lines = wrapTokens(spec.tokens, ctx, s, trackingPx, maxW);
        if (!lines.length) continue;
        if (lines.length > maxLines) continue;
        const lineH = s * style.lineHeight;
        const blockH = (lines.length - 1) * lineH + s;
        if (blockH > H * style.maxBlockH) continue;
        let widest = 0;
        let ok = true;
        for (let i = 0; i < lines.length; i++) {
          const w = measureTextWidth(ctx, lines[i], trackingPx);
          if (w > maxW + 0.75) { ok = false; break; }
          if (w > widest) widest = w;
        }
        if (!ok) continue;
        chosen = s;
        chosenLines = lines;
        chosenTracking = trackingPx;
        chosenLineH = lineH;
        break;
      }

      if (!chosen) {
        // Safety net for very long custom wishes on tiny screens.
        chosen = minSize;
        chosenLineH = chosen * style.lineHeight;
        chosenTracking = chosen * style.tracking;
        ctx.font = fontString(chosen);
        chosenLines = wrapTokens(spec.tokens, ctx, chosen, chosenTracking, maxW);
        if (chosenLines.length > 8) chosenLines = chosenLines.slice(0, 8);
      }

      ctx.font = fontString(chosen);
      const lines = [];
      let widest = 0;
      for (let li = 0; li < chosenLines.length; li++) {
        const lineText = chosenLines[li];
        const gs = splitGraphemes(lineText);
        let cursor = 0;
        const glyphs = [];
        for (let gi = 0; gi < gs.length; gi++) {
          const g = gs[gi];
          const adv = ctx.measureText(g).width;
          if (g.trim() !== '') {
            glyphs.push({ ch: g, offset: cursor + adv * 0.5, adv });
          }
          cursor += adv + (gi < gs.length - 1 ? chosenTracking : 0);
        }
        const width = cursor;
        if (width > widest) widest = width;
        lines.push({ text: lineText, width, glyphs: glyphs.map(gl => ({ ch: gl.ch, cx: cx - width * 0.5 + gl.offset })) });
      }

      const lineH = chosenLineH;
      const blockH = (lines.length - 1) * lineH + chosen;
      for (let li = 0; li < lines.length; li++) {
        lines[li].cy = cy + (li - (lines.length - 1) * 0.5) * lineH;
      }

      return {
        fontSize: chosen,
        trackingPx: chosenTracking,
        lineHeight: lineH,
        lines,
        blockWidth: widest,
        blockHeight: blockH,
        cx, cy,
        top: cy - blockH * 0.5,
        bottom: cy + blockH * 0.5
      };
    }

    _sampleText(spec, layout) {
      const ms = 1.5;
      const W = this.W, H = this.H;
      const pad = layout.fontSize * 0.34 + 12;
      const bx0 = Math.floor(layout.cx - layout.blockWidth * 0.5 - pad);
      const by0 = Math.floor(layout.cy - layout.blockHeight * 0.5 - pad);
      const bx1 = Math.ceil(layout.cx + layout.blockWidth * 0.5 + pad);
      const by1 = Math.ceil(layout.cy + layout.blockHeight * 0.5 + pad);
      const mw = Math.max(2, Math.ceil((bx1 - bx0) * ms));
      const mh = Math.max(2, Math.ceil((by1 - by0) * ms));

      const mc = this.maskCanvas;
      mc.width = mw;
      mc.height = mh;
      const m = this.maskCtx;
      m.setTransform(1, 0, 0, 1, 0, 0);
      m.clearRect(0, 0, mw, mh);
      m.setTransform(ms, 0, 0, ms, -bx0 * ms, -by0 * ms);
      m.font = fontString(layout.fontSize);
      m.textAlign = 'center';
      m.textBaseline = 'middle';
      m.fillStyle = '#fff';
      for (let li = 0; li < layout.lines.length; li++) {
        const line = layout.lines[li];
        for (let gi = 0; gi < line.glyphs.length; gi++) {
          const gl = line.glyphs[gi];
          m.fillText(gl.ch, gl.cx, line.cy);
        }
      }
      m.setTransform(1, 0, 0, 1, 0, 0);

      const data = m.getImageData(0, 0, mw, mh).data;
      let inkPx = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 64) inkPx++;
      const inkArea = inkPx / (ms * ms);

      const targetN = Math.max(400, Math.min(this.settings.textMax, spec.targetN || 4800));
      const spacing = clamp(Math.sqrt(Math.max(1, inkArea) / targetN), 1.52, 5.2);
      const style = spec.style;
      const rng = mulberry32(spec.seed);
      const parts = [];
      const maxParts = this.settings.textCap;
      const ramp = spec.ramp;
      const accents = spec.accents || [];
      const accentProb = spec.accentProb || 0;
      const threshold = spacing < 2.05 ? 50 : 74;
      const smallRadius = style.converge === 'count';
      const layoutHalfW = Math.max(1, layout.blockWidth * 0.5);
      const layoutHalfH = Math.max(1, layout.blockHeight * 0.5);
      const baseDir = (spec.variant % 2 === 0) ? 1 : -1;
      const sizeBase = clamp(spacing * 2.05, 4.9, 10.4) * (this.highQuality ? 1 : 0.98);
      const sampleStep = spacing;
      const jitterW = spacing * 0.92;
      const gx0 = bx0 + pad * 0.72;
      const gx1 = bx1 - pad * 0.72;
      const gy0 = by0 + pad * 0.72;
      const gy1 = by1 - pad * 0.72;

      let stop = false;
      for (let gy = gy0; gy < gy1 && !stop; gy += sampleStep) {
        for (let gx = gx0; gx < gx1; gx += sampleStep) {
          const sx = gx + (rng() - 0.5) * jitterW;
          const sy = gy + (rng() - 0.5) * jitterW;
          const px = Math.floor((sx - bx0) * ms);
          const py = Math.floor((sy - by0) * ms);
          if (px < 0 || py < 0 || px >= mw || py >= mh) continue;
          if (data[(py * mw + px) * 4 + 3] < threshold) continue;
          if (parts.length > 200 && rng() < 0.02) continue;

          const u = clamp((sx - (layout.cx - layoutHalfW)) / (layoutHalfW * 2), 0, 1);
          let ci = Math.round(u * (ramp.length - 1) + (rng() - 0.5) * 1.7);
          ci = clamp(ci, 0, ramp.length - 1);
          let color = ramp[ci];
          if (accents.length && rng() < accentProb) {
            color = accents[(rng() * accents.length) | 0];
          }

          const delay = rng() * style.delayMax;
          let gatherDur = lerp(style.gatherMin, style.gatherMax, rng());
          const maxGather = Math.max(0.1, style.gatherEnd - delay + 0.012);
          if (gatherDur > maxGather) gatherDur = maxGather;

          const dx0 = sx - layout.cx;
          const dy0 = sy - layout.cy;
          const dist = Math.hypot(dx0, dy0);
          let angle = Math.atan2(dy0, dx0) + (rng() - 0.5) * 0.42;
          if (dist < layout.fontSize * 0.24) angle = rng() * TAU;
          let rx, ry;
          if (smallRadius) {
            rx = Math.min(W * 0.31, Math.max(layout.blockWidth * 1.35, H * 0.25));
            ry = Math.min(H * 0.395, Math.max(layout.blockHeight * 0.86, W * 0.2));
          } else {
            rx = clamp(Math.max(layout.blockWidth * 0.55, W * 0.245), 80, W * 0.46);
            ry = clamp(Math.max(layout.blockHeight * 0.96, H * 0.25), 76, H * 0.4);
          }
          const rr = 0.72 + rng() * 0.38;
          const startX = layout.cx + Math.cos(angle) * rx * rr;
          const startY = layout.cy + Math.sin(angle) * ry * rr;

          const turns = style.swirl * (0.55 + rng() * 0.7);
          const dir = rng() < 0.8 ? baseDir : -baseDir;

          const outAng = Math.atan2(dy0, dx0) + (rng() - 0.5) * 0.6;
          const outScale = 0.74 + rng() * 0.56;
          const scatterDX = (Math.cos(outAng) * 0.18 + (dx0 / (layoutHalfW + 2)) * 0.08) * W * outScale;
          const scatterDY = (Math.sin(outAng) * 0.18 - 0.045 + (dy0 / (layoutHalfH + 2)) * 0.055) * H * outScale;
          const scatterDelay = rng() * style.scatterDelayMax;

          const star = rng() < 0.027;
          const essential = star || rng() < 0.7;
          const size = sizeBase * (0.72 + rng() * 0.5) * (star ? 1.26 : 1);

          parts.push({
            tx: sx, ty: sy,
            startX, startY,
            delay, gatherDur, turns, dir,
            scatterDelay, scatterDX, scatterDY,
            color, sprite: this.getSprite(color),
            size,
            essential,
            alpha: 0.64 + rng() * 0.26,
            jitter: clamp(spacing * 0.17, 0.17, 0.72) * (0.6 + rng() * 0.65),
            shimSpeed: 0.7 + rng() * 1.15,
            shimPhase: rng() * TAU,
            twSpeed: 1.1 + rng() * 2.2,
            twPhase: rng() * TAU,
            twDepth: 0.07 + rng() * 0.13,
            _x: 0, _y: 0, _a: 0, _s: 0, _move: false
          });

          if (parts.length >= maxParts) { stop = true; break; }
        }
      }

      return parts;
    }

    _getTextData(phase) {
      const key = this.W + 'x' + this.H + '|' + (phase.id || phase.style || '') + '|' + phase.text + '|' +
        (phase.style || '') + '|' + (phase.variant || 0) + '|' + (phase.duration || '');
      if (this._textCache.has(key)) return this._textCache.get(key);
      const spec = this.prepareTextPhase(phase);
      if (!spec.tokens.length) {
        this._textCache.set(key, null);
        return null;
      }
      const layout = this.layoutText(spec);
      const particles = this._sampleText(spec, layout);
      const entry = { spec, layout, particles };
      if (this._textCache.size > 40) this._textCache.clear();
      this._textCache.set(key, entry);
      return entry;
    }

    prewarmTexts(phases) {
      if (!Array.isArray(phases) || !phases.length || !this.W || !this.H) return;
      const token = ++this._prewarmToken;
      let i = 0;
      const step = deadline => {
        if (token !== this._prewarmToken) return;
        const start = performance.now();
        while (i < phases.length) {
          try { this._getTextData(phases[i]); } catch (e) { /* keep the show alive */ }
          i++;
          if (performance.now() - start > 5) break;
          if (deadline && typeof deadline.timeRemaining === 'function' && deadline.timeRemaining() < 2) break;
        }
        if (i < phases.length) {
          if (window.requestIdleCallback) window.requestIdleCallback(step, { timeout: 500 });
          else window.setTimeout(() => step(null), 60);
        }
      };
      if (window.requestIdleCallback) window.requestIdleCallback(step, { timeout: 600 });
      else window.setTimeout(() => step(null), 80);
    }

    startText(phase, startMs) {
      const data = this._getTextData(phase);
      if (!data) {
        this.activeText = null;
        return null;
      }
      const spec = data.spec;
      const layout = data.layout;
      const particles = data.particles;
      const age = Math.max(0, (performance.now() - startMs) / 1000);
      const exclusion = {
        x: layout.cx - layout.blockWidth * 0.5 - 26,
        y: layout.cy - layout.blockHeight * 0.5 - 26,
        w: layout.blockWidth + 52,
        h: layout.blockHeight + 52
      };
      this.activeText = {
        phase, spec, layout, particles, startMs, duration: spec.duration,
        text: spec.text, exclusion, startedAtAge: age, cache: null
      };
      return this.activeText;
    }

    _updateTextStates(nowMs) {
      const a = this.activeText;
      if (!a) return;
      const parts = a.particles;
      const age = (nowMs - a.startMs) / 1000;
      const style = a.spec.style;
      const duration = a.duration;
      const H = this.H;
      const scatterStart = style.scatterStart;
      const scatterDur = style.scatterDur;

      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (age < p.delay || age > duration + 0.04) {
          p._a = 0;
          p._move = false;
          continue;
        }
        const convT = clamp((age - p.delay) / p.gatherDur, 0, 1);
        // easeOutQuart: the cloud lands like light, quickly then gently
        const u = 1 - convT;
        const ee = 1 - u * u * u * u;
        const remain = 1 - ee;
        const rot = remain * p.turns * p.dir * TAU;
        const cs = Math.cos(rot);
        const sn = Math.sin(rot);
        const dx = p.startX - p.tx;
        const dy = p.startY - p.ty;
        let x = p.tx + (dx * cs - dy * sn) * remain;
        let y = p.ty + (dx * sn + dy * cs) * remain;

        const fadeIn = clamp((age - p.delay) / 0.09, 0, 1);
        let alpha = p.alpha * fadeIn * (1 - p.twDepth + p.twDepth * (0.5 + 0.5 * Math.sin(age * p.twSpeed + p.twPhase)));
        let moving = convT < 1;
        let scat = 0;

        if (convT >= 1) {
          scat = (age - scatterStart - p.scatterDelay) / scatterDur;
          if (scat < 0) {
            x += Math.sin(age * p.shimSpeed + p.shimPhase) * p.jitter;
            y += Math.cos(age * p.shimSpeed * 0.83 + p.shimPhase * 1.7) * p.jitter;
          } else if (scat >= 1) {
            p._a = 0;
            p._move = false;
            continue;
          } else {
            const se = easeOutCubic(clamp(scat, 0, 1));
            x = p.tx + p.scatterDX * se;
            y = p.ty + p.scatterDY * se + H * 0.035 * se * se;
            alpha = p.alpha * Math.pow(1 - clamp(scat, 0, 1), 1.28);
            moving = true;
          }
        }

        if (alpha <= 0.006) {
          p._a = 0;
          p._move = false;
          continue;
        }
        p._x = x;
        p._y = y;
        p._a = alpha;
        p._s = p.size * (0.72 + 0.28 * ee) * (1 - 0.12 * clamp(scat, 0, 1));
        p._move = moving;
      }
    }

    _drawTextTrail(tc) {
      const a = this.activeText;
      if (!a) return;
      const parts = a.particles;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (i & 7) continue; // a light sampling of trail-makers is plenty
        if (!p._move || p._a <= 0.01) continue;
        tc.globalAlpha = p._a * 0.22;
        tc.drawImage(p.sprite, p._x - p._s * 0.5, p._y - p._s * 0.5, p._s, p._s);
      }
      tc.globalAlpha = 1;
    }

    /* Draw the lettering itself. withGlow adds the soft wide halo pass; live
       moving phases use only the composite sprite for speed, while the cached
       hold state and QA freeze-frames get both passes for the full look. */
    _paintText(ctx, withGlow, sparse) {
      const a = this.activeText;
      if (!a) return;
      const parts = a.particles;
      if (withGlow) {
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          if (p._a <= 0.01) continue;
          const glow = p._s * 2.7;
          ctx.globalAlpha = Math.min(1, p._a) * 0.155;
          ctx.drawImage(p.sprite, p._x - glow * 0.5, p._y - glow * 0.5, glow, glow);
        }
      }
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p._a <= 0.01) continue;
        if (sparse && !p.essential) continue;
        ctx.globalAlpha = Math.min(1, p._a) * 0.94;
        ctx.drawImage(p.sprite, p._x - p._s * 0.5, p._y - p._s * 0.5, p._s, p._s);
      }
      ctx.globalAlpha = 1;
    }

    /* Once the cloud has settled into glyphs, re-render the whole message into
       a transparent, cropped cache about six times a second. Between rebuilds
       a single drawImage presents thousands of particles: the shimmer stays
       alive, but holds run at screen refresh rate even in software Canvas. */
    _buildTextCache(a, nowMs) {
      const layout = a.layout;
      const pad = layout.fontSize * 0.24 + 14;
      const x0 = Math.max(0, Math.floor(layout.cx - layout.blockWidth * 0.5 - pad));
      const y0 = Math.max(0, Math.floor(layout.cy - layout.blockHeight * 0.5 - pad));
      const x1 = Math.min(this.W, Math.ceil(layout.cx + layout.blockWidth * 0.5 + pad));
      const y1 = Math.min(this.H, Math.ceil(layout.cy + layout.blockHeight * 0.5 + pad));
      const w = Math.max(1, x1 - x0);
      const h = Math.max(1, y1 - y0);
      const cw = Math.max(1, Math.ceil(w * this.dpr));
      const ch = Math.max(1, Math.ceil(h * this.dpr));

      if (!a.cache) {
        const canvas = document.createElement('canvas');
        a.cache = { canvas, ctx: canvas.getContext('2d'), x: x0, y: y0, w, h, active: false, lastBuildMs: 0 };
      }
      const cache = a.cache;
      if (cache.canvas.width !== cw || cache.canvas.height !== ch) {
        cache.canvas.width = cw;
        cache.canvas.height = ch;
      }
      const c = cache.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.clearRect(0, 0, cw, ch);
      c.setTransform(this.dpr, 0, 0, this.dpr, -x0 * this.dpr, -y0 * this.dpr);
      c.globalCompositeOperation = 'lighter';

      const parts = a.particles;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p._a <= 0.01) continue;
        const glow = p._s * 2.7;
        c.globalAlpha = Math.min(1, p._a) * 0.155;
        c.drawImage(p.sprite, p._x - glow * 0.5, p._y - glow * 0.5, glow, glow);
      }
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p._a <= 0.01) continue;
        c.globalAlpha = Math.min(1, p._a) * 0.94;
        c.drawImage(p.sprite, p._x - p._s * 0.5, p._y - p._s * 0.5, p._s, p._s);
      }
      c.globalAlpha = 1;

      cache.x = x0; cache.y = y0; cache.w = w; cache.h = h;
      cache.active = true;
      cache.lastBuildMs = nowMs;
    }

    _drawTextCache(ctx, nowMs) {
      const a = this.activeText;
      if (!a || !a.cache || !a.cache.active) return;
      const c = a.cache;
      const age = (nowMs - a.startMs) / 1000;
      const breath = 0.972 + 0.028 * Math.sin(age * 1.25);
      ctx.globalAlpha = breath;
      ctx.drawImage(c.canvas, 0, 0, c.canvas.width, c.canvas.height, c.x, c.y, c.w, c.h);
      ctx.globalAlpha = 1;
    }

    /* The current frame's crisp, full-strength fireworks. The trail layer keeps
       only a dim echo (about a third of this brightness), so the background
       stays clean black when an old bloom fades instead of leaving grey fog. */
    _drawFreshFireworks(ctx) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const flashes = this.flashes;
      for (let i = 0; i < flashes.length; i++) {
        const f = flashes[i];
        const k = f.age / f.dur;
        if (k >= 1) continue;
        const e = easeOutCubic(k);
        const size = f.size * (0.3 + 0.95 * e);
        ctx.globalAlpha = f.alpha * Math.pow(1 - k, 2.1);
        ctx.drawImage(this.getSprite(f.color), f.x - size * 0.5, f.y - size * 0.5, size, size);
      }

      const rockets = this.rockets;
      for (let i = 0; i < rockets.length; i++) {
        const r = rockets[i];
        const px = r.px == null ? r.x : r.px;
        const py = r.py == null ? r.y : r.py;
        ctx.globalAlpha = 0.26;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1.25 * this.base;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(r.x, r.y);
        ctx.stroke();
        ctx.globalAlpha = 0.86;
        ctx.drawImage(r.sprite, r.x - r.head * 0.5, r.y - r.head * 0.5, r.head, r.head);
        const ws = r.head * 0.42;
        ctx.globalAlpha = 0.96;
        ctx.drawImage(this.getSparkSprite('#fff2d8'), r.x - ws * 0.5, r.y - ws * 0.5, ws, ws);
      }

      const sparks = this.sparks;
      for (let i = 0; i < sparks.length; i++) {
        const p = sparks[i];
        const q = clamp(p.life / p.maxLife, 0, 1);
        let a = p.alpha * Math.min(1, q * 3.2) * (0.78 + 0.22 * q) * 0.94;
        if (p.flicker > 0) {
          const fl = 0.5 + 0.5 * Math.sin(p.age * p.flicker + p.flickerPhase);
          a *= (1 - p.flickerDepth) + p.flickerDepth * fl;
          if (a < 0.022) continue;
        }
        const sz = p.size * (0.88 + 0.12 * q);
        if (p.line) {
          const dx = p.x - p.px;
          const dy = p.y - p.py;
          if (dx * dx + dy * dy > 0.5) {
            ctx.globalAlpha = a * 0.22;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = Math.max(0.8, p.size * 0.13);
            ctx.beginPath();
            ctx.moveTo(p.px, p.py);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = Math.min(1, a * 1.02);
        ctx.drawImage(p.sprite, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    /* ---------- Frame ---------- */

    frame(nowMs, dtSec) {
      if (!this.W || !this.H) return;
      const ctx = this.ctx;
      const tc = this.tctx;
      const dt = clamp(dtSec, 0, 0.045);
      this._now = nowMs;
      const staticMode = dt === 0;

      if (!staticMode) {
        // Fade the previous light into the night, frame-rate independently.
        const fade = 1 - Math.exp(-dt * this.fadeRate);
        tc.globalCompositeOperation = 'source-over';
        tc.globalAlpha = 1;
        tc.fillStyle = 'rgba(0,0,0,' + fade.toFixed(5) + ')';
        tc.fillRect(0, 0, this.W, this.H);

        tc.globalCompositeOperation = 'lighter';
        tc.lineCap = 'round';
        tc.lineJoin = 'round';

        this._stepRockets(dt);
        this._stepFlashes(dt);
        this._stepSparks(dt);

        if (this.activeText) {
          const a = this.activeText;
          const age = (nowMs - a.startMs) / 1000;
          const style = a.spec.style;
          const holding = age >= style.gatherEnd + 0.02 && age < style.scatterStart - 0.02;
          if (holding) {
            if (!a.cache || !a.cache.active || nowMs - a.cache.lastBuildMs > 420) {
              this._updateTextStates(nowMs);
              this._buildTextCache(a, nowMs);
            }
          } else {
            if (a.cache) a.cache.active = false;
            this._updateTextStates(nowMs);
            this._drawTextTrail(tc);
          }
        }
      } else if (this.activeText) {
        // QA freeze-frame: keep the accumulated light layer intact and simply
        // refresh the lettering from its deterministic state at this instant.
        if (this.activeText.cache) this.activeText.cache.active = false;
        this._updateTextStates(nowMs);
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.drawImage(this.trail, 0, 0, this.W, this.H);

      ctx.globalCompositeOperation = 'lighter';
      this._drawFreshFireworks(ctx);
      if (this.activeText) {
        if (!staticMode && this.activeText.cache && this.activeText.cache.active) {
          this._drawTextCache(ctx, nowMs);
        } else {
          this._paintText(ctx, staticMode, !staticMode);
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      this._frameId++;
    }

    /* ---------- Read-only stats for diagnostics / QA ---------- */

    getCounts() {
      let visible = 0;
      let settled = 0;
      if (this.activeText) {
        const ps = this.activeText.particles;
        for (let i = 0; i < ps.length; i++) {
          if (ps[i]._a > 0.03) {
            visible++;
            if (!ps[i]._move) settled++;
          }
        }
      }
      return {
        rockets: this.rockets.length,
        sparks: this.sparks.length,
        flashes: this.flashes.length,
        textParticles: this.activeText ? this.activeText.particles.length : 0,
        textVisible: visible,
        textSettled: settled
      };
    }

    getActiveTextInfo() {
      const a = this.activeText;
      if (!a) return null;
      let visible = 0;
      const ps = a.particles;
      for (let i = 0; i < ps.length; i++) if (ps[i]._a > 0.03) visible++;
      const clock = this._now != null ? this._now : performance.now();
      return {
        id: a.phase.id || null,
        text: a.text,
        phaseStartMs: a.startMs,
        age: Math.round((clock - a.startMs) / 10) / 100,
        duration: a.duration,
        particleCount: ps.length,
        visibleCount: visible,
        fontSize: Math.round(a.layout.fontSize * 100) / 100,
        lines: a.layout.lines.map(l => l.text),
        blockWidth: Math.round(a.layout.blockWidth),
        blockHeight: Math.round(a.layout.blockHeight),
        centerX: Math.round(a.layout.cx),
        centerY: Math.round(a.layout.cy),
        exclusion: a.exclusion
      };
    }
  }

  window.NYEngine = {
    Engine: FireworkEngine,
    PALETTES,
    PALETTE_NAMES,
    TEXT_STYLES
  };
})();
