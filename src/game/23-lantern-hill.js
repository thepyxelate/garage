/* ---- Lantern Hill: the night coast behind Neon Island ----
   The Moon Gate's landing ramp climbs on over the island's loop road to a crest at 42 m, passes the palace hotel and
   comes down a four-hairpin serpentine to join the loop road again. The town around it has its own style: pitched
   roofs, balconies and pools from the Riviera, ribbed domes, pointed arches and girih lattices from Samarkand.
   Distances d are metres from the end of the bridge deck; MOON.road (next file) carries the bridge and this road as one. */
const HILL = (() => {
  // the centre line as a turtle walk: [length, turn in degrees], + is right
  const SEG = [[73, -38.2], [237, 0], [118, 90], [146, 0], [69.1, 180], [70, 0], [69.1, -180], [70, 0], [69.1, 180], [70, 0], [69.1, -180], [30, 0], [40.8, 90.3], [28.2, 0]];
  const CREST = 428, DOWN = 480, FOOT = 1146, EASE = 45; // climb ends, descent starts, descent ends
  const fall = (d) => { // steady grade with eased ends, 0 to 1
    const L = FOOT - DOWN, t = clamp(d - DOWN, 0, L), m = 1 / (L - EASE);
    return t < EASE ? m * t * t / (2 * EASE) : t > L - EASE ? 1 - m * (L - t) * (L - t) / (2 * EASE) : m * (t - EASE / 2);
  };
  const hAt = (d) => (d < CREST ? 5.5 + 36.5 * smooth01(d / CREST) : 42 * (1 - fall(d)));
  // RD: a sample per metre { x, z, h: heading, s, y, k: curvature }
  const RD = []; let x = 34.7, z = 1109.5, h = Math.atan2(540, -420), s = 0;
  for (const [L, a] of SEG) {
    const n = Math.round(L), k = a * Math.PI / 180 / L, d = L / n;
    for (let i = 0; i < n; i++) { RD.push({ x, z, h, s, y: hAt(s), k }); h += k * d / 2; x += Math.cos(h) * d; z += Math.sin(h) * d; h += k * d / 2; s += d; }
  }
  RD.push({ x, z, h, s, y: hAt(s), k: 0 });
  // corner points for the road object: the ends of the straights, and every 3 m round the bends
  const pts = RD.filter((p, i) => !i || i === RD.length - 1 || (p.k ? i % 3 === 0 : RD[i - 1].k)).map((p) => [p.x, p.z]);
  const near = (x, z, from = 0) => { let b = Infinity, q = null; for (let i = from; i < RD.length; i += 2) { const p = RD[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; q = p; } } return [Math.sqrt(b), q]; };
  // the hillside: a shore terrace, a slope up to the crest road, the upper town, a ridge; it sinks into the sea at its edges
  const base = (x, z) => {
    let t = z < 1300 ? 1.2 : z < 1490 ? 1.2 + (z - 1300) * 0.2147 : 42;
    if (z > 1506) t += smooth01((z - 1506) / 120) * 62 + Math.sin(x * 0.021 + 1) * 9 * smooth01((z - 1520) / 60);
    t += (Math.sin(x * 0.05 + z * 0.03) + Math.sin(x * 0.023 - z * 0.041)) * 1.1 * smooth01((z - 1310) / 40);
    const m = smooth01((100 - x) / 80) * smooth01((x + 480) / 80) * smooth01((1700 - z) / 60);
    return -3 + (t + 3) * m;
  };
  const uncut = (x, z) => { // cut to the road where the road lies on the hill, kept under it where the road is a viaduct
    let t = base(x, z); if (z < 1290) return t;
    const [d, p] = near(x, z, 405); if (d < 17) { const y = p.y - 0.14; t = y + (t - y) * smooth01((d - 8) / 9); }
    const [e, q] = near(x, z); if (q.s < 405 && e < 14) t = Math.min(t, q.y - 2);
    return t;
  };
  const ground = (x, z) => { // and cut to the mountain pass, which leaves from here
    let t = uncut(x, z); if (x < -170 && z > 1290) {
      const [f, r] = PASS.near(x, z), k = FORK.w(x, z); if (f < 40 && x < -200) { const y = r.y - 0.4; t = y + (t - y) * smooth01((f - 9) / 26); }
      if (k) t += (Math.min(t, FORK.plane(x, z) - 0.45) - t) * k;
    }
    return t;
  };
  return { RD, pts, hAt, near, base, uncut, ground, LEN: s, CREST, DOWN, FOOT, VIA: 412, W: 11, end: [x, z] };
})();
const MARINA = [-384, 1128, -16, 1232]; // the basin in the middle of the island

// shapes for the town, all unit-sized and facing +z
function hillShapes() {
  const arch = (s, w, y, pt) => { if (pt) { s.quadraticCurveTo(w, y + 0.42, 0, y + 0.78); s.quadraticCurveTo(-w, y + 0.42, -w, y); } else s.absarc(0, y, w, 0, Math.PI, false); };
  const both = (f) => [0, 1].map(f); // [round, pointed]
  const win = (seg) => both((pt) => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 1.2); arch(s, 0.5, 1.2, pt); s.closePath(); return new THREE.ShapeGeometry(s, seg); });
  const bay = both((pt) => { // one bay of an arcade: a wall with an arched opening
    const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 1.45); s.lineTo(-0.5, 1.45); s.closePath();
    const h = new THREE.Path(); h.moveTo(-0.38, 0.01); h.lineTo(-0.38, 0.75);
    if (pt) { h.quadraticCurveTo(-0.36, 1.08, 0, 1.33); h.quadraticCurveTo(0.36, 1.08, 0.38, 0.75); } else h.absarc(0, 0.75, 0.38, Math.PI, 0, true);
    h.lineTo(0.38, 0.01); h.closePath(); s.holes.push(h);
    return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 3 });
  });
  const dome = (ribs, prof) => {
    const p = [], id = [], w = ribs * 2 + 1;
    for (const [r, y] of prof) for (let i = 0; i < w; i++) { const a = i / (ribs * 2) * Math.PI * 2, k = r * (i % 2 ? 0.93 : 1.03); p.push(Math.cos(a) * k, y, Math.sin(a) * k); }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; id.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id);
    const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
  };
  const hull = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.5, -0.12], [0.2, -0.13], [0.5, 0], [0.2, 0.13], [-0.5, 0.12]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 1, bevelEnabled: false }); hull.rotateX(-Math.PI / 2);
  return {
    win: win(2), winFine: win(4), bay, hull,
    dome: dome(14, [[1, 0], [1.05, 0.18], [1.0, 0.42], [0.82, 0.7], [0.52, 0.96], [0.2, 1.14], [0, 1.24]]), domeS: dome(6, [[1, 0], [1.04, 0.25], [0.86, 0.66], [0.4, 1.04], [0, 1.24]]),
    unit: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), disc: new THREE.CylinderGeometry(1, 1, 1, 16), cone: new THREE.ConeGeometry(1, 1, 10, 1, true),
    tree: new THREE.ConeGeometry(1, 1, 6), blob: new THREE.IcosahedronGeometry(1, 0), gem: new THREE.OctahedronGeometry(1, 0)
  };
}
// girih lattice: a gold star pattern on turquoise, one small texture for every lattice panel in the town
function girihTexture() {
  const c = mkCanvas(256, 256), x = c.getContext('2d');
  const star = (cx, cy, r, fill) => { for (const o of [0, Math.PI / 4]) { x.beginPath(); for (let k = 0; k < 4; k++) { const a = o + Math.PI / 4 + k * Math.PI / 2; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fillStyle = fill; x.fill(); x.stroke(); } };
  x.fillStyle = '#0c4f56'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#ffcf7a'; x.lineWidth = 7;
  for (const [cx, cy] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) { star(cx, cy, 88, '#157f86'); star(cx, cy, 44, '#ffb24d'); }
  x.lineWidth = 5; x.fillStyle = '#e8743a';
  for (const [cx, cy] of [[128, 0], [0, 128], [256, 128], [128, 256]]) { x.beginPath(); x.moveTo(cx - 34, cy); x.lineTo(cx, cy - 34); x.lineTo(cx + 34, cy); x.lineTo(cx, cy + 34); x.closePath(); x.fill(); x.stroke(); }
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/* Called once from buildWorld. Walls, roofs, lit windows and everything that glows go into the city's chunks and are
   always drawn; trims, shutters, balconies, awnings and plants go into 70 m detail cells that are only drawn close by
   (hillFrame). A house therefore never changes its lights or outline as you come near, it only gains detail. */
function buildHill({ chunkOf, rect, taken, mm, group }) {
  const { RD, near, base, uncut, ground, W, VIA } = HILL, SH = hillShapes(), { unit, cyl, disc, cone, tree, blob, gem, hull } = SH;
  const W0 = [0, 0, 0, 0], Z4 = [[0, 0], [0, 0], [0, 0], [0, 0]], Y = new THREE.Vector3(0, 1, 0);
  let sd = 77; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pk = (a) => a[Math.floor(R() * a.length)];
  const L = (h) => lin(h), g = (c, k = 1) => [c[0] * k, c[1] * k, c[2] * k, 1];
  const WARM = L('#ffdba0'), AMB = L('#ffb04a'), CONC = L('#77727a'), DECK = L('#2a2a33'), RAIL = L('#6a5f60'), POLE = L('#26262e'), RED = L('#e0332a'), WHITE = L('#f0ece6');
  const TQ = L('#2fb7ae'), SLATE = L('#3d5a74'), TERRA = L('#b4552f'), STONE = L('#8a7a68'), TRIM = L('#fff1d8'), DARK = L('#141722'), CYAN = L('#46dcff'), GREEN = L('#2f5a3a');
  const FLOWER = ['#e0358a', '#ff5fa2', '#c22a9a'].map(lin), LIT = ['#ffb45a', '#ffd08a', '#ff9a48'].map(lin), SHUT = ['#2f7f78', '#3f6d9a', '#9a3d32', '#4d7a4a'].map(lin);
  const WALL = ['#f0d9b8', '#eab98e', '#e79f86', '#f3e6d0', '#d9a6a0', '#e8c46f', '#bcd6cf', '#f1c7b0'].map(lin);

  // --- where geometry goes ---
  const cells = new Map(), CELL = 70, tiers = [];
  let fine = false, own = null; // fine: true while writing close-up detail; own: a buffer that takes everything (the moving boats)
  const into = (b, f) => { own = b; f(); own = null; };
  const buf = (x, z) => {
    if (own) return own;
    if (fine) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = i * 1000 + j; if (!cells.has(k)) cells.set(k, { b: new GeoBuf(), x: (i + 0.5) * CELL, z: (j + 0.5) * CELL }); return cells.get(k).b; }
    const c = chunkOf(x, z).city; if (c.tiers) { tiers.push([c, c.tiers]); c.tiers = null; } return c; // the size tiers would drop roofs and lamps too early here
  };
  const detail = (f) => { const was = fine; fine = true; f(); fine = was; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
  const put = (geo, x, y, z, ry, sx, sy, sz, col, win = W0) => { M.compose(V.set(x, y, z), Q.setFromAxisAngle(Y, ry), S3.set(sx, sy, sz)); buf(x, z).geo(geo, M, col, win); };
  const quad = (a, b, c, d, col, win, n) => buf(a[0], a[2]).quad(a, b, c, d, col, Z4, win, n);
  const lattice = new GeoBuf(), lat = (a, b, c, d, u, v) => lattice.quad(a, b, c, d, W0, [[0, 0], [u, 0], [u, v], [0, v]], W0, null);
  const glows = []; // additive pools of light: [x, y, z, half x, half z, colour, strength, slope x, slope z]
  // walls glow from the street lights below: brightest at the foot. dim varies from house to house
  let dim = 1; const wash = (c, k) => { k *= 0.72 * dim; return [c[0] * k, c[1] * k * 0.7, c[2] * k * 0.4, 1]; };
  const grad = (a, b, c, d, col, e0, e1, n) => { const B = buf(a[0], a[2]), v = [[a, e0], [b, e0], [c, e1], [d, e1]].map(([p, e]) => B.vert(p[0], p[1], p[2], n[0], n[1], n[2], col, 0, 0, wash(col, e))); B.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); };

  // --- the road ---
  const off = (p, l) => [p.x - Math.sin(p.h) * l, p.z + Math.cos(p.h) * l], half = (d) => (d < 40 ? 7 - 1.5 * d / 40 : W / 2), V0 = rowV(1, 0), V1 = rowV(1, 1);
  const lamps = [], railEnd = HILL.LEN - 14, last = RD.length - 1;
  for (let i = 0; i < last;) {
    const a = RD[i], hair = Math.abs(a.k) > 0.035, j = Math.min(last, i + (a.k ? 2 : 4)), b = RD[j], H = half(a.s), G = half(b.s), via = a.s < VIA;
    const q = (p, l, y) => { const [x, z] = off(p, l); return [x, FORK.lay(x, z, p.y) + y, z]; };
    chunkOf(a.x, a.z).road.quad(q(a, -H, 0.07), q(b, -G, 0.07), q(b, G, 0.07), q(a, H, 0.07), W0, [[a.s / 16, V0], [b.s / 16, V0], [b.s / 16, V1], [a.s / 16, V1]], W0, [0, 1, 0]);
    if (b.s < railEnd) for (const e of [-1, 1]) {
      if (e > 0 && a.s > HILL.CREST && Math.abs(a.x - LOOK.x) < 11) continue; // the way on to the lookout
      if (a.s > 560 && a.s < 625 && FORK.open(...off(RD[(i + j) >> 1], (H + 0.2) * e), MOON.road)) continue; // the way on to the mountain pass
      const n = [-Math.sin(a.h) * e, 0, Math.cos(a.h) * e], o = H * e, o2 = G * e, t = 0.35 * e, dn = via ? -1.2 : -1;
      quad(q(a, o + t, dn), q(b, o2 + t, dn), q(b, o2 + t, 0.85), q(a, o + t, 0.85), RAIL, W0, n);
      quad(q(a, o, 0), q(b, o2, 0), q(b, o2, 0.85), q(a, o, 0.85), RAIL, W0, [-n[0], 0, -n[2]]);
      quad(q(a, o, 0.85), q(b, o2, 0.85), q(b, o2 + t, 0.85), q(a, o + t, 0.85), WARM, g(AMB), [0, 1, 0]);
      quad(q(a, o + t * 1.05, 0.3), q(b, o2 + t * 1.05, 0.3), q(b, o2 + t * 1.05, 0.6), q(a, o + t * 1.05, 0.6), WARM, g(AMB, 0.9), n);
      if (hair) { const c = (i / 2) % 2 < 1 ? RED : WHITE; quad(q(a, o - 0.9 * e, 0.12), q(b, o2 - 0.9 * e, 0.12), q(b, o2, 0.16), q(a, o, 0.16), c, g(c, 0.4), [0, 1, 0]); }
    }
    if (via) quad(q(a, -H, -1.2), q(b, -G, -1.2), q(b, G, -1.2), q(a, H, -1.2), DECK, W0, [0, -1, 0]);
    i = j;
  }
  for (let i = 34; i < RD.length - 20; i++) {
    const a = RD[i], hair = Math.abs(a.k) > 0.035, H = half(a.s);
    if (i % 34 === 0 && a.s < VIA && Math.abs(a.z - 1260) > 11 && Math.abs(a.z - 1100) > 12) put(unit, a.x, (a.y - 4) / 2, a.z, -a.h, 2, a.y + 2, 4, CONC); // viaduct piers, clear of the loop road
    if (i % 22 === 0) { // lamps, on the outside of the bends
      const e = hair ? -Math.sign(a.k) : (i / 22) % 2 ? 1 : -1, [lx, lz] = off(a, (H + 0.9) * e), [ax, az] = off(a, (H - 1.3) * e), [px, pz] = off(a, (H - 3) * e), up = (RD[i + 2].y - a.y) / 2; if (FORK.open(lx, lz, MOON.road)) continue;
      put(unit, lx, a.y + 3.2, lz, 0, 0.16, 6.8, 0.16, POLE); put(unit, (lx + ax) / 2, a.y + 6.5, (lz + az) / 2, -a.h, 0.14, 0.12, 2.4, POLE); put(unit, ax, a.y + 6.4, az, -a.h, 0.8, 0.16, 0.5, WARM, g(WARM));
      glows.push([px, a.y + 0.2, pz, 11, 11, '#ffb56a', 0.34, up * Math.cos(a.h), up * Math.sin(a.h)]); lamps.push([ax, a.y + 6.4, az, [a.x, a.y, a.z], a.h, up, '#ffbe78', 1]);
    }
    if (hair && i % 6 === 0) { const [cx, cz] = off(a, -(H + 0.6) * Math.sign(a.k)); if (FORK.open(cx, cz, MOON.road)) continue; put(unit, cx, a.y + 1.5, cz, -a.h, 1.6, 0.8, 0.12, WHITE, g(WHITE, 0.55)); put(unit, cx, a.y + 1.5, cz, -a.h, 0.5, 0.82, 0.16, RED, g(RED, 0.9)); }
    if (i > HILL.CREST + 6 && i < HILL.FOOT - 60 && (i - HILL.CREST - 6) % 16 === 0 && !a.k && a.s > 520) { // strings of bulbs over the straights
      const p = off(a, -7), q = off(a, 7); for (const [x, z] of [p, q]) put(unit, x, a.y + 3.4, z, 0, 0.12, 6.8, 0.12, POLE);
      for (let k = 0; k <= 9; k++) { const t = k / 9; put(gem, p[0] + (q[0] - p[0]) * t, a.y + 6.7 - Math.sin(t * Math.PI) * 1.1, p[1] + (q[1] - p[1]) * t, 0, 0.16, 0.2, 0.16, WARM, g(k % 3 ? WARM : L('#ff7a5c'))); }
    }
  }

  // --- building parts ---
  const plots = []; // [x, z, w, d] of everything built, so nothing overlaps
  // one wall as a local frame: l along it, y up, o outwards. k: 0 the front (towards the sea), 1 and 2 the sides, 3 the back
  const side = (x, z, w, d, k) => { const [cx, cz, ry, len] = [[x, z - d / 2, Math.PI, w], [x + w / 2, z, Math.PI / 2, d], [x - w / 2, z, -Math.PI / 2, d], [x, z + d / 2, 0, w]][k], c = Math.cos(ry), s = Math.sin(ry); return { ry, len, n: [s, 0, c], at: (l, y, o = 0) => [cx + c * l + s * o, y, cz - s * l + c * o] }; };
  const body = (x, z, w, d, y0, y1, col, e0 = 0.78, e1 = 0.05) => [0, 1, 2, 3].map((k) => { const S = side(x, z, w, d, k), H = S.len / 2; grad(S.at(-H, y0), S.at(H, y0), S.at(H, y1), S.at(-H, y1), col, k === 3 ? e1 : e0, e1, S.n); return S; });
  const on = (S, geo, l, y, o, sx, sy, sz, col, w = W0) => { const p = S.at(l, y, o); put(geo, p[0], p[1], p[2], S.ry, sx, sy, sz, col, w); };
  const band = (S, y, h, o, col, e, ext = 0) => { const H = S.len / 2 + ext; grad(S.at(-H, y, o), S.at(H, y, o), S.at(H, y + h, o), S.at(-H, y + h, o), col, e, e, S.n); grad(S.at(-H, y + h, o), S.at(H, y + h, o), S.at(H, y + h, 0), S.at(-H, y + h, 0), col, e * 0.5, e * 0.5, [0, 1, 0]); };
  const windows = (S, y, n, pt, wd, ht, shut, balcony) => {
    const st = S.len / n;
    for (let i = 0; i < n; i++) {
      const l = (i - (n - 1) / 2) * st, lit = R() < 0.56, c = lit ? pk(LIT) : DARK, e = 0.62 + R() * 0.3;
      if (lit) on(S, SH.win[pt], l, y, 0.09, wd, ht * 0.6, 1, c, g(c, e));
      detail(() => {
        if (!lit) on(S, SH.win[pt], l, y, 0.09, wd, ht * 0.6, 1, c);
        on(S, SH.winFine[pt], l, y - 0.12, 0.04, wd * 1.28, ht * 0.66, 1, TRIM, wash(TRIM, 0.4)); on(S, unit, l, y + ht * 0.42, 0.12, 0.08, ht * 0.84, 0.04, TRIM);
        if (shut) for (const q of [-1, 1]) on(S, unit, l + q * wd * 0.98, y + ht * 0.36, 0.1, wd * 0.55, ht * 0.74, 0.08, shut, g(shut, 0.14));
        if (!balcony) return;
        on(S, unit, l, y - 0.2, 0.6, st * 0.82, 0.18, 1.2, TRIM, wash(TRIM, 0.35)); on(S, unit, l, y + 0.75, 1.14, st * 0.82, 0.09, 0.1, DARK);
        for (let k = -2; k <= 2; k += 2) on(S, unit, l + k * st * 0.19, y + 0.3, 1.14, 0.07, 0.85, 0.07, DARK);
        if (R() < 0.35) { const f = pk(FLOWER); on(S, blob, l + (R() - 0.5) * st * 0.5, y + 0.25, 1.2, 0.55, 0.45, 0.35, f, g(f, 0.3)); }
      });
    }
  };
  const arcade = (S, y, n, h, pt) => { const st = S.len / n; for (let i = 0; i < n; i++) { const l = (i - (n - 1) / 2) * st; on(S, SH.win[pt], l, y, 0.06, st * 0.8, h * 0.5, 1, LIT[0], g(LIT[0], 0.95)); detail(() => on(S, SH.bay[pt], l, y, 0.9, st, h / 1.45, 2, TRIM, wash(TRIM, 0.3))); } };
  const awning = (S, l, y, w) => { const c = pk([L('#c8323a'), L('#2a8f88'), L('#d9892f')]); detail(() => { for (let i = 0; i < 6; i++) { const a = l - w / 2 + w * i / 6, b = a + w / 6, k = i % 2 ? TRIM : c; grad(S.at(a, y, 1.2), S.at(b, y, 1.2), S.at(b, y - 0.75, 2.7), S.at(a, y - 0.75, 2.7), k, 0.4, 0.55, [S.n[0] * 0.4, 0.9, S.n[2] * 0.4]); grad(S.at(a, y - 0.75, 2.7), S.at(b, y - 0.75, 2.7), S.at(b, y - 1.05, 2.7), S.at(a, y - 1.05, 2.7), k, 0.6, 0.6, S.n); } }); };
  const hip = (x, z, w, d, y, h, col, e = 0.12, inset = Math.min(w, d) / 2) => { // hipped roof; a small inset makes it a mansard
    const a = w / 2, b = d / 2, i = inset, A = [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b]], T = [[x - a + i, y + h, z - b + i], [x + a - i, y + h, z - b + i], [x + a - i, y + h, z + b - i], [x - a + i, y + h, z + b - i]], NN = [[0, 0.7, -0.7], [0.7, 0.7, 0], [0, 0.7, 0.7], [-0.7, 0.7, 0]];
    for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; grad(A[k], A[q], T[q], T[k], col, e * 2.2, e, NN[k]); } grad(T[0], T[1], T[2], T[3], col, e, e, [0, 1, 0]);
  };
  const dome = (x, y, z, r, big) => { put(big ? SH.dome : SH.domeS, x, y, z, 0, r, r, r, TQ, g(TQ, 0.3)); put(cyl, x, y - 0.25, z, 0, r * 1.08, 0.6, r * 1.08, TRIM, g(AMB, 0.8)); put(unit, x, y + r * 1.49, z, 0, 0.12, r * 0.3, 0.12, AMB, g(AMB, 0.7)); put(gem, x, y + r * 1.7, z, 0, r * 0.12, r * 0.17, r * 0.12, WARM, g(WARM)); };
  const bush = (x, y, z, k = 4) => detail(() => { for (let i = 0; i < k; i++) { const c = pk(FLOWER), r = 0.6 + R() * 0.6; put(blob, x + (R() - 0.5) * 1.6, y - i * 0.95, z - R() * 0.5, R() * 6, r, r * 0.8, r * 0.6, c, g(c, 0.24)); } });
  const cypress = (x, z) => { const s = 5 + R() * 4; if (x < -200 && PASS.near(x, z)[0] < 12) return; put(tree, x, ground(x, z) + s / 2, z, 0, 0.95, s, 0.95, GREEN, g(GREEN, 0.1)); };
  const parasol = (x, y, z) => { const c = pk([TRIM, L('#e2574c'), TQ]); detail(() => { put(unit, x, y + 1.1, z, 0, 0.07, 2.2, 0.07, TRIM); put(cone, x, y + 2.3, z, 0, 1.3, 0.55, 1.3, c, g(c, 0.4)); }); };
  const pool = (x, z, w, d, y, y0) => { buf(x, z).box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y0, y, STONE, W0, TRIM); put(unit, x, y + 0.04, z, 0, w * 0.74, 0.08, d * 0.55, CYAN, g(CYAN, 0.85)); band(side(x, z, w, d, 0), y - 0.5, 0.18, 0.06, AMB, 1); parasol(x - w * 0.42, y, z); parasol(x + w * 0.42, y, z + 0.4); glows.push([x, y + 0.3, z, w * 0.7, d, '#3fd0ff', 0.35]); };
  const turret = (x, z, r, y0, y1, col, pointed) => {
    pointed = pointed || R() < 0.45; put(cyl, x, (y0 + y1) / 2, z, 0, r, y1 - y0, r, col, wash(col, 0.28));
    for (let y = Math.max(y0 + 3, y1 - 10.6); y < y1 - 2; y += 3.5) for (const a of [-2.2, -1.57, -0.94]) put(SH.win[1], x + Math.cos(a) * (r + 0.05), y, z + Math.sin(a) * (r + 0.05), Math.PI / 2 - a, 0.9, 1.15, 1, LIT[0], g(pk(LIT), 0.8));
    if (pointed) { put(cone, x, y1 + r * 0.8, z, 0, r * 1.25, r * 1.6, r * 1.25, TERRA, wash(TERRA, 0.2)); put(cyl, x, y1, z, 0, r * 1.22, 0.25, r * 1.22, TRIM, g(AMB, 0.7)); } else dome(x, y1 + 0.3, z, r * 1.06);
  };
  // a free plot for a w x d building: off the road, off its neighbours, on dry land; returns the floor height
  let cut = -1; const ghostEnd = () => { if (cut >= 0) { glows.length = cut; cut = -1; own = null; } };
  const site = (x, z, w, d, m = 9) => {
    ghostEnd();
    if (z < 1492 && x > -240 && x < -106 && m > 5) return null; // the serpentine's slope stays open, so the whole descent is in view
    if (near(x, z)[0] < Math.max(w, d) * 0.6 + m) return null;
    for (const q of plots) if (Math.abs(q[0] - x) < (q[2] + w) / 2 + 1.5 && Math.abs(q[1] - z) < (q[3] + d) / 2 + 2) return null;
    if (Math.min(uncut(x - w / 2, z), uncut(x + w / 2, z)) < 0.7) return null;
    // a house in the way of the mountain pass is built into a buffer nobody draws, so all the others stay as they were
    const ghost = x < -190 && PASS.near(x, z)[0] < 24; if (ghost) { own = new GeoBuf(); cut = glows.length; }
    plots.push([x, z, w, d, ghost]); return Math.max(ground(x - w / 2, z - d / 2), ground(x + w / 2, z - d / 2)) + 0.4;
  };
  const doorstep = (x, z, w, y) => glows.push([x, y + 0.4, z - 4, w * 0.65, 6, '#ffb060', 0.4, 0, 0.21]);

  // --- the kinds of building ---
  const villa = (x, z) => {
    dim = 0.45 + R() * 0.75; const w = 12 + R() * 4, d = 10 + R() * 2, y = site(x, z, w + 1, d + 7); if (y === null) return; z += 3;
    const c = pk(WALL), pt = R() < 0.5 ? 1 : 0, sh = pk(SHUT), y0 = y - 4, F = body(x, z, w, d, y0, y + 7.4, c);
    arcade(F[0], y, 4, 3.4, pt); windows(F[0], y + 4.3, 4, pt, 1.05, 2.3, sh, 1);
    for (const k of [1, 2]) { windows(F[k], y + 4.3, 3, pt, 0.95, 2.1, sh, 0); windows(F[k], y + 0.9, 2, pt, 1, 2.1, sh, 0); }
    for (const k of [0, 1, 2]) { detail(() => band(F[k], y + 3.55, 0.3, 0.12, TRIM, 0.5)); band(F[k], y + 7.2, 0.2, 0.75, AMB, 0.8, 0.7); }
    hip(x, z, w + 1.6, d + 1.6, y + 7.4, 2.9, TERRA); buf(x, z).box(x + 2, z + 1, x + 3, z + 2, y + 8, y + 11, c, W0, TERRA);
    if (R() < 0.45) turret(x + (R() < 0.5 ? -1 : 1) * w / 2, z - d / 2, 1.9, y0, y + 10, c, R() < 0.5);
    if (R() < 0.6) pool(x, z - d / 2 - 4.4, w * 0.9, 5, y - 0.1, y - 5); else doorstep(x, z - d / 2, w, y);
    bush(x + w / 2 - 0.4, y + 3.9, z - d / 2 - 0.9, 4); bush(x - w / 2 + 0.6, y + 2.6, z - d / 2 - 1, 3); cypress(x + w / 2 + 1.6, z - 1); if (R() < 0.6) cypress(x - w / 2 - 1.6, z + 2);
  };
  const mansion = (x, z, fl = 3 + Math.floor(R() * 3)) => { // a town house with shops below and a mansard roof
    dim = 0.4 + R() * 0.8; const w = 16 + R() * 6, d = 12.5, y = site(x, z, w + 1, d + 2); if (y === null) return;
    const c = pk(WALL), pt = R() < 0.5 ? 1 : 0, sh = R() < 0.5 ? pk(SHUT) : null, y0 = y - 4, n = Math.round(w / 3.4), top = y + 4.4 + fl * 3.5, F = body(x, z, w, d, y0, top, c);
    arcade(F[0], y, n, 4, pt); for (let i = 0; i < n; i++) if (R() < 0.6) awning(F[0], (i - (n - 1) / 2) * w / n, y + 3.3, w / n * 0.9);
    for (let f = 0; f < fl; f++) { const Y = y + 4.9 + f * 3.5; windows(F[0], Y, n, pt, 1, 2.3, sh, f === 0 || f === fl - 1 || R() < 0.4); for (const k of [1, 2]) windows(F[k], Y, 3, pt, 1, 2.2, sh, 0); detail(() => { for (const k of [0, 1, 2]) band(F[k], Y - 0.55, 0.22, 0.14, TRIM, 0.42); }); }
    for (const k of [0, 1, 2, 3]) band(F[k], top - 0.35, 0.45, 0.5, AMB, 0.85, 0.5);
    hip(x, z, w + 0.6, d + 0.6, top + 0.1, 3.4, pk([SLATE, TQ, SLATE]), 0.16, 1.9);
    for (let i = 0; i < n; i += 2) { const l = (i - (n - 1) / 2) * w / n; on(F[0], unit, l, top + 1.7, -0.9, 1.8, 2.4, 1.6, TRIM, wash(TRIM, 0.25)); on(F[0], SH.win[pt], l, top + 0.8, -0.05, 1.1, 1.1, 1, LIT[0], g(pk(LIT), 0.85)); }
    if (R() < 0.6) turret(x + (R() < 0.5 ? -1 : 1) * (w / 2 - 0.4), z - d / 2 + 0.4, 2.6, y0, top + 2.4, c, false); else if (R() < 0.5) cypress(x + w / 2 + 1.5, z - 3);
    if (R() < 0.35) parasol(x + (R() - 0.5) * 4, top + 3.5, z);
    doorstep(x, z - d / 2, w, y); bush(x + (R() - 0.5) * w * 0.6, y + 5, z - d / 2 - 1.3, 3);
  };
  const terraces = (x, z, n = 5) => { // stacked oval terraces, each stepped back, with a pool on top
    dim = 0.7 + R() * 0.4; const y = site(x, z, 25, 20); if (y === null) return; const wh = L('#f6ece0');
    for (let k = 0; k < n; k++) {
      const rx = 12.4 - k * 1.25, rz = 8.6 - k * 0.7, cz = z + k * 1.5, cx = x + Math.sin(k * 1.3 + x) * 1.3, Y1 = y + k * 3.5, c = LIT[k % 3];
      put(cyl, cx, Y1 + 1.55, cz, 0, rx * 0.9, 3.1, rz * 0.88, c, g(c, 0.5)); put(disc, cx, Y1 + 3.3, cz, 0, rx, 0.5, rz, wh, wash(wh, 0.34)); put(cyl, cx, Y1 + 3.02, cz, 0, rx * 1.004, 0.12, rz * 1.004, AMB, g(AMB));
      detail(() => {
        for (let q = 0; q < 11; q++) { const a = Math.PI + (q + 0.5) / 11 * Math.PI; put(unit, cx + Math.cos(a) * rx * 0.91, Y1 + 1.55, cz + Math.sin(a) * rz * 0.89, -a, 0.16, 3.1, 0.3, k % 2 ? DARK : wh); }
        for (let q = 0; q < 6; q++) { const a = Math.PI + (q + R()) / 6 * Math.PI, m = R() < 0.4 ? pk(FLOWER) : GREEN; put(blob, cx + Math.cos(a) * rx * 0.94, Y1 + 3.75, cz + Math.sin(a) * rz * 0.94, 0, 0.9, 0.5, 0.6, m, g(m, 0.2)); }
      });
    }
    const Y1 = y + n * 3.5; put(disc, x, Y1 + 0.12, z + n * 1.5 - 2, 0, 4.4, 0.12, 2.2, CYAN, g(CYAN, 0.85)); parasol(x + 4.6, Y1, z + n * 1.5 - 1);
    buf(x, z).box(x - 12, z - 8.5, x + 12, z + 9, y - 5, y, STONE, W0, STONE); arcade(side(x, z, 24, 17, 0), y - 3.6, 6, 3.2, 1);
  };
  const cafe = (x, z) => { // a one-storey cafe between two legs of the serpentine: low enough to see over, close enough to see into
    dim = 1; const w = 10, d = 5.5, y = site(x, z, w, d, 4); if (y === null) return; const c = pk(WALL), F = body(x, z, w, d, y - 4, y + 4, c);
    arcade(F[0], y, 4, 3.4, 1); arcade(F[3], y, 4, 3.4, 1); for (const k of [1, 2]) windows(F[k], y + 0.9, 2, 1, 1, 2.1, pk(SHUT), 0); for (const k of [0, 1, 2, 3]) band(F[k], y + 3.8, 0.25, 0.4, AMB, 0.9, 0.4);
    for (const l of [-3.75, -1.25, 1.25, 3.75]) { awning(F[0], l, y + 3.3, 2.3); awning(F[3], l, y + 3.3, 2.3); } if (R() < 0.5) dome(x, y + 4.3, z, 2.2); else hip(x, z, w + 1, d + 1, y + 4.05, 1.8, TERRA);
    for (const e of [-1, 1]) { parasol(x + e * 7, y - 0.2, z - 1); parasol(x + e * 9.2, y - 0.2, z + 1.4); bush(x + e * 5.3, y + 1.4, z - 2.4, 2); } glows.push([x, y + 0.4, z - 5, 9, 5, '#ffb060', 0.5, 0, 0.21], [x, y + 0.7, z + 5, 9, 5, '#ffb060', 0.4, 0, 0.21]);
  };
  const lantern = (x, z, hh, r = 6.4) => { // the lattice towers that give the hill its name
    const y = site(x, z, r * 2 + 3, r * 2 + 3, 6); if (y === null) return; const m = 18, waist = (v) => 1 - 0.13 * Math.sin(v * Math.PI);
    put(disc, x, y + 1.5, z, 0, r * 1.35, 9, r * 1.35, STONE);
    const P = (i, v) => { const a = i / m * Math.PI * 2, k = r * waist(v); return [x + Math.cos(a) * k, y + 6 + hh * v, z + Math.sin(a) * k]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < 4; j++) lattice.quad(P(i, j / 4), P(i + 1, j / 4), P(i + 1, (j + 1) / 4), P(i, (j + 1) / 4), W0, [[i / 2.25, j * 1.8], [(i + 1) / 2.25, j * 1.8], [(i + 1) / 2.25, j * 1.8 + 1.8], [i / 2.25, j * 1.8 + 1.8]], W0, null);
    for (let j = 0; j <= 4; j++) { const k = r * waist(j / 4), Y1 = y + 6 + hh * j / 4; put(disc, x, Y1, z, 0, k * 1.12, 0.5, k * 1.12, TRIM, wash(TRIM, 0.45)); put(cyl, x, Y1 - 0.35, z, 0, k * 1.1, 0.16, k * 1.1, AMB, g(AMB)); }
    dome(x, y + 6.6 + hh, z, r * 0.92, 1);
  };
  const palace = (cx, cz, y) => { // the hotel on the crest: a tall portal with a glowing lattice, arcaded wings, five domes, a fountain court
    dim = 1.15; const C = L('#f4e2c4'); plots.push([cx, cz, 104, 46]);
    for (const e of [-1, 1]) {
      const x = cx + e * 30, w = 34, h = 15.2, F = body(x, cz, w, 16, y - 4, y + h, C, 0.75, 0.2); arcade(F[0], y, 8, 5.4, 1); windows(F[0], y + 7, 9, 1, 1.25, 2.9, null, 1); windows(F[0], y + 11.4, 9, 1, 1.1, 2.4, null, 0);
      for (const k of [0, 1, 2]) { band(F[k], y + 5.9, 0.35, 0.2, TRIM, 0.6); band(F[k], y + h - 0.4, 0.5, 0.6, AMB, 0.9, 0.6); }
      grad([x - w / 2, y + h, cz - 8], [x + w / 2, y + h, cz - 8], [x + w / 2, y + h, cz + 8], [x - w / 2, y + h, cz + 8], C, 0.1, 0.1, [0, 1, 0]);
      const tx = cx + e * 47, S = body(tx, cz, 10, 18, y - 4, y + 19, C, 0.75, 0.2)[0]; lat(S.at(-3.4, y + 6, 0.1), S.at(3.4, y + 6, 0.1), S.at(3.4, y + 16.5, 0.1), S.at(-3.4, y + 16.5, 0.1), 1.6, 2.5); arcade(S, y, 2, 5, 1); band(S, y + 18.6, 0.5, 0.5, AMB, 0.9, 0.5);
      dome(tx, y + 19.6, cz, 5.2, 1); dome(cx + e * 22, y + 15.8, cz - 1, 3.6, 1);
    }
    const P = body(cx, cz - 2, 26, 18, y - 4, y + 27, C, 0.8, 0.3)[0], o = 0.12, B = L('#0f5f66');
    for (const e of [-1, 1]) lat(P.at(e * 10.9 - 1.7, y + 0.5, o), P.at(e * 10.9 + 1.7, y + 0.5, o), P.at(e * 10.9 + 1.7, y + 25.6, o), P.at(e * 10.9 - 1.7, y + 25.6, o), 0.8, 6);
    lat(P.at(-9.2, y + 21.6, o), P.at(9.2, y + 21.6, o), P.at(9.2, y + 25.6, o), P.at(-9.2, y + 25.6, o), 4.4, 1);
    on(P, SH.winFine[1], 0, y, 0.16, 17.6, 10.6, 1, TRIM, wash(TRIM, 0.7)); on(P, SH.winFine[1], 0, y, 0.24, 16, 10.1, 1, TQ, g(B, 0.7)); lat(P.at(-6, y + 7.4, 0.32), P.at(6, y + 7.4, 0.32), P.at(6, y + 13, 0.32), P.at(-6, y + 13, 0.32), 3, 1.4);
    on(P, SH.winFine[1], 0, y, 0.4, 5, 3.6, 1, LIT[1], g(LIT[1])); for (const l of [-5.6, 5.6]) on(P, SH.winFine[1], l, y, 0.4, 3.2, 2.7, 1, LIT[0], g(LIT[0], 0.9));
    band(P, y + 26.4, 0.6, 0.6, AMB, 1, 0.6); dome(cx, y + 27.4, cz + 2, 9, 1); for (const e of [-1, 1]) turret(cx + e * 13, cz - 11, 1.5, y - 2, y + 29, C, false);
    for (let k = 0; k < 4; k++) put(disc, cx, y - 0.2 + k * 0.5, cz - 21, 0, 5.2 - k * 1.35, 0.5, 5.2 - k * 1.35, k % 2 ? CYAN : TRIM, k % 2 ? g(CYAN, 0.8) : wash(TRIM, 0.4)); put(tree, cx, y + 3.4, cz - 21, 0, 0.35, 4.4, 0.35, CYAN, g(CYAN, 0.7));
    for (let k = -40; k <= 40; k += 10) { if (Math.abs(k) > 14) { cypress(cx + k, cz - 12.5); parasol(cx + k + 4, y, cz - 15); } glows.push([cx + k, y + 0.35, cz - 15, 9, 8, '#ffc070', 0.5]); } glows.push([cx, y + 0.4, cz - 21, 9, 9, '#48d8ff', 0.5]);
  };

  // --- the town ---
  plots.push([LOOK.x, LOOK.z - 1.5, LOOK.r * 2 + 2, 24]);
  palace(-120, 1531, 42.2);
  for (const [x, z, h] of [[-300, 1545, 46], [30, 1530, 40], [-215, 1600, 54], [-20, 1605, 50]]) lantern(x, z, h);
  for (const [x, z] of [[-150, 1468], [-190, 1468.5], [-160, 1424.5], [-197, 1424], [-150, 1380.5], [-187, 1380], [-157, 1336.5]]) cafe(x, z);
  for (const [x, z] of [[-254, 1470], [-90, 1424], [-254, 1382], [-92, 1338], [-92, 1466], [-254, 1424]]) villa(x, z);
  for (let z = 1320; z < 1500; z += 22) for (let x = -458 + R() * 8; x < 62; x += 8) { const q = R(); if (q < 0.42) villa(x, z); else if (q < 0.82) mansion(x, z, 2 + Math.floor(R() * 2)); else terraces(x, z, 4); }
  for (let z = 1524; z < 1650; z += 27) for (let x = -440 + R() * 8; x < 62; x += 9) {
    const q = R(); if (R() < 0.16) { ghostEnd(); if (near(x, z)[0] > 14) { cypress(x, z); cypress(x + 3, z + 2); cypress(x - 3, z + 1); plots.push([x, z, 9, 8]); } continue; }
    if (q < 0.2) villa(x, z); else if (q < 0.8) mansion(x, z); else terraces(x, z, 6);
  }
  ghostEnd(); dim = 1;

  // --- the marina ---
  const yacht = (x, z, ry, len) => {
    const f = (d) => [x + Math.cos(ry) * d, z - Math.sin(ry) * d], H = len * 0.07, pw = L('#f7f2ea'), nv = pk([L('#16233f'), pw, pw]), big = len > 30;
    put(hull, x, -0.6, z, ry, len, H + 0.6, len, nv, g(nv, 0.14)); put(hull, x, H - 0.35, z, ry, len * 1.012, 0.35, len * 1.012, pw, wash(pw, 0.4)); put(hull, x, H * 0.5, z, ry, len * 1.004, 0.12, len * 1.004, AMB, g(AMB, 0.8));
    let y = H; for (let k = 0; k < (big ? 3 : 2); k++) { const l = len * (0.62 - k * 0.14), [ax, az] = f(-len * (0.09 + k * 0.03)), hh = big ? 2.5 : 1.7, c = LIT[k % 3]; put(hull, ax, y, az, ry, l, hh, l * 0.86, pw, wash(pw, 0.22)); put(hull, ax, y + hh * 0.34, az, ry, l * 1.006, hh * 0.38, l * 0.87, c, g(c, 0.75)); put(hull, ax, y + hh, az, ry, l * 1.08, 0.16, l * 0.95, pw, wash(pw, 0.35)); y += hh + 0.16; }
    const [mx, mz] = f(-len * 0.16); put(unit, mx, y + 0.9, mz, ry, 0.9, 1.8, 0.2, pw); put(unit, mx, y + 1.8, mz, ry, 0.35, 0.14, 1.6, pw); put(gem, mx, y + 2.3, mz, 0, 0.22, 0.22, 0.22, RED, g(RED));
    if (big) { const [px, pz] = f(-len * 0.4); put(disc, px, H + 0.12, pz, ry, 1.8, 0.1, 1.2, CYAN, g(CYAN, 0.8)); }
    glows.push([x, -0.28, z, len * 0.62, len * 0.34, pk(['#3fc8ff', '#58e0ff', '#ffb468']), 0.6]);
  };
  for (let x = -372; x < -25; x += 15) { yacht(x + R() * 3, 1218 - R() * 3, Math.PI / 2 + (R() - 0.5) * 0.05, 16 + R() * 9); if (R() < 0.75) yacht(x + R() * 4, 1142 + R() * 3, -Math.PI / 2, 14 + R() * 8); }
  yacht(-250, 1180, 0.05, 44); yacht(-120, 1178, Math.PI + 0.06, 38); yacht(-330, 1020, -0.2, 46); yacht(205, 1190, 2.2, 48);
  for (let x = -380; x <= -18; x += 14) for (const z of [1129.5, 1230.5]) { put(unit, x, 1.8, z, 0, 0.12, 3.6, 0.12, POLE); put(unit, x, 3.7, z, 0, 0.4, 0.4, 0.4, WARM, g(WARM)); glows.push([x, 0.13, z, 5, 5, '#ffbe78', 0.5], [x, -0.27, z + (z < 1180 ? 13 : -13), 1.3, 15, '#ffb768', 0.5]); }
  { const [x0, z0, x1, z1] = MARINA; for (const [a, b, n] of [[[x0, z0], [x1, z0], [0, 0, 1]], [[x0, z1], [x1, z1], [0, 0, -1]], [[x0, z0], [x0, z1], [1, 0, 0]], [[x1, z0], [x1, z1], [-1, 0, 0]]]) quad([a[0], -1.5, a[1]], [b[0], -1.5, b[1]], [b[0], 0.03, b[1]], [a[0], 0.03, a[1]], CONC, W0, n); rect(x0, z0, x1, z1); }

  buildNightLife({ put, quad, grad, detail, into, yacht, bush, lattice, glows, rect, taken, wash, g, L, SH, Z4, ground, C: { WARM, AMB, POLE, STONE, TRIM, DARK, TQ } });

  // --- palms ---
  const PG = roamPalmGeo(), TR = L('#5a4636'), LF = L('#4a6b3e'), palm = (x, z, y) => { const s = 0.8 + R() * 0.4, r = R() * 6; if (x < -200 && PASS.near(x, z)[0] < 12) return; if (Math.abs(x - LOOK.x) < 19 && z > 1452 && z < LOOK.road) return; /* the lookout's view stays open */ put(PG.trunk, x, y, z, r, s, s, s, TR); put(PG.leaves, x, y, z, r, s, s, s, LF); };
  for (let i = 430; i < RD.length - 40; i += 17) { const [x, z] = off(RD[i], i % 2 ? 8.8 : -8.8); if (near(x, z)[0] > 8) palm(x, z, ground(x, z)); }
  for (let i = 0; i < 80; i++) { const x = -262 + R() * 175, z = 1318 + R() * 170; if (near(x, z)[0] > 10) palm(x, z, ground(x, z) - 0.2); }

  // --- the hillside; its light is baked into the vertices: the bay's moonlight plus the glow of the road and the houses ---
  const X0 = -486, X1 = 104, ZA = 1296, ZB = 1704, st = 4.2, nx = Math.ceil((X1 - X0) / st), nz = Math.ceil((ZB - ZA) / st), pos = [], idx = [], col = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + i * st, z = ZA + j * st; pos.push(x, ground(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  const N = tg.attributes.normal, c0 = L('#2f3a34'), c1 = L('#4b4340'), A = L('#ffa050');
  for (let i = 0; i < N.count; i++) {
    const x = pos[i * 3], z = pos[i * 3 + 2], rock = smooth01((0.93 - N.getY(i)) / 0.12), moon = 0.55 + 0.6 * Math.max(0, -N.getZ(i) * 0.5 + N.getY(i) * 0.3);
    let w = 0.42 * Math.exp(-Math.max(0, near(x, z)[0] - 5) / 7);
    for (const q of plots) { if (q[4]) continue; const e = Math.hypot(Math.max(0, Math.abs(q[0] - x) - q[2] / 2), Math.max(0, Math.abs(q[1] - z) - q[3] / 2)); if (e < 14) w = Math.max(w, 0.2 * Math.exp(-e / 5)); }
    for (let k = 0; k < 3; k++) col.push((c0[k] + (c1[k] - c0[k]) * rock) * moon * 1.4 + A[k] * w * 0.6);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const slope = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true }));
  // pools of light: one additive mesh, faded in with the night
  const gp = [], gu = [], gc = [], gi = [];
  glows.forEach(([x, y, z, a, b, c, k, sx = 0, sz = 0]) => {
    const C = L(c), fork = FORK.close(x, z) && [[-a, -b], [a, -b], [a, b], [-a, b], [0, 0]].some(([i, j]) => FORK.w(x + i, z + j) > 0), n = fork ? 4 : 1, o = gp.length / 3; // at the junction they follow the road
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, w = j / n * 2 - 1, px = x + u * a, pz = z + w * b, l = y + u * a * sx + w * b * sz; gp.push(px, fork ? FORK.lay(px, pz, l - 0.2) + 0.2 : l, pz); gu.push(i / n, j / n); gc.push(C[0] * k, C[1] * k, C[2] * k); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = o + j * (n + 1) + i, p = q + n + 1; gi.push(q, p + 1, q + 1, q, p, p + 1); }
  });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2)); gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); gg.setIndex(gi);
  const glow = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.renderOrder = 2;
  world.girih = new THREE.MeshBasicMaterial({ map: girihTexture(), side: THREE.DoubleSide, color: new THREE.Color(0.95, 0.78, 0.62) }); const girih = lattice.mesh(world.girih, false);
  const whole = new THREE.Group(); whole.add(slope, glow, girih); group.add(whole);
  for (const [c, t] of tiers) c.tiers = t;
  mm.push({ k: 'hill', x0: -462, z0: 1300, x1: 80, z1: 1672 }, { k: 'basin', x0: MARINA[0], z0: MARINA[1], x1: MARINA[2], z1: MARINA[3] });
  world.hill = { whole, slope, glow, lamps, cells: [...cells.values()], houses: plots.filter((q) => !q[4]).length, meshes: [] };
}
// the detail cells become meshes once the shared city material exists
function finishHill(cityMat, group) {
  finishNightLife(cityMat, group);
  const h = world.hill; for (const c of h.cells) { const m = c.b.mesh(cityMat); m.visible = false; group.add(m); h.meshes.push([m, c.x, c.z]); c.b = null; } h.cells = null;
}
const HILL_NEAR = 125; // metres at which a detail cell appears; shrinks with the frame budget (LOD.k)
function hillFrame() {
  const h = world.hill, c = camera.position, far = c.z > 700; h.whole.visible = far;
  for (const e of h.meshes) { const d = far ? Math.hypot(e[1] - c.x, e[2] - c.z) : Infinity, r = HILL_NEAR * clamp(LOD.k, 0.45, 1.15); e[0].visible = d < (e[0].visible ? r * 1.1 : r); }
}
