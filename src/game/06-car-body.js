/* ================= car bodies =================
   One builder for the four cars of our own; their shapes are in 06-car-shapes.js. A body is one continuous skin: a band that
   runs round the whole car (nose, flank, tail) from the sill up to the shoulder crease, and a top (hood, shoulders, deck) that
   starts at that crease, so light breaks along a real line. Arches, flares and air intakes are cut into the skin itself; kits
   change the skin's own numbers, and splitters, skirts and lips are swept along its lower edge.
   Heights are measured from the car's floor (r); the whole body is lifted by the ride height at the end. */
const BK = (() => {
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t, hill = (x, w) => Math.exp(-(x * x) / (w * w));
  // a smooth curve through points that never overshoots them (monotone cubic)
  const curve = (P) => {
    const n = P.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return (x) => {
      if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1];
      let i = 0; while (x > P[i + 1][0]) i++;
      const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, a = t * t * t, b = t * t;
      return (2 * a - 3 * b + 1) * P[i][1] + (a - 2 * b + t) * h * m[i] + (3 * b - 2 * a) * P[i + 1][1] + (a - b) * h * m[i + 1];
    };
  };
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  return { ss, mix, hill, curve, range };
})();
// S: the shape (see SHAPES). The numbers here are shared unless a shape gives its own.
const BODY_DEFAULTS = {
  clr: { stock: 0.15, sport: 0.115, stance: 0.08 }, us: 1, vs: 1, // ride height; scale of the vinyl along the car and up the flank
  bow: [0.27, 1.79, 0.16, 1.75], crown: 5, hump: [0.034, 0.045], dome: [0.014, 0.7, 0.95, 1.75, 2.1], // how far nose and tail are rounded in plan, the hood's curve, the fenders over the wheels, the power dome
  FLARE: { stock: [0.028, 0.028, 0.24], wide: [0.075, 0.105, 0.2], over: [0.04, 0.05, 0.22] },
  deck: -1.78, hood: [1.02, 2.02], covers: null, hole: [-1.42, 0.7], // where the trunk lid starts, the hood, other panels that count as hood, the opening under the cabin
  cab: { f: 0.93, r: -1.8, wf: [0.24, -0.15], wr: [0.1, 0.7, 1.8], lean: 0.4, rail: 0.055, up: [0.23, 0.25] }, // cabin: its ends, how much the screens curve in plan, how the sides lean in
  dlo: [-1.3, 0.72], lo: 0.1, hi: 0.87, taper: [-1.45, -0.7], header: -0.02, rear: [-1.62, -0.72], pillars: [[-0.47, -0.49, -0.4, -0.42]], // side glass, windscreen top, rear screen
  sit: [0, 0], mir: 0.62, fin: -0.85, plateR: 0.37, exY: 0.155, tailZ: 1, // seats moved by [x, y], mirrors, antenna, number plate, exhaust height, width of the diffuser and pipes
  hoodX: 0, hoodTilt: -0.1, roofX: [-0.32, -0.68, -0.79, 0.095, 0.055], roofY: 1.13, roofSp: [-0.62, -0.8], wing: { at: -2.02, shift: 0, k: 1, sink: 0 }, wheelIn: 0, well: [0.42]
};
function makeBody(shape) {
  const { ss, mix, hill, curve, range } = BK, S = { ...BODY_DEFAULTS, ...shape }, { L, XF, XR, RW, CY, RA, WID, plan, crease, spine, sill, tuck, noseP, tailP, roof, cabU, FRONT, FLARE, dome: DM, cab: CB, hump: HP, lo, rear: RG } = S;

  return function (c) {
    const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
    const clr = S.clr[c.susp]; body.position.y = clr;
    const FB = FRONT[c.fbumper], [aF, aR, aW] = FLARE[c.width], dome = c.hood === 'bulge' ? DM[0] + 0.031 : DM[0];

    /* ---- the surface as functions ---- */
    const flare = (x, r) => { let f = 0; for (const [xw, a] of [[XF, aF], [XR, aR]]) f = Math.max(f, a * (1 - ss(RA + 0.02, RA + aW, Math.hypot(x - xw, Math.max(0, r - CY))))); return f; };
    const side = (x, r) => { const y = Math.min(r, crease(x)); return WID * plan(x) + tuck(y * 0.6 / crease(x)) + flare(x, y); };
    const bow = (x) => (x > 0 ? S.bow[0] * ss(S.bow[1], L, x) : -S.bow[2] * ss(S.bow[3], L, -x));
    const top = (x, u) => {
      const y0 = crease(x), T = spine(x), a = Math.abs(u);
      return y0 + (T - y0) * (1 - Math.pow(a, S.crown)) + HP[0] * hill(x - XF + 0.02, 0.5) * hill(a - 0.8, 0.17) + HP[1] * hill(x - XR - 0.05, 0.62) * hill(a - 0.84, 0.15)
        + dome * (1 - ss(0.4, 0.5, a)) * ss(DM[1], DM[2], x) * (1 - ss(DM[3], DM[4], x));
    };
    const topP = (x, u) => [x - bow(x) * Math.abs(u) ** 3, top(x, u), u * side(x, 9)];
    // the band: q runs along the flank from -L to L and goes on round the nose (L..L+1) and the tail (-L..-L-1) to the middle of the car
    const bandP = (q, r) => {
      const x = Math.min(L, Math.max(-L, q)), u = 1 - Math.abs(q - x);
      const px = x - bow(x) * u ** 3 + (q > L ? noseP(r) : q < -L ? -tailP(r) : 0) * (1 - u ** 6);
      return [px, r, side(x, r) * u];
    };
    const bandTop = (q) => (Math.abs(q) > L ? top(Math.sign(q) * L, 1 - (Math.abs(q) - L)) : crease(q));
    const cs = (s, tt) => { // the cabin: tt 0..1 is the side from belt to roof rail, 1..2 goes over the roof to the middle
      const w = s > 0 ? CB.wf[0] * ss(CB.wf[1], CB.f, s) : -CB.wr[0] * ss(CB.wr[1], CB.wr[2], -s), x = s - w, ub = cabU(x), yb = top(x, ub) - 0.012, zb = ub * side(x, 9);
      const h = Math.max(0, roof(s) - yb), e = ss(CB.f, CB.f - CB.up[0], s) * ss(CB.r, CB.r + CB.up[1], s), yr = yb + Math.max(0, h - CB.rail * Math.min(1, h / 0.2)) * e, zr = zb - (yr - yb) * CB.lean;
      if (tt <= 1) return [x, mix(yb, yr, tt), mix(zb, zr, tt) + 0.018 * Math.sin(Math.PI * tt)];
      const u = 2 - tt; return [s - w * u * u, roof(s) - (roof(s) - yr) * Math.pow(Math.abs(u), 2.8), zr * u];
    };
    // position and outward normal from any of the surfaces above, by finite differences
    const frame = (F, eps = 0.004) => (a, b) => {
      const p = F(a, b), a0 = F(a - eps, b), a1 = F(a + eps, b), b0 = F(a, b - eps), b1 = F(a, b + eps);
      const A = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], B = [b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]];
      const n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = Math.hypot(...n) || 1;
      return { p, n: n.map((v) => v / l) };
    };
    const out = (f, ref) => (a, b) => { const v = f(a, b), o = ref(v.p); if (v.n[0] * o[0] + v.n[1] * o[1] + v.n[2] * o[2] < 0) v.n = v.n.map((k) => -k); return v; };
    const Band = out(frame(bandP), (p) => [p[0] / L * Math.abs(p[0] / L) ** 6, 0, 1.2 * p[2]]);
    const Top = out(frame(topP), () => [0, 1, 0]);
    const Cab = out(frame(cs), (p) => [0, 0.5, p[2]]);

    /* ---- geometry buffers, one per material; everything given for the right side is mirrored ---- */
    const buf = new Map();
    const push = (mat, v) => { let k = buf.get(mat); if (!k) buf.set(mat, k = { p: [], n: [], u: [] }); for (const q of v) { k.p.push(...q.p); k.n.push(...q.n); k.u.push(...(q.uv || [q.p[0] * 0.11, (q.p[1] + q.p[2]) * 0.22])); } };
    const tri = (mat, a, b, d) => {
      const e = [0, 1, 2].map((i) => b.p[i] - a.p[i]), f = [0, 1, 2].map((i) => d.p[i] - a.p[i]), g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      if (Math.hypot(...g) < 1e-8) return;
      const s = g[0] * (a.n[0] + b.n[0] + d.n[0]) + g[1] * (a.n[1] + b.n[1] + d.n[1]) + g[2] * (a.n[2] + b.n[2] + d.n[2]);
      push(mat, s < 0 ? [a, d, b] : [a, b, d]);
    };
    const flip = (v) => ({ p: [v.p[0], v.p[1], -v.p[2]], n: [v.n[0], v.n[1], -v.n[2]], uv: v.uvL || v.uv });
    const quad = (mat, a, b, d, e, both = true) => { tri(mat, a, b, d); tri(mat, a, d, e); if (both) { tri(mat, flip(a), flip(b), flip(d)); tri(mat, flip(a), flip(d), flip(e)); } };
    const grid = (G, mat, both = true) => { for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < G[i].length - 1; j++) { const m = typeof mat === 'function' ? mat(i, j) : mat; if (m) quad(m, G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1], both); } };
    // vinyl canvas coordinates: the flank and the top have their own areas, as on the other cars
    const VU = (h, x) => h * 0.5 + (Math.min(2.29, Math.max(-2.29, x * S.us)) + 2.3) / 4.6 * 0.5;
    const paintS = (v, x) => { const t = Math.max(0, v.p[1]) * 0.5 * S.vs; v.uv = [VU(0, x), t]; v.uvL = [VU(1, x), t]; return v; };
    const paintT = (v, x, w) => { const t = 0.72 + 0.28 * (1 - Math.min(1, Math.abs(w))); v.uv = [VU(0, x), t]; v.uvL = [VU(1, x), t]; return v; };
    const lift = (v, d) => ({ ...v, p: v.p.map((k, i) => k + v.n[i] * d) });
    // a patch on a surface between two lists of points (a, b), and a thin line drawn on a surface
    const patch = (F, A, B, mat, d = 0.004, rows = 3) => grid(A.map((a, i) => Array.from({ length: rows + 1 }, (_, j) => lift(F(mix(a[0], B[i][0], j / rows), mix(a[1], B[i][1], j / rows)), d))), mat);
    const dense = (P, n = 8) => { const o = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n; k++) o.push(P[i].map((v, j) => mix(v, P[i + 1][j], k / n))); o.push(P[P.length - 1]); return o; };
    const line = (F, P, w, mat, d = 0.002, n = 8) => {
      const V = dense(P, n).map(([a, b]) => lift(F(a, b), d));
      grid(V.map((v, i) => { const a = V[Math.max(0, i - 1)].p, b = V[Math.min(V.length - 1, i + 1)].p, t = b.map((k, j) => k - a[j]), m = v.n, x = [t[1] * m[2] - t[2] * m[1], t[2] * m[0] - t[0] * m[2], t[0] * m[1] - t[1] * m[0]], l = Math.hypot(...x) || 1; return [-1, 1].map((s) => ({ p: v.p.map((k, j) => k + s * x[j] / l * w / 2), n: m })); }), mat);
    };
    const disc = (F, a, b, r, mat, d = 0.006, r0 = 0) => {
      const v = lift(F(a, b), d), n = v.n, t = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(...n)).normalize(), w = new THREE.Vector3(...n).cross(t);
      grid(Array.from({ length: 21 }, (_, i) => { const k = i / 20 * Math.PI * 2, C = Math.cos(k), S = Math.sin(k); return [r0, r].map((q) => ({ p: [v.p[0] + (t.x * C + w.x * S) * q, v.p[1] + (t.y * C + w.y * S) * q, v.p[2] + (t.z * C + w.z * S) * q], n })); }), mat);
    };
    // a blade swept along the lower edge of the skin: path = [q, scale], profile = [outward, height] corners, each face flat
    const sweep = (path, prof, mat) => {
      const at = (q, r) => { const p = bandP(q, r); if (Math.abs(q) < 1) p[2] -= flare(q, r) * 0.85; return p; };
      const V = path.map(([q, k]) => { const b = at(q, sillAt(q)), a0 = at(q - 0.01, 0.1), a1 = at(q + 0.01, 0.1), tx = a1[0] - a0[0], tz = a1[2] - a0[2], l = Math.hypot(tx, tz) || 1; let nx = -tz / l, nz = tx / l; if (nx * (Math.abs(q) > L ? Math.sign(q) : 0) + nz * b[2] < 0) { nx = -nx; nz = -nz; } if (Math.abs(q) >= L + 0.999) { nx = Math.sign(q); nz = 0; } return { b, nx, nz, k }; });
      for (let j = 0; j < prof.length; j++) {
        const A = prof[j], B = prof[(j + 1) % prof.length], ex = B[0] - A[0], ey = B[1] - A[1], l = Math.hypot(ex, ey) || 1, no = -ey / l, ny = ex / l;
        const sgn = (prof.reduce((s, p, i) => { const q = prof[(i + 1) % prof.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0) ? -1 : 1;
        grid(V.map((v) => [A, B].map(([o, y]) => ({ p: [v.b[0] + v.nx * (o > 0 ? o * v.k : o), v.b[1] + y, v.b[2] + v.nz * (o > 0 ? o * v.k : o)], n: [v.nx * no * sgn, ny * sgn, v.nz * no * sgn] }))), mat);
      }
    };
    const sillAt = (q) => sill(Math.min(L, Math.max(-L, q)));

    /* ---- the band ---- */
    const tr = [0, 0.05, 0.11, 0.18, 0.26, 0.35, 0.45, 0.55, 0.65, 0.75, 0.84, 0.92, 0.97, 1];
    const snap = (list, v) => { let k = 0; list.forEach((x, i) => { if (Math.abs(x - v) < Math.abs(list[k] - v)) k = i; }); list[k] = v; };
    for (const v of [FB.c[1], FB.c[2]]) snap(tr, v);
    const st = []; // stations: q, bottom edge, how far the hole lines lean
    for (const u of range(0, 1, 26)) st.push({ q: -L - 1 + u, b: sill(-L) });
    for (const x of range(-L, XR - RA, 9).slice(1)) st.push({ q: x, b: sill(x) });
    const arch = (xw) => { for (let i = 0; i <= 26; i++) { const a = Math.PI * (1 - i / 26); st.push({ q: xw + RA * Math.cos(a), b: CY + RA * Math.sin(a), arch: xw }); } st.push({ q: xw + RA, b: 0 }); };
    arch(XR); for (const x of range(XR + RA, XF - RA, 30).slice(1)) st.push({ q: x, b: sill(x) });
    arch(XF); for (const x of range(XF + RA, L, 10).slice(1)) st.push({ q: x, b: sill(x) });
    const us = range(1, 0, 32).slice(1); for (const v of [FB.c[0], FB.s[0], FB.s[1]]) snap(us, v);
    for (const u of us) st.push({ q: L + 1 - u, b: sill(L), u });
    const lean = (q, t) => { const u = 1 - (q - L); return q <= L || q >= L + 1 ? q : q + 0.16 * (t - 0.3) * Math.sin(Math.PI * u) ** 1.5; }; // intake sides slope inward
    const bandAt = (s, t) => { const q = lean(s.q, t), r = mix(s.b, bandTop(q), t); return paintS(Band(q, r), Math.min(L, Math.max(-L, q))); };
    const G = st.map((s) => tr.map((t) => bandAt(s, t)));
    const inC = (u0, u1, t0, t1) => Math.max(u0, u1) <= FB.c[0] + 1e-6 && t0 >= FB.c[1] - 1e-6 && t1 <= FB.c[2] + 1e-6;
    const inS = (u0, u1, t0, t1) => Math.min(u0, u1) >= FB.s[0] - 1e-6 && Math.max(u0, u1) <= FB.s[1] + 1e-6 && t0 >= FB.s[2] - 0.03 && t1 <= FB.s[3] + 0.03;
    const holes = [];
    grid(G, (i, j) => {
      const A = st[i], B = st[i + 1];
      if (B.u !== undefined && A.q >= L) { const u0 = A.u === undefined ? 1 : A.u; if (inC(u0, B.u, tr[j], tr[j + 1])) { holes.push([i, j, 0]); return null; } if (inS(u0, B.u, tr[j], tr[j + 1])) { holes.push([i, j, 1]); return null; } }
      if (B.q <= -L && tr[j + 1] <= 0.19 && B.q < -L - 0.02) return CM.dark; // the valance under the tail
      return CM.paint;
    });
    // intakes: a dark box behind every open cell, its walls where the opening ends, slats across it
    const key = new Set(holes.map(([i, j]) => i + ',' + j)), back = (v, d) => ({ p: [v.p[0] - d, v.p[1], v.p[2]], n: [1, 0, 0] });
    for (const [i, j, k] of holes) {
      const q = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]], d = k ? 0.07 : 0.1; quad(CM.well, ...q.map((v) => back(v, d)));
      for (const [di, dj, a, b, n] of [[-1, 0, 0, 3, [0, 0, -1]], [1, 0, 1, 2, [0, 0, 1]], [0, -1, 0, 1, [0, 1, 0]], [0, 1, 3, 2, [0, -1, 0]]]) if (!key.has((i + di) + ',' + (j + dj))) {
        const A = { ...q[a], n }, B = { ...q[b], n }; if (!k && di > 0) continue;
        quad(CM.dark, A, B, { ...back(B, d), n }, { ...back(A, d), n }); }
    }
    const nose = (u, t) => { const q = lean(L + 1 - u, t); return [q, mix(sill(L), bandTop(q), t)]; };
    for (let k = 1; k < 5; k++) { const t = mix(FB.c[1], FB.c[2], k / 5); const P = range(0, FB.c[0], 6).map((u) => { const v = Band(...nose(u, t)); return { p: [v.p[0] - 0.035, v.p[1], v.p[2]], n: [0.8, 0.6, 0] }; }); grid(P.map((v) => [v, { p: [v.p[0] - 0.03, v.p[1] + 0.006, v.p[2]], n: v.n }]), CM.housing); grid(P.map((v) => [{ ...v, n: [1, 0, 0] }, { p: [v.p[0], v.p[1] - 0.01, v.p[2]], n: [1, 0, 0] }]), CM.housing); }
    const rim = (P, w, m) => line(Band, P.map(([u, t]) => nose(u, t)), w, m, 0.003, 6);
    rim([[0, FB.c[2]], [FB.c[0], FB.c[2]], [FB.c[0], FB.c[1]], [0, FB.c[1]]], 0.014, CM.dark);
    // arch lips and wheel wells
    for (const xw of [XF, XR]) {
      const P = [[xw - RA, 0.0], [xw - RA, CY], ...range(0, 26, 26).slice(1, -1).map((i) => { const a = Math.PI * (1 - i / 26); return [xw + RA * Math.cos(a), CY + RA * Math.sin(a)]; }), [xw + RA, CY], [xw + RA, 0.0]];
      const E = P.map(([x, r]) => { const p = bandP(x, r), d = Math.hypot(x - xw, Math.max(0, r - CY)) || 1, n = [-(x - xw) / d, -Math.max(0, r - CY) / d, 0]; return { p, n }; });
      grid(E.map((v) => [paintS({ ...v }, v.p[0]), paintS({ p: [v.p[0], v.p[1], v.p[2] - 0.045], n: v.n }, v.p[0])]), CM.paint);
      const under = (x, r, z) => Math.min(r, top(x, z / side(x, 9)) - 0.015); // a low hood presses the well down
      grid(E.map((v) => [{ p: [v.p[0], v.p[1], v.p[2] - 0.045], n: v.n }, ...S.well.map((z) => ({ p: [v.p[0], under(v.p[0], v.p[1], z), z], n: v.n }))]), CM.well);
      const cen = { p: [xw, CY, 0.42], n: [0, 0, 1] }; for (let i = 0; i < E.length - 1; i++) { const [a, b] = [E[i], E[i + 1]].map(({ p }) => ({ p: [p[0], under(p[0], p[1], 0.42), 0.42], n: [0, 0, 1] })); tri(CM.well, cen, a, b); tri(CM.well, flip(cen), flip(a), flip(b)); }
    }
    // floor
    for (const [a, b] of [[-L - 1, XR - RA], [XR + RA, XF - RA], [XF + RA, L + 1]]) grid(st.filter((s) => s.q >= a - 1e-6 && s.q <= b + 1e-6 && s.b < CY - 0.01).map((s) => { const p = bandP(s.q, s.b); return [{ p, n: [0, -1, 0] }, { p: [p[0], p[1], 0], n: [0, -1, 0] }]; }), CM.dark);

    /* ---- the top: hood, shoulders, deck ---- */
    const tx = [...range(-L, S.deck, 8), ...range(S.deck + 0.08, S.hood[0] - 0.06, 36), ...range(S.hood[0], S.hood[1], 16), ...range(S.hood[1] + 0.04, L, 5)], tu = [0, 0.12, 0.24, 0.34, 0.4, 0.44, 0.48, 0.55, 0.64, 0.7, 0.76, 0.82, 0.88, 0.92, 0.955, 0.98, 1];
    const hoodMat = c.hood === 'carbon' || c.hood === 'vents' ? CM.carbon : CM.paint;
    grid(tx.map((x) => tu.map((u) => paintT(Top(x, u), x, u * 0.98))), (i, j) => (tx[i] > S.hole[0] && tx[i + 1] < S.hole[1] && tu[j + 1] <= 0.7 ? null : tu[j + 1] <= 0.76 && (S.covers || [S.hood]).some(([a, b]) => tx[i] >= a - 0.01 && tx[i + 1] <= b + 0.01) ? hoodMat : CM.paint));

    /* ---- the cabin ---- */
    const DLO = S.dlo, hiT = (s) => (s > S.taper[1] ? S.hi : mix(lo + 0.02, S.hi, Math.pow(ss(S.taper[0], S.taper[1], s), 0.6)));
    // stations along the cabin: closer together where the shape turns, and one on every line where the material changes
    const sx = S.sx || (() => { const K = [CB.r, DLO[0], RG[0], RG[1], S.header, DLO[1], CB.f].sort((p, q) => p - q), o = [K[0]]; for (let i = 1; i < K.length; i++) { const d = K[i] - K[i - 1]; if (d < 0.004) continue; const n = Math.max(1, Math.round(d / (K[i] - CB.r < 0.45 ? S.fine || 0.06 : 0.068))); o.push(...range(K[i - 1], K[i], n).slice(1)); } return o; })();
    const wind = (a) => a >= S.header - 0.001, rear = (a, b) => a >= RG[0] - 0.001 && b <= RG[1] + 0.001;
    const uc = [1, 1.08, 1.12, 1.25, 1.4, 1.6, 1.8, 2], cab = sx.map((s) => [0, lo, null, null, null, 1].map((t, j) => (t === null ? mix(lo, hiT(s), (j - 1) / 3) : t)));
    grid(sx.map((s, i) => cab[i].map((t) => paintS(Cab(s, t), s))), (i, j) => (j >= 1 && j <= 3 && sx[i] >= DLO[0] - 1e-6 && sx[i + 1] <= DLO[1] + 1e-6 ? CM.glass : CM.paint));
    grid(sx.map((s) => uc.map((t) => paintT(Cab(s, t + (t === 1 ? 1e-4 : t === 2 ? -1e-4 : 0)), s, 2 - t))), (i, j) => (uc[j] >= 1.08 && (wind(sx[i], sx[i + 1]) || rear(sx[i], sx[i + 1])) ? (uc[j] < 1.12 ? CM.dark : CM.glass) : CM.paint));
    const dl = range(DLO[0], DLO[1], 24);
    line(Cab, dl.map((s) => [s, lo]), 0.016, CM.dark, 0.003, 1); line(Cab, dl.map((s) => [s, hiT(s)]), 0.016, CM.dark, 0.003, 1);
    line(Cab, [[DLO[1], lo], [DLO[1], hiT(DLO[1])]], 0.05, CM.dark, 0.0035); // mirror triangle
    for (const [a, a1, b, b1] of S.pillars) patch(Cab, [[a, lo], [a1, hiT(a1 - 0.01)]], [[b, lo], [b1, hiT(b1 + 0.02)]], CM.housing, 0.004, 2);
    for (const e of [S.header, RG[1]]) line(Cab, [[e, 1.08], [e, 1.999]], 0.03, CM.dark, 0.003);
    line(Cab, [[CB.f - 0.015, 1.1], [CB.f - 0.015, 1.999]], 0.05, CM.dark, 0.006); // cowl
    line(Cab, [[CB.f - 0.07, 1.86], [CB.f - 0.13, 1.35]], 0.012, CM.dark, 0.012); // wipers

    /* ---- shut lines ---- */
    const seam = (F, P, w = 0.007) => line(F, P, w, CM.dark, 0.0015);
    /* ---- loose parts ---- */
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; body.add(m); return m; };
    const cyl = (r, len, seg = 20) => new THREE.CylinderGeometry(r, r, len, seg);
    const blob = (w, h, d, p = 0.5, a = 16, b = 10) => { const g = new THREE.SphereGeometry(0.5, a, b), P = g.attributes.position, f = (v) => Math.sign(v) * Math.pow(Math.abs(v) * 2, p) / 2; for (let i = 0; i < P.count; i++) P.setXYZ(i, f(P.getX(i)) * w, f(P.getY(i)) * h, f(P.getZ(i)) * d); g.computeVertexNormals(); return g; };
    const slab = (P, th) => { const s = new THREE.Shape(); P.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); g.translate(0, 0, -th / 2); return g; };
    // interior: a dark tub with a dash, two seats and a wheel
    const [ix, iy] = S.sit; add(blob(S.tub || 2.1, 0.36, 1.36, 0.25), CM.interior, -0.3 + ix, 0.46 + iy, 0); add(blob(0.34, 0.16, 1.24, 0.5), CM.interior, 0.42 + ix, 0.7 + iy, 0);
    for (const z of [0.33, -0.33]) { add(blob(0.17, 0.56, 0.44, 0.55), CM.interior, -0.55 + ix, 0.8 + iy, z, 0, 0, 0.24); add(blob(0.1, 0.13, 0.22, 0.6), CM.interior, -0.64 + ix, 1.0 + iy, z, 0, 0, 0.2); }
    add(new THREE.TorusGeometry(0.15, 0.014, 6, 20), CM.interior, 0.18 + ix, 0.77 + iy, 0.33, 0, Math.PI / 2 - 0.35, 0);
    // mirrors
    { const aero = c.mirrors === 'aero', m = Cab(S.mir, 0.1).p; for (const s of [1, -1]) { add(blob(aero ? 0.13 : 0.15, aero ? 0.06 : 0.095, aero ? 0.2 : 0.19, 0.62), aero ? CM.carbon : CM.plain, m[0] + 0.02, m[1] + (aero ? 0.12 : 0.075), s * (m[2] + (aero ? 0.2 : 0.135)), 0, s * 0.12, 0); add(slab([[-0.035, 0], [0.05, 0], [0.035, 0.02], [-0.02, 0.02]], aero ? 0.22 : 0.12), CM.dark, m[0] + 0.02, m[1] + (aero ? 0.07 : 0.03), s * (m[2] + 0.06), s * (aero ? -0.35 : -0.25)); add(blob(0.012, aero ? 0.045 : 0.07, 0.15, 0.6), CM.chrome, m[0] - (aero ? 0.044 : 0.054), m[1] + (aero ? 0.12 : 0.075), s * (m[2] + (aero ? 0.2 : 0.135)), 0, s * 0.12, 0); } }
    add(blob(0.17, 0.05, 0.035, 0.8), CM.dark, S.fin, roof(S.fin) + 0.015, 0, 0, 0, 0.2); // antenna fin
    { const v = Band(-L - 1, S.plateR - 0.01); add(blob(0.02, 0.15, 0.6, 0.35), CM.dark, v.p[0] - 0.001, S.plateR, 0); const m = add(new THREE.PlaneGeometry(0.44, 0.11), CM.plate, v.p[0] - 0.013, S.plateR, 0, 0, -Math.PI / 2, 0); m.castShadow = false; }

    // splitter: swept round the nose back to the front arches, longer with each bumper
    const fp = [...range(L + 1, L + 0.04, 18), ...range(L, L - 0.45, 10)].map((q) => [q, q > L ? 1 : mix(0.25, 1, ss(L - 0.45, L, q))]);
    sweep(fp, [[-0.1, 0.012], [FB.out * 0.85, 0.008], [FB.out, -0.004], [FB.out, -0.016], [-0.1, -0.02]], FB.body ? CM.dark : CM.carbon);
    if (FB.can) for (const s of [1, -1]) for (let k = 0; k < FB.can; k++) { const v = Band(L - 0.03, 0.15 + k * 0.1); add(slab([[-0.14, 0], [0.06, 0.0], [0.03, 0.012], [-0.12, 0.05]], 0.11), CM.carbon, v.p[0] - 0.05, v.p[1], s * (v.p[2] + 0.035), 0, s * 0.35, 0.05); }
    if (c.fbumper === 'track') { for (const s of [1, -1]) add(cyl(0.006, 0.17, 6), CM.chrome, L + 0.11, 0.09, s * 0.4, 0, 0, -0.75); add(new THREE.TorusGeometry(0.032, 0.009, 6, 14), CM.hook, L + 0.015, 0.075, -0.5, Math.PI / 2); }
    // skirts
    const s0 = XF - RA - 0.03, s1 = XR + RA + 0.03, sk = range(s0, s1, 26), skw = (x) => mix(0.35, 1, ss(s0, s0 - 0.485, x));
    if (c.skirt === 'stock') sweep(sk.map((x) => [x, 1]), [[-0.05, 0.03], [0.012, 0.028], [0.012, -0.008], [-0.05, -0.012]], CM.dark);
    else { const e = ({ sport: 0.045, carbon: 0.07, aero: 0.095 })[c.skirt], sm = c.skirt === 'sport' ? CM.plain : CM.carbon;
      sweep(sk.map((x) => [x, skw(x)]), [[-0.04, 0.085], [e * 0.45, 0.045], [e, 0.006], [e, -0.014], [-0.06, -0.02]], sm);
      if (c.skirt === 'aero') for (const s of [1, -1]) add(slab([[-0.16, -0.015], [0.12, -0.015], [0.04, 0.05], [-0.12, 0.13], [-0.17, 0.13]], 0.014), CM.carbon, XR + 0.64, 0.0, s * (WID * plan(XR + 0.66) - 0.06 + e)); }
    // tail: diffuser with curved fins
    const lvl = ['stock', 'clean', 'sport', 'diff', 'track'].indexOf(c.rbumper), dz = [0.5, 0.5, 0.56, 0.62, 0.66][lvl] * S.tailZ, dx = [0, 0, 0.03, 0.09, 0.16][lvl], dm = lvl > 1 ? CM.carbon : CM.dark;
    if (c.rbumper !== 'clean') {
      const pr = range(0, 1, 8).map((t) => [mix(-L + 0.47, -L + 0.01 - dx, t), -0.02 + 0.13 * t * t]);
      grid(pr.map(([x, y]) => [0, dz].map((z) => ({ p: [x, y, z], n: [-0.3, -0.95, 0] }))), dm); grid(pr.map(([x, y]) => [0, dz].map((z) => ({ p: [x, y + 0.014, z], n: [0.3, 0.95, 0] }))), dm);
      const n = [3, 0, 5, 7, 9][lvl], fh = [0.045, 0, 0.055, 0.07, 0.085][lvl];
      for (let i = 0; i < n; i++) add(slab([[-L + 0.45, -0.02], ...pr.slice(2), [-L + 0.01 - dx, 0.11 - fh], [-L + 0.13 - dx * 0.7, -0.025 - fh * 0.12]], 0.01), dm, 0, 0, mix(-dz + 0.02, dz - 0.02, n > 1 ? i / (n - 1) : 0.5));
      if (lvl === 4) { add(blob(0.03, 0.05, 0.14, 0.5), CM.tail, -L - 0.04, 0.2, 0); add(new THREE.TorusGeometry(0.032, 0.009, 6, 14), CM.hook, -L - 0.02, 0.2, 0.42, Math.PI / 2); }
    } else sweep(range(-L - 1, -L + 0.45, 24).map((q) => [q, 1]), [[-0.08, 0.05], [0.012, 0.04], [0.012, 0], [-0.08, -0.01]], CM.plain);
    const ex = ({ single: [0.5], dual: [-0.5, 0.5], quad: [-0.58, -0.42, 0.42, 0.58], center: [-0.07, 0.07] })[c.exhaust], er = c.exhaust === 'quad' ? 0.046 : 0.056;
    for (const z0 of ex) { const x = -L + 0.08, z = z0 * S.tailZ; add(new THREE.LatheGeometry([[er * 0.86, -0.12], [er, -0.12], [er, 0.09], [er * 0.95, 0.1], [er * 0.86, 0.09], [er * 0.86, -0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 20), CM.chrome, x, S.exY, z, 0, 0, Math.PI / 2); add(new THREE.CircleGeometry(er * 0.88, 18), CM.well, x - 0.02, S.exY, z, 0, -Math.PI / 2, 0); }

    // widebody: bolts along the flare; overfenders: a shell of its own over each arch
    const ring = (xw, d, n) => range(0, n, n).map((i) => { const a = Math.PI * (0.02 + 0.96 * i / n); return [xw + (RA + d) * Math.cos(a), CY + (RA + d) * Math.sin(a)]; });
    if (c.width === 'wide') for (const xw of [XF, XR]) for (const [x, r] of ring(xw, 0.045, 8)) if (r < crease(x) - 0.01) { const v = Band(x, r); for (const s of [1, -1]) add(cyl(0.011, 0.008, 8), CM.chrome, v.p[0], v.p[1], s * v.p[2], Math.PI / 2); }
    if (c.width === 'over') for (const xw of [XF, XR]) {
      const R0 = ring(xw, 0, 30), e = xw > 0 ? 0.05 : 0.07, prof = [[0.105, 0.0], [0.09, 0.022], [0.05, e * 0.85], [0.012, e], [-0.004, e * 0.9], [-0.004, 0]];
      const sk2 = (x, r) => { const y = Math.min(r, crease(x)), p = bandP(x, y); return [p[0], r, p[2] - Math.max(0, r - y) * 0.55]; };
      const S = R0.map(([x, r]) => { const ca = (x - xw) / RA, sa = (r - CY) / RA; return prof.map(([d, o]) => { const p = sk2(x + ca * d, r + sa * d); return [p[0], p[1], p[2] + o]; }); });
      for (let j = 0; j < prof.length - 1; j++) grid(S.map((row, i) => [j, j + 1].map((k) => { const a = row[j], b = row[j + 1], t = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], i0 = S[Math.max(0, i - 1)][k], i1 = S[Math.min(S.length - 1, i + 1)][k], w = [i1[0] - i0[0], i1[1] - i0[1], i1[2] - i0[2]]; let n = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]]; const l = Math.hypot(...n) || 1, sg = (j < 4 ? n[2] : -(n[0] * (R0[i][0] - xw) + n[1] * (R0[i][1] - CY))) < 0 ? -1 / l : 1 / l; n = n.map((v) => v * sg); return { p: row[k], n }; })), CM.plain);
      for (const i of [3, 8, 13, 17, 22, 27]) { const p = S[i][1]; for (const s of [1, -1]) add(cyl(0.011, 0.012, 8), CM.chrome, p[0], p[1], s * (p[2] + 0.004), Math.PI / 2); }
    }

    // hood parts
    const hx = S.hoodX;
    if (c.hood === 'scoop') { const x = 1.36 + hx, y = top(x, 0); add(blob(0.62, 0.13, 0.46, 0.55), CM.plain, x, y + 0.012, 0, 0, 0, S.hoodTilt); add(blob(0.05, 0.055, 0.36, 0.45), CM.well, x + 0.29, y + 0.008 + 0.29 * (S.hoodTilt + 0.1), 0, 0, 0, S.hoodTilt); }
    if (c.hood === 'vents') for (let k = 0; k < 4; k++) line(Top, [[1.62 + hx - k * 0.09, 0.24], [1.56 + hx - k * 0.09, 0.6]], 0.042, CM.well, 0.004);
    if (c.hood === 'louvers') for (let k = 0; k < 7; k++) { line(Top, [[1.72 + hx - k * 0.085, 0.2], [1.68 + hx - k * 0.085, 0.64]], 0.05, CM.well, 0.003); line(Top, [[1.74 + hx - k * 0.085, 0.2], [1.7 + hx - k * 0.085, 0.64]], 0.03, CM.plain, 0.014); }
    // roof parts
    const [r0, r1, r2, r3, r4] = S.roofX;
    if (c.roof === 'scoop') { add(blob(0.56, 0.12, 0.34, 0.6), CM.plain, r0, S.roofY, 0); add(blob(0.05, 0.06, 0.26, 0.45), CM.well, r0 + 0.26, S.roofY, 0, 0, 0, -0.1); }
    if (c.roof === 'vortex') for (let i = 0; i < 7; i++) { const z = -0.42 + i * 0.14; add(slab([[-0.08, 0], [0.05, 0], [-0.07, 0.05]], 0.007), CM.dark, r1, roof(r1) - CB.rail * Math.abs(z / 0.5) ** 2.8, z, 0, z > 0 ? 0.2 : -0.2, 0); }
    if (c.roof === 'louvers') for (let k = 0; k < 8; k++) line(Cab, [[r2 - k * r3, 1.13], [r2 - k * r3, 1.999]], r4, CM.dark, 0.016);

    /* ---- wings ---- */
    const wm = c.wingColor === 'body' ? CM.plain : CM.carbon;
    // a blade grown out of the rear edge of a surface: F(u) gives [front point, how far back, how high] at each width
    const lip = (F, mat) => { const V = range(0, 1, 18).map((u) => F(u)), P = V.map(({ f, b, h }) => [f, [mix(f[0], b[0], 0.55), mix(f[1], b[1], 0.55) + h * 0.3, mix(f[2], b[2], 0.55)], [b[0], b[1] + h, b[2]], [b[0] + 0.004, b[1] + h - 0.014, b[2]], [b[0] + 0.05, b[1] - 0.02, b[2]]]); for (let j = 0; j < 4; j++) grid(P.map((r) => [j, j + 1].map((k) => { const a = r[j], b = r[j + 1], n = [a[1] - b[1], b[0] - a[0], 0], l = Math.hypot(...n) || 1, s = j < 2 ? (n[1] < 0 ? -1 : 1) : (n[0] > 0 ? -1 : 1); return { p: r[k], n: n.map((v) => v * s / l) }; })), mat); };
    const deck = (h, back) => lip((u) => { const k = 1 - 0.55 * u ** 4, w = u * 0.965, f = topP(-L + 0.25, w), b = topP(-L, w); return { f: [f[0], f[1] - 0.003, f[2]], b: [b[0] - back * k, b[1], b[2]], h: h * k }; }, CM.plain);
    const [ra, rb] = S.roofSp, eave = (h, back) => lip((u) => { const f = cs(ra, 2 - u * 0.96), b = cs(rb, 2 - u * 0.96); return { f: [f[0], f[1] - 0.003, f[2]], b: [b[0] - back, b[1] + 0.01, b[2]], h }; }, CM.plain);
    if (S.hatch) { const e = { none: S.hatch, lip: [0.012, 0.13], duck: [0.05, 0.15], roof: [0.03, 0.24] }[c.spoiler]; if (e) eave(...e); } // a hatch has no trunk: everything sits on the end of its roof
    else { if (c.spoiler === 'lip') deck(0.035, 0.03); if (c.spoiler === 'duck') deck(0.095, 0.055); if (c.spoiler === 'roof') eave(0.03, 0.08); }
    if (['gt', 'swan', 'tri'].includes(c.spoiler)) body.add(wingGroup(c.spoiler, wm, (S.hatch ? roof(S.wing.at) : top(S.wing.at, 0.4)) - S.wing.sink, S.wing.shift, S.wing.k));

    S.draw({ c, FB, Band, Top, Cab, line, patch, dense, disc, seam, grid, add, blob, slab, cyl, sweep, side, top, cs, L, lo, hiT, CY, RA, XF, XR });

    for (const [mat, k] of buf) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(k.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(k.u, 2)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; body.add(m); }

    // wheels sit flush with the arch edge
    const wheels = [], inset = ({ stock: 0.022, sport: 0.012, stance: 0.0 })[c.susp] - (c.width === 'over' ? 0.055 : 0) + S.wheelIn;
    for (const xw of [XF, XR]) for (const s of [1, -1]) { const w = buildWheel(c, xw > 0, RW); w.position.set(xw, RW, s * (bandP(xw, CY + RA)[2] - inset - 0.12)); if (s < 0) w.rotation.y = Math.PI; w.userData.side = s; wheels.push(w); }
    return { car, clr, wheels, dims: { front: L + 0.05, rear: -L - 0.04, xf: XF, xr: XR, r: RW, exY: clr + S.exY, exZ: 0.5 * S.tailZ } };
  };
}
