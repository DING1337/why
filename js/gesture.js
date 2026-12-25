/* ==========================================================================
   跨年烟花 · 手势互动
   MediaPipe Hand Landmarker (loaded lazily from local assets) → stable
   per-hand gestures → app events.

   ✋ open palm  → burst
   ✊ fist       → gravity well (hold) → release pop
   ☝ index       → stardust wand follows fingertip
   ✌ index+middle→ cycle the shell colour theme
   ========================================================================== */
(function () {
  'use strict';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const TAU = Math.PI * 2;

  const COLORS = {
    open: '#ffd58c',
    fist: '#84d7ff',
    point: '#d2b4ff',
    victory: '#ff91ad',
    ok: '#8cf0d0',
    none: 'rgba(255, 238, 210, .52)'
  };

  const CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  const FINGERS = {
    index: [5, 6, 8],
    middle: [9, 10, 12],
    ring: [13, 14, 16],
    pinky: [17, 18, 20]
  };

  function wrapPi(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }

  /* Rotation-invariant-ish finger state from 21 landmarks.
     straight = 1 means MCP → PIP → TIP form a straight line. */
  function fingerState(lm, chain, aspect) {
    const mcp = { x: lm[chain[0]].x * aspect, y: lm[chain[0]].y };
    const pip = { x: lm[chain[1]].x * aspect, y: lm[chain[1]].y };
    const tip = { x: lm[chain[2]].x * aspect, y: lm[chain[2]].y };
    const wrist = { x: lm[0].x * aspect, y: lm[0].y };
    const v1x = mcp.x - pip.x, v1y = mcp.y - pip.y;
    const v2x = tip.x - pip.x, v2y = tip.y - pip.y;
    const l1 = Math.hypot(v1x, v1y) || 1e-5;
    const l2 = Math.hypot(v2x, v2y) || 1e-5;
    const straight = -(v1x * v2x + v1y * v2y) / (l1 * l2);
    const tipR = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    const pipR = Math.max(1e-5, Math.hypot(pip.x - wrist.x, pip.y - wrist.y));
    const reach = tipR / pipR;
    const ext = straight > 0.46 && (reach > 1.035 || (straight > 0.8 && l2 > l1 * 0.92));
    return { ext: !!ext, straight: Math.round(straight * 100) / 100, reach: Math.round(reach * 100) / 100 };
  }

  function classifyHand(lm, aspect) {
    const a = aspect || 4 / 3;
    if (!lm || lm.length < 21) return { gesture: 'none', fingers: null };
    const f = {};
    for (const k in FINGERS) f[k] = fingerState(lm, FINGERS[k], a);
    // OK sign: thumb tip and index tip meet to form a small ring, while the
    // middle, ring and little fingers stay up. Index bends, so it is no longer
    // counted as extended; the pinch distance is normalised by the palm size.
    const palmSize = Math.hypot((lm[9].x - lm[0].x) * a, lm[9].y - lm[0].y) || 1e-5;
    const pinch = Math.hypot((lm[4].x - lm[8].x) * a, lm[4].y - lm[8].y) / palmSize;
    let gesture = 'none';
    if (!f.index.ext && f.middle.ext && f.ring.ext && f.pinky.ext && pinch < 0.62) gesture = 'ok';
    else if (f.index.ext && f.middle.ext && !f.ring.ext) gesture = 'victory';
    else if (f.index.ext && !f.middle.ext && !f.ring.ext) gesture = 'point';
    else if (!f.index.ext && !f.middle.ext && !f.ring.ext) gesture = 'fist';
    else if (f.index.ext && f.middle.ext && f.ring.ext) gesture = 'open';
    return { gesture, fingers: f, pinch: Math.round(pinch * 100) / 100 };
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (window.Vision) { resolve(); return; }
      const existing = document.querySelector('script[data-ny-gesture-bundle]');
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('gesture bundle failed')), { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.dataset.nyGestureBundle = '1';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('gesture bundle failed'));
      document.head.appendChild(s);
    });
  }

  function mediaErrorMessage(err) {
    const name = err && err.name ? err.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
      return '没有拿到摄像头权限。点击浏览器地址栏左侧的权限图标，允许使用摄像头后再试一次。' +
        (location.protocol === 'file:' ? ' 如果浏览器始终不给本地文件页授权，请换用较新的 Edge / Chrome，或双击「手势互动.cmd」通过 localhost 打开。' : '');
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return '没有找到可用的摄像头。请确认设备有摄像头、没有被禁用，也没有被其他应用占用。';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return '摄像头正被其他应用占用。关闭会议、相机或其他正在使用摄像头的软件后再试。';
    }
    if (name === 'OverconstrainedError') {
      return '当前摄像头不支持所需参数，可以刷新页面后重试，或换一个浏览器。';
    }
    return '摄像头暂时无法启动，请检查权限和系统相机设置后再试。';
  }

  function create(opts) {
    const cfg = opts || {};
    const video = cfg.video || null;
    const preview = cfg.preview || null;
    const onStatus = typeof cfg.onStatus === 'function' ? cfg.onStatus : function () {};
    const onGesture = typeof cfg.onGesture === 'function' ? cfg.onGesture : function () {};
    const onFrame = typeof cfg.onFrame === 'function' ? cfg.onFrame : function () {};
    const onCapabilities = typeof cfg.onCapabilities === 'function' ? cfg.onCapabilities : function () {};
    const onProgress = typeof cfg.onProgress === 'function' ? cfg.onProgress : function () {};
    const getRenderFps = typeof cfg.getRenderFps === 'function' ? cfg.getRenderFps : () => 60;

    let active = false;
    let starting = false;
    let startToken = 0;
    let stream = null;
    let landmarker = null;
    let usingCpu = false;
    let recovering = false;
    let tracks = new Map();
    let nextId = 1;
    let lastInferAt = 0;
    let lastVideoTime = -1;
    let inferMs = 14;
    let inferTargetHz = 30;
    let inferInterval = 1000 / 30;
    let previewCtx = preview ? preview.getContext('2d') : null;
    let lastPreviewW = 0, lastPreviewH = 0;
    let lastNoHandsAt = 0;
    let lastMeta = { inferMs: 0, inferHz: 0, usingCpu: false, active: false };
    let missingSince = 0;
    let cameras = [];
    let cameraIndex = 0;
    let lastHandAt = 0;

    function assetUrl(rel) {
      return new URL(rel, document.baseURI).href;
    }

    function clearPreview() {
      if (!preview || !previewCtx) return;
      previewCtx.setTransform(1, 0, 0, 1, 0, 0);
      previewCtx.clearRect(0, 0, preview.width, preview.height);
    }

    function stopStream() {
      if (stream) {
        try { stream.getTracks().forEach(t => t.stop()); } catch (e) { /* ignored */ }
        stream = null;
      }
      if (video) {
        try { video.pause(); } catch (e) { /* ignored */ }
        try { video.srcObject = null; } catch (e) { /* ignored */ }
      }
    }

    function snapshotHands(now) {
      const aspect = video && video.videoWidth ? video.videoWidth / video.videoHeight : 4 / 3;
      const out = [];
      for (const tr of tracks.values()) {
        if (now - tr.lastSeen > 320) continue;
        const points = [];
        for (let i = 0; i < tr.lm.length; i++) {
          points.push({ x: tr.lm[i].x * aspect, y: tr.lm[i].y });
        }
        out.push({
          id: tr.id, gesture: tr.gesture, rawGesture: tr.candidate,
          x: tr.x, y: tr.y, tipX: tr.tipX, tipY: tr.tipY,
          points, aspect, lastSeen: tr.lastSeen
        });
      }
      return out;
    }

    function drawPreview(hands) {
      if (!preview || !previewCtx) return;
      const rect = preview.getBoundingClientRect();
      const cssW = Math.max(80, Math.round(rect.width || 220));
      const cssH = Math.max(60, Math.round(rect.height || 136));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr);
      if (preview.width !== pw || preview.height !== ph) {
        preview.width = pw; preview.height = ph;
      }
      const c = previewCtx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, cssW, cssH);
      // A barely-there scan grid; no camera pixels are ever drawn here.
      c.strokeStyle = 'rgba(255, 229, 184, .055)';
      c.lineWidth = 0.7;
      c.beginPath();
      for (let gx = 22; gx < cssW; gx += 24) { c.moveTo(gx, 0); c.lineTo(gx, cssH); }
      for (let gy = 20; gy < cssH; gy += 24) { c.moveTo(0, gy); c.lineTo(cssW, gy); }
      c.stroke();

      if (!hands || !hands.length) return;
      const padX = 12, padY = 10;
      for (let h = 0; h < hands.length; h++) {
        const hand = hands[h];
        const color = COLORS[hand.gesture] || COLORS.none;
        const maxAspect = Math.max(1, hand.aspect || 1.333);
        const sc = Math.min((cssW - padX * 2) / maxAspect, (cssH - padY * 2) / 1);
        const ox = (cssW - maxAspect * sc) * 0.5;
        const oy = (cssH - sc) * 0.5;
        const xy = i => [ox + hand.points[i].x * sc, oy + hand.points[i].y * sc];
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = color;
        c.globalAlpha = hand.gesture === 'none' ? 0.45 : 0.86;
        c.lineWidth = hand.gesture === 'none' ? 1.25 : 1.8;
        c.shadowColor = color;
        c.shadowBlur = hand.gesture === 'none' ? 0 : 8;
        c.beginPath();
        for (let ci = 0; ci < CONNECTIONS.length; ci++) {
          const a = xy(CONNECTIONS[ci][0]);
          const b = xy(CONNECTIONS[ci][1]);
          c.moveTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
        }
        c.stroke();
        c.shadowBlur = 0;
        for (let i = 0; i < hand.points.length; i++) {
          const p = xy(i);
          const tip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
          c.globalAlpha = tip ? 1 : 0.85;
          c.fillStyle = tip ? '#fff7e6' : color;
          c.beginPath();
          c.arc(p[0], p[1], tip ? 2.5 : 1.65, 0, TAU);
          c.fill();
        }
        c.globalAlpha = 1;
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    }

    function emit(action, tr, type, now) {
      const useTip = type === 'point';
      onGesture({
        action, type, id: tr.id,
        x: clamp(useTip ? tr.tipX : tr.x, 0, 1),
        y: clamp(useTip ? tr.tipY : tr.y, 0, 1),
        palmX: clamp(tr.x, 0, 1), palmY: clamp(tr.y, 0, 1),
        tipX: clamp(tr.tipX, 0, 1), tipY: clamp(tr.tipY, 0, 1),
        rawGesture: tr.candidate,
        hands: snapshotHands(now).length,
        now
      });
    }

    function finishTrack(tr, now) {
      if (tr.gesture !== 'none') {
        const old = tr.gesture;
        emit('end', tr, old, now);
        tr.gesture = 'none';
      }
    }

    function processResult(result, now) {
      const aspect = video && video.videoWidth ? video.videoWidth / video.videoHeight : 4 / 3;
      const lms = (result && result.landmarks) ? result.landmarks : [];
      const detections = [];
      for (let i = 0; i < lms.length; i++) {
        const lm = lms[i];
        const cls = classifyHand(lm, aspect);
        // Mirror x so "raise right hand → right side of the screen" feels natural.
        const mirrored = lm.map(p => ({ x: 1 - p.x, y: p.y }));
        detections.push({
          lm: mirrored,
          x: mirrored[9].x, y: mirrored[9].y,
          tipX: mirrored[8].x, tipY: mirrored[8].y,
          gesture: cls.gesture, fingers: cls.fingers
        });
      }

      const used = new Set();
      for (let di = 0; di < detections.length; di++) {
        const d = detections[di];
        let match = null, best = 0.24;
        for (const tr of tracks.values()) {
          if (used.has(tr.id)) continue;
          const dx = tr.x - d.x;
          const dy = (tr.y - d.y) / aspect;
          const dist = Math.hypot(dx, dy);
          if (dist < best) { best = dist; match = tr; }
        }
        if (match) {
          used.add(match.id);
          match.x += (d.x - match.x) * 0.52;
          match.y += (d.y - match.y) * 0.52;
          match.tipX += (d.tipX - match.tipX) * 0.62;
          match.tipY += (d.tipY - match.tipY) * 0.62;
          match.lm = d.lm;
          match.fingers = d.fingers;
          match.lastSeen = now;
          match.gesture = match.gesture; // keep stable gesture while testing candidate
          stabilize(match, d.gesture, now);
        } else {
          const tr = {
            id: nextId++, x: d.x, y: d.y, tipX: d.tipX, tipY: d.tipY,
            lm: d.lm, fingers: d.fingers, gesture: 'none',
            candidate: 'none', candidateFrames: 0, lastSeen: now
          };
          tracks.set(tr.id, tr);
          used.add(tr.id);
          stabilize(tr, d.gesture, now);
        }
      }

      // emit holds after all tracks are stabilized
      for (const tr of tracks.values()) {
        if (used.has(tr.id) && tr.gesture !== 'none') {
          emit('hold', tr, tr.gesture, now);
        }
      }

      // drop hands that have been gone for a moment
      for (const [id, tr] of tracks) {
        if (now - tr.lastSeen > 300) {
          finishTrack(tr, now);
          tracks.delete(id);
        }
      }

      const hands = snapshotHands(now);
      if (hands.length) lastHandAt = now;
      lastMeta = {
        inferMs: Math.round(inferMs * 10) / 10,
        inferHz: Math.round(inferTargetHz),
        usingCpu, active: true
      };
      drawPreview(hands);
      onFrame(hands, lastMeta);
    }

    function stabilize(tr, raw, now) {
      if (raw === tr.candidate) tr.candidateFrames++;
      else { tr.candidate = raw; tr.candidateFrames = 1; }
      if (tr.candidate === tr.gesture) return;
      const needed = tr.candidate === 'none' ? 3 : 2;
      if (tr.candidateFrames < needed) return;
      const prev = tr.gesture;
      if (prev !== 'none') emit('end', tr, prev, now);
      tr.gesture = tr.candidate;
      if (tr.gesture !== 'none') emit('start', tr, tr.gesture, now);
    }

    function adaptInferenceRate() {
      const fps = getRenderFps() || 60;
      let target = 30;
      if (inferMs > 24 || fps < 50) target = 20;
      else if (inferMs < 9 && fps > 96) target = 36;
      else if (inferMs < 12 && fps > 70) target = 32;
      else if (inferMs < 17 && fps > 54) target = 28;
      else target = 22;
      // High-refresh etiquette: hand inference may never eat the frame budget.
      // If a device is slow (software WebGL, old phone), give rendering at
      // least ~half of the time and lower the gesture sampling rate instead.
      const budgetHz = 1000 / Math.max(8, inferMs * 2.1);
      target = Math.min(target, budgetHz);
      // Idle economy: when no hand has been visible for a moment, poll gently
      // (~8 Hz) instead of running the model 30+ times a second. The first
      // detected hand instantly brings the rate back up.
      const idle = !(lastHandAt && performance.now() - lastHandAt < 650);
      if (idle) target = Math.min(target, 8);
      inferTargetHz = clamp(target, 3, 42);
      inferInterval = 1000 / inferTargetHz;
    }

    let offlinePromise = null;

    function base64ToBytes(b64) {
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }

    async function blobUrlFromPackedAsset(b64, mime) {
      if (typeof DecompressionStream !== 'function') throw new Error('DecompressionStream unavailable');
      const gz = base64ToBytes(b64);
      const stream = new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'));
      const raw = new Uint8Array(await new Response(stream).arrayBuffer());
      return URL.createObjectURL(new Blob([raw], { type: mime }));
    }

    // Opened directly as file://, fetch() is blocked. For that case the same
    // WASM runtime + model are embedded (gzip + base64) in offline-bundle.js
    // and turned into in-memory blob URLs so the camera gesture mode works
    // straight from a double-clicked index.html — no local server needed.
    async function getOfflineAssets() {
      if (offlinePromise) return offlinePromise;
      offlinePromise = (async () => {
        if (!window.__NYGestureOfflineAssets) {
          await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = assetUrl('assets/mediapipe/offline-bundle.js');
            s.async = true;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('offline gesture bundle missing'));
            document.head.appendChild(s);
          });
        }
        const pack = window.__NYGestureOfflineAssets;
        if (!pack || !pack.loader || !pack.wasm || !pack.model) throw new Error('offline gesture bundle incomplete');
        const [loader, wasm, model] = await Promise.all([
          blobUrlFromPackedAsset(pack.loader, 'text/javascript'),
          blobUrlFromPackedAsset(pack.wasm, 'application/wasm'),
          blobUrlFromPackedAsset(pack.model, 'application/octet-stream')
        ]);
        return {
          fileset: { wasmLoaderPath: loader, wasmBinaryPath: wasm },
          modelAssetPath: model
        };
      })();
      try { return await offlinePromise; }
      catch (err) { offlinePromise = null; throw err; }
    }

    let onlinePromise = null;
    const MP_TASKS_VERSION = '1.5.0';
    const NPM_MIRRORS = [
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/',
      'https://fastly.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/',
      'https://cdn.jsdmirror.com/npm/@mediapipe/tasks-vision@1.5.0/',
      'https://jsd.onmicrosoft.cn/npm/@mediapipe/tasks-vision@1.5.0/',
      'https://unpkg.com/@mediapipe/tasks-vision@1.5.0/'
    ];
    const MODEL_MIRRORS = [
      'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
    ];
    const ONLINE_ASSET_BYTES = { loader: 345233, wasm: 13793926, model: 7819105 };
    const ONLINE_ASSET_SHA256 = {
      loader: '67b4ad679449712b3711f2979a580f893980e05e6ccec74c89149094387ed8b4',
      wasm: '19a52123f13011bc106556d5c40f5deda922e01220ebb9acca9b2c7292bd0122',
      model: 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
    };
    const ONLINE_ASSET_TOTAL = ONLINE_ASSET_BYTES.loader + ONLINE_ASSET_BYTES.wasm + ONLINE_ASSET_BYTES.model;
    const ONLINE_DOWNLOAD_TIMEOUT_MS = 120000;

    function githubRepoParts() {
      if (!/(^|\.)github\.io$/i.test(location.hostname)) return '';
      const owner = location.hostname.split('.')[0];
      const repo = location.pathname.split('/').filter(Boolean)[0] || '';
      return owner && repo ? { owner, repo } : null;
    }

    function githubMirrorBases() {
      const info = githubRepoParts();
      if (!info) return [];
      const path = 'gh/' + info.owner + '/' + info.repo + '@main/assets/mediapipe/';
      return [
        'https://fastly.jsdelivr.net/' + path,
        'https://cdn.jsdmirror.com/' + path
      ];
    }

    function bytesToHex(buffer) {
      const u = new Uint8Array(buffer);
      let s = '';
      for (let i = 0; i < u.length; i++) s += (u[i] < 16 ? '0' : '') + u[i].toString(16);
      return s;
    }

    function onlineAssetSources(kind) {
      let list;
      if (kind === 'model') {
        list = [assetUrl('assets/mediapipe/models/hand_landmarker.task')].concat(MODEL_MIRRORS);
        const ghMirrors = githubMirrorBases();
        for (let i = 0; i < ghMirrors.length; i++) list.push(ghMirrors[i] + 'models/hand_landmarker.task');
        const info = githubRepoParts();
        if (info) {
          list.push('https://gh-proxy.com/https://raw.githubusercontent.com/' + info.owner + '/' + info.repo + '/main/assets/mediapipe/models/hand_landmarker.task');
        }
      } else {
        const file = kind === 'loader' ? 'vision_wasm_internal.js' : 'vision_wasm_internal.wasm';
        list = [assetUrl('assets/mediapipe/wasm/' + file)];
        for (let i = 0; i < NPM_MIRRORS.length; i++) list.push(NPM_MIRRORS[i] + 'wasm/' + file);
      }
      return Array.from(new Set(list));
    }

    // On GitHub Pages (and similar slow links) MediaPipe's built-in fetch can
    // sit for minutes on the two large assets. Instead of waiting on one URL,
    // fetch the same known-good files from local + npm CDN + official model
    // mirrors in parallel, keep the first complete response, and turn the
    // bytes into blob URLs for MediaPipe. Progress is reported to the HUD.
    async function fetchAssetBytes(urls, kind, doneBytes) {
      const expectedBytes = ONLINE_ASSET_BYTES[kind];
      const expectedHash = ONLINE_ASSET_SHA256[kind];
      const controllers = urls.map(() => new AbortController());
      const loaded = new Array(urls.length).fill(0);
      let lastReport = 0;
      const report = () => {
        const now = performance.now();
        if (now - lastReport < 120) return;
        lastReport = now;
        let best = 0;
        for (let i = 0; i < loaded.length; i++) if (loaded[i] > best) best = loaded[i];
        const percent = Math.min(100, Math.round(((doneBytes + Math.min(best, expectedBytes)) / ONLINE_ASSET_TOTAL) * 100));
        try { onProgress({ phase: 'download', percent }); } catch (e) { /* ignored */ }
      };
      const attempts = urls.map((url, idx) => (async () => {
        const res = await fetch(url, { signal: controllers[idx].signal });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const reader = res.body.getReader();
        const chunks = [];
        let len = 0;
        for (;;) {
          const step = await reader.read();
          if (step.done) break;
          const value = step.value;
          if (!value || !value.byteLength) continue;
          len += value.byteLength;
          if (len > expectedBytes) throw new Error('asset larger than expected');
          chunks.push(value);
          loaded[idx] = len;
          report();
        }
        if (len !== expectedBytes) throw new Error('unexpected asset size ' + len);
        const bytes = new Uint8Array(len);
        let offset = 0;
        for (let i = 0; i < chunks.length; i++) { bytes.set(chunks[i], offset); offset += chunks[i].byteLength; }
        if (window.crypto && window.crypto.subtle) {
          const digest = await window.crypto.subtle.digest('SHA-256', bytes);
          if (bytesToHex(digest) !== expectedHash) throw new Error('asset checksum mismatch');
        }
        return bytes;
      })());
      let timer = 0;
      const timeout = new Promise((_, reject) => {
        timer = window.setTimeout(() => {
          controllers.forEach(c => { try { c.abort(); } catch (e) { /* ignored */ } });
          reject(new Error('asset download timeout'));
        }, ONLINE_DOWNLOAD_TIMEOUT_MS);
      });
      try {
        const winner = await Promise.race([Promise.any(attempts), timeout]);
        controllers.forEach(c => { try { c.abort(); } catch (e) { /* ignored */ } });
        window.clearTimeout(timer);
        return winner;
      } catch (err) {
        controllers.forEach(c => { try { c.abort(); } catch (e) { /* ignored */ } });
        window.clearTimeout(timer);
        throw err;
      }
    }

    async function getOnlineAssets() {
      if (onlinePromise) return onlinePromise;
      onlinePromise = (async () => {
        let done = 0;
        const loaderBytes = await fetchAssetBytes(onlineAssetSources('loader'), 'loader', done);
        done += ONLINE_ASSET_BYTES.loader;
        try { onProgress({ phase: 'download', percent: Math.round(done / ONLINE_ASSET_TOTAL * 100) }); } catch (e) { /* ignored */ }
        const wasmBytes = await fetchAssetBytes(onlineAssetSources('wasm'), 'wasm', done);
        done += ONLINE_ASSET_BYTES.wasm;
        try { onProgress({ phase: 'download', percent: Math.round(done / ONLINE_ASSET_TOTAL * 100) }); } catch (e) { /* ignored */ }
        const modelBytes = await fetchAssetBytes(onlineAssetSources('model'), 'model', done);
        try { onProgress({ phase: 'init', percent: 100 }); } catch (e) { /* ignored */ }
        const loaderUrl = URL.createObjectURL(new Blob([loaderBytes], { type: 'text/javascript' }));
        const wasmUrl = URL.createObjectURL(new Blob([wasmBytes], { type: 'application/wasm' }));
        const modelUrl = URL.createObjectURL(new Blob([modelBytes], { type: 'application/octet-stream' }));
        return { fileset: { wasmLoaderPath: loaderUrl, wasmBinaryPath: wasmUrl }, modelAssetPath: modelUrl };
      })();
      try { return await onlinePromise; }
      catch (err) { onlinePromise = null; throw err; }
    }

    async function resolveFileset() {
      if (location.protocol === 'file:' || window.__NYGestureForceEmbedded) return getOfflineAssets();
      return getOnlineAssets();
    }

    function createLandmarker(resolved, delegate) {
      return Vision.HandLandmarker.createFromOptions(resolved.fileset, {
        baseOptions: {
          modelAssetPath: resolved.modelAssetPath,
          delegate
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      }).then(lm => lm);
    }

    async function ensureLandmarker() {
      if (landmarker) return landmarker;
      if (!window.Vision) await loadScript(assetUrl('assets/mediapipe/vision_bundle.js'));
      if (!window.Vision) throw new Error('Vision unavailable');
      const resolved = await resolveFileset();
      try {
        landmarker = await createLandmarker(resolved, 'GPU');
        usingCpu = false;
      } catch (gpuErr) {
        landmarker = await createLandmarker(resolved, 'CPU');
        usingCpu = true;
      }
      return landmarker;
    }

    async function requestCamera() {
      const tries = [
        { audio: false, video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } } },
        { audio: false, video: { facingMode: 'user' } },
        { audio: false, video: true }
      ];
      let lastErr = null;
      for (let i = 0; i < tries.length; i++) {
        try { return await navigator.mediaDevices.getUserMedia(tries[i]); }
        catch (err) {
          lastErr = err;
          const n = err && err.name;
          if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'NotFoundError' || n === 'NotReadableError') break;
        }
      }
      throw lastErr || new Error('camera unavailable');
    }

    async function refreshCameras() {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') return;
      let list;
      try { list = await navigator.mediaDevices.enumerateDevices(); }
      catch (e) { return; }
      cameras = list.filter(d => d.kind === 'videoinput');
      let currentId = '';
      try {
        const track = stream && stream.getVideoTracks()[0];
        const settings = track && track.getSettings ? track.getSettings() : null;
        currentId = (settings && settings.deviceId) || '';
      } catch (e) { /* ignored */ }
      let idx = cameras.findIndex(c => c.deviceId === currentId);
      if (idx < 0) idx = Math.max(0, Math.min(cameraIndex, cameras.length - 1));
      cameraIndex = idx;
      onCapabilities({
        count: cameras.length, index: cameraIndex, currentId,
        label: cameras[cameraIndex] ? (cameras[cameraIndex].label || '') : ''
      });
    }

    async function switchCamera() {
      if (!active || !stream) return false;
      if (!cameras.length) await refreshCameras();
      if (cameras.length < 2) {
        onCapabilities({ count: cameras.length, index: cameraIndex, currentId: '', label: '' });
        return false;
      }
      let curId = '';
      try {
        const t = stream.getVideoTracks()[0];
        const s = t && t.getSettings ? t.getSettings() : null;
        curId = (s && s.deviceId) || '';
      } catch (e) { /* ignored */ }
      let curIdx = cameras.findIndex(c => c.deviceId === curId);
      if (curIdx < 0) curIdx = cameraIndex;
      const nextIdx = (curIdx + 1) % cameras.length;
      const cam = cameras[nextIdx];
      if (!cam) return false;
      let nextStream = null;
      try {
        nextStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { deviceId: { exact: cam.deviceId }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } }
        });
      } catch (err) {
        try { nextStream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: { exact: cam.deviceId } } }); }
        catch (err2) { return false; }
      }
      if (!active || !video) { try { nextStream.getTracks().forEach(t => t.stop()); } catch (e) {} return false; }
      const old = stream;
      try {
        video.srcObject = nextStream;
        video.muted = true;
        video.playsInline = true;
        await video.play();
      } catch (err) {
        try { video.srcObject = old; } catch (e) {}
        try { nextStream.getTracks().forEach(t => t.stop()); } catch (e) {}
        return false;
      }
      stream = nextStream;
      try { old.getTracks().forEach(t => t.stop()); } catch (e) { /* ignored */ }
      const now = performance.now();
      for (const tr of Array.from(tracks.values())) { finishTrack(tr, now); tracks.delete(tr.id); }
      nextId = 1;
      lastVideoTime = -1;
      lastInferAt = 0;
      lastHandAt = 0;
      cameraIndex = nextIdx;
      await refreshCameras();
      onStatus('ready', { switched: true });
      return true;
    }

    function fail(code, message) {
      starting = false;
      stopStream();
      clearPreview();
      onStatus('error', { code, message });
      return false;
    }

    async function start() {
      if (active || starting) return true;
      starting = true;
      const token = ++startToken;
      if (!window.isSecureContext) {
        return fail(location.protocol === 'file:' ? 'file' : 'insecure',
          location.protocol === 'file:'
            ? '这个浏览器不允许本地文件调用摄像头。电脑上可以换用较新的 Edge / Chrome，或双击「手势互动.cmd」用 localhost 打开；手机请使用 HTTPS 网站。'
            : '当前地址不是 HTTPS，手机和浏览器不会开放摄像头。请把页面部署到 HTTPS 网站（如 Netlify Drop、Cloudflare Pages），或在电脑上用 localhost 打开。');
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return fail('unsupported', '这个浏览器不支持网页调用摄像头。请换用较新的 Chrome、Edge 或 Safari。');
      }
      if (!video) return fail('unsupported', '页面缺少摄像头容器。');

      onStatus('requesting', {});
      let media;
      try { media = await requestCamera(); }
      catch (err) { return fail('camera', mediaErrorMessage(err)); }
      if (token !== startToken) { try { media.getTracks().forEach(t => t.stop()); } catch (e) {} return false; }
      stream = media;
      try {
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        await video.play();
      } catch (err) {
        return fail('camera', '摄像头画面无法启动，请刷新页面后再试。');
      }
      if (token !== startToken) { return false; }
      await refreshCameras();
      if (token !== startToken) { return false; }

      onStatus('loading', {});
      try { await ensureLandmarker(); }
      catch (err) {
        return fail('model', location.protocol === 'file:'
          ? '离线手势资源加载失败。请确认 assets/mediapipe/offline-bundle.js 与完整文件夹都在；也可以换用较新的 Edge / Chrome，或双击「手势互动.cmd」通过 localhost 打开重试。'
          : '手势模型加载失败。请检查网络后点「重新尝试」；如果一直失败，可以刷新页面再用 Chrome / Edge 打开。');
      }
      if (token !== startToken) { return false; }

      tracks.clear();
      nextId = 1;
      lastInferAt = 0;
      lastVideoTime = -1;
      lastHandAt = 0;
      inferMs = 14;
      inferTargetHz = 30;
      inferInterval = 1000 / 30;
      active = true;
      starting = false;
      onStatus('ready', {});
      onFrame([], { inferMs: 0, inferHz: 30, usingCpu, active: true });
      return true;
    }

    function stop() {
      startToken++;
      starting = false;
      const wasActive = active;
      active = false;
      if (wasActive) {
        const now = performance.now();
        for (const tr of tracks.values()) finishTrack(tr, now);
      }
      tracks.clear();
      stopStream();
      clearPreview();
      cameras = [];
      cameraIndex = 0;
      lastHandAt = 0;
      onCapabilities({ count: 0, index: 0, currentId: '', label: '' });
      onFrame([], { inferMs: 0, inferHz: 0, usingCpu, active: false });
      onStatus('idle', {});
    }

    async function switchToCpu() {
      if (recovering) return;
      recovering = true;
      try {
        if (!window.Vision) throw new Error('no vision');
        const resolved = await resolveFileset();
        landmarker = await createLandmarker(resolved, 'CPU');
        usingCpu = true;
        onStatus('ready', { cpu: true });
      } catch (err) {
        active = false;
        stopStream();
        onStatus('error', { code: 'infer', message: '手势追丧失了响应，请重新开启手势互动。' });
      }
      recovering = false;
    }

    function tick(now) {
      if (!active || !landmarker || !video || document.hidden) return;
      adaptInferenceRate();
      if (now - lastInferAt < inferInterval - 1) return;
      if (video.readyState < 2 || !video.videoWidth) return;
      if (video.currentTime === lastVideoTime) return;
      lastInferAt = now;
      lastVideoTime = video.currentTime;
      const t0 = performance.now();
      let result;
      try {
        result = landmarker.detectForVideo(video, now);
      } catch (err) {
        if (!usingCpu && !recovering) { switchToCpu(); return; }
        active = false;
        stopStream();
        onStatus('error', { code: 'infer', message: '手势追踪出现异常，请重新开启手势互动。' });
        return;
      }
      inferMs = inferMs * 0.65 + (performance.now() - t0) * 0.35;
      processResult(result, now);
    }

    function getDebugInfo() {
      return {
        active, starting, usingCpu, inferMs: Math.round(inferMs * 10) / 10,
        inferTargetHz, videoReady: !!(video && video.readyState >= 2),
        idleSampling: !(lastHandAt && performance.now() - lastHandAt < 650),
        cameras: cameras.length, cameraIndex: cameraIndex,
        videoSize: video ? [video.videoWidth, video.videoHeight] : [0, 0],
        tracks: Array.from(tracks.values()).map(t => ({
          id: t.id, gesture: t.gesture, candidate: t.candidate,
          x: Math.round(t.x * 1000) / 1000, y: Math.round(t.y * 1000) / 1000
        }))
      };
    }

    // Test hook: feed a synthetic HandLandmarker-shaped result into the exact
    // same stabilisation / event pipeline (used by QA, never by the page).
    function injectLandmarks(landmarksList, now) {
      if (!active) return false;
      processResult({ landmarks: landmarksList || [] }, now == null ? performance.now() : now);
      return true;
    }

    return {
      start, stop, tick, getDebugInfo, injectLandmarks, switchCamera, refreshCameras,
      get isActive() { return active; },
      get isStarting() { return starting; }
    };
  }

  window.NYGesture = {
    create,
    classifyHand,
    COLORS,
    CONNECTIONS
  };
})();
