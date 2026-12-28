/* ================= vinyl wraps =================
   Seven full-body designs (names and colours: WRAPS in 00-config.js). Each one is drawn once in unrolled coordinates:
   x = metres along the car (front is +), s = metres up the flank and on over the shoulder to the middle of the roof and hood.
   sheet() maps that onto the four areas of the vinyl canvas (two sides, flank and top), so a design runs on without a seam. */
const WRAP_ART = (() => {
  const SHOULDER = 0.62, TOP_W = 0.85, TOP_PX = 0.28 * 1024;
  const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }, soft = (t) => t * t * (3 - 2 * t);
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), v = soft(y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const mixHex = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join()})`; };
  const poly = (g, P, c) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const ramp = (g, a, b, stops) => { const q = g.createLinearGradient(...a, ...b); for (const [t, c] of stops) q.addColorStop(t, c); return q; };
  // lettering reads forwards on both sides of the car; fit: the widest it may get, in metres
  let mirrored = false; // the mirror image past the end of a sheet carries no lettering
  const text = (g, h, t, x, s, size, col, fit = 9) => {
    if (mirrored) return;
    g.save(); g.translate(x, s); g.font = 'italic 700 100px "Chakra Petch", "Arial Narrow", sans-serif';
    const k = Math.min(size / 100, fit / Math.max(1, g.measureText(t).width)); g.scale((h ? -1 : 1) * k, -k);
    g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore();
  };

  // ---- raven feathers: three layers of a wing opening backwards from behind the front wheel ----
  function wing(g, [c1, c2, c3], n, a1, l0, l1, w, px, ps) {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), a = Math.PI + (a1 - Math.PI) * t, l = l0 + (l1 - l0) * t;
      g.save(); g.translate(px - t * 0.12, ps + t * 0.06); g.rotate(a);
      g.fillStyle = ramp(g, [0, 0], [l, 0], [[0, c2], [0.55, c2], [1, c3]]);
      g.beginPath(); g.moveTo(0, -w * 0.25); g.bezierCurveTo(l * 0.3, -w * 0.75, l * 0.8, -w * 0.7, l, w * 0.12); g.bezierCurveTo(l * 0.85, w * 0.5, l * 0.35, w * 0.55, 0, w * 0.25); g.fill();
      g.strokeStyle = c1; g.lineWidth = 0.012; g.stroke();
      g.strokeStyle = c3; g.lineWidth = 0.007; g.beginPath(); g.moveTo(l * 0.1, 0); g.quadraticCurveTo(l * 0.6, -w * 0.15, l * 0.97, w * 0.1); g.stroke();
      g.lineWidth = 0.004; g.globalAlpha = 0.5; g.beginPath();
      for (let k = 3; k < 16; k++) { const x = l * k / 17; g.moveTo(x, -w * 0.05); g.lineTo(x + 0.07, w * 0.33); g.moveTo(x, -w * 0.05); g.lineTo(x + 0.07, -w * 0.45); }
      g.stroke(); g.restore();
    }
  }
  function feather(g, h, C) { wing(g, C, 11, Math.PI * 0.72, 2.9, 1.7, 0.24, 0.95, 0.34); wing(g, C, 9, Math.PI * 0.7, 1.75, 1.0, 0.2, 0.98, 0.36); wing(g, C, 7, Math.PI * 0.66, 0.95, 0.55, 0.17, 1.0, 0.38); }

  // ---- sunset: halftone dots into a warm fade, a striped sun and palms on the door ----
  const FRONDS = [[0.3, -0.12, 0.2, 0.13], [0.33, 0.04, 0.17, 0.17], [0.2, 0.2, 0.06, 0.17], [-0.3, -0.12, -0.2, 0.13], [-0.33, 0.04, -0.17, 0.17], [-0.2, 0.2, -0.06, 0.17], [0.14, -0.2, 0.15, 0.03], [-0.14, -0.2, -0.15, 0.03]];
  function palm(g, x, y, z) {
    g.save(); g.translate(x, y); g.scale(z, z); g.lineWidth = 0.03; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.03, 0.25, -0.02, 0.5); g.stroke();
    for (const [ex, ey, cx, cy] of FRONDS) { g.beginPath(); g.moveTo(-0.02, 0.5); g.quadraticCurveTo(-0.02 + cx, 0.5 + cy, -0.02 + ex, 0.5 + ey); g.quadraticCurveTo(-0.02 + cx * 0.8, 0.5 + cy * 0.35, -0.02, 0.49); g.fill(); }
    g.restore();
  }
  function sunset(g, h, [c1, c2, c3, c4]) {
    const edge = (s) => 0.19 + s * 0.5;
    g.fillStyle = ramp(g, [0.9, 0], [-2.1, 0.5], [[0, c2], [0.5, c3], [1, c4]]);
    g.beginPath(); g.moveTo(-2.4, -0.2); g.lineTo(edge(-0.2) + 0.01, -0.2); g.lineTo(edge(1.6) + 0.01, 1.6); g.lineTo(-2.4, 1.6); g.fill();
    g.fillStyle = c2; g.beginPath();
    for (let i = 0; i < 15; i++) for (let j = 0; j < 36; j++) { const s = j * 0.045 - 0.04, x = edge(s) + i * 0.05 + (j % 2) * 0.025, r = 0.034 * Math.pow(1 - i / 15, 0.8); g.moveTo(x + r, s); g.arc(x, s, r, 0, 7); }
    g.fill();
    const cx = -0.28, cy = 0.33, r = 0.29;
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.fillStyle = ramp(g, [0, cy + r], [0, cy - r], [[0, '#fff3b0'], [0.5, c4], [1, c2]]);
    for (let k = 0; k < 9; k++) g.fillRect(cx - r, cy + r - k * 0.075 - (k < 2 ? 0.08 : 0.075 - k * 0.0062), r * 2, k < 2 ? 0.08 : 0.075 - k * 0.0062);
    g.restore();
    g.strokeStyle = g.fillStyle = c1; palm(g, -0.62, 0.05, 0.95); palm(g, -0.78, 0.05, 0.7); g.fillRect(-2.4, -0.1, 2.75, 0.155);
  }

  // ---- adras: ikat cloth, woven thread by thread, so every edge is frayed ----
  function adras(g, h, [c1, c2, c3, c4]) {
    const W = 0.5, H = 0.62, step = 0.0095;
    for (let k = -2; k * step < 1.5; k++) for (let i = -6; i < 3; i++) {
      const s = k * step, cx = i * W + 0.1, ph = (s / H + (i % 2 ? 0.5 : 0) + 1) % 1, f = Math.max(0, Math.sin(Math.PI * ph)), end = -0.15 + s * 0.75 + (hash(k, 99) - 0.5) * 0.16;
      const jit = (n) => (hash(k, i * 7 + n) - 0.5) * 0.05;
      const thread = (w, c, n) => { const a = cx - w * W / 2 + jit(n), b = Math.min(end, cx + w * W / 2 + jit(n + 1)); if (b > a) { g.fillStyle = c; g.fillRect(a, s, b - a, step * 1.25); } };
      thread(1.06, c2, 9);
      if (f > 0.1) { thread(0.86 * Math.pow(f, 0.6), c4, 1); thread(0.7 * Math.pow(f, 0.8), c3, 3); }
      if (f > 0.45) thread(0.42 * (f - 0.4) / 0.6 + 0.05, c4, 5);
      if (f > 0.68) thread(0.26 * (f - 0.65) / 0.35 + 0.03, c1, 7);
    }
  }

  // ---- race team: your number, your decal text as the team name, places from the game as sponsors ----
  function race(g, h, [c1, c2, c3], c) {
    const near = GLB_CARS[c.model] ? 0.07 : 0; // their wheels stand closer together
    poly(g, [[-2.4, -0.2], [-0.62, -0.2], [0.3, 1.6], [-2.4, 1.6]], c2); poly(g, [[-0.54, -0.2], [-0.47, -0.2], [0.45, 1.6], [0.38, 1.6]], c3); poly(g, [[-0.4, -0.2], [-0.375, -0.2], [0.545, 1.6], [0.52, 1.6]], c2);
    poly(g, [[2.4, -0.2], [2.4, 0.2], [1.8, 0.13], [0.2, 0.07], [0.1, -0.2]], c3);
    poly(g, [[0.8, 1.27], [2.4, 1.27], [2.4, 1.6], [0.8, 1.6]], c2); poly(g, [[0.8, 1.2], [2.4, 1.2], [2.4, 1.235], [0.8, 1.235]], c3);
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0.2, 0.36, 0.2, 0, 7); g.fill(); g.strokeStyle = c3; g.lineWidth = 0.014; g.beginPath(); g.arc(0.2, 0.36, 0.182, 0, 7); g.stroke();
    text(g, h, String(c.raceNum), 0.2, 0.35, 0.27, '#111318', 0.27);
    text(g, h, c.sticker || 'NEON BAY', -0.73 + near * 1.4, 0.19, 0.1, c.stickerColor, 0.44 - near); text(g, h, 'RACING TEAM', -0.76 + near, 0.115, 0.045, c.stickerColor);
    text(g, h, 'MOON GATE', 0.7 - near, 0.3, 0.06, c2); text(g, h, 'PASS CLUB', 0.7 - near, 0.235, 0.06, c2);
    text(g, h, modelName(c.model).split(' ')[0].toUpperCase(), -1.95 + near, 0.43, 0.1, c.stickerColor, 0.34);
  }

  // ---- pass map: height lines of a mountain map (marching squares over one grid of heights) ----
  const TD = 0.028, TX = 165, TS = 54; let heights = null;
  function topo(g, h, [c1, c2, c3], c) {
    if (!heights) { heights = new Float32Array((TX + 1) * (TS + 1)); for (let i = 0; i <= TX; i++) for (let j = 0; j <= TS; j++) { const x = -2.3 + i * TD, s = -0.02 + j * TD; heights[i * (TS + 1) + j] = noise(x * 1.35 + 9, s * 1.9 + 4) * 0.7 + noise(x * 2.9 + 3, s * 3.6 + 1) * 0.3; } }
    g.strokeStyle = ramp(g, [2.2, 0], [-2.2, 0.6], [[0, c2], [1, c3]]); g.lineCap = 'round';
    for (let lv = 1; lv < 19; lv++) {
      g.beginPath();
      for (let i = 0; i < TX; i++) for (let j = 0; j < TS; j++) {
        const o = i * (TS + 1) + j, v = lv / 19, a = heights[o] - v, b = heights[o + TS + 1] - v, d = heights[o + TS + 2] - v, e = heights[o + 1] - v;
        if ((a > 0) === (b > 0) && (b > 0) === (d > 0) && (d > 0) === (e > 0)) continue;
        const x = -2.3 + i * TD, s = -0.02 + j * TD, P = [];
        if (a * b < 0) P.push([x + TD * a / (a - b), s]); if (b * d < 0) P.push([x + TD, s + TD * b / (b - d)]); if (d * e < 0) P.push([x + TD * e / (e - d), s + TD]); if (e * a < 0) P.push([x, s + TD * a / (a - e)]);
        for (let k = 0; k + 1 < P.length; k += 2) { g.moveTo(...P[k]); g.lineTo(...P[k + 1]); }
      }
      g.lineWidth = lv % 4 ? 0.0075 : 0.018; g.stroke();
    }
    if (c.sticker.length < 7) { text(g, h, '1290 M', 0.62, 0.2, 0.1, c2); text(g, h, 'MOUNTAIN PASS', 0.62, 0.125, 0.042, c3); }
  }

  // ---- shards: the rear breaks up into triangles that thin out towards the front ----
  function shard(g, h, [c1, c2, c3, c4]) {
    const d = 0.19, P = (i, j) => [-2.5 + (i + (j % 2) * 0.5 + (hash(i, j) - 0.5) * 0.75) * d, -0.2 + (j + (hash(j, i + 50) - 0.5) * 0.75) * d];
    for (let j = 0; j < 10; j++) for (let i = 0; i < 27; i++) for (const T of j % 2 ? [[P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]] : [[P(i, j), P(i + 1, j), P(i, j + 1)], [P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]]) {
      const x = (T[0][0] + T[1][0] + T[2][0]) / 3, s = (T[0][1] + T[1][1] + T[2][1]) / 3, r = hash(x * 91, s * 57), k = (0.85 + s * 0.5 - x) / 2.7;
      if (r > k * 1.25) continue;
      const z = k > 0.75 ? 1.03 : 0.45 + k * 0.75;
      poly(g, T.map(([a, b]) => [x + (a - x) * z, s + (b - s) * z]), r < 0.16 ? c4 : mixHex(c2, c3, Math.min(1, Math.max(0, k * 0.9 - 0.15 + (r - 0.4) * 0.35))));
    }
  }

  // ---- girih: eight-pointed stars of glazed tilework, full at the rear and fading to fine lines ----
  function girih(g, h, [c1, c2, c3]) {
    const a = 0.36, star = (x, s, r) => { g.beginPath(); for (let i = 0; i < 16; i++) { const t = i * Math.PI / 8, p = i % 2 ? r * 0.765 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * p, s + Math.sin(t) * p); } g.closePath(); };
    g.strokeStyle = c2;
    for (let i = -7; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = i * a + 0.12, s = j * a + 0.03, k = Math.min(1, Math.max(0, (0.75 + s * 0.45 - x) / 2.2)); if (k <= 0.03) continue;
      g.lineWidth = 0.004 + 0.012 * k; star(x, s, a / 2);
      if (k > 0.3) { g.globalAlpha = Math.min(1, (k - 0.3) * 2.2); g.fillStyle = c3; g.fill(); g.globalAlpha = 1; }
      g.stroke(); g.lineWidth *= 0.6; star(x, s, a * 0.33); if (k > 0.3) { g.fillStyle = c1; g.fill(); } g.stroke(); star(x, s, a * 0.14 * k); g.fillStyle = c2; g.fill();
    }
  }

  const ART = { adras, feather, sunset, race, topo, shard, girih };
  // g: a context scaled so that the canvas is 2048 x 1024
  return function sheet(g, c, Q) {
    const art = ART[c.vinyl]; if (!art) return;
    const C = [c.color, c.vinylColor, c.vinylColor2, c.vinylColor3];
    if (Q.whole) {
      for (const h of [0, 1]) for (const end of [0, 1, -1]) {
        const a = Q.x(h, end ? end * 2.3 : -2.3), b = end ? Q.x(h, end * SKIN_X) : Q.x(h, 2.3);
        g.save(); g.beginPath(); g.rect(Math.min(a, b) - 0.5, 0, Math.abs(b - a) + 1, 1024); g.clip(); g.transform(end ? -Q.px : Q.px, 0, 0, -512, Q.x(h, end * 4.6), 1024);
        mirrored = !!end; art(g, h, C, c); mirrored = false; g.restore();
      }
      return;
    }
    for (const h of [0, 1]) for (const top of [false, true]) {
      g.save(); g.beginPath(); g.rect(h * 1024, top ? 0 : TOP_PX, 1024, top ? TOP_PX : 1024 - TOP_PX); g.clip();
      const d = top ? -TOP_PX / TOP_W : -512; g.transform(PXM, 0, 0, d, h * 1024 + 2.3 * PXM, top ? TOP_PX - d * SHOULDER : 1024);
      art(g, h, C, c); g.restore();
    }
  };
})();
