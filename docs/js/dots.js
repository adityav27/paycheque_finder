/* The dots. Scattered, they are a field of uneven waves, like the payments. After a run they gather into the answer.
   PF_DOTS(canvas) returns { wave(), storm(), form(text, box), colour(), size() }. Draws nothing while nothing moves or the page is hidden. */
window.PF_DOTS = function (canvas) {
  'use strict';
  const g = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)'), ROWS = 34, REACH = 84;
  let W = 0, H = 0, N = 0, mode = 'wave', goal = null, raf = 0, last = 0, time = 0, still = 0, pointer = null, dot = null, seen = true;
  let x, y, vx, vy, r, a, tx, ty, tr, ta, pace, luck, order;
  const rnd = (p, q) => p + Math.random() * (q - p), clamp = (v, p, q) => Math.min(q, Math.max(p, v));

  function colour() {
    dot = document.createElement('canvas'); dot.width = dot.height = 48;
    const c = dot.getContext('2d'); c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(); c.beginPath(); c.arc(24, 24, 23, 0, 7); c.fill(); wake();
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
    if (w === W && h === H && canvas.width === Math.round(w * d)) return;
    W = w; H = h; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); g.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.round(clamp(w * 2.5, 1300, 3600) / ROWS) * ROWS;
    if (n !== N) {
      const old = { x, y, r, a }, had = N; N = n;
      [x, y, vx, vy, r, a, tx, ty, tr, ta, pace] = Array.from({ length: 11 }, () => new Float32Array(N));
      for (let i = 0; i < N; i++) { const k = had ? i % had : 0; x[i] = had ? old.x[k] : rnd(0, W); y[i] = had ? old.y[k] : rnd(H * .5, H); r[i] = had ? old.r[k] : 0; a[i] = had ? old.a[k] : 0; pace[i] = rnd(.055, .13); }
      luck = Float32Array.from({ length: 4 * N }, Math.random); order = Array.from({ length: N }, (_, i) => i);      // fixed, so that a small change of size does not reshuffle the dots
      for (let i = N - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0, s = order[i]; order[i] = order[j]; order[j] = s; }
    }
    if (goal) place(); wake();
  }

  // ---- where each dot wants to be
  function sea(t) {                                           // rows of dots seen at an angle, with uneven crests
    const cols = N / ROWS, top = H * .6;
    for (let i = 0; i < N; i++) {
      const row = i % ROWS, z = row / (ROWS - 1), u = ((i - row) / ROWS) / (cols - 1) - .5;
      const lift = Math.sin(u * 9 + t * .5 + z * 1.3) * .5 + Math.sin(u * 21 - t * .37 + z * 4) * .28 + Math.sin(z * 8 + t * .6 + u * 3) * .3, crest = Math.max(0, Math.sin(u * 5.3 - t * .23)) ** 3;
      const up = lift * .75 + crest * 1.5;
      tx[i] = W / 2 + u * W * (1.02 + 1.1 * z); ty[i] = top + (H - top) * z ** 1.35 * 1.08 - (12 + 74 * z) * up;
      const lit = clamp(.5 + up * .5, .12, 1); tr[i] = (.6 + 1.5 * z) * (.7 + .6 * lit); ta[i] = (.3 + .7 * z) * lit;
    }
  }
  function swirl(t) {
    const cx = goal ? goal.box.x + goal.box.w / 2 : W / 2, cy = goal ? goal.box.y + goal.box.h / 2 : H * .3, R = Math.min(W * .42, 460);
    for (let i = 0; i < N; i++) { const k = (i * .618) % 1, q = i * 2.4 + t * (1.5 - k); tx[i] = cx + Math.cos(q) * R * (.25 + .8 * k); ty[i] = cy + Math.sin(q) * 84 * (.3 + .8 * k); tr[i] = 1.2; ta[i] = .75; }
  }
  function place() {                                          // the letters, as an even pattern of dots; the spare dots make the steady line below
    const { text, box } = goal, w = Math.round(box.w), h = Math.round(box.h), c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true });
    c.width = w; c.height = h; const font = s => `800 ${s}px Anek, "Nirmala UI", system-ui, sans-serif`;
    q.font = font(200); const fit = Math.min(200 * w * .98 / q.measureText(text).width, h * 1.04);
    q.font = font(fit); q.textAlign = 'center'; q.textBaseline = 'alphabetic'; const m = q.measureText(text); q.fillText(text, w / 2, h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const px = q.getImageData(0, 0, w, h).data, on = (i, j) => px[(j * w + i) * 4 + 3] > 120; let area = 0;
    for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) if (on(i, j)) area += 4;
    const gap = Math.max(3.1, Math.sqrt(area / (N * .7) / .866)), pts = []; let odd = 0;
    for (let j = gap / 2; j < h; j += gap * .866, odd ^= 1) for (let i = odd ? gap : gap / 2; i < w; i += gap) if (on(i | 0, j | 0)) pts.push(box.x + i, box.y + j);
    const n = Math.min(N, pts.length / 2);
    const spare = N - n, lines = clamp(Math.round(spare / (W / 5)), 1, 4), each = Math.ceil(spare / lines);
    order.forEach((i, k) => {
      if (k < n) { tx[i] = pts[2 * k]; ty[i] = pts[2 * k + 1]; tr[i] = gap * .41; ta[i] = 1; return; }
      if (k % 6 === 0) { const q = 4 * i; tx[i] = luck[q] * W; ty[i] = luck[q + 1] * (box.y + box.h + 90); tr[i] = .6 + .9 * luck[q + 2]; ta[i] = .12 + .4 * luck[q + 3]; return; }      // a little dust
      const e = k - n, line = Math.floor(e / each); tx[i] = (e % each + .5) / each * W; ty[i] = box.y + box.h + 20 + line * 5; tr[i] = 1.25 - .2 * line; ta[i] = .8 - .2 * line;
    });
  }

  // ---- drawing
  function frame(now) {
    raf = 0; if (document.hidden || !seen || !N) { last = 0; return; }
    const dt = Math.min(50, now - (last || now - 16)) / 16.7; last = now; time += dt / 60;
    if (mode === 'wave') sea(time); else if (mode === 'storm') swirl(time * 2.2);
    g.clearRect(0, 0, W, H); let most = 0;
    for (let i = 0; i < N; i++) {
      let gx = tx[i], gy = ty[i];
      if (pointer) { const dx = gx - pointer.x, dy = gy - pointer.y, d = dx * dx + dy * dy; if (d < REACH * REACH) { const q = Math.sqrt(d) || 1, f = (1 - q / REACH) ** 2 * 46 / q; gx += dx * f; gy += dy * f; } }
      const k = calm.matches ? 1 : 1 - (1 - pace[i]) ** dt, mx = (gx - x[i]) * k + vx[i] * dt, my = (gy - y[i]) * k + vy[i] * dt;
      x[i] += mx; y[i] += my; vx[i] *= .9; vy[i] *= .9; r[i] += (tr[i] - r[i]) * k; a[i] += (ta[i] - a[i]) * k;
      const move = Math.abs(mx) + Math.abs(my); if (move > most) most = move;
      const s = r[i]; if (x[i] < -4 || x[i] > W + 4 || y[i] > H + 4) continue;
      g.globalAlpha = a[i]; g.drawImage(dot, x[i] - s, y[i] - s, 2 * s, 2 * s);
    }
    still = most < .06 ? still + 1 : 0;
    if (calm.matches ? mode === 'storm' : mode !== 'form' || still < 12) raf = requestAnimationFrame(frame); else last = 0;
  }
  function wake() { still = 0; if (!raf) raf = requestAnimationFrame(frame); }

  const host = canvas.parentElement;
  host.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const b = canvas.getBoundingClientRect(); pointer = e.clientY < b.bottom + REACH ? { x: e.clientX - b.left, y: e.clientY - b.top } : null; wake(); }, { passive: true });
  host.addEventListener('pointerleave', () => { pointer = null; wake(); });
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(canvas);
  colour(); size();
  return {
    colour, size,
    wave() { mode = 'wave'; goal = null; wake(); },
    storm(box) { mode = 'storm'; goal = box ? { text: '', box } : null; wake(); },
    form(text, box) {
      const burst = !(goal && goal.text === text); mode = 'form'; goal = { text, box }; if (N) place();
      if (burst && !calm.matches) for (let i = 0; i < N; i++) { const q = rnd(0, 6.3), s = rnd(0, 7); vx[i] += Math.cos(q) * s; vy[i] += Math.sin(q) * s * .6; }
      wake();
    }
  };
};
