/* ---- four quarters that break the grid: their streets ----
   Inside these rectangles the straight grid streets are left out and curved ones take their place. They are half as wide
   again as the grid's (type wide) and bend with a radius of 40 m or more, so they can be driven fast; each starts and
   ends square to a street of the grid. The buildings are in 24-quarters-build.js.
   circle: the avenues meet at a roundabout around a tower of screens. bozor: a night market of lantern-lit lanes.
   old: cobbled streets winding to a square with a clock tower. kanal: a canal with a street on each bank. */
const QUARTERS = [
  { k: 'circle', name: 'NEON CIRCLE', x0: -100, z0: -520, x1: 100, z1: -300, round: 14, gaps: { x: { 0: [-442, -358] }, z: { '-400': [-42, 42] } } },
  { k: 'bozor', name: 'NEON BAZAAR', x0: -660, z0: -400, x1: -400, z1: 0, round: 12 },
  { k: 'old', name: 'OLD TOWN', x0: -400, z0: -800, x1: 0, z1: -520, round: 12 },
  { k: 'kanal', name: 'CANAL QUARTER', x0: 400, z0: 100, x1: 800, z1: 560, round: 12 }
];
const CIRCLE = { x: 0, z: -400, R: 42 }, SQUARE = { x: -200, z: -660, R: 52 };
const quarterAt = (x, z) => QUARTERS.find((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
const inQuarter = (x, z, pad = 1) => QUARTERS.find((q) => x > q.x0 - pad && x < q.x1 + pad && z > q.z0 - pad && z < q.z1 + pad);
// the grid lines a quarter interrupts, as [from, to] pieces
function quarterGaps(axis, v) {
  const out = [];
  for (const q of QUARTERS) {
    if (q.gaps) { if (q.gaps[axis][v]) out.push(q.gaps[axis][v]); continue; }
    if (q.k === 'kanal' && axis === 'z' && v === 300) continue; // the avenue goes straight on, over a bridge
    if (axis === 'x' ? v > q.x0 && v < q.x1 : v > q.z0 && v < q.z1) out.push(axis === 'x' ? [q.z0, q.z1] : [q.x0, q.x1]);
  }
  return out;
}
// a smooth line through control points, with its exact ends kept
function qCurve(ctrl, step = 4) {
  const c = new THREE.CatmullRomCurve3(ctrl.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / step));
  const pts = c.getSpacedPoints(n).map((v) => [v.x, v.z]); pts[0] = ctrl[0].slice(); pts[n] = ctrl[ctrl.length - 1].slice(); return pts;
}
// put a corner into a line at the point nearest (x, z), so that another street can end exactly there; returns the
// control points of that street's last metres, which arrive at a right angle from the side `from` lies on
function qJoin(pts, x, z, from, run = 16) {
  let best = null, bd = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0.1, 0.9), p = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(p[0] - x, p[1] - z);
    if (d < bd) { bd = d; best = { i, p, nx: -dz / Math.sqrt(L2), nz: dx / Math.sqrt(L2) }; }
  }
  pts.splice(best.i, 0, best.p);
  const { p, nx, nz } = best, sg = (from[0] - p[0]) * nx + (from[1] - p[1]) * nz > 0 ? 1 : -1;
  return [[p[0] + nx * sg * run, p[1] + nz * sg * run], p];
}
const ringPts = (c, n) => { const out = []; for (let i = 0; i <= n; i++) { const a = -i / n * Math.PI * 2; out.push([c.x + Math.round(c.R * Math.cos(a) * 1e6) / 1e6, c.z + Math.round(c.R * Math.sin(a) * 1e6) / 1e6]); } return out; };
const CANAL = { half: 9, bank: 21.5, z0: 108, z1: 552, y: -1.1, pts: null, cum: null, bridges: [] };
// the hump of a canal bridge: d metres from the middle of the water
const humpH = (d) => 1.35 * smooth01((13 - Math.abs(d)) / 11);
// its walls stand over the water only and end in line with the quay walls: on the ramps a car can come from the side and leave again
const humpWall = (r, s) => Math.abs(s - r.hump) < CANAL.half + 0.4;
function quarterRoads(add) {
  const q = (k, type, pts, closed = false) => Object.assign(add(type, pts, closed), { q: k, smooth: true });
  // the roundabout: one way, anticlockwise like the rest of the right-hand traffic
  q('circle', 'circle', ringPts(CIRCLE, 48), true).oneway = true;
  // bazaar: a wavy main street, a lane winding across it, two side lanes that end on that lane
  const main = qCurve([[-660, -200], [-634, -200], [-580, -214], [-520, -200], [-468, -187], [-426, -200], [-400, -200]]);
  const lane = qCurve([[-520, -400], [-520, -376], [-494, -300], [-520, -200], [-548, -100], [-520, -24], [-520, 0]]);
  const west = qCurve([[-660, -100], [-636, -100], ...qJoin(lane, -548, -101, [-600, -100], 34)]);
  const east = qCurve([[-400, -300], [-424, -300], ...qJoin(lane, -494, -299, [-440, -300], 30)]);
  for (const p of [main, lane, west, east]) q('bozor', 'wide', p);
  // old town: a ring street around the square, five streets that wind to it, one that crosses the western one
  q('old', 'wide', ringPts(SQUARE, 48), true);
  const o = SQUARE, d = o.R * Math.SQRT1_2, D = Math.round(d * 1e6) / 1e6;
  q('old', 'wide', qCurve([[-400, -660], [-376, -660], [-326, -670], [-276, -660], [o.x - o.R, o.z]]));
  q('old', 'wide', qCurve([[0, -660], [-24, -660], [-74, -650], [-124, -660], [o.x + o.R, o.z]]));
  q('old', 'wide', qCurve([[-200, -520], [-200, -540], [-203, -566], [-200, -592], [o.x, o.z + o.R]]));
  q('old', 'wide', qCurve([[-200, -800], [-200, -780], [-197, -754], [-200, -728], [o.x, o.z - o.R]]));
  q('old', 'wide', qCurve([[-100, -520], [-100, -540], [-114, -574], [o.x + D + 12, o.z + D + 12], [o.x + D, o.z + D]]));
  q('old', 'wide', qCurve([[-100, -800], [-100, -780], [-114, -746], [o.x + D + 12, o.z - D - 12], [o.x + D, o.z - D]]));
  q('old', 'wide', qCurve([[-300, -520], [-300, -540], [-288, -590], [-306, -645], [-312, -676], [-316, -705], [-300, -755], [-300, -780], [-300, -800]]));
  // canal: the water, a street on each bank, two streets that bend to cross it at a right angle, and the avenue
  const C = CANAL, w = qCurve([[690, 100], [690, 124], [674, 176], [632, 226], [603, 276], [597, 334], [574, 388], [530, 438], [506, 486], [500, 536], [500, 560]]), n = w.length - 1;
  C.pts = w; C.cum = cumOf(w); C.len = C.cum[n]; C.vt = tangentsOf(w, false); C.vt[0] = [0, 1]; C.vt[n] = [0, 1];
  for (const s of [-1, 1]) q('kanal', 'wide', w.map(([x, z], i) => [x + C.vt[i][1] * C.bank * s, i === 0 || i === n ? z : z - C.vt[i][0] * C.bank * s]));
  // a street from the western avenue that crosses at the canal's point `at` and runs on to the street in the east
  const over = (at, before, after) => { const p = rPoint(C, at), c = [p.x, p.z], g = (d) => [c[0] + p.tz * d, c[1] - p.tx * d]; return q('kanal', 'wide', qCurve([...before, g(-33), c, g(33), ...after])); };
  C.bridges = [over(projectRoad(C, 641, 214).s, [[400, 160], [424, 160], [545, 154]], [[720, 262], [776, 270], [800, 270]]), over(projectRoad(C, 552, 413).s, [[400, 345], [424, 345], [470, 355]], [[675, 474], [776, 490], [800, 490]])];
}
const cumOf = (pts) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; };
// the direction of a curved line at each of its corners (the mean of the pieces on either side)
function tangentsOf(pts, closed) {
  const n = pts.length - 1, seg = (i) => { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  return pts.map((_, i) => { const a = seg(i > 0 ? i - 1 : closed ? n - 1 : 0), b = seg(i < n ? i : closed ? 0 : n - 1), x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z); return [x / l, z / l]; });
}
// called when the lengths of all roads are known: bridge humps, smooth directions
function quarterProfiles(roads) {
  const C = CANAL;
  for (const r of roads) if (r.smooth) r.vt = tangentsOf(r.pts, r.closed);
  const ave = roads.find((r) => r.type === 'avenue' && !r.closed && r.pts[0][1] === 300 && r.pts[1][1] === 300);
  C.cross = [...C.bridges, ave].map((r) => {
    // where the road crosses the water
    let best = 0, bd = Infinity; for (let s = 0; s <= r.len; s += 0.5) { const p = rPoint(r, s), d = projectRoad(C, p.x, p.z).d; if (d < bd) { bd = d; best = s; } }
    r.hAt = (s) => (Math.abs(s - best) > 13 ? 0 : humpH(s - best)); r.hump = best;
    const p = rPoint(r, best); return { r, s: projectRoad(C, p.x, p.z).s, half: r.w / 2 };
  });
}
