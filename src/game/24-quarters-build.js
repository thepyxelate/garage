/* ---- the four quarters: paving, buildings, landmarks ----
   The grid's blocks are boxes; here the blocks have curved edges. For every quarter a 2 m grid holds the distance to the
   nearest kerb. The paving is cut out along its zero line (with rounded corners), and a building fits where the distance
   is large enough all around it. Buildings are the city's own types plus one of the quarter's own, each made with straight
   axes and then turned to face its street (turned() in 24-world-build.js). */
// a collision box turned to any angle: (c, s) is the direction of its long side
function boxShape(x, z, c, s, hl, hw) { const ex = Math.abs(c) * hl + Math.abs(s) * hw, ez = Math.abs(s) * hl + Math.abs(c) * hw; return { t: 0, o: 1, x, z, c, s, hl, hw, x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez }; }
// the canal's middle line between its two ends, as [x, z, tx, tz, s] every `step` metres
function canalLine(step) { const C = CANAL, a = C.z0 - 100, b = C.len - (560 - C.z1), n = Math.round((b - a) / step), out = []; for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n, p = rPoint(C, s); out.push([p.x, p.z, p.tx, p.tz, s]); } return out; }
const canalEdge = (sg, off) => canalLine(3).map(([x, z, tx, tz]) => [x - tz * off * sg, z + tx * off * sg]);
// the flat ground with a hole for the canal
function landGeo(w, d, zc) {
  const V = ([x, z]) => new THREE.Vector2(x, zc - z), sh = new THREE.Shape([[-w / 2, zc - d / 2], [w / 2, zc - d / 2], [w / 2, zc + d / 2], [-w / 2, zc + d / 2]].map(V));
  sh.holes.push(new THREE.Path([...canalEdge(1, CANAL.half), ...canalEdge(-1, CANAL.half).reverse()].map(V)));
  return new THREE.ShapeGeometry(sh);
}
function quarterWater(group, mat) {
  const L = canalLine(3), pos = [], idx = [], h = CANAL.half + 0.1;
  L.forEach(([x, z, tx, tz], i) => { pos.push(x + tz * h, CANAL.y, z - tx * h, x - tz * h, CANAL.y, z + tx * h); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(L.length * 4), 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); group.add(m);
}

const quarterFx = { screens: [], hands: null, t: 9 };
function buildQuarters(T) {
  const { roads, nodes, group, mm, pools, turned, chunkOf, rect, circ, addShape, solid, palm, tree, globe, bulbs, table, planter, fountain, prism, gable, roofRim, roofUnits, panel, signOn, shopfront, carPark, bx, bp, pt, fr, pick, dim, glowW, mkStyle, SI, NEON, AWN, ROOF_COL, TINTS, POOL, CARCOL, kinds: K, C, W0, Z4, knockable } = T;
  const H = 2, CAP = 16;
  const RED_L = lin('#ff4a2a'), GOLD = lin('#ffb347'), TEAL = lin('#2ee6c8'), PINK = lin('#ff4fa8'), WARM = lin('#ffc27a');
  const boards = new GeoBuf(); // lettering of the gates, from its own small texture (see quarterSigns)
  let Q, F, lots;

  // --- distance to the nearest kerb ---
  const field = (q) => {
    const nx = (q.x1 - q.x0) / H, nz = (q.z1 - q.z0) / H, f = new Float32Array((nx + 1) * (nz + 1)).fill(CAP), one = new Float32Array(f.length), k = q.round;
    const paint = (pts, half, put) => {
      one.fill(CAP); let any = false;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, R = half + CAP; if (!L2) continue;
        const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R - q.x0) / H)), i1 = Math.min(nx, Math.ceil((Math.max(a[0], b[0]) + R - q.x0) / H)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R - q.z0) / H)), j1 = Math.min(nz, Math.ceil((Math.max(a[1], b[1]) + R - q.z0) / H));
        for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) { const x = q.x0 + ii * H - a[0], z = q.z0 + j * H - a[1], t = clamp((x * dx + z * dz) / L2, 0, 1), d = Math.hypot(x - dx * t, z - dz * t) - half, n = j * (nx + 1) + ii; if (d < one[n]) { one[n] = d; any = true; } }
      }
      if (any) for (let n = 0; n < f.length; n++) if (one[n] < CAP) f[n] = put(f[n], one[n]);
    };
    // where two streets are both close the kerb is rounded: a smooth minimum
    for (const r of roads) if (!r.sky) paint(r.pts, r.w / 2, (a, b) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; });
    const wet = q.k === 'kanal' ? new Float32Array(f.length).fill(CAP) : null;
    if (wet) { paint(CANAL.pts, CANAL.half, (a, b) => b); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const n = j * (nx + 1) + i, z = q.z0 + j * H; if (one[n] >= CAP) continue; wet[n] = Math.max(one[n], CANAL.z0 - z, z - CANAL.z1); } }
    const at = (g) => (x, z) => { const u = clamp((x - q.x0) / H, 0, nx - 1e-6), v = clamp((z - q.z0) / H, 0, nz - 1e-6), i = u | 0, j = v | 0, n = j * (nx + 1) + i, a = u - i, b = v - j; return (g[n] * (1 - a) + g[n + 1] * a) * (1 - b) + (g[n + nx + 1] * (1 - a) + g[n + nx + 2] * a) * b; };
    if (wet) { // the road distance was overwritten next to the water: lay the streets again on top
      f.fill(CAP); for (const r of roads) if (!r.sky) paint(r.pts, r.w / 2, (a, b) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; });
      for (let n = 0; n < f.length; n++) f[n] = Math.min(f[n], wet[n]);
    }
    return { q, nx, nz, f, at: at(f), wet: wet && at(wet) };
  };
  // --- paving up to the kerbs ---
  // (yard: the colour of the ground far from any street, behind the houses)
  const pave = (row, kerb, skip, yard) => {
    const { q, nx, nz, f } = F, y = 0.16, uv = (x, z, j) => [x / 9, rowV(row, clamp((z - q.z0) / H - j + j % 5, 0, 5) / 5)];
    for (let j = 0; j < nz; j++) {
      const z0 = q.z0 + j * H, z1 = z0 + H; let run = -1, deep = false;
      const flush = (i) => { if (run < 0) return; const x0 = q.x0 + run * H, x1 = q.x0 + i * H; run = -1; if (deep) { chunkOf((x0 + x1) / 2, z0 + 1).city.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], yard, Z4, W0, [0, 1, 0]); return; } chunkOf((x0 + x1) / 2, z0 + 1).road.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], W0, [uv(x0, z0, j), uv(x1, z0, j), uv(x1, z1, j), uv(x0, z1, j)], W0, [0, 1, 0]); };
      for (let i = 0; i < nx; i++) {
        const n = j * (nx + 1) + i, x0 = q.x0 + i * H, a = f[n], b = f[n + 1], c = f[n + nx + 2], d = f[n + nx + 1], cnt = (a > 0) + (b > 0) + (c > 0) + (d > 0);
        if (skip && skip(x0 + 1, z0 + 1)) { flush(i); continue; }
        if (cnt === 4) { const dp = !!yard && Math.min(a, b, c, d) > CAP - 0.5 && Math.hypot(x0 - SQUARE.x, z0 - SQUARE.z) > SQUARE.R; if (run >= 0 && dp !== deep) flush(i); deep = dp; if (run >= 0 && Math.floor((x0 + 1000) / CH) !== Math.floor((q.x0 + run * H + 1000) / CH)) flush(i); if (run < 0) run = i; continue; }
        flush(i); if (!cnt) continue;
        const v = [a, b, c, d], P = [[x0, z0], [x0 + H, z0], [x0 + H, z1], [x0, z1]], poly = [], cutAt = [];
        for (let k = 0; k < 4; k++) { const a = v[k], b = v[(k + 1) % 4], p = P[k], r = P[(k + 1) % 4]; if (a > 0) poly.push(p); if ((a > 0) !== (b > 0)) { const t = a / (a - b), c = [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]; poly.push(c); cutAt.push(c); } }
        const ch = chunkOf(x0 + 1, z0 + 1), V = (p, h = y) => [p[0], h, p[1]], U = (p) => uv(p[0], p[1], j);
        for (let k = 1; k + 1 < poly.length; k += 2) { const a = poly[0], b = poly[k], c = poly[k + 1], d = poly[k + 2] || c; ch.road.quad(V(a), V(b), V(c), V(d), W0, [U(a), U(b), U(c), U(d)], W0, [0, 1, 0]); }
        const mx = poly.reduce((s, p) => s + p[0], 0) / poly.length, mz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
        for (let k = 0; k + 1 < cutAt.length; k += 2) { const [a, b] = [cutAt[k], cutAt[k + 1]], ex = (a[0] + b[0]) / 2, ez = (a[1] + b[1]) / 2, wet = F.wet && F.wet(ex, ez) < 0.6; ch.city.quad(V(a, wet ? CANAL.y - 0.6 : 0), V(b, wet ? CANAL.y - 0.6 : 0), V(b), V(a), wet ? C.stone : kerb, Z4, W0, [ex - mx, 0, ez - mz]); }
      }
      flush(nx);
    }
  };
  // --- lots ---
  const corners = (l) => l.at || (l.at = [[-l.hl, -l.hw], [l.hl, -l.hw], [l.hl, l.hw], [-l.hl, l.hw]].map(([u, v]) => [l.x + l.c * u - l.s * v, l.z + l.s * u + l.c * v]));
  const hits = (A, B, pad) => { // separating axes of two turned boxes
    const R = A.hl + A.hw + B.hl + B.hw + pad; if (Math.abs(A.x - B.x) > R || Math.abs(A.z - B.z) > R || (A.x - B.x) ** 2 + (A.z - B.z) ** 2 > R * R) return false;
    const a = corners(A), b = corners(B);
    for (const [x, z] of [[A.c, A.s], [-A.s, A.c], [B.c, B.s], [-B.s, B.c]]) { let p0 = 1e9, p1 = -1e9, q0 = 1e9, q1 = -1e9; for (let i = 0; i < 4; i++) { const p = a[i][0] * x + a[i][1] * z, q = b[i][0] * x + b[i][1] * z; if (p < p0) p0 = p; if (p > p1) p1 = p; if (q < q0) q0 = q; if (q > q1) q1 = q; } if (p1 + pad <= q0 || q1 + pad <= p0) return false; }
    return true;
  };
  const fits = (l, min) => {
    const n = Math.ceil(l.hl / 1.6), m = Math.ceil(l.hw / 1.6);
    for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { if (Math.abs(i) !== n && Math.abs(j) !== m) continue; const u = l.hl * i / n, v = l.hw * j / m; if (F.at(l.x + l.c * u - l.s * v, l.z + l.s * u + l.c * v) < min) return false; }
    return !lots.some((o) => hits(l, o, 0.05));
  };
  // is there nothing within r metres of a point?
  const free = (x, z, r) => x > Q.x0 && x < Q.x1 && z > Q.z0 && z < Q.z1 && F.at(x, z) >= r && !lots.some((l) => { const dx = x - l.x, dz = z - l.z; return Math.abs(dx * l.c + dz * l.s) < l.hl + r && Math.abs(dz * l.c - dx * l.s) < l.hw + r; });
  const reserve = (x, z, fx, fz, hl, hw) => lots.push({ x, z, c: -fz, s: fx, hl, hw });
  // build on a rectangle whose front (the side towards -z before turning) looks along (fx, fz)
  const house = (x, z, fx, fz, w, d, make) => turned(x, z, fx, fz, (ch) => { const r = [x - w / 2, z - d / 2, x + w / 2, z + d / 2]; make(ch, r, ['z', r[1], -1, r[0], r[2]], w, d); });
  // a row of houses along one side of a street, each square to the street where it stands
  const row = (r, side, { w: [w0, w1], d: [d0, d1], set = 6, gap = 0.25, make }) => {
    const off = r.w / 2 + set, front = (s) => { const p = rPoint(r, s); return [p.x - p.tz * side * off, p.z + p.tx * side * off, p]; };
    for (let s = 3; s < r.len - 3;) {
      const p0 = front(s); if (!(p0[0] > Q.x0 - 1 && p0[0] < Q.x1 + 1 && p0[1] > Q.z0 - 1 && p0[1] < Q.z1 + 1)) { s += 3; continue; }
      let w = w0 + rnd() * (w1 - w0), done = false; const d = d0 + rnd() * (d1 - d0);
      for (const [kw, kd] of [[1, 1], [1, 0.75], [0.8, 0.8], [0.8, 0.6], [0.65, 0.6]]) {
        const W = w * kw, D = d * kd; if (W < w0 * 0.75 || D < 6) continue;
        const q = front(s + W), k = clamp(Math.hypot(q[0] - p0[0], q[1] - p0[1]) / W, 0.5, 2), ds = W / k, m = front(s + ds / 2); if (s + ds > r.len - 2) continue;
        const nx = -m[2].tz * side, nz = m[2].tx * side, l = { x: m[0] + nx * D / 2, z: m[1] + nz * D / 2, c: nz, s: -nx, hl: W / 2, hw: D / 2 };
        if (!fits(l, set - 1.1)) continue;
        lots.push(l); house(l.x, l.z, -nx, -nz, W - gap, D, make); s += ds; done = true; break;
      }
      if (!done) s += 2;
    }
  };
  // houses standing free in the yards
  const infill = (tries, { w: [w0, w1], d: [d0, d1], room = 4, make }) => {
    for (let k = 0; k < tries; k++) {
      const x = Q.x0 + 22 + rnd() * (Q.x1 - Q.x0 - 44), z = Q.z0 + 22 + rnd() * (Q.z1 - Q.z0 - 44), a = Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.5, w = w0 + rnd() * (w1 - w0), d = d0 + rnd() * (d1 - d0), fx = Math.cos(a), fz = Math.sin(a), l = { x, z, c: -fz, s: fx, hl: w / 2, hw: d / 2 };
      if (F.at(x, z) < CAP - 0.5 || !fits(l, CAP - 2) || lots.some((o) => hits(l, o, room))) continue;
      lots.push(l); house(x, z, fx, fz, w, d, make);
    }
  };
  const streets = (q) => roads.filter((r) => r.q === q.k), borders = (q) => roads.filter((r) => !r.q && !r.sky && r.pts.length === 2 && inQuarter((clamp(r.pts[0][0], q.x0, q.x1) + clamp(r.pts[1][0], q.x0, q.x1)) / 2, (clamp(r.pts[0][1], q.z0, q.z1) + clamp(r.pts[1][1], q.z0, q.z1)) / 2) === q);
  const fill = (q, opt) => { for (const r of streets(q)) for (const sd of [1, -1]) row(r, sd, opt); for (const r of borders(q)) for (const sd of [1, -1]) row(r, sd, { ...opt, set: r.type === 'avenue' ? 5.4 : 4.6 }); };
  const begin = (k, sd) => { seed = sd; Q = QUARTERS.find((q) => q.k === k); F = field(Q); lots = []; };
  // walk along a street: a point every `step` metres, kept clear of the crossings
  const walk = (r, step, clear, fn) => { const marks = r.marks.map((m) => m.s); let k = 0; for (let s = step / 2; s < r.len; s += step) { if (marks.some((m) => Math.min(Math.abs(m - s), r.closed ? r.len - Math.abs(m - s) : 1e9) < clear)) continue; const p = rPoint(r, s); fn(p.x, p.z, p, k++); } };
  const wire = (ch, a, b, col = C.dark) => ch.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1] + 0.05, b[2]], [a[0], a[1] + 0.05, a[2]], col, Z4, W0, null);
  // one line of the gate lettering, readable from the front (-z) and from behind
  const board = (x, z, tx, tz, half, y0, y1, line, o = 0.3) => { const v0 = line / 4 + 0.004, v1 = (line + 1) / 4 - 0.004; for (const s of [1, -1]) { const a = [x + tx * half * s - tz * o * s, z + tz * half * s + tx * o * s], b = [x - tx * half * s - tz * o * s, z - tz * half * s + tx * o * s]; boards.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], W0, [[0, v1], [1, v1], [1, v0], [0, v0]], W0, null); } };
  const pillar = (x, z, r, y0, y1, col, ch) => ch.box(x - r, z - r, x + r, z + r, y0, y1, col, W0, col);

  /* ================= 1. the roundabout ================= */
  begin('circle', 1009); {
    const { x, z, R } = CIRCLE, ch = chunkOf(x + 1, z + 1).city, r0 = R - 8.5;
    mm.push({ k: 'block', x0: Q.x0, z0: Q.z0, x1: Q.x1, z1: Q.z1 });
    pave(12, C.slab, (a, b) => Math.hypot(a - x, b - z) < R);
    // the island: lawn, a ring of light dots at its kerb, palms, a lit pool with the tower standing in it
    prism(ch, x, z, r0, 48, 0, 0.16, C.slab, W0, C.grass, r0); prism(ch, x, z, 19, 32, 0.16, 0.2, C.slab, W0, lin('#3a3a44'), 19);
    for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, c = i % 2 ? TEAL : PINK, px = x + (r0 - 0.7) * Math.cos(a), pz = z + (r0 - 0.7) * Math.sin(a); ch.box(px - 0.1, pz - 0.1, px + 0.1, pz + 0.1, 0.16, 0.42, c, glowW(c), c); }
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; palm(x + 23 * Math.cos(a), z + 23 * Math.sin(a)); }
    const blue = lin('#2aa8ff'); prism(ch, x, z, 13.4, 32, 0.16, 0.8, C.stone, W0, C.stone, 13.4); prism(ch, x, z, 12.8, 32, 0.8, 0.84, C.water, dim(blue, 0.55), C.water, 12.8, dim(blue, 0.4)); circ(x, z, 13.4);
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; prism(ch, x + 11 * Math.cos(a), z + 11 * Math.sin(a), 0.13, 4, 0.84, 3.6 + (i % 2) * 1.8, lin('#bfe6ff'), dim(lin('#9fd8ff'), 0.55), lin('#bfe6ff'), 0.03); }
    // the tower: a dark core on slanted legs, three round screens, a crown of light
    const st = { col: lin('#2a2c3a'), su: 1, sv: 1, uo: 0.1, vo: 0 }, n = 16, disc = (y0, y1, r, c, w = W0) => prism(ch, x, z, r, 32, y0, y1, c, w, c, r);
    prism(ch, x, z, 5, n, 0.8, 66, st.col, glowW(TINTS.cool, 0.5), C.roof, 5, W0, st);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), wx = -s * 0.5, wz = c * 0.5; ch.quad([x + c * 12 - wx, 0.8, z + s * 12 - wz], [x + c * 12 + wx, 0.8, z + s * 12 + wz], [x + c * 8 + wx, 14, z + s * 8 + wz], [x + c * 8 - wx, 14, z + s * 8 - wz], C.white, Z4, dim(TEAL, 0.25), null); }
    for (const [y0, y1, r] of SCREENS) { disc(y0 - 0.7, y0, r + 0.35, C.dark); disc(y1, y1 + 0.7, r + 0.35, C.dark); disc(y0 - 0.45, y0 - 0.2, r + 0.42, PINK, glowW(PINK)); disc(y1 + 0.2, y1 + 0.45, r + 0.42, TEAL, glowW(TEAL)); }
    for (const [y, r] of [[62, 7.6], [64, 8.8], [66, 7.6]]) { for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, b = (i + 1) / 32 * Math.PI * 2; ch.quad([x + r * Math.cos(a), y, z + r * Math.sin(a)], [x + r * Math.cos(b), y, z + r * Math.sin(b)], [x + r * Math.cos(b), y + 0.4, z + r * Math.sin(b)], [x + r * Math.cos(a), y + 0.4, z + r * Math.sin(a)], GOLD, Z4, glowW(GOLD), null); } }
    prism(ch, x, z, 4, 12, 66, 72, st.col, W0, C.roof, 1); prism(ch, x, z, 0.35, 6, 72, 92, C.unit2, W0, C.unit2, 0.12); ch.box(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 92, 92.8, C.red, glowW(C.red), C.red);
    mm.push({ k: 'park', poly: ringPts({ x, z, R: r0 }, 24) }, { k: 'square', poly: ringPts({ x, z, R: 9 }, 16) });
    // around it: tall fronts on the curve, the usual downtown behind
    const tall = (c, r, f, w, d) => { const u = rnd(); if (u < 0.62 || w < 14) K.tower(c, r, [f], 'downtown', 34 + rnd() * 62); else if (u < 0.82) K.hotel(c, r, [f], 'downtown'); else if (d > 12) K.cinema(c, r, [f], 'downtown'); else K.apart(c, r, [f], 'west'); };
    row(streets(Q)[0], -1, { w: [17, 23], d: [15, 19], set: 5, gap: 1.2, make: tall }); row(streets(Q)[0], 1, { w: [17, 23], d: [15, 19], set: 5, gap: 1.2, make: tall });
    fill(Q, { w: [14, 24], d: [13, 18], gap: 1, make: (c, r, f, w, d) => { const u = rnd(); if (u < 0.5) K.tower(c, r, [f], 'downtown', 24 + rnd() * 50); else if (u < 0.65) K.apart(c, r, [f], 'north'); else if (u < 0.8 && w > 14 && d > 13) K.garage(c, r, [f]); else K.shops(c, r, [f], 'west'); } });
  }

  /* ================= 2. the bazaar ================= */
  begin('bozor', 2027); {
    mm.push({ k: 'bozor', x0: Q.x0, z0: Q.z0, x1: Q.x1, z1: Q.z1 }); pave(11, lin('#6a4a3c'));
    const [main, lane, west, east] = streets(Q), hue = [RED_L, GOLD, TEAL, PINK];
    // gates with the bazaar's name at the four ends of its two long streets
    for (const [r, s, sg] of [[main, 17, -1], [main, main.len - 17, 1], [lane, 17, -1], [lane, lane.len - 17, 1]]) {
      const p = rPoint(r, s), fx = p.tx * sg, fz = p.tz * sg, half = r.w / 2 + 1.7;
      for (const e of [-1, 1]) reserve(p.x - p.tz * e * half, p.z + p.tx * e * half, fx, fz, 1.2, 1.2);
      turned(p.x, p.z, fx, fz, (ch) => {
        for (const e of [-1, 1]) { const x = p.x + e * half; pillar(x, p.z, 0.55, 0.16, 8.6, lin('#8a2a1c'), ch); pillar(x, p.z, 0.75, 0.16, 1.1, C.stone, ch); rect(x - 0.7, p.z - 0.7, x + 0.7, p.z + 0.7); for (const y of [2.6, 4.6]) ch.box(x - 0.6, p.z - 0.6, x + 0.6, p.z + 0.6, y, y + 0.14, GOLD, glowW(GOLD), GOLD); prism(ch, x, p.z, 1.1, 4, 8.6, 9.8, GOLD, dim(GOLD, 0.25), GOLD, 0); }
        bp(ch, [p.x - half - 1.4, p.z - 0.25, p.x + half + 1.4, p.z + 0.25], 6.2, 8.4, lin('#5a1812'), W0); // the beam, and a small roof over it
        for (const e of [-1, 1]) ch.quad([p.x - half - 2, 8.4, p.z + e * 1.3], [p.x + half + 2, 8.4, p.z + e * 1.3], [p.x + half + 1.2, 9.4, p.z], [p.x - half - 1.2, 9.4, p.z], lin('#2a6a5a'), Z4, W0, [0, 1, e]);
        for (const y of [6.1, 8.36]) ch.box(p.x - half - 1.4, p.z - 0.3, p.x + half + 1.4, p.z + 0.3, y, y + 0.12, RED_L, glowW(RED_L), RED_L);
      });
      board(p.x, p.z, -fz, fx, 5, 6.35, 8.25, 0);
    }
    // the covered market: a long glass vault, lit from inside
    { const x = -592, z = -316, hx = 13, hz = 23; reserve(x, z, 0, 1, hx + 3, hz + 3);
      const ch = chunkOf(x, z).city, n = 12, bays = 9, y0 = 4.4, V = (k) => { const a = k / n * Math.PI; return [x - hx * Math.cos(a), y0 + 9 * Math.sin(a)]; };
      const st = mkStyle('bozor', 0.5, TINTS.warm); st.col = lin('#a8482e'); bx(ch, [x - hx, z - hz, x + hx, z + hz], 0.16, y0, st);
      for (let b = 0; b < bays; b++) for (let k = 0; k < n; k++) { const p = V(k), q = V(k + 1), a = z - hz + 2 * hz * b / bays + 0.2, e = z - hz + 2 * hz * (b + 1) / bays - 0.2, c = k % 4 === 3 ? GOLD : WARM; ch.quad([p[0], p[1], a], [p[0], p[1], e], [q[0], q[1], e], [q[0], q[1], a], c, Z4, dim(c, 0.2 + 0.13 * ((b * 5 + k * 3) % 3)), [q[0] + p[0] - 2 * x, 6, 0]); }
      for (let b = 0; b <= bays; b++) for (let k = 0; k < n; k++) { const p = V(k), q = V(k + 1), a = z - hz + 2 * hz * b / bays; ch.quad([p[0], p[1] + 0.1, a - 0.22], [p[0], p[1] + 0.1, a + 0.22], [q[0], q[1] + 0.1, a + 0.22], [q[0], q[1] + 0.1, a - 0.22], C.dark, Z4, W0, [q[0] + p[0] - 2 * x, 6, 0]); }
      for (const e of [-1, 1]) { const zz = z + e * (hz + 0.02), f = ['z', z + e * hz, e, x - hx, x + hx]; for (let k = 0; k < n; k++) { const p = V(k), q = V(k + 1), c = k % 2 ? RED_L : GOLD; ch.quad([x, y0, zz], [p[0], p[1], zz], [q[0], q[1], zz], [q[0], q[1], zz], c, Z4, dim(c, 0.28), [0, 0, e]); } panel(ch, f, x - 5, x + 5, 0.3, 3.8, C.shop, dim(C.shop, 0.45)); signOn(f, x, 4.4, 4.5, 6.9, SI('MARKET'), 0.4); }
      for (const e of [-1, 1]) for (let k = 0; k < 6; k++) { const f = ['x', x + e * hx, e, z - hz + 1.2 + k * 7.4, z - hz + 7.4 + k * 7.4]; shopfront(ch, f, k % 2 ? POOL.shop : POOL.eat, 3, 1); }
      solid([x - hx, z - hz, x + hx, z + hz]); }
    const shop = (ch, r, f, w) => {
      const st = mkStyle('bozor', 0.3 + rnd() * 0.35), n = 1 + Math.floor(rnd() * 3), h = 3.7 + n * 3.1, z = r[1], nc = pick(NEON), u = rnd();
      bx(ch, r, 0.16, h, st, C.roof, rnd()); shopfront(ch, f, u < 0.35 ? POOL.eat : u < 0.55 ? POOL.cafe : POOL.shop, 2.9, 0);
      const m = Math.max(4, Math.round(w / 1.15)), c = pick(AWN), dp = 1.5 + rnd() * 0.8; // striped awning
      for (let k = 0; k < m; k++) { const a = r[0] + w * k / m, b = r[0] + w * (k + 1) / m, col = k % 2 ? c : C.white; ch.quad([a, 3.5, z], [b, 3.5, z], [b, 2.85, z - dp], [a, 2.85, z - dp], col, Z4, dim(col, 0.16), [0, 1, -1]); }
      if (rnd() < 0.8) { // an upright neon sign: a dark blade with strokes of light on both faces
        const a = rnd() < 0.5 ? r[0] + 0.6 : r[2] - 0.6, y0 = 4.6, k = Math.min(7, Math.floor((h + 1.5 - y0) / 0.95)); ch.box(a - 0.08, z - 1.5, a + 0.08, z - 0.15, y0 - 0.15, y0 + k * 0.95 + 0.1, C.dark, W0, C.dark);
        for (let g = 0; g < k; g++) for (const [dy, l0, l1, t] of [[0.62, 0.15 + rnd() * 0.3, 1.05, 0.13], [0.36, 0.1, 0.6 + rnd() * 0.5, 0.13], [0.1, 0.2 + rnd() * 0.3, 1.1, 0.13], [0.1, 0.5, 0.63, 0.62]]) for (const e of [-1, 1]) { const y = y0 + g * 0.95 + dy, xx = a + e * 0.1; ch.quad([xx, y, z - 0.25 - l0], [xx, y, z - 0.25 - l1], [xx, y + t, z - 0.25 - l1], [xx, y + t, z - 0.25 - l0], nc, Z4, glowW(nc), [e, 0, 0]); }
      }
      if (n > 1 && w > 5.5 && rnd() < 0.55) signOn(f, (r[0] + r[2]) / 2, w / 2 - 0.9, 6.3, 7.7, SI(pick(rnd() < 0.5 ? POOL.night : POOL.eat)));
      for (let k = 1; k <= n; k++) if (rnd() < 0.5) bp(ch, [r[0] + 0.5, z - 0.75, r[2] - 0.5, z], 0.5 + k * 3.3, 0.62 + k * 3.3, C.unit2, W0); // balconies with washing lines
      const v = rnd(); if (v < 0.35) roofRim(ch, r, h, nc); else if (v < 0.6) { const x = (r[0] + r[2]) / 2, zz = r[1] + 3; prism(ch, x, zz, 1.2, 10, h + 1, h + 3, lin('#6a4a34'), W0, C.wood, 1.2); for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) ch.box(x + a - 0.07, zz + b - 0.07, x + a + 0.07, zz + b + 0.07, h, h + 1, C.dark, W0); } else roofUnits(ch, r, h, 1);
      solid(r);
    };
    fill(Q, { w: [6, 9.5], d: [9, 13], make: (ch, r, f, w, d) => { if (rnd() < 0.1 && w > 8.6 && d > 9) K.eatery(ch, r, [f], 'west', rnd() < 0.5); else shop(ch, r, f, w); } });
    // paper lanterns strung over the streets, their poles between the shops and the kerb
    for (const [r, h] of [[main, 0], [lane, 1], [west, 2], [east, 3]]) walk(r, 12.5, 11, (x, z, p, k) => {
      const e = r.w / 2 + 1.5, y = 6.5, ch = chunkOf(x, z).city, N = 9, at = (t) => [x - p.tz * e * t, y - 0.9 * (1 - t * t), z + p.tx * e * t];
      for (const s of [-1, 1]) { const q = at(s); knockable(q[0], q[2], 0, 0.12, () => ch.box(q[0] - 0.07, q[2] - 0.07, q[0] + 0.07, q[2] + 0.07, 0.16, 6.6, C.pole, W0, C.pole)); }
      for (let i = 0; i < N - 1; i++) wire(ch, at(-1 + 2 * i / (N - 1)), at(-1 + 2 * (i + 1) / (N - 1)));
      for (let i = 1; i < N - 1; i++) { const q = at(-1 + 2 * i / (N - 1)), c = (i + k) % 3 ? hue[h] : GOLD, s = 0.2 + (i % 2) * 0.07; ch.box(q[0] - s, q[2] - s, q[0] + s, q[2] + s, q[1] - 0.68, q[1] - 0.12, c.map((v) => v * 0.3), dim(c, 0.62), c); }
      if (k % 2) pools.push([x, z, 6, 0]);
    });
    infill(260, { w: [13, 20], d: [12, 16], room: 7, make: (ch, r, f, w) => { const u = rnd(); if (u < 0.3 && w > 14) K.garage(ch, r, [f]); else if (u < 0.75) K.apart(ch, r, [f], 'bozor'); else K.cinema(ch, r, [f], 'west'); } });
    // stalls in the yards behind the shops, in rows with paths between them
    let left = 300; for (let z = Q.z0 + 24; z < Q.z1 - 18 && left; z += 6.4) for (let x = Q.x0 + 20; x < Q.x1 - 18 && left; x += 4.6) {
      if (Math.floor((x - Q.x0) / 4.6) % 6 === 5 || !free(x, z, 2.9) || rnd() < 0.5) continue; left--;
      const ch = chunkOf(x, z).city, c = pick(AWN), e = Math.floor(z / 6.4) % 2 ? 1 : -1, g = pick([WARM, WARM, GOLD, C.shop]);
      ch.box(x - 1.5, z + e * 0.7 - 0.4, x + 1.5, z + e * 0.7 + 0.4, 0.16, 1.05, C.wood, W0, pick([lin('#8a3020'), lin('#b8862a'), lin('#4a7a34'), C.wood]));
      for (const [a, b] of [[-1.7, -1.2], [1.7, -1.2], [1.7, 1.2], [-1.7, 1.2]]) ch.box(x + a - 0.05, z + b - 0.05, x + a + 0.05, z + b + 0.05, 0.16, 2.5, C.pole, W0);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const a = x - 1.9 + 0.95 * k, col = k % 2 ? C.white : c; ch.quad([a, 2.45, z + s * 1.5], [a + 0.95, 2.45, z + s * 1.5], [a + 0.95, 3.15, z], [a, 3.15, z], col, Z4, dim(col, 0.2), [0, 1, s]); }
      ch.box(x - 0.9, z - 0.09, x + 0.9, z + 0.09, 2.36, 2.44, g, glowW(g), g); rect(x - 1.6, z - 1.2, x + 1.6, z + 1.2); if (left % 5 === 0) pools.push([x, z, 2.4, 0]);
    }
    for (let k = 0; k < 160; k++) { const x = Q.x0 + 12 + rnd() * 236, z = Q.z0 + 12 + rnd() * 376; if (free(x, z, 5)) { tree(x, z); reserve(x, z, 0, 1, 3, 3); } }
  }

  /* ================= 3. the old town ================= */
  begin('old', 3037); {
    mm.push({ k: 'old', x0: Q.x0, z0: Q.z0, x1: Q.x1, z1: Q.z1 }, { k: 'square', poly: ringPts({ ...SQUARE, R: SQUARE.R - 6 }, 24) }); pave(12, lin('#5a544a'), null, lin('#33452c'));
    const S = SQUARE, brick = lin('#9a5a3a'), pale = lin('#d8c8a4'), tile = ['#9a3e26', '#8a3420', '#a84a2c', '#7a3020'].map(lin), slate = lin('#2a3a44');
    lots.push({ x: S.x, z: S.z, c: 1, s: 0, hl: 45, hw: 45 });
    // the clock tower
    { const { x, z } = S, ch = chunkOf(x, z).city, w = 4.6, B = (r, y0, y1, c, win = W0, top = c) => ch.box(x - r, z - r, x + r, z + r, y0, y1, c, win, top);
      B(w + 2.4, 0.16, 0.5, C.stone); B(w + 1.6, 0.5, 0.85, C.stone); B(w + 0.5, 0.85, 4, C.stone); B(w, 4, 27, brick);
      for (const y of [11, 19, 26.4]) B(w + 0.35, y, y + 0.6, pale); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ch.box(x + a * w - 0.55, z + b * w - 0.55, x + a * w + 0.55, z + b * w + 0.55, 4, 34, pale, W0, pale);
      B(w - 0.2, 27, 34, brick); B(w + 0.8, 34, 34.9, pale);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ch.box(x + a * 3.6 - 0.5, z + b * 3.6 - 0.5, x + a * 3.6 + 0.5, z + b * 3.6 + 0.5, 34.9, 40, pale, W0, pale);
      B(2.4, 34.9, 39.6, WARM, dim(WARM, 0.5)); B(w + 0.4, 40, 40.8, pale); prism(ch, x, z, 6.2, 4, 40.8, 47, slate, W0, slate, 2.2); prism(ch, x, z, 2.2, 8, 47, 60, slate, W0, slate, 0.1); ch.box(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 60, 61.2, GOLD, glowW(GOLD), GOLD);
      for (const f of [['z', z - w + 0.2, -1], ['z', z + w - 0.2, 1], ['x', x - w + 0.2, -1], ['x', x + w - 0.2, 1]]) {
        const m = f[0] === 'z' ? x : z, P = (a, r, o) => { const q = pt([f[0], f[1], f[2]], m + r * Math.cos(a), o); return [q[0], 30.6 + r * Math.sin(a), q[1]]; }, nrm = f[0] === 'z' ? [0, 0, f[2]] : [f[2], 0, 0];
        for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, b = (k + 1) / 24 * Math.PI * 2; ch.quad(P(0, 0, 0.12), P(a, 2.7, 0.12), P(b, 2.7, 0.12), P(b, 2.7, 0.12), lin('#ffe9c0'), Z4, dim(lin('#ffe2b0'), 0.62), nrm); ch.quad(P(a, 2.7, 0.16), P(b, 2.7, 0.16), P(b, 3.05, 0.16), P(a, 3.05, 0.16), GOLD, Z4, dim(GOLD, 0.35), nrm); }
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, d = 0.035 * (k % 3 ? 1 : 2); ch.quad(P(a - d, 2.05, 0.15), P(a + d, 2.05, 0.15), P(a + d, 2.5, 0.15), P(a - d, 2.5, 0.15), C.dark, Z4, W0, nrm); }
        const g = [f[0], f[1], f[2], m - 1.2, m + 1.2]; for (const y of [6, 13.4, 21]) { panel(ch, g, m - 0.7, m + 0.7, y, y + 3.2, WARM, dim(WARM, 0.4), f[0] === 'z' ? 0.3 : 0.3); }
      }
      rect(x - w - 1.6, z - w - 1.6, x + w + 1.6, z + w + 1.6); mm.push({ k: 'bld', x0: x - 6, z0: z - 6, x1: x + 6, z1: z + 6 });
      // hands that show the real time (see quarterFrame)
      const hg = new THREE.BoxGeometry(0.22, 1, 0.06); hg.translate(0, 0.42, 0); quarterFx.hands = new THREE.InstancedMesh(hg, new THREE.MeshBasicMaterial({ color: '#15100c' }), 8); quarterFx.hands.frustumCulled = false; quarterFx.at = [x, 30.6, z, w - 0.2 + 0.2]; group.add(quarterFx.hands);
      for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; fountain(ch, x + 21 * Math.cos(a), z + 21 * Math.sin(a), 3); }
      for (let k = 0; k < 16; k++) { const a = (k + 0.5) / 16 * Math.PI * 2, px = x + 33 * Math.cos(a), pz = z + 33 * Math.sin(a); if (k % 2) globe(ch, px, pz, 3.6); else tree(px, pz); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.2, c = pick(AWN); for (const [d, b] of [[14.5, -0.12], [17.5, 0.1], [14.5, 0.16]]) table(ch, x + d * Math.cos(a + b), z + d * Math.sin(a + b), c); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, b = a + Math.PI / 4, r = 30; bulbs(ch, x + r * Math.cos(a), z + r * Math.sin(a), x + 5 * Math.cos(a), z + 5 * Math.sin(a), 7.2); void b; } for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; ch.box(x + 30 * Math.cos(a) - 0.08, z + 30 * Math.sin(a) - 0.08, x + 30 * Math.cos(a) + 0.08, z + 30 * Math.sin(a) + 0.08, 0.16, 7.3, C.pole, W0); circ(x + 30 * Math.cos(a), z + 30 * Math.sin(a), 0.2); } }
    // stone gates over the streets that lead in from the avenues and from the south
    const all = streets(Q);
    for (const [r, s] of [[all[1], 20], [all[2], 20], [all[3], 19], [all[4], 19]]) {
      const p = rPoint(r, s), fx = -p.tx, fz = -p.tz, half = r.w / 2 + 2.6;
      reserve(p.x, p.z, fx, fz, half + 2.4, 2.4);
      turned(p.x, p.z, fx, fz, (ch) => {
        const { x, z } = p;
        for (const e of [-1, 1]) { const a = x + e * half; ch.box(a - 1.9, z - 1.9, a + 1.9, z + 1.9, 0.16, 11, C.stone, W0, C.stone); ch.box(a - 2.2, z - 2.2, a + 2.2, z + 2.2, 11, 11.6, pale, W0, pale); prism(ch, a, z, 3.1, 4, 11.6, 16, tile[0], W0, tile[0], 0.1); rect(a - 1.9, z - 1.9, a + 1.9, z + 1.9); for (const g of [-1, 1]) { ch.box(a - 0.35, z + g * 1.95 - 0.06, a + 0.35, z + g * 1.95 + 0.06, 6.6, 8.6, WARM, dim(WARM, 0.55), WARM); ch.box(a - 0.2, z + g * 2.2 - 0.2, a + 0.2, z + g * 2.2 + 0.2, 3.2, 3.9, C.lamp, glowW(C.lamp), C.lamp); } }
        const w = half - 1.9, n = 10, A = (k) => { const a = k / n * Math.PI; return [x - w * Math.cos(a), 5.2 + 2.6 * Math.sin(a)]; }; // the arch
        for (let k = 0; k < n; k++) { const a = A(k), b = A(k + 1); for (const e of [-1, 1]) ch.quad([a[0], a[1], z + e], [b[0], b[1], z + e], [b[0], 9.4, z + e], [a[0], 9.4, z + e], C.stone, Z4, W0, [0, 0, e]); ch.quad([a[0], a[1], z - 1], [b[0], b[1], z - 1], [b[0], b[1], z + 1], [a[0], a[1], z + 1], C.stone, Z4, dim(WARM, 0.06), [0, -1, 0]); }
        ch.box(x - w, z - 1.15, x + w, z + 1.15, 9.4, 9.8, pale, W0, pale); for (let k = 0; k < 7; k++) { const a = x - w + 0.5 + k * (2 * w - 1) / 6; ch.box(a - 0.5, z - 1, a + 0.5, z + 1, 9.8, 10.6, C.stone, W0, C.stone); }
        pools.push([x, z, 5, 0]);
      });
      board(p.x, p.z, -fz, fx, 3.6, 7.95, 9.3, 1, 1.06); // sits on both faces of the arch
    }
    // narrow timbered houses, gable to the street
    const cottage = (ch, r, f, w, d) => {
      const n = Math.max(2, Math.round(w / 2.3)), fl = 2 + (rnd() < 0.55 ? 1 : 0), fh = 3, h = 0.4 + fl * fh, st = { ...mkStyle('old', 0.35 + rnd() * 0.35, pick([TINTS.warm, TINTS.warm, TINTS.soft])), uo: Math.floor(rnd() * 16) / 16, vo: Math.floor(rnd() * 16) / 16 - 0.24 / 56 * 3.5 / fh, su: 3 * n / w, sv: 3.5 / fh }, col = pick(tile), rh = Math.min(5.2, w * (0.5 + rnd() * 0.15)), z = r[1], beams = rnd() < 0.55, bc = pick([C.wood, C.wood, lin('#4a3424')]);
      bx(ch, r, 0.16, h, st, C.roof); gable(ch, r, h, rh, col, false, st.col, W0);
      const xm = (r[0] + r[2]) / 2; ch.box(xm - 0.45, z - 0.05, xm + 0.45, z + 0.3, h + rh * 0.28, h + rh * 0.28 + 1.1, WARM, dim(WARM, 0.45), WARM); // attic window
      if (beams) { for (let k = 0; k <= n; k++) { const a = r[0] + w * k / n; panel(ch, f, Math.max(r[0], a - 0.1), Math.min(r[2], a + 0.1), 3.3, h, bc, W0, 0.05); } for (let k = 1; k <= fl; k++) panel(ch, f, r[0], r[2], 0.3 + k * fh, 0.52 + k * fh, bc, W0, 0.055); for (const e of [-1, 1]) { const a = e < 0 ? r[0] : r[2]; ch.quad([a, h, z - 0.05], [a - e * 0.3, h, z - 0.05], [xm, h + rh, z - 0.05], [xm, h + rh - 0.3, z - 0.05], bc, Z4, W0, [0, 0, -1]); } }
      if (rnd() < 0.5) shopfront(ch, f, rnd() < 0.6 ? POOL.cafe : ['BOOKS', 'FLOWERS', 'BAKERY', 'BARBER', 'GALLERY'], 2.7, 0.5); else { const a = r[0] + w * (rnd() < 0.5 ? 0.25 : 0.75); panel(ch, f, a - 0.55, a + 0.55, 0.2, 2.4, C.wood, W0, 0.08); ch.box(a + 0.75, z - 0.35, a + 1, z - 0.08, 2, 2.45, C.lamp, glowW(C.lamp), C.lamp); }
      for (let k = 1; k < fl; k++) for (let i = 0; i < n; i++) if (rnd() < 0.4) { const a = r[0] + w * (i + 0.5) / n; ch.box(a - 0.6, z - 0.32, a + 0.6, z - 0.02, 0.75 + k * fh, 1 + k * fh, C.wood, W0, pick([lin('#c83a5a'), lin('#d8a030'), lin('#4a8a3a')])); } // flower boxes
      const cx = r[0] + w * (rnd() < 0.5 ? 0.22 : 0.78), cz = r[1] + d * (0.4 + rnd() * 0.4); ch.box(cx - 0.4, cz - 0.4, cx + 0.4, cz + 0.4, h, h + rh + 0.6, brick, W0, C.dark); solid(r);
    };
    fill(Q, { w: [5.6, 8.6], d: [9, 13], set: 5.4, make: cottage });
    infill(700, { w: [6.5, 9], d: [9, 13], make: cottage });
    for (let k = 0; k < 420; k++) { const x = Q.x0 + 12 + rnd() * 376, z = Q.z0 + 12 + rnd() * 256; if (free(x, z, 4)) { tree(x, z); reserve(x, z, 0, 1, 2, 2); } }
  }

  /* ================= 4. the canal ================= */
  begin('kanal', 4051); {
    mm.push({ k: 'block', x0: Q.x0, z0: Q.z0, x1: Q.x1, z1: Q.z1 }, { k: 'canal', poly: [...canalEdge(1, CANAL.half), ...canalEdge(-1, CANAL.half).reverse()] }); pave(12, C.stone, null, lin('#33452c'));
    const L = canalLine(4), dry = (s, pad) => CANAL.cross.some((b) => Math.abs(b.s - s) < b.half + pad), cream = lin('#d8cdb0');
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1], b = L[i], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), tx = dx / l, tz = dz / l, s = (a[4] + b[4]) / 2, ch = chunkOf(x, z).city;
      for (const e of [-1, 1]) { const o = CANAL.half - 0.03, P = (q, y) => [q[0] - q[3] * o * e, y, q[1] + q[2] * o * e]; ch.quad(P(a, -0.42), P(b, -0.42), P(b, -0.3), P(a, -0.3), WARM, Z4, glowW(WARM), [tz * e, 0, -tx * e]); } // a line of light under the quay
    }
    // the quay walls, in pieces that end exactly at the bridges, and a solid box over the water so that nobody drives in
    const cuts = CANAL.cross.map((b) => [b.s - b.half - 0.6, b.s + b.half + 0.6]).sort((a, b) => a[0] - b[0]), S0 = L[0][4], S1 = L[L.length - 1][4], runs = [S0, ...cuts.flat(), S1], bits = [];
    for (let k = 0; k < runs.length; k += 2) { const n = Math.ceil((runs[k + 1] - runs[k]) / 4); for (let i = 0; i < n; i++) bits.push([runs[k] + (runs[k + 1] - runs[k]) * i / n, runs[k] + (runs[k + 1] - runs[k]) * (i + 1) / n]); }
    const water = (s0, s1, hw) => { const n = Math.max(1, Math.ceil((s1 - s0) / 4)); for (let i = 0; i < n; i++) { const a = rPoint(CANAL, s0 + (s1 - s0) * i / n), b = rPoint(CANAL, s0 + (s1 - s0) * (i + 1) / n), l = Math.hypot(b.x - a.x, b.z - a.z); addShape(boxShape((a.x + b.x) / 2, (a.z + b.z) / 2, (b.x - a.x) / l, (b.z - a.z) / l, l / 2 + 0.05, hw)); } };
    const HW = CANAL.half + 0.45, cap = (s, e) => { water(Math.min(s, s + 2 * e), Math.max(s, s + 2 * e), HW - 2); const p = rPoint(CANAL, s + 2 * e); for (const g of [-1, 1]) circ(p.x - p.tz * (HW - 2) * g, p.z + p.tx * (HW - 2) * g, 2); }; // rounded corners next to the bridges
    for (let k = 0; k < runs.length; k += 2) { const a = k ? 2 : 0, b = k + 2 < runs.length ? 2 : 0; water(runs[k] + a, runs[k + 1] - b, HW); if (a) cap(runs[k], 1); if (b) cap(runs[k + 1], -1); }
    bits.forEach(([s0, s1], i) => {
      const a = rPoint(CANAL, s0), b = rPoint(CANAL, s1), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), tx = dx / l, tz = dz / l, ch = chunkOf(x, z).city;
      for (const e of [-1, 1]) {
        const o = CANAL.half + 0.2, ang = Math.atan2(tz, tx), px = x - tz * o * e, pz = z + tx * o * e, k = l / 2 * (1 + 0.012 * 4) + 0.06;
        ch.obox(px, pz, ang, k, 0.15, 0.1, 0.86, C.stone, W0); ch.obox(px, pz, ang, k, 0.22, 0.86, 0.98, cream, W0);
        if (i % 3 === 1) { ch.obox(px, pz, ang, 0.24, 0.24, 0.1, 1.25, cream, W0); ch.box(px - 0.17, pz - 0.17, px + 0.17, pz + 0.17, 1.25, 1.6, C.lamp, glowW(C.lamp), C.lamp); }
      }
    });
    // a lantern post at each corner of each bridge
    for (const { r } of CANAL.cross) for (const e of [-1, 1]) for (const g of [-1, 1]) { const p = rPoint(r, r.hump + e * (CANAL.half + 0.2)), o = r.w / 2 - 0.05, x = p.x - p.tz * o * g, z = p.z + p.tx * o * g, ch = chunkOf(x, z).city, y = humpH(CANAL.half + 0.2), a = Math.atan2(p.tz, p.tx); ch.obox(x, z, a, 0.42, 0.42, -0.4, y + 1.35, C.stone, W0); ch.obox(x, z, a, 0.5, 0.5, y + 1.35, y + 1.5, cream, W0); ch.box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, y + 1.5, y + 3.1, C.pole, W0); ch.box(x - 0.24, z - 0.24, x + 0.24, z + 0.24, y + 3.1, y + 3.65, C.lamp, glowW(C.lamp), C.lamp); pools.push([x, z, 3, 0]); }
    // the two ends, where the water runs under the street in a dark arch
    for (const [q, e] of [[L[0], -1], [L[L.length - 1], 1]]) { const ch = chunkOf(q[0], q[1]).city, h = CANAL.half, z = q[1]; ch.quad([q[0] - h, -1.8, z], [q[0] + h, -1.8, z], [q[0] + h, 0.16, z], [q[0] - h, 0.16, z], C.stone, Z4, W0, [0, 0, -e]); ch.quad([q[0] - 5, -1.8, z - e * 0.05], [q[0] + 5, -1.8, z - e * 0.05], [q[0] + 4, -0.25, z - e * 0.05], [q[0] - 4, -0.25, z - e * 0.05], C.dark, Z4, W0, [0, 0, -e]); ch.box(q[0] - h - 0.4, z + e * 0.2 - 0.18, q[0] + h + 0.4, z + e * 0.2 + 0.18, 0.1, 0.98, C.stone, W0, cream); }
    // long boats along the quays and one on its way
    L.forEach(([x, z, tx, tz, s], i) => {
      if (i % 5 !== 2 || dry(s, 9) || i < 3 || i > L.length - 4 || rnd() < 0.2) return;
      const e = rnd() < 0.5 ? 1 : -1, o = rnd() < 0.15 ? 0 : CANAL.half - 2, c = pick(CARCOL), l = 3.6 + rnd() * 1.6, y = CANAL.y;
      turned(x - tz * o * e, z + tx * o * e, tz * e, -tx * e, (ch) => {
        const X = x - tz * o * e, Z = z + tx * o * e; bp(ch, [X - l, Z - 1.15, X + l, Z + 1.15], y - 0.1, y + 0.6, c, W0, C.wood);
        for (const g of [-1, 1]) ch.quad([X + g * l, y - 0.1, Z - 1.15], [X + g * l, y + 0.6, Z - 1.15], [X + g * (l + 1.5), y + 0.75, Z], [X + g * l, y + 0.6, Z + 1.15], c, Z4, W0, null);
        bp(ch, [X - l * 0.7, Z - 0.85, X + l * 0.45, Z + 0.85], y + 0.6, y + 1.55, C.white, W0, c); for (const g of [-1, 1]) panel(ch, ['z', Z + g * 0.85, g, 0, 0], X - l * 0.62, X + l * 0.38, y + 0.85, y + 1.3, WARM, dim(WARM, 0.55), 0.03);
        bulbs(ch, X - l, Z, X + l, Z, y + 2.5, i % 2 ? GOLD : C.lamp);
      });
    });
    // tall painted houses with stepped gables
    const canalHouse = (ch, r, f, w, d) => {
      const n = Math.max(2, Math.round(w / 2.4)), fl = 3 + Math.floor(rnd() * 2.2), fh = 3.2, h = 0.5 + fl * fh, z = r[1], st = { ...mkStyle('kanal', 0.35 + rnd() * 0.4, pick([TINTS.warm, TINTS.soft])), uo: Math.floor(rnd() * 16) / 16, vo: Math.floor(rnd() * 16) / 16 - 0.34 / 56 * 3.5 / fh, su: 3 * n / w, sv: 3.5 / fh }, u = rnd(), xm = (r[0] + r[2]) / 2;
      bx(ch, r, 0.16, h, st, C.roof); panel(ch, f, r[0], r[2], 3.3, 3.55, cream, W0, 0.07); panel(ch, f, r[0], r[2], h - 0.3, h, cream, W0, 0.09);
      if (u < 0.6) { // stepped or pointed gable in front of a roof running back from the street
        const rh = Math.min(4.6, w * 0.55), step = u < 0.38; gable(ch, r, h, rh, pick(ROOF_COL), false, st.col, W0);
        if (step) for (let k = 0; k < 4; k++) { const a = w / 2 * (1 - k / 4) + 0.1, y = h + rh * k / 4; ch.box(xm - a, z - 0.12, xm + a, z + 0.35, y, y + rh / 4 + 0.25, st.col, W0, cream); } else { ch.box(xm - w * 0.3, z - 0.12, xm + w * 0.3, z + 0.35, h, h + rh * 0.62, st.col, W0, cream); ch.box(xm - w * 0.16, z - 0.12, xm + w * 0.16, z + 0.35, h + rh * 0.62, h + rh + 0.4, st.col, W0, cream); }
        ch.box(xm - 0.4, z - 0.2, xm + 0.4, z, h + rh * 0.2, h + rh * 0.2 + 1.2, WARM, dim(WARM, 0.45), WARM); ch.box(xm - 0.06, z - 1.1, xm + 0.06, z, h + rh * 0.75, h + rh * 0.75 + 0.14, C.wood, W0);
      } else { ch.box(r[0] - 0.15, z - 0.35, r[2] + 0.15, z + 0.4, h, h + 0.7, cream, W0, cream); if (u < 0.8) roofUnits(ch, r, h, 1); else { bulbs(ch, r[0] + 0.5, z + 0.8, r[2] - 0.5, z + 0.8, h + 2.6); for (const a of [r[0] + 0.5, r[2] - 0.5]) ch.box(a - 0.05, z + 0.75, a + 0.05, z + 0.85, h, h + 2.7, C.pole, W0); } }
      if (rnd() < 0.55) shopfront(ch, f, rnd() < 0.6 ? POOL.cafe : POOL.eat, 2.8, 0.8); else { panel(ch, f, xm - 0.6, xm + 0.6, 0.2, 2.6, pick(CARCOL), W0, 0.08); for (const e of [-1, 1]) ch.box(xm + e * 1 - 0.14, z - 0.35, xm + e * 1 + 0.14, z - 0.07, 2, 2.5, C.lamp, glowW(C.lamp), C.lamp); }
      if (rnd() < 0.4) { const k = 1 + Math.floor(rnd() * (fl - 1)), y = 0.4 + k * fh; bp(ch, [r[0] + w * 0.2, z - 0.95, r[2] - w * 0.2, z], y, y + 0.14, cream); bp(ch, [r[0] + w * 0.2, z - 0.95, r[2] - w * 0.2, z - 0.88], y + 0.14, y + 0.95, C.dark, W0, C.dark, false); }
      solid(r);
    };
    fill(Q, { w: [6.2, 9.8], d: [10, 14], make: (ch, r, f, w, d) => { const u = rnd(); if (u < 0.09 && w > 8.6) K.eatery(ch, r, [f], 'shore', true); else canalHouse(ch, r, f, w, d); } });
    infill(700, { w: [9, 17], d: [10, 13], room: 6, make: (ch, r, f, w, d) => { if (w < 11) canalHouse(ch, r, f, w, d); else K.apart(ch, r, [f], 'kanal'); } });
    for (let k = 0; k < 520; k++) { const x = Q.x0 + 14 + rnd() * 372, z = Q.z0 + 14 + rnd() * 432; if (free(x, z, 4.5)) { tree(x, z); reserve(x, z, 0, 1, 2.6, 2.6); } }
  }
  const bm = boards.mesh(new THREE.MeshBasicMaterial({ map: quarterSigns(), color: new THREE.Color(1.5, 1.5, 1.5) }), false); group.add(bm);
  screenTower(group);
}
// names on the gates
function quarterSigns() {
  const c = mkCanvas(1024, 512), g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  [['NEON BOZOR', '#3a0c08', '#ffcf6a', '#ff3a1a'], ['ESKI SHAHAR', '#3a352c', '#ffe6b8', '#c88a3a']].forEach(([t, bg, ink, glow], i) => {
    g.fillStyle = bg; g.fillRect(0, i * 128, 1024, 128); g.font = '800 92px "Rajdhani", "Inter", sans-serif'; g.shadowColor = glow; g.shadowBlur = 22; g.fillStyle = ink; g.fillText(t.split('').join('\u200a'), 512, i * 128 + 68); g.fillText(t.split('').join('\u200a'), 512, i * 128 + 68); g.shadowBlur = 0;
    for (const x of [70, 954]) { g.fillStyle = glow; g.beginPath(); g.moveTo(x, i * 128 + 38); g.lineTo(x + 26, i * 128 + 64); g.lineTo(x, i * 128 + 90); g.lineTo(x - 26, i * 128 + 64); g.fill(); }
  });
  const t = canvasTex(c); t.flipY = false; return t;
}
// the roundabout's three round screens: bottom, top, radius
const SCREENS = [[15, 24, 8.4], [28, 41, 9.6], [45, 53, 8]];
function screenTower(group) {
  const W = 2048, h = 256, c = mkCanvas(W, h * 3), g = c.getContext('2d'); g.textBaseline = 'middle'; g.textAlign = 'left';
  const back = (i, a, b, d) => { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, a); gr.addColorStop(0.5, b); gr.addColorStop(1, a); g.fillStyle = gr; g.fillRect(0, i * h, W, h); if (d) d(); };
  back(0, '#14062e', '#3a0a4a', () => { for (let x = 0; x < W; x += 32) { const v = 0.5 + 0.28 * Math.sin(x * 0.0184 * 2) + 0.2 * Math.sin(x * Math.PI * 14 / W), n = Math.round(v * 9); for (let k = 0; k < n; k++) { g.fillStyle = `hsl(${175 + k * 17},95%,60%)`; g.fillRect(x + 4, h - 22 - k * 24, 24, 17); } } }); // an equaliser
  back(1, '#04142c', '#0a3a5a'); back(2, '#2a0618', '#5a1030');
  // a line of words, each in its share of the band, with a dot between them
  const text = (i, size, words) => { let x = 0; for (const [t, part, col, glow] of words) { const w = W * part; let s = size; do g.font = `800 ${s}px "Rajdhani", "Inter", sans-serif`; while (g.measureText(t).width > w - 150 && (s -= 4) > 40); g.shadowColor = glow; g.shadowBlur = 24; g.fillStyle = col; g.fillText(t, x + (w - g.measureText(t).width) / 2, i * h + h / 2 + 6); g.beginPath(); g.arc(x, i * h + h / 2, 13, 0, 7); g.arc(x + w, i * h + h / 2, 13, 0, 7); g.fillStyle = '#ff4fa8'; g.fill(); g.shadowBlur = 0; x += w; } };
  text(1, 190, [['NEON BAY', 0.5, '#eafcff', '#2ee6ff'], ['NEON BAY', 0.5, '#eafcff', '#2ee6ff']]); text(2, 150, [['RAVEN RS', 0.36, '#fff2e0', '#ff7a3a'], ['DRIVE AFTER DARK', 0.64, '#ffd9ec', '#ff3da8']]);
  g.fillStyle = 'rgba(0,0,0,0.34)'; for (let y = 0; y < h * 3; y += 6) g.fillRect(0, y, W, 2); for (let x = 0; x < W; x += 6) g.fillRect(x, 0, 2, h * 3); // the grid between the diodes
  const tex = canvasTex(c);
  SCREENS.forEach(([y0, y1, r], i) => {
    const t = i ? tex.clone() : tex, row = [0, 1, 2][i]; t.wrapS = THREE.RepeatWrapping; t.repeat.set(1, 1 / 3 - 0.004); t.offset.set(0, (2 - row) / 3 + 0.002); t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.35, 1.35, 1.35), side: THREE.DoubleSide })); m.position.set(CIRCLE.x, (y0 + y1) / 2, CIRCLE.z); group.add(m); quarterFx.screens.push([t, [0.03, -0.016, 0.024][i]]);
  });
}
const _qm = new THREE.Matrix4(), _qr = new THREE.Matrix4(), _qs = new THREE.Matrix4();
function quarterFrame(dt) {
  for (const [t, v] of quarterFx.screens) t.offset.x = (t.offset.x + v * dt) % 1;
  const m = quarterFx.hands; quarterFx.t += dt; if (!m || quarterFx.t < 5) return; quarterFx.t = 0;
  const d = new Date(), mi = d.getMinutes() + d.getSeconds() / 60, ho = d.getHours() % 12 + mi / 60, [x, y, z, w] = quarterFx.at;
  for (let f = 0; f < 4; f++) for (const [k, a, l, o] of [[0, ho / 12, 1.4, 0.2], [1, mi / 60, 2.2, 0.26]]) {
    // each face of the tower: turn the hand clockwise, move it onto the wall, turn it to its side
    _qs.makeScale(k ? 0.8 : 1.2, l, 1); _qr.makeRotationZ(-a * Math.PI * 2); _qm.makeRotationY(f * Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, 0, w + o)).multiply(_qr).multiply(_qs); _qm.elements[12] += x; _qm.elements[13] += y; _qm.elements[14] += z; m.setMatrixAt(f * 2 + k, _qm);
  }
  m.instanceMatrix.needsUpdate = true;
}
