/* ---- the mountain pass: from the crest of Lantern Hill through the range and down to the city's west side ----
   Fast sweepers through a juniper forest, a gallery behind a waterfall, a tunnel, a viaduct over a lake valley, a long
   descent and a road back to the ring highway. This file holds its shape: the route, the junction with the hill road
   and the ground around it. The drawing is in 24-pass-build.js. Distances s are metres from the junction. */
const PASS_END = [-905, 402]; // where it meets the ring: a gap between the lamps and billboards along the highway
const PASS = (() => {
  // the centre line as a turtle walk, like the hill road: [length, turn in degrees], + is right. The bends ease in and out
  const SEG = [[110, 0], [150, -80], [120, 0], [140, 70], [70, 0], [190, -140], [110, 0], [170, 75], [60, 0], [330, 135], [70, 0], [420, -62], [330, 55], [60, 0], [210, 96], [170, 0], [230, -120], [170, 0], [220, 116], [130, 0], [170, -55], [360, 0], [130, 90], [600, 0]];
  const EASE = 22, O = HILL.RD[574], HOME = SEG.length - 3;
  const walk = () => {
    const S = [], K = [0]; let s = 0; for (const [L, a] of SEG) { S.push(s); for (let i = 0; i < L; i++) K.push(K[K.length - 1] + a * Math.PI / 180 / L); s += L; } // K: the turning so far
    const T = (i) => K[clamp(i, 0, s)], P = []; let { x, z, h } = O;
    for (let i = 0; ; i++) {
      const k = (T(i + EASE) - T(i - EASE)) / (2 * EASE); P.push({ x, z, h, s: i, k });
      if (i >= s || (i > S[SEG.length - 1] + EASE && x >= PASS_END[0])) return [P, S];
      h += k / 2; x += Math.cos(h); z += Math.sin(h); h += k / 2;
    }
  };
  let [RD, S0] = walk(); SEG[HOME][0] += Math.round(RD[RD.length - 1].z - PASS_END[1]); [RD, S0] = walk();
  const len = RD.length - 1;
  // heights at a few points, joined by steady grades whose joints are eased over 110 m
  const Y = [[0, 37.2], [50, 35.3], [200, 43], [560, 66], [1000, 96], [1160, 104], [1500, 110], [1580, 111], [2000, 116], [2300, 112], [2700, 84], [3300, 38], [3600, 14], [3760, 5], [len - 150, 5], [len - 60, 0], [len, 0]];
  const line = (v) => { let i = 1; while (i < Y.length - 1 && Y[i][0] < v) i++; const a = Y[i - 1], b = Y[i]; return a[1] + (b[1] - a[1]) * clamp((v - a[0]) / (b[0] - a[0]), 0, 1); };
  for (const p of RD) { let t = 0; for (let k = -4; k <= 4; k++) t += line(clamp(p.s + k * 14, 0, len)); p.y = t / 9; if (p.s < 130) { const g = O.y - Math.min(p.s, 62) * 2 / 44; p.y = g + (p.y - g) * smooth01((p.s - 40) / 90); } } // the first metres lie in the junction's plane
  const hAt = (v) => { v = clamp(v, 0, len); const i = Math.min(len - 1, Math.floor(v)); return RD[i].y + (RD[i + 1].y - RD[i].y) * (v - i); };
  // nearest point of the road: [distance, sample, metres to the right]. Each 32 m square remembers which stretch can be nearest
  const G = 32, squares = new Map();
  const near = (x, z) => {
    const i = Math.floor(x / G), j = Math.floor(z / G), key = i * 4096 + j; let L = squares.get(key);
    if (!L) { const cx = (i + 0.5) * G, cz = (j + 0.5) * G, D = []; let m = Infinity; for (let k = 0; k <= len; k += 2) { const d = Math.hypot(RD[k].x - cx, RD[k].z - cz); D.push(d); if (d < m) m = d; } L = []; D.forEach((d, k) => { if (d <= m + G * 1.4143) L.push(RD[k * 2]); }); squares.set(key, L); }
    let b = Infinity, q = null; for (const p of L) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; q = p; } }
    return [Math.sqrt(b), q, -(x - q.x) * Math.sin(q.h) + (z - q.z) * Math.cos(q.h)];
  };
  const pts = RD.filter((p, i) => i % 4 === 0 || i === len).map((p) => [p.x, p.z]), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = (v) => RD[clamp(Math.round(v), 0, len)], BOWL = [S0[9], S0[10]], TUN = [S0[11] - 6, S0[12] - 14], VIA = [S0[12] + 6, S0[12] + 318], FALL = (BOWL[0] + BOWL[1]) / 2 + 10; // the waterfall's bowl, the tunnel, the viaduct
  const at2 = (x, z) => { const i = near(x, z)[1].s >> 2; return [Math.max(1, i - 1), Math.min(pts.length - 1, i + 2)]; };
  return {
    RD, pts, len, hAt, near, at, BOWL, TUN, VIA, FALL, GAL: [FALL - 56, FALL + 56], W: 11,
    // fork: the junction with the hill road; range: which corner points projectRoad has to look at
    road: { type: 'street', w: 11, pts, cum, len: cum[cum.length - 1], closed: false, quiet: true, fork: true, pass: true, hAt, marks: [], range: at2 },
    under: (s) => (s > TUN[0] && s < TUN[1]) || (s > FALL - 56 && s < FALL + 56) // a roof overhead
  };
})();
/* The junction. The pass runs straight on where the hill road turns into its first hairpin; a short link (a quarter circle,
   the mirror image of the hairpin) lets you turn from the pass down the serpentine. All three lie in one sloping plane here. */
const FORK = (() => {
  const p = HILL.RD[574], R = 22, L = 44, c = Math.cos(p.h), s = Math.sin(p.h), y0 = p.y, y1 = HILL.hAt(574 + R * Math.PI / 2), A = -2 / L, B = (y1 - y0 - A * R) / R;
  const TN = (x, z) => [(x - p.x) * c + (z - p.z) * s, (z - p.z) * c - (x - p.x) * s]; // metres along the pass, metres to the right of it
  const w = (x, z) => { const [t, n] = TN(x, z); return 1 - smooth01((Math.hypot(t - R, n - 5) - 20) / 18); };
  const plane = (x, z) => { const [t, n] = TN(x, z); return y0 + A * t + B * n; };
  const pts = [], cum = [0]; for (let i = 0; i <= 17; i++) { const a = i / 17 * Math.PI / 2, t = L - R * Math.sin(a), n = R - R * Math.cos(a); pts.push([p.x + c * t - s * n, p.z + s * t + c * n]); if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  const len = cum[cum.length - 1], link = { type: 'street', w: 11, pts, cum, len, closed: false, quiet: true, fork: true, pass: true, marks: [], hAt: (v) => { const q = rPoint(link, v); return plane(q.x, q.z); } };
  return {
    link, w, plane, L, close: (x, z) => Math.abs(x - p.x) < 80 && Math.abs(z - p.z) < 60, slope: [A * c - B * s, A * s + B * c], // the plane's rise per metre in x and z
    lay: (x, z, y) => { const k = Math.abs(x - p.x) > 90 ? 0 : w(x, z); return k ? y + (plane(x, z) - y) * k : y; },
    // is this point on another road of the junction? Rails and lamps stay out of there
    open: (x, z, skip) => Math.abs(x - p.x) < 90 && Math.abs(z - p.z) < 90 && [MOON.road, PASS.road, link].some((r) => { if (r === skip) return false; const q = projectRoad(r, x, z); return q.s > 0.01 && q.d < 5.6; })
  };
})();
// the junction while driving: when the car leaves its road here, is it on one of the others?
function forkSwitch(R, r) {
  for (const o of [MOON.road, PASS.road, FORK.link]) {
    if (o === r) continue; const q = projectRoad(o, R.x, R.z);
    if (q.d < 4.6 && q.s > 0.5 && q.s < o.len - 0.5 && Math.abs(o.hAt(q.s) - R.y) < 2.5) return o;
  }
  return null;
}

/* ---- the ground of the range ---- */
const passBowl = (() => { const m = PASS.at((PASS.BOWL[0] + PASS.BOWL[1]) / 2), r = 140; return { x: m.x - Math.sin(m.h) * r, z: m.z + Math.cos(m.h) * r, y: m.y }; })(); // the middle of the waterfall's bowl
const passLake = (() => { const m = PASS.at((PASS.VIA[0] + PASS.VIA[1]) / 2); return { x: m.x - 20, z: m.z + 40, y: m.y - 47 }; })();
// which side the slope rises on: 1 to the right of the road, -1 to the left, 0 level
const passUp = (() => {
  const E = PASS.len, K = [[0, -1], [560, -1], [720, 1], [930, 1], [1060, -1], [1470, -1], [1940, -0.2], [2300, 0.2], [2420, 1], [2650, 1], [2850, 0.9], [3780, 0.9], [4020, 0], [E, 0]];
  return (s) => { let i = 1; while (i < K.length - 1 && K[i][0] < s) i++; const a = K[i - 1], b = K[i]; return a[1] + (b[1] - a[1]) * smooth01(clamp((s - a[0]) / (b[0] - a[0]), 0, 1)); };
})();
function passMountains(x, z) { // the range as if no road went through it: ridges, one big peak over the tunnel, the bowl, the lake valley
  const n1 = 1 - Math.abs(Math.sin(x * 0.0061 + 1.3 + 0.9 * Math.sin(z * 0.0043))), n2 = 1 - Math.abs(Math.sin(z * 0.0079 + x * 0.0023 + 0.7)), n3 = Math.sin(x * 0.031 + z * 0.017) * Math.sin(z * 0.027 - x * 0.011), n4 = 1 - Math.abs(Math.sin(x * 0.019 - z * 0.013));
  let t = 48 + 120 * n1 * n1 + 74 * n2 + 11 * n3 + 26 * n4;
  const T = PASS.at((PASS.TUN[0] + PASS.TUN[1]) / 2), r = Math.hypot(x - T.x + 40 * Math.sin(z * 0.021), z - T.z - 60 + 40 * Math.sin(x * 0.018)), pk = 1 - Math.abs(Math.sin(x * 0.0135 + z * 0.006)), pq = 1 - Math.abs(Math.sin(z * 0.017 - x * 0.007 + 1)); t += Math.max(0, 1 - r / 400) * (46 + 92 * pk + 60 * pq * pk);
  const shore = 1500 - 940 * smooth01((-1010 - x) / 190); // it sinks into the sea to the east and stays clear of the city to the north
  t = -5 + (t + 5) * smooth01((x + 1640) / 150) * smooth01((-190 - x) / 150) * smooth01((z - shore) / 130) * smooth01((2620 - z) / 170);
  t += (passBowl.y - 54 - t) * (1 - smooth01((Math.hypot(x - passBowl.x, z - passBowl.z) - 70) / 60));
  const v = Math.hypot((x - passLake.x) * 0.8, z - passLake.z); return t + (passLake.y - 6 + Math.max(0, v - 112) * 0.2 - t) * (1 - smooth01((v - 150) / 130));
}
// mesh: for the 8 m grid. There the ground stays below the road until 17 m out, so that no coarse triangle can cover the
// asphalt; a finer strip along the road (see `bank` in buildPass) covers the ditch this leaves
function passGround(x, z, mesh = false) { // cut into the slope on one side of the road, falling away on the other
  const [d, p, lat] = PASS.near(x, z), s = p.s; if (z < 540 && d > 150) return -5;
  const up = passUp(s), gal = lat < 0 && Math.abs(s - PASS.FALL) < 62 ? 7 : 0, a = Math.max(0, d - 7.5 - gal), v = Math.sign(lat) * up, bowl = smooth01((s - PASS.BOWL[0] + 10) / 50) * (1 - smooth01((s - PASS.BOWL[1] - 10) / 50)), via = s > PASS.VIA[0] - 4 && s < PASS.VIA[1] + 4, tun = s > PASS.TUN[0] + 9 && s < PASS.TUN[1] - 9; let q;
  if (via) q = p.y - 55; else if (tun) q = p.y + 11 + a * 0.75;
  else if (v > 0) q = p.y - 0.35 + Math.min(62, a * (0.95 + 3.4 * bowl)) * Math.min(1, Math.abs(up) + 0.1); else q = p.y - 0.35 - Math.min(48, a * (0.55 + 0.9 * bowl)) * Math.abs(up);
  if (x > -1050 && z < 540) q -= a * 0.6 * smooth01((x + 1050) / 40); // a narrow bank where the road comes down to the highway
  let t = q + (passMountains(x, z) - q) * smooth01((d - (via ? 8 : 30)) / 110); if (d < 8 && !via && !tun) t = p.y - 0.35;
  if (d > 13) t += 2.6 * Math.sin(x * 0.31 + z * 0.13) * Math.sin(z * 0.27 - x * 0.09) * smooth01((d - 13) / 20);
  if (mesh && d < 17 && v > 0 && !via && !tun && !gal) t = Math.min(t, p.y - 0.6);
  if (z < 700 && x < -925 && d > 8) t = Math.max(t, 0.3 - 4 * smooth01((d - 90) / 60)); // grass on the flat land beside the way home
  if (x > -440) t += (HILL.ground(x, z) - 1.2 - t) * smooth01((x + 440) / 60); // under the hill's own, finer ground
  return t;
}

/* Put the pass and the link on the lane graph, after the hill road. As there, edges that exist keep their numbers. */
function joinPass() {
  const { nodes, edges } = world, node = (x, z, r) => { const n = { id: nodes.length, x, z, roads: new Set([r]), edges: [] }; nodes.push(n); return n; };
  const edge = (r, s0, s1, a, b, cB = 0) => { const e = { id: edges.length, road: r, type: r.type, s0, s1, a, b, cA: 0, cB, xA: false, xB: false, lo: s0, hi: s1 - cB }; edges.push(e); a.edges.push(e); b.edges.push(e); };
  const P = PASS.road, K = FORK.link, ring = world.roads.find((r) => r.ring), q0 = K.pts[0], q1 = K.pts[K.pts.length - 1];
  const top = node(...P.pts[0], P), side = node(...q0, P), low = node(...q1, K), home = node(-900, PASS_END[1], P);
  splitEdge(MOON.road, projectRoad(MOON.road, top.x, top.z).s, top, 0); splitEdge(MOON.road, projectRoad(MOON.road, low.x, low.z).s, low, 0); splitEdge(ring, projectRoad(ring, home.x, home.z).s, home, 5.5);
  const s = projectRoad(P, side.x, side.z).s; edge(P, 0, s, top, side); edge(P, s, P.len, side, home, 7); edge(K, 0, K.len, side, low);
}
