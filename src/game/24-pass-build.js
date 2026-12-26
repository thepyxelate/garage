/* ---- drawing the mountain pass ----
   Nobody sees the pass from the city, so it is not built while the city loads: buildPass is a generator that passWork
   runs a few milliseconds a frame once you are driving (all at once if you get close before it is done). The night light
   is baked into the vertices: the moon on the slopes, lamp light on the ground and on the tunnel's walls. */
const passFx = { group: null, chunks: [], mists: [], lamps: [], lake: null, edge: null, job: null, ready: false, time: { value: 0 }, flash: { value: 0 } };
function* buildPass() {
  const { RD, BOWL, TUN, VIA, FALL, GAL, W, at } = PASS, SH = hillShapes(), { unit, cyl, cone, gem } = SH, L = (h) => lin(h), W0 = [0, 0, 0, 0], Z4 = [[0, 0], [0, 0], [0, 0], [0, 0]], g = (c, k = 1) => [c[0] * k, c[1] * k, c[2] * k, 1];
  const F = passFx, group = new THREE.Group(); let sd = 4177; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pk = (a) => a[Math.floor(R() * a.length)];
  const C = { WARM: L('#ffdba0'), AMB: L('#ffb04a'), COOL: L('#dfe9ff'), POLE: L('#2a2a33'), STONE: L('#8f7d6c'), DSTONE: L('#5b5360'), CREAM: L('#e9d6b6'), TQ: L('#2fb7ae'), GRAVEL: L('#3b3838'), STEEL: L('#8f98a6'), YEL: L('#ffc02a'), DARK: L('#141722'), GOLD: L('#e2ab4e'), ROOF: L('#8a4630') };
  // geometry goes into 150 m cells: s things in the city's material, r road, tr trees
  const cells = new Map(), CELL = 150, cell = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = i * 1000 + j; if (!cells.has(k)) cells.set(k, { s: new GeoBuf(), r: new GeoBuf(), tr: [] }); return cells.get(k); };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), YU = new THREE.Vector3(0, 1, 0);
  const put = (geo, x, y, z, ry, sx, sy, sz, col, win = W0) => { M.compose(V.set(x, y, z), Q.setFromAxisAngle(YU, ry), S3.set(sx, sy, sz)); cell(x, z).s.geo(geo, M, col, win); };
  const quad = (a, b, c, d, col, win = W0, n = null) => cell(a[0], a[2]).s.quad(a, b, c, d, col, Z4, win, n);
  const lit = (P, col, E, n) => { const B = cell(P[0][0], P[0][2]).s, v = P.map((p, i) => B.vert(p[0], p[1], p[2], n[0], n[1], n[2], col, 0, 0, [col[0] * E[i][0], col[1] * E[i][1], col[2] * E[i][2], 1])); B.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); }; // a quad with its own light at every corner
  const off = (p, l, y = 0) => [p.x - Math.sin(p.h) * l, p.y + y, p.z + Math.cos(p.h) * l], laid = (p, l, y) => { const q = off(p, l); q[1] = FORK.lay(q[0], q[2], q[1]) + y; return q; };
  const glows = [], lattice = new GeoBuf(), pool = new GeoBuf(), inTun = (s) => s > TUN[0] && s < TUN[1], inVia = (s) => s > VIA[0] && s < VIA[1], inGal = (s) => s > GAL[0] && s < GAL[1];
  const V0 = rowV(0, 0), V1 = rowV(0, 1), P0 = rowV(3, 0.05), P1 = rowV(3, 0.95), H = W / 2, last = RD.length - 1, END = last - 5;
  const lampAt = (p, e) => {
    const slope = (at(p.s + 2).y - at(p.s - 2).y) / 4, b = off(p, 6.9 * e), t = off(p, 4.7 * e, 6.3), m = off(p, 5.8 * e, 6.45), q = off(p, 2.8 * e); if (FORK.open(b[0], b[2], PASS.road)) return;
    put(unit, b[0], b[1] + 3.2, b[2], 0, 0.17, 6.7, 0.17, C.POLE); put(unit, m[0], m[1], m[2], -p.h, 0.14, 0.12, 2.4, C.POLE); put(SH.domeS, t[0], t[1] + 0.1, t[2], 0, 0.55, 0.5, 0.55, C.TQ, g(C.TQ, 0.3)); put(unit, t[0], t[1] - 0.02, t[2], -p.h, 0.7, 0.2, 0.55, C.WARM, g(C.WARM));
    glows.push([q[0], q[1] + 0.2, q[2], 12, 12, '#ffb56a', 0.36, slope * Math.cos(p.h), slope * Math.sin(p.h)]); F.lamps.push([t[0], t[1], t[2], off(p, 0), p.h, slope, '#ffbe78', 1]);
  };
  const steel = (a, b, l0, l1, r) => { for (const [y0, y1] of [[0.42, 0.56], [0.62, 0.76]]) quad(laid(a, l0, y0), laid(b, l1, y0), laid(b, l1, y1), laid(a, l0, y1), C.STEEL, W0, r); const q = laid(a, l0 * 1.02, 0.35); put(unit, q[0], q[1], q[2], -a.h, 0.1, 0.9, 0.1, C.POLE); };

  // --- road, verges and what stands along them: a wall on the hillside, a steel rail over the drop, a parapet on the viaduct ---
  for (let i = 0; i < last;) {
    const a = RD[i], j = Math.min(last, i + (Math.abs(a.k) > 0.004 || a.s < 60 ? 3 : 5)), b = RD[j], n = [-Math.sin(a.h), 0, Math.cos(a.h)], up = passUp(a.s), T = inTun(a.s), Vi = inVia(a.s), Ga = inGal(a.s), plain = a.s < 46;
    cell(a.x, a.z).r.quad(laid(a, -H, plain ? 0.055 : 0.07), laid(b, -H, plain ? 0.055 : 0.07), laid(b, H, plain ? 0.055 : 0.07), laid(a, H, plain ? 0.055 : 0.07), W0, [[a.s / 16, plain ? P0 : V0], [b.s / 16, plain ? P0 : V0], [b.s / 16, plain ? P1 : V1], [a.s / 16, plain ? P1 : V1]], W0, [0, 1, 0]);
    for (const e of [-1, 1]) {
      const f = [n[0] * e, 0, n[2] * e], r = [-f[0], 0, -f[2]], mid = off(RD[(i + j) >> 1], (H + 0.2) * e); if (a.s < 70 && FORK.open(mid[0], mid[2], PASS.road)) continue;
      quad(laid(a, (H - 0.2) * e, 0.03), laid(b, (H - 0.2) * e, 0.03), laid(b, 7.6 * e, -0.02), laid(a, 7.6 * e, -0.02), C.GRAVEL, W0, [0, 1, 0]); // starts under the asphalt, so no crack shows between them
      if (!T) quad(laid(a, 7.6 * e, -0.02), laid(b, 7.6 * e, -0.02), laid(b, 9.4 * e, -3), laid(a, 9.4 * e, -3), C.GRAVEL, W0, f);
      if (T || Ga || a.s > END - 4) continue;
      if (Vi) { quad(off(a, 6.4 * e), off(b, 6.4 * e), off(b, 6.4 * e, 0.95), off(a, 6.4 * e, 0.95), C.STONE, W0, r); quad(off(a, 7 * e, -2), off(b, 7 * e, -2), off(b, 7 * e, 0.95), off(a, 7 * e, 0.95), C.STONE, g(C.AMB, 0.1), f); quad(off(a, 6.4 * e, 0.95), off(b, 6.4 * e, 0.95), off(b, 7 * e, 0.95), off(a, 7 * e, 0.95), C.WARM, g(C.AMB, 0.75), [0, 1, 0]); }
      else if (e * up > 0.35) { const hh = 1.5 + 0.5 * Math.sin(a.s * 0.05), h2 = 1.5 + 0.5 * Math.sin(b.s * 0.05); quad(laid(a, 7.4 * e, -0.2), laid(b, 7.4 * e, -0.2), laid(b, 7.7 * e, h2), laid(a, 7.7 * e, hh), C.STONE, W0, r); quad(laid(a, 7.7 * e, hh), laid(b, 7.7 * e, h2), laid(b, 9.2 * e, h2 + 0.1), laid(a, 9.2 * e, hh + 0.1), C.DSTONE, W0, [0, 1, 0]); }
      else steel(a, b, 6.6 * e, 6.6 * e, r);
    }
    if (Vi) quad(off(a, -7, -2), off(b, -7, -2), off(b, 7, -2), off(a, 7, -2), C.DSTONE, W0, [0, -1, 0]);
    i = j; if (i % 40 < 5) yield;
  }
  { // the link to the serpentine
    const K = FORK.link, S = K.pts.map(([x, z], i) => { const [a, b] = [K.pts[Math.max(0, i - 1)], K.pts[Math.min(K.pts.length - 1, i + 1)]]; return { x, z, y: FORK.plane(x, z), h: Math.atan2(b[1] - a[1], b[0] - a[0]), s: K.cum[i] }; });
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1], b = S[i]; cell(a.x, a.z).r.quad(laid(a, -H, 0.04), laid(b, -H, 0.04), laid(b, H, 0.04), laid(a, H, 0.04), W0, [[a.s / 16, P0], [b.s / 16, P0], [b.s / 16, P1], [a.s / 16, P1]], W0, [0, 1, 0]);
      const m = off(a, -(H + 0.2)); if (FORK.open(m[0], m[2], K)) continue; const r = [-Math.sin(a.h), 0, Math.cos(a.h)]; steel(a, b, -6.2, -6.2, r); quad(laid(a, 0.2 - H, 0), laid(b, 0.2 - H, 0), laid(b, -7.6, -0.6), laid(a, -7.6, -0.6), C.GRAVEL, W0, [0, 1, 0]);
    }
  }
  // the mouth on the ring highway: the road widens to meet its edge
  { const a = RD[last - 14], b = RD[last - 1], z = a.z; cell(a.x, z).r.quad([a.x, 0.05, z - H], [b.x + 1, 0.05, z - H - 7], [b.x + 1, 0.05, z + H + 7], [a.x, 0.05, z + H], W0, [[0, P0], [1, P0], [1, P1], [0, P1]], W0, [0, 1, 0]); }
  for (let s = 14; s < END - 6; s += 12) { // reflectors: amber on the right, white on the left. They draw the next bend in the dark
    const p = at(s); if (inTun(s)) continue; for (const e of [-1, 1]) { const wall = e * passUp(s) > 0.35, q = off(p, (wall ? 7.2 : 6.5) * e, wall ? 0.9 : 0.86), c = e > 0 ? C.AMB : C.COOL; if ((inGal(s) && e > 0) || (s < 70 && FORK.open(q[0], q[2], PASS.road))) continue; put(unit, q[0], q[1], q[2], -p.h, 0.16, 0.16, 0.12, c, g(c)); }
  }
  for (let s = 40; s < END - 10; s += 38) { const p = at(s); if (inTun(s) || inGal(s) || inVia(s)) continue; if (Math.abs(p.k) > 0.006 || s < 120 || s > 3600) lampAt(p, p.k ? -Math.sign(p.k) : 1); }
  for (let s = VIA[0] + 12; s < VIA[1]; s += 52) { lampAt(at(s), 1); lampAt(at(s + 26), -1); }
  for (let s = 0; s < last; s += 15) { // chevrons on the outside of the tight bends
    const p = at(s); if (Math.abs(p.k) < 0.0085 || inTun(s) || inGal(s)) continue; const e = -Math.sign(p.k), q = off(p, 8.1 * e, 1.5); put(unit, q[0], q[1], q[2], -p.h, 1.5, 0.9, 0.12, C.DARK);
    for (const o of [-0.35, 0.1]) { const w = off(p, 8.02 * e, 1.5); put(unit, w[0] + Math.cos(p.h) * o, w[1], w[2] + Math.sin(p.h) * o, -p.h, 0.26, 0.74, 0.16, C.YEL, g(C.YEL, 0.75)); }
  }
  yield;
  // --- the gallery: a pointed arcade on the open side, a roof the waterfall jumps over ---
  for (let s = GAL[0]; s < GAL[1] - 1; s += 8) {
    const a = at(s), m = at(s + 4), b = at(s + 8), n = [-Math.sin(m.h), 0, Math.cos(m.h)], q = off(m, 7.1), RH = 7.2;
    put(SH.bay[1], q[0], q[1] - 0.2, q[2], -m.h, 8.15, RH / 1.45, 7, C.CREAM);
    for (const [l0, l1, y0, y1, nn, c, e0, e1] of [[-8, -8, 0, RH, n, C.STONE, 0.16, 0.5], [-8, 8.4, RH, RH, [0, -1, 0], C.CREAM, 0.34, 0.26]]) { const E = [e0, e0, e1, e1].map((e) => [e, e * 0.62, e * 0.34]); lit([off(a, l0, y0), off(b, l0, y0), off(b, l1, y1), off(a, l1, y1)], c, E, nn); }
    quad(off(a, -17, RH + 1), off(b, -17, RH + 1), off(b, 8.6, RH + 1), off(a, 8.6, RH + 1), C.DSTONE, W0, [0, 1, 0]);
    quad(off(a, 8.6, RH - 0.2), off(b, 8.6, RH - 0.2), off(b, 8.6, RH + 1), off(a, 8.6, RH + 1), C.TQ, g(C.TQ, 0.55), n);
    quad(off(a, 8.1, -0.2), off(b, 8.1, -0.2), off(b, 9, -30), off(a, 9, -30), C.STONE, g(C.TQ, 0.035), n);
    const l = off(m, 0, RH - 0.15), f = off(m, 0); put(unit, l[0], l[1], l[2], -m.h, 2.6, 0.14, 0.5, C.WARM, g(C.WARM)); F.lamps.push([l[0], l[1], l[2], f, m.h, 0.02, '#ffc88a', 0.8]); glows.push([f[0], f[1] + 0.16, f[2], 9, 9, '#ffb870', 0.24, 0, 0]);
  }
  yield;
  // --- the tunnel: light falls off between the lamps, baked into the lining ---
  {
    const prof = [[-7, 0], [-7, 1.7], [-7, 3.4]]; for (let i = 1; i < 9; i++) { const a = Math.PI - i / 9 * Math.PI; prof.push([Math.cos(a) * 7, 3.4 + Math.sin(a) * 4.2]); } prof.push([7, 3.4], [7, 1.7], [7, 0]);
    const glow = (s) => { const d = Math.abs(((s - TUN[0]) % 14) - 7) / 7; return 0.2 + 0.62 * (1 - d) ** 2; };
    for (let s = TUN[0]; s < TUN[1] - 0.5; s += 3.5) {
      const a = PASS.at(s), b = PASS.at(s + 3.5), ea = glow(s), eb = glow(s + 3.5);
      for (let k = 0; k < prof.length - 1; k++) {
        const [l0, y0] = prof[k], [l1, y1] = prof[k + 1], low = k === 0 || k === prof.length - 2, h = (y, e) => { const v = e * (0.5 + 0.09 * y) * (low ? 1.1 : 0.62); return [v, v * 0.72, v * (low ? 0.8 : 0.42)]; }, mx = (l0 + l1) / 2, my = (y0 + y1) / 2 - 3;
        lit([off(a, l0, y0), off(b, l0, y0), off(b, l1, y1), off(a, l1, y1)], low ? C.TQ : C.CREAM, [h(y0, ea), h(y0, eb), h(y1, eb), h(y1, ea)], [Math.sin(a.h) * mx / 8, -my / 8, -Math.cos(a.h) * mx / 8]);
      }
      for (const e of [-1, 1]) lit([off(a, 6.96 * e, 1.62), off(b, 6.96 * e, 1.62), off(b, 6.96 * e, 1.8), off(a, 6.96 * e, 1.8)], C.GOLD, Array(4).fill([1.1, 1.05, 0.9]), [0, 1, 0]);
      const id = [[a, -5.6, ea], [b, -5.6, eb], [b, 5.6, eb], [a, 5.6, ea]].map(([p, l, e]) => { const q = off(p, l, 0.13), v = e * 0.2; return pool.vert(q[0], q[1], q[2], 0, 1, 0, [v, v * 0.66, v * 0.36], 0, 0, W0); }); pool.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
    }
    for (let s = TUN[0] + 7; s < TUN[1]; s += 14) { const p = at(s), q = off(p, 0, 7); for (const e of [-1, 1]) { const w = off(p, 2.6 * e, 7.05); put(unit, w[0], w[1], w[2], -p.h, 5, 0.12, 0.3, C.WARM, g(C.WARM)); } F.lamps.push([q[0], q[1], q[2], off(p, 0), p.h, 0, '#ffd09a', 0.9]); }
    yield;
    // portals: a tall tiled frame with a pointed arch, like the palace gate
    const path = (P, o) => { P.forEach(([x, y], i) => o[i ? 'lineTo' : 'moveTo'](x, y)); o.closePath(); return o; };
    const sh = path([[-17, -4], [17, -4], [17, 13], [11, 13], [11, 19], [-11, 19], [-11, 13], [-17, 13]], new THREE.Shape()), ho = new THREE.Path(); ho.moveTo(-7, -3.9); ho.lineTo(7, -3.9); ho.lineTo(7, 3.4); ho.quadraticCurveTo(6.6, 8, 0, 11.6); ho.quadraticCurveTo(-6.6, 8, -7, 3.4); ho.closePath(); sh.holes.push(ho);
    const fr = path([[-9.6, 0], [-7.9, 0], [-7.9, 13.2], [7.9, 13.2], [7.9, 0], [9.6, 0], [9.6, 17.6], [-9.6, 17.6]], new THREE.Shape()), lun = path([[-9, 0], ...prof, [9, 0], [9, 12.5], [-9, 12.5]], new THREE.Shape());
    const wall = new THREE.ExtrudeGeometry(sh, { depth: 2.5, bevelEnabled: false, curveSegments: 6 }), frames = [[new THREE.ShapeGeometry(fr), 1.06], [new THREE.ShapeGeometry(lun), -0.4]]; // the frame, and the field between the arch and the lining
    for (const [s, dir] of [[TUN[0], -1], [TUN[1], 1]]) {
      const p = at(s), ry = -p.h + dir * Math.PI / 2, fx = Math.cos(p.h) * dir, fz = Math.sin(p.h) * dir; put(wall, p.x - fx * 1.5, p.y, p.z - fz * 1.5, ry, 1, 1, 1, C.CREAM, [0.055, 0.034, 0.018, 1]);
      for (const [geo, o] of frames) {
        const fp = geo.attributes.position; M.compose(V.set(p.x + fx * o, p.y, p.z + fz * o), Q.setFromAxisAngle(YU, ry), S3.set(1, 1, 1)); lattice.geo(geo, M, W0, W0);
        for (let i = 0, b = lattice.v - fp.count; i < fp.count; i++) { lattice.u[(b + i) * 2] = fp.getX(i) / 4.4; lattice.u[(b + i) * 2 + 1] = fp.getY(i) / 4.4; } // the pattern runs on at one scale
      }
      for (const e of [-1, 1]) { const q = off(p, 14 * e); put(SH.dome, q[0] + fx, q[1] + 13, q[2] + fz, 0, 2.6, 2.8, 2.6, C.TQ, g(C.TQ, 0.42)); put(gem, q[0] + fx, q[1] + 17, q[2] + fz, 0, 0.3, 0.6, 0.3, C.GOLD, g(C.GOLD)); lampAt(at(s + dir * 14), e); }
      glows.push([p.x + fx * 7, p.y + 0.2, p.z + fz * 7, 15, 15, '#ffb060', 0.26, 0, 0]);
      for (let k = 0; k < 5; k++) { const a = at(s - dir * (0.5 + k * 5.1)), b = at(s - dir * (0.5 + (k + 1) * 5.1)); for (const [l0, y0, l1, y1] of [[-22, 6, -13, 12.6], [-13, 12.6, 0, 14.6], [0, 14.6, 13, 12.6], [13, 12.6, 22, 6]]) quad(off(a, l0, y0), off(b, l0, y0), off(b, l1, y1), off(a, l1, y1), L('#3c4a42'), [0.012, 0.018, 0.03, 1], [0, 1, 0]); } // the outside of the tube closes the hole in the ground
    }
  }
  // --- the viaduct on pointed arches ---
  for (let s = VIA[0]; s < VIA[1] - 10; s += 26) {
    const a = at(s), b = at(s + 26), y = (a.y + b.y) / 2 - 2, ang = -Math.atan2(b.z - a.z, b.x - a.x);
    put(SH.bay[1], (a.x + b.x) / 2 - Math.sin(ang) * 4.5, y - 58, (a.z + b.z) / 2 - Math.cos(ang) * 4.5, ang, Math.hypot(b.x - a.x, b.z - a.z) + 0.2, 58 / 1.45, 75, C.STONE, [0.03, 0.024, 0.03, 1]);
    for (const e of [-1, 1]) { const q = off(a, 5.2 * e, -8); put(gem, q[0], q[1], q[2], 0, 0.4, 0.7, 0.4, C.AMB, g(C.AMB)); }
  }
  yield;
  // --- the village on the lake, with its lit dome ---
  {
    const { x: vx, z: vz, y: lake } = passLake, water = new THREE.Mesh(new THREE.CircleGeometry(230, 48), new THREE.MeshStandardMaterial({ color: '#0a1c30', emissive: '#0b1930', roughness: 0.05, metalness: 0.7, envMapIntensity: 0.6 })); water.rotation.x = -Math.PI / 2; water.position.set(vx, lake, vz); group.add(water); F.lake = water;
    const homes = []; for (let t = 0; t < 900 && homes.length < 64; t++) {
      const a = R() * 6.283, r = 105 + R() * 130, x = vx + Math.cos(a) * r / 0.8, z = vz + Math.sin(a) * r, y = passGround(x, z); if (y < lake + 0.8 || y > lake + 34 || PASS.near(x, z)[0] < 26 || homes.some((q) => Math.hypot(q[0] - x, q[1] - z) < 12)) continue; homes.push([x, z]);
      const w = 4 + R() * 2.5, dd = 3.4 + R() * 1.6, h = 4.2 + R() * 3.5, ry = Math.atan2(vz - z, vx - x), cx = Math.cos(ry), cz = Math.sin(ry), c = L(pk(['#e9d3b0', '#d9b48c', '#cfc3b8', '#c98f6a'])); put(unit, x, y + h / 2 - 1, z, -ry, dd * 2, h + 2, w * 2, c, [c[0] * 0.09, c[1] * 0.06, c[2] * 0.05, 1]); put(cone, x, y + h + 1.3, z, -ry + 0.785, w * 1.35, 2.8, w * 1.35, C.ROOF);
      for (const k of [-0.5, 0, 0.5]) { if (R() < 0.25) continue; put(unit, x + cx * (dd + 0.05) - cz * k * w * 1.3, y + h * 0.62, z + cz * (dd + 0.05) + cx * k * w * 1.3, -ry, 0.12, 1.5, 1.1, C.WARM, g(pk([C.AMB, C.WARM, L('#ff9a48')]))); }
      glows.push([x + cx * 6, y + 0.4, z + cz * 6, 9, 9, '#ffa04a', 0.3, 0, 0]); F.lamps.push([x + cx * 5, y + h * 0.6, z + cz * 5, [x, lake, z], 0, 0, '#ffae62', 1.6, 'lake']);
    }
    const q = off(at((VIA[0] + VIA[1]) / 2 + 20), 178), [mx, , mz] = q, my = passGround(mx, mz); put(unit, mx, my + 4, mz, 0.4, 17, 12, 17, C.CREAM, [0.16, 0.1, 0.05, 1]); put(SH.dome, mx, my + 10, mz, 0, 7.4, 8, 7.4, C.TQ, g(C.TQ, 0.55)); put(gem, mx, my + 21, mz, 0, 0.5, 1, 0.5, C.GOLD, g(C.GOLD));
    for (const e of [-1, 1]) { put(cyl, mx + e * 13, my + 11, mz - 3, 0, 1.5, 26, 1.5, C.CREAM, [0.2, 0.13, 0.07, 1]); put(SH.domeS, mx + e * 13, my + 24, mz - 3, 0, 1.9, 2.2, 1.9, C.TQ, g(C.TQ, 0.6)); } glows.push([mx, my + 1, mz, 34, 34, '#ffb060', 0.45, 0, 0]);
  }
  yield;
  // --- the ground: an 8 m grid, coloured by slope and height ---
  const st = 8, X0 = -1650, X1 = -170, ZA = 300, ZB = 2630, nx = Math.round((X1 - X0) / st), nz = Math.round((ZB - ZA) / st), N = nx + 1, HT = new Float32Array(N * (nz + 1)), LP = new Float32Array(N * (nz + 1)), hq = (i, j) => HT[j * N + i];
  for (let j = 0; j <= nz; j++) { for (let i = 0; i <= nx; i++) HT[j * N + i] = passGround(X0 + i * st, ZA + j * st, true); if (j % 4 === 0) yield; }
  for (const [x, y, z, r, , , k] of glows) { const m = r * 1.9; for (let j = Math.max(0, Math.ceil((z - m - ZA) / st)); j <= Math.min(nz, (z + m - ZA) / st); j++) for (let i = Math.max(0, Math.ceil((x - m - X0) / st)); i <= Math.min(nx, (x + m - X0) / st); i++) { const d = Math.hypot(X0 + i * st - x, ZA + j * st - z); if (d < m && Math.abs(y - hq(i, j)) < 12) LP[j * N + i] += k * (1 - d / m) ** 2; } } // lamp light on the ground
  yield;
  const cG = L('#4c6a46'), cR = L('#81706c'), cS = L('#c3d2f2'), cM = L('#a9bdf5'), cA = L('#ffa050'), bump = (x, z) => Math.sin(x * 0.11 + z * 0.05) * Math.sin(z * 0.09 - x * 0.04), h01 = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return v - Math.floor(v); }, FP = off(at(FALL), -8);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (q) => {
    q.uniforms.uFlash = F.flash; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 baked; varying vec3 vBake;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = baked.rgb;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBake; uniform float uFlash;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vBake + diffuseColor.rgb * uFlash * vec3( 0.55, 0.65, 1.0 );');
  };
  // one patch of ground: vertices with their colour and the light baked on them
  const patch = () => ({ pos: [], col: [], bk: [], idx: [], map: new Map() });
  const ground = (T, x, y, z, n, w) => { // n: normal, w: lamp light
    const rock = smooth01((0.86 - n[1]) / 0.16), snow = smooth01((y - 138 - 16 * bump(x, z)) / 26) * smooth01((n[1] - 0.55) / 0.2), moon = 0.2 + 0.8 * Math.max(0, 0.5 * n[1] - 0.72 * n[0] + 0.48 * n[2]), v = (0.86 + 0.2 * bump(x * 2, z * 2)) * (0.82 + 0.36 * h01(Math.round(x), Math.round(z))) * (1 - 0.22 * rock * smooth01(Math.sin(y * 0.42 + bump(x, z)) * 2)), spray = rock * Math.max(0, 1 - Math.hypot(x - FP[0], z - FP[2]) / 62) ** 1.6; w = Math.min(1.2, w);
    T.pos.push(x, y, z); for (let q = 0; q < 3; q++) { const c = ((cG[q] + (cR[q] - cG[q]) * rock) * (1 - snow) + cS[q] * snow) * v; T.col.push(unit16(c)); T.bk.push(unit16(c * cM[q] * moon * 1.45 + c * cA[q] * w * 1.5 + c * [0.1, 0.85, 1][q] * spray * 1.3)); } T.col.push(65535); T.bk.push(0); return T.pos.length / 3 - 1;
  };
  const done = (T) => {
    if (!T.idx.length) return; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3)); q.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(T.col), 4, true)); q.setAttribute('baked', new THREE.BufferAttribute(Uint16Array.from(T.bk), 4, true)); q.setIndex(T.idx); q.computeBoundingSphere();
    const m = new THREE.Mesh(q, mat); group.add(m); F.chunks.push(m);
  };
  for (let cj = 0; cj < nz; cj += 23) for (let ci = 0; ci < nx; ci += 23) {
    const T = patch(), vert = (i, j) => { const k = j * N + i; let id = T.map.get(k); if (id !== undefined) return id; const dx = hq(Math.min(nx, i + 1), j) - hq(Math.max(0, i - 1), j), dz = hq(i, Math.min(nz, j + 1)) - hq(i, Math.max(0, j - 1)), l = Math.hypot(dx, 2 * st, dz); id = ground(T, X0 + i * st, hq(i, j), ZA + j * st, [-dx / l, 2 * st / l, -dz / l], LP[k]); T.map.set(k, id); return id; };
    for (let j = cj; j < Math.min(nz, cj + 23); j++) for (let i = ci; i < Math.min(nx, ci + 23); i++) {
      const h0 = hq(i, j), h1 = hq(i + 1, j), h2 = hq(i, j + 1), h3 = hq(i + 1, j + 1); if (Math.max(h0, h1, h2, h3) < -1.5) continue;
      const [d, p] = PASS.near(X0 + (i + 0.5) * st, ZA + (j + 0.5) * st); if (d < 15 && ((p.s > TUN[0] - 3 && p.s < TUN[0] + 18) || (p.s > TUN[1] - 18 && p.s < TUN[1] + 3))) continue; // open at the portals
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), e = vert(i + 1, j + 1); if (Math.abs(h0 - h3) < Math.abs(h1 - h2)) T.idx.push(a, c, e, a, e, b); else T.idx.push(a, c, b, b, c, e);
    }
    done(T); yield;
  }
  // the bank: on the uphill side a strip from the wall's top (or the verge) up to where the coarse ground takes over
  for (let s0 = 48; s0 < END; s0 += 150) {
    const T = patch(); for (const e of [-1, 1]) {
      let was = null; for (let s = s0; s <= Math.min(END, s0 + 150); s += 6) {
        const p = at(s), up = e * passUp(s); if (up <= 0.02 || inTun(s + 12) || inTun(s - 12) || inVia(s) || (inGal(s) && e < 0)) { was = null; continue; }
        const row = [7.65, 10, 13, 17, 22, 28.5].map((l, k) => {
          const q = off(p, l * e), x = q[0], z = q[2]; if (k && Math.abs(PASS.near(x, z)[1].s - s) > 45) return -1; const wall = 1.5 + 0.5 * Math.sin(s * 0.05), g0 = passGround(x, z), y = k === 0 ? p.y + (up > 0.35 ? wall : -0.05) : Math.max(g0, up > 0.35 && k === 1 ? p.y + wall : -99) - (k === 5 ? 0.7 : 0);
          const dx = passGround(x + 3, z) - passGround(x - 3, z), dz = passGround(x, z + 3) - passGround(x, z - 3), m = Math.hypot(dx, 6, dz), i = clamp(Math.round((x - X0) / st), 0, nx), j = clamp(Math.round((z - ZA) / st), 0, nz); return ground(T, x, y, z, [-dx / m, 6 / m, -dz / m], LP[j * N + i]);
        });
        if (was) for (let k = 0; k < 5; k++) { const a = was[k], b = row[k], c = was[k + 1], d = row[k + 1]; if (Math.min(a, b, c, d) >= 0) T.idx.push(a, b, d, a, d, c); } was = row;
      }
    }
    done(T); yield;
  }
  // --- junipers and poplars: one instanced shape per cell, three cones, darker at the foot ---
  {
    const tg = mergeGeometries([[1, 0, 0.52], [0.78, 0.3, 0.42], [0.5, 0.58, 0.44]].map(([r, y, h]) => { const c = new THREE.ConeGeometry(r, h, 6, 1, true); c.translate(0, y + h / 2, 0); return c.toNonIndexed(); })), P = tg.attributes.position, shade = []; for (let i = 0; i < P.count; i++) { const v = 0.45 + 0.75 * P.getY(i); shade.push(v, v, v); } tg.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); tg.deleteAttribute('uv');
    const tm = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); tm.onBeforeCompile = (q) => { q.uniforms.uFlash = F.flash; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlash;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * ( vec3( 0.19, 0.26, 0.46 ) + uFlash * vec3( 0.5, 0.6, 1.0 ) );'); };
    let n = 0; for (let t = 0; t < 26000 && n < 7600; t++) {
      if (t % 200 === 0) yield; const p = RD[Math.floor(R() * RD.length)], l = (R() < 0.5 ? -1 : 1) * (11 + 150 * R() ** 1.7), [x, , z] = off(p, l), [d, e] = PASS.near(x, z);
      if (d < 10.5 || (inVia(e.s) && d < 14) || x > -300 || (x > -1010 && z < 560) || Math.sin(x * 0.02) * Math.sin(z * 0.017 + 1) < -0.35 - R() * 0.5) continue;
      const y = passGround(x, z), rise = Math.abs(passGround(x + 3, z) - passGround(x - 3, z)) + Math.abs(passGround(x, z + 3) - passGround(x, z - 3)); if (y < 0.8 || rise > 13 || y > 190 || (y < passLake.y + 1 && Math.hypot(x - passLake.x, z - passLake.z) < 230) || Math.hypot(x - passBowl.x, z - passBowl.z) < 60) continue;
      if ((Math.abs(e.s - FALL) < 24 && d < 70) || (inTun(e.s) && d < 24 && (e.s < TUN[0] + 26 || e.s > TUN[1] - 26))) continue;
      const h = 5 + R() * 7.5; cell(x, z).tr.push([x, y - 0.6, z, h * (0.2 + 0.1 * R()), h, R() * 6, 0.75 + R() * 0.5, R()]); n++;
    }
    const cc = new THREE.Color(); for (const c of cells.values()) if (c.tr.length) { const im = new THREE.InstancedMesh(tg, tm, c.tr.length); c.tr.forEach((t, i) => { M.compose(V.set(t[0], t[1], t[2]), Q.setFromAxisAngle(YU, t[5]), S3.set(t[3], t[4], t[3])); im.setMatrixAt(i, M); im.setColorAt(i, cc.set(t[7] < 0.8 ? '#3f6b52' : '#6d7a4c').multiplyScalar(t[6])); }); im.computeBoundingSphere(); group.add(im); F.chunks.push(im); }
  }
  yield;
  // --- meshes ---
  for (const c of cells.values()) { for (const m of [c.s.v && c.s.mesh(world.cityMat), c.r.v && c.r.mesh(world.roadMat, false)]) if (m) { group.add(m); F.chunks.push(m); } yield; }
  const soft = radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), add = (geo, m, order = 0) => { const q = new THREE.Mesh(geo, m); q.renderOrder = order; group.add(q); return q; }, light = (o) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });
  group.add(lattice.mesh(world.girih, false)); { const q = pool.mesh(light()); q.renderOrder = 2; group.add(q); }
  {
    // the lamps' light lies on the road: a flat patch would cut into it where the slope changes, so those are little grids that follow it
    const B = new GeoBuf(); for (const [x, y, z, a, b, c, k, sx, sz] of glows) {
      const q = L(c), nr = PASS.near(x, z), on = nr[0] < 8 && Math.abs(y - nr[1].y) < 1, n = on ? 4 : 1, v = [];
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, w = j / n * 2 - 1, px = x + u * a, pz = z + w * b; v.push(B.vert(px, on ? FORK.lay(px, pz, PASS.near(px, pz)[1].y) + 0.2 : y + u * a * sx + w * b * sz, pz, 0, 1, 0, [q[0] * k, q[1] * k, q[2] * k], i / n, j / n, W0)); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i, p = o + n + 1; B.i.push(v[o], v[p + 1], v[o + 1], v[o], v[p], v[p + 1]); }
    }
    const q = B.mesh(light({ map: soft })); q.renderOrder = 2; group.add(q);
  }
  // --- the waterfall: a curved sheet over the gallery's roof, mist where it lands, a pool in the bowl ---
  {
    const p = at(FALL), pos = [], uv = [], id = [], NR = 34, NC = 10; for (let i = 0; i <= NR; i++) { const t = i / NR, u = t * 5.05; for (let j = 0; j <= NC; j++) { const v = j / NC - 0.5, w = v * (13 + 9 * t), q = off(p, -23 + u * 9.8 + 1.2 * Math.cos(v * 3) + 0.35 * Math.sin(j * 1.3), 63 - 4.185 * u * u); pos.push(q[0] + Math.cos(p.h) * w, q[1], q[2] + Math.sin(p.h) * w); uv.push(j / NC, t); if (i < NR && j < NC) { const a = i * (NC + 1) + j; id.push(a, a + 1, a + NC + 1, a + 1, a + NC + 2, a + NC + 1); } } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(id);
    add(q, new THREE.ShaderMaterial({ uniforms: { t: F.time, f: F.flash }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform float t,f; varying vec2 u; float h(vec2 p){p=fract(p*vec2(123.3,456.2));p+=dot(p,p+45.3);return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}
      void main(){ float s=pow(clamp(u.y,.0001,1.),.62); float a=n(vec2(u.x*26.,s*9.-t*2.6)), b=n(vec2(u.x*60.+3.,s*20.-t*4.4)), c=n(vec2(u.x*9.,s*4.-t*1.7)); float w=.42*a+.33*b+.3*c; float edge=smoothstep(0.,.1,u.x)*smoothstep(1.,.9,u.x); float wh=smoothstep(.38,.78,w+u.y*.16);
      vec3 col=mix(vec3(.05,.3,.36),vec3(.62,.86,.95),wh)*(.5+.75*smoothstep(.2,1.,u.y))+vec3(.02,.2,.2)*smoothstep(.35,.6,u.y)*(1.-smoothstep(.6,.8,u.y)); col+=f*vec3(.5,.6,.9)*wh; gl_FragColor=vec4(col,edge*(.16+.62*wh*wh)*smoothstep(0.,.03,u.y)*(1.-.95*smoothstep(.84,1.,u.y))); }` }), 3);
    const sm = [0.07, 0.3].map((opacity) => new THREE.SpriteMaterial({ map: soft, color: '#9fdbe6', transparent: true, opacity, depthWrite: false }));
    for (let i = 0; i < 26; i++) { const top = i < 7, q2 = off(p, top ? 12 + R() * 4 : 19 + R() * 13, top ? 5 + R() * 5 : -47 + R() * 16), w = (R() - 0.5) * 24, sp = new THREE.Sprite(sm[top ? 0 : 1]), k = top ? 9 : 26 + R() * 20; sp.position.set(q2[0] + Math.cos(p.h) * w, q2[1], q2[2] + Math.sin(p.h) * w); sp.scale.set(k, k * 0.8, 1); sp.renderOrder = 4; sp.userData = { y: sp.position.y, k: R() * 6 }; group.add(sp); F.mists.push(sp); }
    const basin = new THREE.Mesh(new THREE.CircleGeometry(92, 40), new THREE.MeshBasicMaterial({ color: '#0f5564' })); basin.rotation.x = -Math.PI / 2; basin.position.set(passBowl.x, passBowl.y - 49.5, passBowl.z); group.add(basin);
  }
  yield;
  { // a wet road mirrors the glowing rails: a soft band along each edge, only drawn in the rain
    const B = new GeoBuf(), strip = (S, s0, s1, H0, color, k) => { const c = L(color); for (const e of [-1, 1]) { let was = null; for (let i = s0; i < s1; i += 3) { const v = [[H0 - 0.1, k], [H0 - 1, k * 0.45], [H0 - 3.4, 0]].map(([l, q]) => { const p = laid(S[i], l * e, 0.12); return B.vert(p[0], p[1], p[2], 0, 1, 0, [c[0] * q, c[1] * q, c[2] * q], 0, 0, W0); }); if (was) for (const o of [0, 1]) B.i.push(was[o], was[o + 1], v[o], was[o + 1], v[o + 1], v[o]); was = v; } } };
    strip(HILL.RD, 430, 558, 5.4, '#ffae58', 0.5); strip(HILL.RD, 626, 1140, 5.4, '#ffae58', 0.5); strip(RD, Math.ceil(VIA[0]), Math.floor(VIA[1]), 6.2, '#ffae58', 0.4); F.edge = B.mesh(light()); F.edge.renderOrder = 2; F.edge.visible = false;
  }
  buildWet(F.lamps.concat(world.hill.lamps), F.edge);
  F.group = group;
}
const PASS_BOX = [-1650, 300, -170, 2630]; // the range on the map
const passAway = (x, z) => Math.hypot(Math.max(PASS_BOX[0] - x, 0, x - PASS_BOX[2]), Math.max(PASS_BOX[1] - z, 0, z - PASS_BOX[3])); // metres from it
// a slice of the building work a frame, then the shaders, and only then does it join the scene
function passWork() {
  const F = passFx; if (F.ready || F.failed) return;
  if (!F.job) F.job = buildPass();
  if (F.group) return;
  const hurry = passAway(roam.x, roam.z) < 500 && roam.z > 900, until = performance.now() + 3; // on the island there is no time left to do it in slices
  try { let r; do r = F.job.next(); while (!r.done && (hurry || performance.now() < until)); if (!r.done) return; } catch (e) { F.failed = true; console.error('mountain pass', e); return; }
  const show = () => { for (const g of [F.group, wetFx.group]) { g.visible = false; world.group.add(g); } F.ready = true; };
  if (hurry) return show();
  const rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1); let p;
  try { p = Promise.all([F.group, wetFx.group].map((g) => renderer.compileAsync(g, camera, scene))); } catch (e) { p = Promise.resolve(); } finally { renderer.setRenderTarget(rt); }
  p.then(show, show);
}
function passFrame(dt) {
  passWork(); const F = passFx, c = camera.position; if (!F.ready) return;
  const far = LOD.far + 20, on = F.group.visible = passAway(c.x, c.z) < far; F.time.value += dt; if (!on) return;
  for (const m of F.chunks) { const s = m.boundingSphere || m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - c.x, s.center.z - c.z) - s.radius < far; }
  F.lake.visible = Math.hypot(F.lake.position.x - c.x, F.lake.position.z - c.z) < far + 200;
  for (const s of F.mists) s.position.y = s.userData.y + Math.sin(F.time.value * 0.5 + s.userData.k) * 2;
}
