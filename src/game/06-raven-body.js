/* ================= the Raven RS body =================
   The other cars are lofted from a few profiles and get their parts as boxes. The Raven is one continuous skin: a band
   that runs round the whole car (nose, flank, tail) from the sill up to the shoulder crease, and a top (hood, shoulders,
   deck) that starts at that crease, so light breaks along a real line. Arches, flares and air intakes are cut into the
   skin itself; kits change the skin's own numbers, and splitters, skirts and lips are swept along its lower edge.
   Heights are measured from the car's floor (r); the whole body is lifted by the ride height at the end. */
const buildRaven = (() => {
  const L = 2.25, XF = 1.4, XR = -1.36, RW = 0.345, CY = 0.2, RA = 0.385, WID = 0.9;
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
  const plan = curve([[-L, 0.9], [-1.9, 0.965], [-1.3, 1.02], [-0.7, 0.995], [0.2, 0.975], [0.9, 0.985], [1.4, 1], [1.9, 0.955], [L, 0.87]]);
  const crease = curve([[-L, 0.655], [-1.9, 0.67], [-1.36, 0.668], [-0.6, 0.615], [0.2, 0.592], [0.9, 0.61], [1.4, 0.628], [1.85, 0.55], [L, 0.425]]);
  const spine = curve([[-L, 0.765], [-2.1, 0.752], [-1.8, 0.748], [-1.3, 0.748], [0, 0.75], [0.9, 0.748], [1.4, 0.703], [1.9, 0.595], [2.12, 0.525], [L, 0.468]]);
  const sill = curve([[-L, 0.1], [-2.05, 0.035], [-1.8, 0], [1.85, 0], [L, 0.025]]);
  const tuck = curve([[-0.05, -0.09], [0, -0.06], [0.05, -0.022], [0.1, -0.012], [0.2, -0.034], [0.33, -0.05], [0.46, -0.036], [0.6, 0]]);
  const noseP = curve([[0, 0.0], [0.07, 0.035], [0.16, 0.03], [0.3, 0.05], [0.38, 0.055], [0.43, 0.035], [0.48, 0]]);
  const tailP = curve([[0.08, -0.05], [0.2, 0.02], [0.36, 0.04], [0.47, 0.03], [0.52, -0.005], [0.66, 0.0], [0.78, 0.03]]);
  const roof = curve([[-1.8, 0.72], [-1.5, 0.845], [-1.15, 0.985], [-0.75, 1.085], [-0.35, 1.115], [-0.02, 1.095], [0.25, 1.01], [0.55, 0.885], [0.93, 0.715]]);
  const cabU = curve([[-1.8, 0.6], [-1.4, 0.75], [-0.9, 0.815], [0, 0.82], [0.6, 0.81], [0.93, 0.79]]);

  // what each front bumper does to the nose: centre intake [half width, bottom, top], side intakes [from, to, bottom, top], splitter reach
  const FRONT = {
    stock: { c: [0.5, 0.09, 0.47], s: [0.68, 0.88, 0.1, 0.36], out: 0.02, body: 1 },
    street: { c: [0.53, 0.09, 0.5], s: [0.68, 0.89, 0.1, 0.4], out: 0.045 },
    sport: { c: [0.56, 0.08, 0.54], s: [0.68, 0.9, 0.09, 0.46], out: 0.06 },
    aggr: { c: [0.6, 0.07, 0.6], s: [0.7, 0.92, 0.08, 0.52], out: 0.1, can: 1 },
    track: { c: [0.64, 0.06, 0.66], s: [0.73, 0.94, 0.07, 0.6], out: 0.15, can: 2 }
  };
  const FLARE = { stock: [0.028, 0.028, 0.24], wide: [0.075, 0.105, 0.2], over: [0.04, 0.05, 0.22] };

  return function (c) {
    const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
    const clr = ({ stock: 0.15, sport: 0.115, stance: 0.08 })[c.susp]; body.position.y = clr;
    const FB = FRONT[c.fbumper], [aF, aR, aW] = FLARE[c.width], dome = c.hood === 'bulge' ? 0.045 : 0.014;

    /* ---- the surface as functions ---- */
    const flare = (x, r) => { let f = 0; for (const [xw, a] of [[XF, aF], [XR, aR]]) f = Math.max(f, a * (1 - ss(RA + 0.02, RA + aW, Math.hypot(x - xw, Math.max(0, r - CY))))); return f; };
    const side = (x, r) => { const y = Math.min(r, crease(x)); return WID * plan(x) + tuck(y * 0.6 / crease(x)) + flare(x, y); };
    const bow = (x) => (x > 0 ? 0.27 * ss(1.79, L, x) : -0.16 * ss(1.75, L, -x));
    const top = (x, u) => {
      const y0 = crease(x), T = spine(x), a = Math.abs(u);
      return y0 + (T - y0) * (1 - Math.pow(a, 5)) + 0.034 * hill(x - XF + 0.02, 0.5) * hill(a - 0.8, 0.17) + 0.045 * hill(x - XR - 0.05, 0.62) * hill(a - 0.84, 0.15)
        + dome * (1 - ss(0.4, 0.5, a)) * ss(0.7, 0.95, x) * (1 - ss(1.75, 2.1, x));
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
      const w = s > 0 ? 0.24 * ss(-0.15, 0.93, s) : -0.1 * ss(0.7, 1.8, -s), x = s - w, ub = cabU(x), yb = top(x, ub) - 0.012, zb = ub * side(x, 9);
      const h = Math.max(0, roof(s) - yb), e = ss(0.93, 0.7, s) * ss(-1.8, -1.55, s), yr = yb + Math.max(0, h - 0.055 * Math.min(1, h / 0.2)) * e, zr = zb - (yr - yb) * 0.4;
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
    const VU = (h, x) => h * 0.5 + (Math.min(2.29, Math.max(-2.29, x)) + 2.3) / 4.6 * 0.5;
    const paintS = (v, x) => { const t = Math.max(0, v.p[1]) * 0.5; v.uv = [VU(0, x), t]; v.uvL = [VU(1, x), t]; return v; };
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
    const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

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
      grid(E.map((v) => [{ p: [v.p[0], v.p[1], v.p[2] - 0.045], n: v.n }, { p: [v.p[0], v.p[1], 0.42], n: v.n }]), CM.well);
      const cen = { p: [xw, CY, 0.42], n: [0, 0, 1] }; for (let i = 0; i < E.length - 1; i++) { const a = { p: [E[i].p[0], E[i].p[1], 0.42], n: [0, 0, 1] }, b = { p: [E[i + 1].p[0], E[i + 1].p[1], 0.42], n: [0, 0, 1] }; tri(CM.well, cen, a, b); tri(CM.well, flip(cen), flip(a), flip(b)); }
    }
    // floor
    for (const [a, b] of [[-L - 1, XR - RA], [XR + RA, XF - RA], [XF + RA, L + 1]]) grid(st.filter((s) => s.q >= a - 1e-6 && s.q <= b + 1e-6 && s.b < CY - 0.01).map((s) => { const p = bandP(s.q, s.b); return [{ p, n: [0, -1, 0] }, { p: [p[0], p[1], 0], n: [0, -1, 0] }]; }), CM.dark);

    /* ---- the top: hood, shoulders, deck ---- */
    const tx = [...range(-L, -1.78, 8), ...range(-1.7, 0.96, 36), ...range(1.02, 2.02, 16), ...range(2.06, L, 5)], tu = [0, 0.12, 0.24, 0.34, 0.4, 0.44, 0.48, 0.55, 0.64, 0.7, 0.76, 0.82, 0.88, 0.92, 0.955, 0.98, 1];
    const hoodMat = c.hood === 'carbon' || c.hood === 'vents' ? CM.carbon : CM.paint;
    grid(tx.map((x) => tu.map((u) => paintT(Top(x, u), x, u * 0.98))), (i, j) => (tx[i] > -1.42 && tx[i + 1] < 0.7 && tu[j + 1] <= 0.7 ? null : tx[i] >= 1.01 && tx[i + 1] <= 2.03 && tu[j + 1] <= 0.76 ? hoodMat : CM.paint));

    /* ---- the cabin ---- */
    const DLO = [-1.3, 0.72], lo = 0.1, hiT = (s) => (s > -0.7 ? 0.87 : mix(lo + 0.02, 0.87, Math.pow(ss(-1.45, -0.7, s), 0.6)));
    const sx = [...range(-1.8, -1.35, 7), DLO[0], ...range(-1.24, -0.76, 9), -0.72, ...range(-0.66, -0.06, 10), -0.02, ...range(0.04, 0.68, 11), DLO[1], ...range(0.77, 0.93, 4)];
    const wind = (a, b) => a >= -0.021, rear = (a, b) => a >= -1.62 && b <= -0.719;
    const uc = [1, 1.08, 1.12, 1.25, 1.4, 1.6, 1.8, 2], cab = sx.map((s) => [0, lo, null, null, null, 1].map((t, j) => (t === null ? mix(lo, hiT(s), (j - 1) / 3) : t)));
    grid(sx.map((s, i) => cab[i].map((t) => paintS(Cab(s, t), s))), (i, j) => (j >= 1 && j <= 3 && sx[i] >= DLO[0] - 1e-6 && sx[i + 1] <= DLO[1] + 1e-6 ? CM.glass : CM.paint));
    grid(sx.map((s) => uc.map((t) => paintT(Cab(s, t + (t === 1 ? 1e-4 : t === 2 ? -1e-4 : 0)), s, 2 - t))), (i, j) => (uc[j] >= 1.08 && (wind(sx[i], sx[i + 1]) || rear(sx[i], sx[i + 1])) ? (uc[j] < 1.12 ? CM.dark : CM.glass) : CM.paint));
    const dl = range(DLO[0], DLO[1], 24);
    line(Cab, dl.map((s) => [s, lo]), 0.016, CM.dark, 0.003, 1); line(Cab, dl.map((s) => [s, hiT(s)]), 0.016, CM.dark, 0.003, 1);
    line(Cab, [[DLO[1], lo], [DLO[1], hiT(DLO[1])]], 0.05, CM.dark, 0.0035); // mirror triangle
    patch(Cab, [[-0.47, lo], [-0.49, hiT(-0.5)]], [[-0.4, lo], [-0.42, hiT(-0.4)]], CM.housing, 0.004, 2); // B pillar
    line(Cab, [[-0.02, 1.08], [-0.02, 1.999]], 0.03, CM.dark, 0.003); line(Cab, [[-0.72, 1.08], [-0.72, 1.999]], 0.03, CM.dark, 0.003);
    line(Cab, [[0.915, 1.1], [0.915, 1.999]], 0.05, CM.dark, 0.006); // cowl
    line(Cab, [[0.86, 1.86], [0.8, 1.35]], 0.012, CM.dark, 0.012); // wipers

    /* ---- shut lines ---- */
    const seam = (F, P, w = 0.007) => line(F, P, w, CM.dark, 0.0015);
    seam(Band, [[0.78, 0.56], [0.83, 0.42], [0.82, 0.25], [0.76, 0.1], [0.7, 0.075], [-0.22, 0.075], [-0.3, 0.12], [-0.4, 0.3], [-0.45, 0.45], [-0.44, 0.598]]); seam(Band, [[0.78, 0.56], [0.76, crease(0.76)]]);
    seam(Top, [[0.76, 1], [0.72, 0.86]]); seam(Top, [[-0.44, 1], [-0.44, 0.84]]);
    seam(Top, [[1.02, 0.76], [2.02, 0.76], [2.03, 0.4], [2.03, 0]]);
    seam(Top, [[-1.78, 0], [-1.78, 0.72], [-2.2, 0.76]]);
    seam(Band, [[1.79, 0.05], [1.84, 0.3], [1.86, crease(1.86)]]); seam(Band, [[-1.75, 0.05], [-1.82, 0.32], [-1.98, 0.5]]);
    line(Band, [[-0.35, 0.5], [-0.2, 0.505]], 0.022, CM.dark, 0.003); // flush door handle
    line(Band, [[-0.92, 0.12], [0.96, 0.12]], 0.01, CM.dark, 0.0015, 40); // sill line
    disc(Top, -1.22, 0.9, 0.062, CM.dark, 0.0015, 0.056);
    if (c.fenderVents) for (let k = 0; k < 3; k++) line(Band, [[0.965 - k * 0.05, 0.54], [0.93 - k * 0.05, 0.36 + k * 0.03]], 0.024, CM.well, 0.003);
    else patch(Band, [[0.985, 0.5], [0.96, 0.4], [0.965, 0.28]], [[0.95, 0.5], [0.9, 0.42], [0.945, 0.3]], CM.well, 0.003);

    /* ---- lamps: a dark blade from the nose round to the fender, a light line on its upper edge, two projectors ---- */
    const hq = range(1.86, L + 0.56, 26), hu = curve([[1.86, 0.532], [2.05, 0.487], [L, 0.412], [L + 0.25, 0.385], [L + 0.56, 0.345]]), hl = curve([[1.86, 0.52], [2.05, 0.415], [L, 0.315], [L + 0.25, 0.292], [L + 0.56, 0.333]]);
    patch(Band, hq.map((q) => [q, hu(q)]), hq.map((q) => [q, hl(q)]), CM.housing, 0.004, 4);
    line(Band, range(1.9, L + 0.54, 26).map((q) => [q, hu(q) - 0.009]), 0.015, CM.head, 0.008, 1);
    for (const [a, b] of [[L - 0.02, L + 0.1], [L + 0.13, L + 0.25]]) { const m = (q) => mix(hl(q), hu(q), 0.4); line(Band, [[a, m(a)], [b, m(b)]], 0.04, CM.chrome, 0.006, 5); line(Band, [[a + 0.008, m(a)], [b - 0.008, m(b)]], 0.028, CM.head, 0.008, 5); }
    if (['sport', 'aggr'].includes(c.fbumper)) { const q = L + 1 - (FB.s[0] + FB.s[1]) / 2; line(Band, [[q - 0.07, 0.115], [q + 0.07, 0.105]], 0.016, CM.fog, -0.012); }
    // tail: one dark strip over the full width, wrapping onto the haunch
    const tq = range(-L - 1, -2.02, 30), tuR = (q) => 0.628 + (q > -L ? (q + L) * 0.03 : 0), tlR = (q) => (q > -L ? mix(0.545, 0.6, (q + L) / 0.23) : 0.545);
    patch(Band, tq.map((q) => [q, tuR(q)]), tq.map((q) => [q, tlR(q)]), CM.housing, 0.004, 2);
    const glow = (a, b, r, w) => line(Band, range(a, b, 14).map((q) => [q, r]), w, CM.tail, 0.008, 1);
    if (c.taillight === 'led') { glow(-L - 1, -2.06, 0.588, 0.022); } else { glow(-L - 0.58, -2.06, 0.606, 0.016); glow(-L - 0.52, -2.1, 0.568, 0.016); glow(-L - 1, -L - 0.62, 0.588, 0.006); }

    /* ---- loose parts ---- */
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; body.add(m); return m; };
    const cyl = (r, len, seg = 20) => new THREE.CylinderGeometry(r, r, len, seg);
    const blob = (w, h, d, p = 0.5, a = 16, b = 10) => { const g = new THREE.SphereGeometry(0.5, a, b), P = g.attributes.position, f = (v) => Math.sign(v) * Math.pow(Math.abs(v) * 2, p) / 2; for (let i = 0; i < P.count; i++) P.setXYZ(i, f(P.getX(i)) * w, f(P.getY(i)) * h, f(P.getZ(i)) * d); g.computeVertexNormals(); return g; };
    const slab = (P, th) => { const s = new THREE.Shape(); P.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); g.translate(0, 0, -th / 2); return g; };
    // interior: a dark tub with a dash, two seats and a wheel
    add(blob(2.1, 0.36, 1.36, 0.25), CM.interior, -0.3, 0.46, 0); add(blob(0.34, 0.16, 1.24, 0.5), CM.interior, 0.42, 0.7, 0);
    for (const z of [0.33, -0.33]) { add(blob(0.17, 0.56, 0.44, 0.55), CM.interior, -0.55, 0.8, z, 0, 0, 0.24); add(blob(0.1, 0.13, 0.22, 0.6), CM.interior, -0.64, 1.0, z, 0, 0, 0.2); }
    add(new THREE.TorusGeometry(0.15, 0.014, 6, 20), CM.interior, 0.18, 0.77, 0.33, 0, Math.PI / 2 - 0.35, 0);
    // mirrors
    { const aero = c.mirrors === 'aero', m = Cab(0.62, 0.1).p; for (const s of [1, -1]) { add(blob(aero ? 0.13 : 0.15, aero ? 0.06 : 0.095, aero ? 0.2 : 0.19, 0.62), aero ? CM.carbon : CM.plain, m[0] + 0.02, m[1] + (aero ? 0.12 : 0.075), s * (m[2] + (aero ? 0.2 : 0.135)), 0, s * 0.12, 0); add(slab([[-0.035, 0], [0.05, 0], [0.035, 0.02], [-0.02, 0.02]], aero ? 0.22 : 0.12), CM.dark, m[0] + 0.02, m[1] + (aero ? 0.07 : 0.03), s * (m[2] + 0.06), s * (aero ? -0.35 : -0.25)); add(blob(0.012, aero ? 0.045 : 0.07, 0.15, 0.6), CM.chrome, m[0] - (aero ? 0.044 : 0.054), m[1] + (aero ? 0.12 : 0.075), s * (m[2] + (aero ? 0.2 : 0.135)), 0, s * 0.12, 0); } }
    add(blob(0.17, 0.05, 0.035, 0.8), CM.dark, -0.85, roof(-0.85) + 0.015, 0, 0, 0, 0.2); // antenna fin
    { const v = Band(-L - 1, 0.36); add(blob(0.02, 0.15, 0.6, 0.35), CM.dark, v.p[0] - 0.001, 0.37, 0); const m = add(new THREE.PlaneGeometry(0.44, 0.11), CM.plate, v.p[0] - 0.013, 0.37, 0, 0, -Math.PI / 2, 0); m.castShadow = false; }

    // splitter: swept round the nose back to the front arches, longer with each bumper
    const fp = [...range(L + 1, L + 0.04, 18), ...range(L, 1.8, 10)].map((q) => [q, q > L ? 1 : mix(0.25, 1, ss(1.8, L, q))]);
    sweep(fp, [[-0.1, 0.012], [FB.out * 0.85, 0.008], [FB.out, -0.004], [FB.out, -0.016], [-0.1, -0.02]], FB.body ? CM.dark : CM.carbon);
    if (FB.can) for (const s of [1, -1]) for (let k = 0; k < FB.can; k++) { const v = Band(L - 0.03, 0.15 + k * 0.1); add(slab([[-0.14, 0], [0.06, 0.0], [0.03, 0.012], [-0.12, 0.05]], 0.11), CM.carbon, v.p[0] - 0.05, v.p[1], s * (v.p[2] + 0.035), 0, s * 0.35, 0.05); }
    if (c.fbumper === 'track') { for (const s of [1, -1]) add(cyl(0.006, 0.17, 6), CM.chrome, 2.36, 0.09, s * 0.4, 0, 0, -0.75); add(new THREE.TorusGeometry(0.032, 0.009, 6, 14), CM.hook, 2.265, 0.075, -0.5, Math.PI / 2); }
    // skirts
    const sk = range(0.985, -0.945, 26), skw = (x) => mix(0.35, 1, ss(0.985, 0.5, x));
    if (c.skirt === 'stock') sweep(sk.map((x) => [x, 1]), [[-0.05, 0.03], [0.012, 0.028], [0.012, -0.008], [-0.05, -0.012]], CM.dark);
    else { const e = ({ sport: 0.045, carbon: 0.07, aero: 0.095 })[c.skirt], sm = c.skirt === 'sport' ? CM.plain : CM.carbon;
      sweep(sk.map((x) => [x, skw(x)]), [[-0.04, 0.085], [e * 0.45, 0.045], [e, 0.006], [e, -0.014], [-0.06, -0.02]], sm);
      if (c.skirt === 'aero') for (const s of [1, -1]) add(slab([[-0.16, -0.015], [0.12, -0.015], [0.04, 0.05], [-0.12, 0.13], [-0.17, 0.13]], 0.014), CM.carbon, -0.72, 0.0, s * (WID * plan(-0.7) - 0.06 + e)); }
    // tail: diffuser with curved fins
    const lvl = ['stock', 'clean', 'sport', 'diff', 'track'].indexOf(c.rbumper), dz = [0.5, 0.5, 0.56, 0.62, 0.66][lvl], dx = [0, 0, 0.03, 0.09, 0.16][lvl], dm = lvl > 1 ? CM.carbon : CM.dark;
    if (c.rbumper !== 'clean') {
      const pr = range(0, 1, 8).map((t) => [mix(-1.78, -2.24 - dx, t), -0.02 + 0.13 * t * t]);
      grid(pr.map(([x, y]) => [0, dz].map((z) => ({ p: [x, y, z], n: [-0.3, -0.95, 0] }))), dm); grid(pr.map(([x, y]) => [0, dz].map((z) => ({ p: [x, y + 0.014, z], n: [0.3, 0.95, 0] }))), dm);
      const n = [3, 0, 5, 7, 9][lvl], fh = [0.045, 0, 0.055, 0.07, 0.085][lvl];
      for (let i = 0; i < n; i++) add(slab([[-1.8, -0.02], ...pr.slice(2), [-2.24 - dx, 0.11 - fh], [-2.12 - dx * 0.7, -0.025 - fh * 0.12]], 0.01), dm, 0, 0, mix(-dz + 0.02, dz - 0.02, n > 1 ? i / (n - 1) : 0.5));
      if (lvl === 4) { add(blob(0.03, 0.05, 0.14, 0.5), CM.tail, -2.29, 0.2, 0); add(new THREE.TorusGeometry(0.032, 0.009, 6, 14), CM.hook, -2.27, 0.2, 0.42, Math.PI / 2); }
    } else sweep(range(-L - 1, -1.8, 24).map((q) => [q, 1]), [[-0.08, 0.05], [0.012, 0.04], [0.012, 0], [-0.08, -0.01]], CM.plain);
    const ex = ({ single: [0.5], dual: [-0.5, 0.5], quad: [-0.58, -0.42, 0.42, 0.58], center: [-0.07, 0.07] })[c.exhaust], er = c.exhaust === 'quad' ? 0.046 : 0.056;
    for (const z of ex) { const x = -2.17; add(new THREE.LatheGeometry([[er * 0.86, -0.12], [er, -0.12], [er, 0.09], [er * 0.95, 0.1], [er * 0.86, 0.09], [er * 0.86, -0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 20), CM.chrome, x, 0.155, z, 0, 0, Math.PI / 2); add(new THREE.CircleGeometry(er * 0.88, 18), CM.well, x - 0.02, 0.155, z, 0, -Math.PI / 2, 0); }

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
    if (c.hood === 'scoop') { const x = 1.36, y = top(x, 0); add(blob(0.62, 0.13, 0.46, 0.55), CM.plain, x, y + 0.012, 0, 0, 0, -0.1); add(blob(0.05, 0.055, 0.36, 0.45), CM.well, x + 0.29, y + 0.008, 0, 0, 0, -0.1); }
    if (c.hood === 'vents') for (let k = 0; k < 4; k++) line(Top, [[1.62 - k * 0.09, 0.24], [1.56 - k * 0.09, 0.6]], 0.042, CM.well, 0.004);
    if (c.hood === 'louvers') for (let k = 0; k < 7; k++) { line(Top, [[1.72 - k * 0.085, 0.2], [1.68 - k * 0.085, 0.64]], 0.05, CM.well, 0.003); line(Top, [[1.74 - k * 0.085, 0.2], [1.7 - k * 0.085, 0.64]], 0.03, CM.plain, 0.014); }
    // roof parts
    if (c.roof === 'scoop') { add(blob(0.56, 0.12, 0.34, 0.6), CM.plain, -0.32, 1.13, 0); add(blob(0.05, 0.06, 0.26, 0.45), CM.well, -0.06, 1.13, 0, 0, 0, -0.1); }
    if (c.roof === 'vortex') for (let i = 0; i < 7; i++) { const z = -0.42 + i * 0.14; add(slab([[-0.08, 0], [0.05, 0], [-0.07, 0.05]], 0.007), CM.dark, -0.68, roof(-0.68) - 0.055 * Math.abs(z / 0.5) ** 2.8, z, 0, z > 0 ? 0.2 : -0.2, 0); }
    if (c.roof === 'louvers') for (let k = 0; k < 8; k++) line(Cab, [[-0.79 - k * 0.095, 1.13], [-0.79 - k * 0.095, 1.999]], 0.055, CM.dark, 0.016);

    /* ---- wings ---- */
    const wm = c.wingColor === 'body' ? CM.plain : CM.carbon;
    // a blade grown out of the rear edge of a surface: F(u) gives [front point, how far back, how high] at each width
    const lip = (F, mat) => { const V = range(0, 1, 18).map((u) => F(u)), P = V.map(({ f, b, h }) => [f, [mix(f[0], b[0], 0.55), mix(f[1], b[1], 0.55) + h * 0.3, mix(f[2], b[2], 0.55)], [b[0], b[1] + h, b[2]], [b[0] + 0.004, b[1] + h - 0.014, b[2]], [b[0] + 0.05, b[1] - 0.02, b[2]]]); for (let j = 0; j < 4; j++) grid(P.map((r) => [j, j + 1].map((k) => { const a = r[j], b = r[j + 1], n = [a[1] - b[1], b[0] - a[0], 0], l = Math.hypot(...n) || 1, s = j < 2 ? (n[1] < 0 ? -1 : 1) : (n[0] > 0 ? -1 : 1); return { p: r[k], n: n.map((v) => v * s / l) }; })), mat); };
    const deck = (h, back) => lip((u) => { const k = 1 - 0.55 * u ** 4, w = u * 0.965, f = topP(-2.0, w), b = topP(-L, w); return { f: [f[0], f[1] - 0.003, f[2]], b: [b[0] - back * k, b[1], b[2]], h: h * k }; }, CM.plain);
    if (c.spoiler === 'lip') deck(0.035, 0.03); if (c.spoiler === 'duck') deck(0.095, 0.055);
    if (c.spoiler === 'roof') lip((u) => { const f = cs(-0.62, 2 - u * 0.96), b = cs(-0.8, 2 - u * 0.96); return { f: [f[0], f[1] - 0.003, f[2]], b: [b[0] - 0.08, b[1] + 0.01, b[2]], h: 0.03 }; }, CM.plain);
    const foil = (x, y, chord, half, pitch, drop = 0.035) => { // an aerofoil that dips slightly toward its ends
      const N = 12, sec = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, t = (1 + Math.cos(a)) / 2, th = 0.075 * Math.pow(t, 0.9) * Math.pow(1 - t, 0.5) * 1.6 + 0.004; sec.push([-chord * (1 - t), (Math.sin(a) >= 0 ? th * 0.35 : -th) * chord * 1.5 + 0.09 * chord * (1 - t) ** 2]); }
      const cp = Math.cos(pitch), sp = Math.sin(pitch), W = range(0, 1, 12).map((u) => { const k = 1 - 0.12 * u ** 3; return sec.map(([a, b]) => [x + (a * cp + b * sp) * k, y + (-a * sp + b * cp) * k - drop * u ** 3, u * half]); });
      grid(W.map((r) => r.map((p, i) => { const a = r[(i - 1 + N) % N], b = r[(i + 1) % N], n = [b[1] - a[1], a[0] - b[0], 0], l = Math.hypot(...n) || 1; return { p, n: [n[0] / l, n[1] / l, 0] }; })), wm);
    };
    const plate = (x, y, z, w, h) => { for (const s of [1, -1]) add(slab(range(0, 28, 28).slice(0, -1).map((i) => { const a = i / 28 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), f = (v) => Math.sign(v) * Math.sqrt(Math.abs(v)); return [w * (f(C) - 1) / 2 - S * h * 0.18, h * f(S) / 2 * (1 - 0.22 * C)]; }), 0.012), wm, x + 0.03, y, s * z); };
    const strut = (P0, w, z) => { const c3 = new THREE.CatmullRomCurve3(P0.map(([x, y]) => new THREE.Vector3(x, y, 0))), n = 14, A = [], B = []; for (let i = 0; i <= n; i++) { const p = c3.getPoint(i / n), t = c3.getTangent(i / n), k = w * (1 - 0.35 * i / n); A.push([p.x - t.y * k, p.y + t.x * k]); B.unshift([p.x + t.y * k, p.y - t.x * k]); } for (const s of [1, -1]) add(slab([...A, ...B], 0.02), CM.dark, 0, 0, s * z); };
    const dy = top(-2.02, 0.4);
    if (c.spoiler === 'gt') { strut([[-1.93, dy - 0.03], [-1.98, dy + 0.12], [-2.06, dy + 0.255]], 0.045, 0.42); foil(-1.93, dy + 0.27, 0.36, 0.86, 0.1); plate(-1.93, dy + 0.245, 0.86, 0.4, 0.15); }
    if (c.spoiler === 'swan') { strut([[-1.84, dy - 0.03], [-1.86, dy + 0.2], [-1.92, dy + 0.38], [-2.02, dy + 0.44], [-2.12, dy + 0.41], [-2.14, dy + 0.35]], 0.034, 0.4); foil(-1.96, dy + 0.34, 0.38, 0.89, 0.12); plate(-1.96, dy + 0.31, 0.89, 0.43, 0.18); }
    if (c.spoiler === 'tri') { strut([[-1.93, dy - 0.03], [-1.98, dy + 0.12], [-2.06, dy + 0.265]], 0.045, 0.42); foil(-1.92, dy + 0.28, 0.32, 0.86, 0.06); foil(-2.2, dy + 0.35, 0.17, 0.86, 0.45); plate(-1.92, dy + 0.29, 0.86, 0.46, 0.2); }

    for (const [mat, k] of buf) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(k.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(k.u, 2)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; body.add(m); }

    // wheels sit flush with the arch edge
    const wheels = [], inset = ({ stock: 0.022, sport: 0.012, stance: 0.0 })[c.susp] - (c.width === 'over' ? 0.055 : 0);
    for (const xw of [XF, XR]) for (const s of [1, -1]) { const w = buildWheel(c, xw > 0, RW); w.position.set(xw, RW, s * (bandP(xw, CY + RA)[2] - inset - 0.12)); if (s < 0) w.rotation.y = Math.PI; w.userData.side = s; wheels.push(w); }
    return { car, clr, wheels, dims: { front: L + 0.05, rear: -L - 0.04, xf: XF, xr: XR, r: RW, exY: clr + 0.155, exZ: 0.5 } };
  };
})();
