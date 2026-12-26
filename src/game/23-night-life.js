/* ---- life on the night coast: the lookout, boats under way, parked cars, sky lanterns ----
   buildNightLife is called by buildHill with its drawing helpers, so all of this shares the town's look and material.
   The still parts end up in the city's chunks and the hill's detail cells; only the boats and the lanterns move. */
const LOOK = (() => { // a terrace on the sea side of the crest road: a straight part along the road, then a half circle
  const p = HILL.RD.find((q) => q.s > 489);
  return { x: -122, z: 1475.5, r: 13, road: p.z - HILL.W / 2, y: p.y + 0.05, room: 9.6 }; // room: how far from the axis a car's body may go (inside the benches)
})();
const inLookout = (x, z) => z < LOOK.road + 1.05 && z > LOOK.z - LOOK.r && Math.abs(x - LOOK.x) < LOOK.room + 0.6;
// the road is already falling away here, so the first metres of the terrace ease from its height to their own
const lookoutY = (x, z) => { const k = smooth01((LOOK.road + 0.5 - z) / 5); return LOOK.y * k + (HILL.near(x, LOOK.road)[1].y + ROAD_Y) * (1 - k); };
// drive on the terrace: called from deckUpdate while on the hill road. Returns true when the car is off the road and on the terrace
function lookoutHold(R, bounce) {
  if (Math.abs(R.y - LOOK.y) > 3 || !inLookout(R.x, R.z)) return false;
  const fx = Math.cos(R.h), fz = Math.sin(R.h);
  for (const o of bodyCircles()) {
    const dx = R.x + fx * o - LOOK.x, z = R.z + fz * o, dz = Math.min(0, z - LOOK.z), d = Math.hypot(dx, dz);
    if (z > LOOK.road || d <= LOOK.room) continue;
    const nx = -dx / d, nz = -dz / d; R.x += nx * (d - LOOK.room); R.z += nz * (d - LOOK.room); bounce(nx, nz);
  }
  R.y = lookoutY(R.x, R.z) - ROAD_Y; return true;
}

const nightLife = { t: 0, on: false, boats: [], lamps: null, list: [] };
// ovals the boats sail: [hull, centre x, z, radius x, z, start angle, metres a second], clear of both bridges and of each other
const SAILING = [[[42, 0], -40, 900, 110, 42, 2.2, 5.5], [[30, 0], -330, 950, 80, 30, 0.6, 5], [[24, 0], -60, 1036, 68, 12, 4.2, 4], [[13, 1], 10, 982, 58, 20, 1.2, 2.6], [[11, 1], -120, 984, 38, 20, 3.4, 2.4], [[15, 1], 240, 1080, 34, 56, 5.2, 2.6]];
function buildNightLife(K) {
  const { put, quad, grad, detail, into, yacht, bush, lattice, glows, rect, wash, g, L, SH, Z4, ground, C } = K, { unit, cyl, disc, gem, hull } = SH, { WARM, AMB, POLE, STONE, TRIM, DARK, TQ } = C;

  // --- the lookout ---
  {
    const { x: vx, z: vz, y: vy, r: RR, road } = LOOK, W0 = [0, 0, 0, 0], IV = L('#cdb08a'), WOOD = L('#8a5a34'), CORAL = L('#ff8a5c'), rr = RR - 0.3;
    const arc = (a, k) => [vx - Math.cos(a * Math.PI) * k, vz - Math.sin(a * Math.PI) * k]; // a: 0 at the west end, 1 at the east end
    const FL = L('#57493f'), z5 = road - 4.5; grad([vx - RR, vy, vz], [vx + RR, vy, vz], [vx + RR, vy, z5], [vx - RR, vy, z5], FL, 0.12, 0.15, [0, 1, 0]);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const P = (a, b) => { const x = vx - RR + RR * a / 3, z = z5 + b * 1.25; return [x, lookoutY(x, z), z]; }; grad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), FL, 0.15 + j * 0.0125, 0.1625 + j * 0.0125, [0, 1, 0]); }
    for (const e of [-1, 1]) grad([vx + e * RR, vy - 14, vz], [vx + e * RR, vy - 14, road + 0.5], [vx + e * RR, vy, road + 0.5], [vx + e * RR, vy, vz], STONE, 0.05, 0.35, [e, 0, 0]);
    const N = 26, FLOOR = [[0.02, 5.2, '#6b574a', 0.16], [5.2, 5.8, '#d8b483', 0.3], [5.8, 11.4, '#5b4b41', 0.12], [11.4, RR, '#8f7355', 0.2]].map(([a, b, c, e]) => [a, b, L(c), e]);
    // balustrade: a rail, a plinth with a strip of light, small columns
    const rail = (P, Q) => {
      const dx = Q[0] - P[0], dz = Q[1] - P[1], l = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), mx = (P[0] + Q[0]) / 2, mz = (P[1] + Q[1]) / 2, k = Math.max(2, Math.round(l / 0.55));
      put(unit, mx, vy + 0.95, mz, ry, l + 0.1, 0.16, 0.42, IV, wash(IV, 0.35)); put(unit, mx, vy + 0.12, mz, ry, l + 0.1, 0.24, 0.42, IV, wash(IV, 0.3)); put(unit, mx, vy + 0.27, mz, ry, l, 0.06, 0.3, AMB, g(AMB, 0.9));
      detail(() => { for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; put(SH.cone, P[0] + dx * t, vy + 0.55, P[1] + dz * t, 0, 0.13, 0.66, 0.13, IV, wash(IV, 0.5)); } });
    };
    for (let i = 0; i < N; i++) {
      const a = i / N, b = (i + 1) / N, A = arc(a, RR), B = arc(b, RR), n = [(A[0] + B[0]) / 2 - vx, 0, (A[1] + B[1]) / 2 - vz];
      for (const [r0, r1, c, e] of FLOOR) { const p = arc(a, r0), q = arc(b, r0), u = arc(b, r1), v = arc(a, r1); grad([p[0], vy, p[1]], [q[0], vy, q[1]], [u[0], vy, u[1]], [v[0], vy, v[1]], c, e, e, [0, 1, 0]); }
      grad([A[0], vy - 15, A[1]], [B[0], vy - 15, B[1]], [B[0], vy, B[1]], [A[0], vy, A[1]], STONE, 0.03, 0.3, n);
      rail(arc(a, rr), arc(b, rr));
    }
    for (const e of [-1, 1]) rail([vx + e * rr, vz], [vx + e * rr, road - 0.5]);
    const post = ([x, z], h) => { put(unit, x, vy + 0.4, z, 0, 0.6, 0.8, 0.6, IV, wash(IV, 0.4)); put(unit, x, vy + h / 2, z, 0, 0.2, h, 0.2, POLE); put(cyl, x, vy + h + 0.32, z, 0, 0.34, 0.66, 0.34, WARM, g(WARM)); put(SH.domeS, x, vy + h + 0.66, z, 0, 0.44, 0.44, 0.44, TQ, g(TQ, 0.4)); glows.push([x, vy + 0.12, z, 5.5, 5.5, '#ffb765', 0.42]); };
    const W = arc(0, rr), E = arc(1, rr), GW = [vx - rr, road - 0.9], GE = [vx + rr, road - 0.9];
    for (const p of [W, E, GW, GE]) post(p, 5.4); for (const a of [0.25, 0.75]) post(arc(a, rr), 3.6);
    const bulbs = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const t = i / n; put(gem, a[0] + (b[0] - a[0]) * t, vy + 5.2 - Math.sin(t * Math.PI) * sag, a[1] + (b[1] - a[1]) * t, 0, 0.11, 0.14, 0.11, WARM, g(i % 3 ? WARM : CORAL)); } };
    bulbs(GW, GE, 0.9, 20); bulbs(W, E, 1.1, 20); bulbs(W, GW, 0.5, 7); bulbs(E, GE, 0.5, 7);
    detail(() => {
      for (const a of [0.12, 0.36, 0.64, 0.88]) { const [x, z] = arc(a, 11.2), t = Math.PI / 2 - a * Math.PI; put(unit, x, vy + 0.46, z, -t, 2.3, 0.1, 0.6, WOOD, wash(WOOD, 0.4)); for (const e of [-0.9, 0.9]) put(unit, x + Math.cos(t) * e, vy + 0.22, z + Math.sin(t) * e, -t, 0.14, 0.44, 0.5, DARK); } // benches
      for (const a of [0.43, 0.57]) { const [x, z] = arc(a, 11.8); put(unit, x, vy + 0.65, z, 0, 0.14, 1.3, 0.14, DARK); put(unit, x, vy + 1.42, z, 0, 0.34, 0.3, 0.7, TQ, g(TQ, 0.25)); } // telescopes
      for (const e of [-1, 1]) for (const z of [1477.5, 1481]) { put(disc, vx + e * 11.4, vy + 0.3, z, 0, 0.6, 0.6, 0.6, TRIM, wash(TRIM, 0.3)); bush(vx + e * 11.4, vy + 0.95, z, 2); } // planters
    });
    const q = 2.5, y = vy + 0.03, cz = vz - 5; lattice.quad([vx - q, y, cz - q], [vx + q, y, cz - q], [vx + q, y, cz + q], [vx - q, y, cz + q], W0, [[0, 0], [1, 0], [1, 1], [0, 1]], W0, [0, 1, 0]); // a girih star in the floor
    glows.push([vx, vy + 0.1, vz, RR, 12, '#ffb060', 0.35]);
  }

  // --- parked cars: along both quays and in front of the palace. Drawn close by only, like the other small things ---
  {
    let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647, T = ensureRoamTraffic(), OFF = L('#5a1016'), LENS = L('#b9b4a8'), PAINT = ['#e9e4da', '#1b1d24', '#8d1f2b', '#c9a227', '#2b4d8f', '#cfd3d8', '#1f5a50', '#6a3b7a'].map(L);
    const car = (x, y, z, ry) => { const t = T[Math.floor(R() * 3)], c = PAINT[Math.floor(R() * PAINT.length)]; for (const [part, k, e] of [['body', c, 0.05], ['dark', DARK, 0.02], ['tail', OFF, 0.05], ['head', LENS, 0.05]]) put(t[part].geometry, x, y, z, ry, 1, 1, 1, k, g(k, e)); };
    detail(() => {
      for (const [z, fill] of [[1240.4, 0.6], [1121.6, 0.5]]) for (let x = MARINA[0] + 12; x < MARINA[2] - 12; x += 3.3) { const on = R() < fill, ry = R() < 0.5 ? Math.PI / 2 : -Math.PI / 2; if (!on || K.taken(x, z, 1.1, 2.5)) continue; car(x, 0.02, z, ry); rect(x - 0.9, z - 2.2, x + 0.9, z + 2.2); }
      for (let x = -172; x < -68; x += 5.6) if (R() < 0.8) car(x, ground(x, 1499.2) + 0.05, 1499.2, R() < 0.5 ? 0 : Math.PI);
    });
  }

  // --- boats: each hull is built round the origin in a buffer of its own; finishNightLife turns them into meshes ---
  const sloop = (len) => {
    const PW = L('#f7f2ea'), SAIL = L('#ffe2b4'), WOOD = L('#5a3524');
    put(hull, 0, -0.5, 0, 0, len, len * 0.07 + 0.5, len * 0.8, WOOD, g(WOOD, 0.2)); put(hull, 0, len * 0.07 - 0.2, 0, 0, len * 1.01, 0.22, len * 0.81, AMB, g(AMB, 0.8)); put(unit, 0.4, len * 0.6, 0, 0, 0.16, len * 1.1, 0.16, PW); put(unit, -len * 0.2, len * 0.17, 0, 0, len * 0.42, 0.12, 0.12, PW);
    for (const n of [[0, 0, 1], [0, 0, -1]]) { quad([0.2, len * 0.19, 0], [-len * 0.42, len * 0.19, 0.5], [0.3, len * 1.12, 0], [0.3, len * 1.12, 0], SAIL, g(SAIL, 0.34), n); quad([0.7, len * 0.14, 0], [len * 0.47, len * 0.1, -0.4], [0.5, len * 0.98, 0], [0.5, len * 0.98, 0], SAIL, g(SAIL, 0.26), n); }
    put(gem, 0.4, len * 1.17, 0, 0, 0.16, 0.2, 0.16, WARM, g(WARM));
  };
  nightLife.boats = SAILING.map(([[len, sail], cx, cz, rx, rz, a, v]) => { const n = glows.length, b = new GeoBuf(); into(b, () => (sail ? sloop(len) : yacht(0, 0, 0, len))); glows.length = n; return { b, len, sail, cx, cz, rx, rz, a, v }; });
}
function wakeTexture() {
  const c = mkCanvas(256, 128), x = c.getContext('2d');
  for (const e of [-1, 1]) for (let i = 0; i < 60; i++) { const t = i / 60; x.fillStyle = `rgba(255,255,255,${0.34 * (1 - t) ** 1.4})`; x.beginPath(); x.ellipse(250 - t * 244, 64 + e * (5 + t * 50), 7, 2 + t * 6, 0, 0, 7); x.fill(); }
  const gr = x.createLinearGradient(250, 0, 60, 0); gr.addColorStop(0, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(250, 60); x.lineTo(60, 50); x.lineTo(60, 78); x.lineTo(250, 68); x.fill();
  return new THREE.CanvasTexture(c);
}
// boats and lanterns as meshes in one group, so the whole lot is skipped while the camera is on the mainland
const SKY_LAMPS = 70, SKY_TOP = 95; // lanterns, and how high they rise above the hill before they fade
function finishNightLife(cityMat, group) {
  const all = nightLife.group = new THREE.Group(); all.visible = false; group.add(all);
  const add = (o, order) => { if (order) o.renderOrder = order; all.add(o); return o; }, flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  const light = (map, color, opacity) => new THREE.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), wt = wakeTexture(), rt = radialTex();
  nightLife.boats.forEach((B, i) => { B.mesh = add(B.b.mesh(cityMat)); B.b = null; B.mesh.rotation.order = 'YXZ'; B.wake = add(new THREE.Mesh(flat, light(wt, '#8fa4d8', B.sail ? 0.45 : 0.9)), 2); B.glow = add(new THREE.Mesh(flat, light(rt, B.sail || i % 2 === 0 ? '#ffb468' : '#58e0ff', 0.55)), 2); });
  let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const im = nightLife.lamps = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.42, 1.25, 8), new THREE.MeshBasicMaterial({ fog: false }), SKY_LAMPS)); im.frustumCulled = false;
  const COL = ['#ff7a22', '#ff9330', '#ff6a1e', '#ffa53c'].map((c) => new THREE.Color(c).multiplyScalar(1.1));
  nightLife.list = Array.from({ length: SKY_LAMPS }, (_, i) => { const near = i % 5 === 0, x = near ? -150 + R() * 60 : -330 + R() * 330, z = near ? 1428 + R() * 26 : 1340 + R() * 190; im.setColorAt(i, COL[i % 4]); return { x, z, g: Math.max(HILL.ground(x, z), 0) + 6, y0: R() * SKY_TOP, v: 0.55 + R() * 0.5, p: R() * 6, k: 0.8 + R() * 0.5 }; });
}
const _lm = new THREE.Matrix4(), _lq = new THREE.Quaternion(), _lv = new THREE.Vector3(), _ls = new THREE.Vector3(), _le = new THREE.Euler();
function nightLifeFrame(dt) {
  const L = nightLife, n = night.n; L.t += dt; L.group.visible = camera.position.z > 700; if (!L.group.visible) return;
  for (const b of L.boats) {
    b.a += b.v * dt / Math.max(8, Math.hypot(b.rx * Math.sin(b.a), b.rz * Math.cos(b.a)));
    const x = b.cx + b.rx * Math.cos(b.a), z = b.cz + b.rz * Math.sin(b.a), h = Math.atan2(b.rz * Math.cos(b.a), -b.rx * Math.sin(b.a)), c = Math.cos(h), s = Math.sin(h), wl = b.len * (b.sail ? 2 : 2.8), back = wl / 2 - b.len * 0.3;
    b.mesh.position.set(x, Math.sin(L.t * 0.9 + b.cx) * 0.12, z); b.mesh.rotation.set(b.sail ? 0.09 + Math.sin(L.t * 0.7 + b.cz) * 0.03 : Math.sin(L.t * 0.8) * 0.012, -h, Math.sin(L.t * 0.9 + 1) * 0.008);
    b.wake.position.set(x - c * back, -0.22, z - s * back); b.wake.rotation.y = -h; b.wake.scale.set(wl, 1, b.len * (b.sail ? 0.7 : 1.1));
    b.glow.position.set(x, -0.25, z); b.glow.rotation.y = -h; b.glow.scale.set(b.len * 1.7, 1, b.len); b.glow.material.opacity = 0.55 * n;
  }
  const im = L.lamps; im.visible = n > 0.02 && weather.storm < 0.95; if (!im.visible) return; // they are let go as the night falls, but nobody lets one go into a storm
  im.count = qLevel === 'low' ? SKY_LAMPS / 2 : SKY_LAMPS;
  for (let i = 0; i < im.count; i++) {
    const l = L.list[i], y = (l.y0 + L.t * l.v) % SKY_TOP;
    _lm.compose(_lv.set(l.x + Math.sin(L.t * 0.25 + l.p) * 3 + y * 0.12, l.g + y, l.z - y * 0.25 + Math.cos(L.t * 0.2 + l.p) * 2), _lq.setFromEuler(_le.set(Math.sin(L.t * 0.6 + l.p) * 0.08, l.p, Math.cos(L.t * 0.5 + l.p) * 0.08)), _ls.setScalar(l.k * n * (1 - weather.storm) * Math.min(1, y / 4) * Math.min(1, (SKY_TOP - y) / 10)));
    im.setMatrixAt(i, _lm);
  }
  im.instanceMatrix.needsUpdate = true;
}

/* ---- resting at the lookout ----
   Stand still on the terrace and the engine switches off; the camera then wanders from one view to the next (left and
   right pick one yourself). Press the gas and it all runs backwards: the camera comes home behind the car, the starter
   turns, the engine catches, and only then does the car move. No timer, no points: it is just a place to stop.
   mode: drive -> off -> wake (camera on its way back) -> crank (starter turning) -> drive */
const rest = { mode: 'drive', t: 0, off: 0, shot: 0, st: 0, fade: 0, back: null, steer: 0, clean: false, seen: { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 60 } };
const WAKE_T = 1.9, CRANK_T = 0.8, VIEW_AT = 1.8, VIEW_IN = 4, FADE_T = 0.45; // seconds
const restLocked = () => rest.mode === 'wake' || rest.mode === 'crank';
const mixN = (a, b, t) => a + (b - a) * t;
// the views: seconds, then (u: 0 to 1 through the shot) => camera x, y, z, target x, y, z, field of view
const REST_VIEWS = [
  [10, (u) => { const a = 1.57 + 0.5 * (2 * u - 1); return [LOOK.x + Math.cos(a) * 15, LOOK.y + 4, LOOK.z - 3 + Math.sin(a) * 11.5, LOOK.x, LOOK.y + 2, LOOK.z - 16, 56]; }], // over the terrace, out to the bay
  [8, (u) => { const R = roam, a = Math.atan2(LOOK.z + 5 - R.z, LOOK.x - R.x) + mixN(-0.75, 0.75, u); return [clamp(R.x + Math.cos(a) * 4.7, LOOK.x - 10, LOOK.x + 10), R.y + mixN(0.7, 1.3, u), R.z + Math.sin(a) * 4.7, R.x, R.y + 0.7, R.z, 48]; }], // round the car, close and low, always from the open side
  [9, (u) => [LOOK.x - 6 + u * 6, LOOK.y + 2.8, LOOK.z - 12.4, mixN(-135, -75, u), 2, 1000, 27]], // through a long lens at the boats
  [10, (u) => [mixN(-152, -138, u), mixN(49, 55, u), mixN(1453, 1447, u), LOOK.x + 3, LOOK.y + 0.6, LOOK.z + 2, 52]], // from the air in front, with the palace behind
  [8, (u) => { const e = roam.x > LOOK.x ? -1 : 1; return [LOOK.x + e * (7.5 - u * 2.5), LOOK.y + 1.3, LOOK.z - 3, -120, mixN(63, 57, u), 1525, 62]; }], // up at the palace and the lanterns
  [9, (u) => [mixN(-129, -115, u), LOOK.y + mixN(15, 19, u), 1499, LOOK.x, LOOK.y - 4, LOOK.z - 32, 55]] // from the palace roofs, over the terrace and the serpentine
];
function restReset() { Object.assign(rest, { mode: 'drive', t: 0, off: 0, fade: 0, back: null }); restHud(); }
function restHud() {
  const on = rest.mode === 'off' && rest.t > VIEW_AT, el0 = $('roam'); if (el0.classList.contains('resting') !== on) el0.classList.toggle('resting', on);
  // the event columns would stand in the middle of the picture: they go while the camera is away from the car
  const clean = !ev.active && ((rest.mode === 'off' && rest.t > VIEW_AT && rest.shot > 0) || (rest.mode === 'wake' && rest.clean));
  if (clean !== rest.clean) { rest.clean = clean; if (!ev.active) for (const m of markers) m.group.visible = !clean; }
  el0.classList.toggle('rested', rest.mode !== 'drive' || rest.t < -3); // the HUD fades both ways
  const f = rest.fade.toFixed(2); if ($('roFade').style.opacity !== f) $('roFade').style.opacity = f;
  $('roRest').classList.toggle('on', rest.mode === 'off' && rest.t < 8);
}
function restFrame(dt) {
  const R = roam, r = rest, k = R.keys, gas = k.up || k.down || k.hb || k.nos, turn = Math.trunc(steerInput(k) * 1.8);
  const here = R.deck && R.deck.jump && inLookout(R.x, R.z) && Math.abs(R.y - LOOK.y) < 1 && !ev.active && !amb.call && !taxi.fare;
  if (!here) { if (r.mode !== 'drive' || r.off > 0 || r.t > 0) restReset(); return; }
  r.t += dt;
  if (r.mode === 'drive') {
    if (gas || turn || Math.hypot(R.vx, R.vz) > 0.4) r.t = Math.min(0, r.t);
    r.off = Math.max(0, r.off - dt / 0.12);
    if (r.t > 1.2) Object.assign(r, { mode: 'off', t: 0, shot: 0, st: 0, steer: 0 });
  } else if (r.mode === 'off') {
    r.off += (1 - r.off) * Math.min(1, dt * 3); r.fade = Math.max(0, r.fade - dt / FADE_T);
    if (gas) { r.back = r.t > VIEW_AT ? r.seen : null; r.mode = 'wake'; r.t = r.back ? 0 : WAKE_T; }
    else if (r.t > VIEW_AT) {
      r.st += dt; const T = REST_VIEWS[r.shot][0]; let step = 0;
      if (turn && turn !== r.steer) { step = turn; r.t = Math.max(r.t, VIEW_AT + VIEW_IN); } else if (r.st > T) step = 1; else r.fade = Math.max(r.fade, (r.st - T + FADE_T) / FADE_T);
      if (step) { r.shot = (r.shot + step + REST_VIEWS.length) % REST_VIEWS.length; r.st = 0; r.fade = 1; }
    }
    r.steer = turn;
  } else if (r.mode === 'wake') {
    r.fade = Math.max(0, r.fade - dt / FADE_T);
    if (r.t >= WAKE_T) { r.mode = 'crank'; r.t = 0; r.back = null; starterSound(); }
  } else if (r.t >= CRANK_T) { r.mode = 'drive'; r.t = -6; R.rpm = 2600; R.shake = Math.max(R.shake, 0.18); } // it catches; a while before it would switch off again
  restHud();
}
const _rq = new THREE.Quaternion(), _rp = new THREE.Vector3();
// blends the chase camera (already placed) with the current view, or with where the camera was when the gas went down
function restCamera() {
  const r = rest, tall = camera.aspect < 1.1 ? 10 : 0; let w, fov;
  if (r.mode === 'off' && r.t > VIEW_AT) {
    w = smooth01((r.t - VIEW_AT) / VIEW_IN); const v = REST_VIEWS[r.shot][1](Math.min(1, r.st / REST_VIEWS[r.shot][0]));
    _rp.copy(camera.position); _rq.copy(camera.quaternion); camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]);
    camera.position.lerpVectors(_rp, camera.position, w); camera.quaternion.slerpQuaternions(_rq, camera.quaternion.clone(), w); fov = v[6] + tall;
  } else if (r.mode === 'wake' && r.back) { w = 1 - smooth01(r.t / WAKE_T); camera.position.lerp(r.back.p, w); camera.quaternion.slerp(r.back.q, w); fov = r.back.f; } else return;
  camera.fov = mixN(60 + tall, fov, w); camera.updateProjectionMatrix();
  if (r.mode === 'off') { r.seen.p.copy(camera.position); r.seen.q.copy(camera.quaternion); r.seen.f = camera.fov; } // where the way home will start
}
// the starter: a click, a whine that labours on every compression stroke, and the engine catching
function starterSound() {
  if (!audio) return;
  try {
    const { ctx, fx } = audio, t = ctx.currentTime, o = ctx.createOscillator(), am = ctx.createGain(), lfo = ctx.createOscillator(), dep = ctx.createGain(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), end = t + CRANK_T - 0.04;
    burst(t, 0.035, 1900, 1.2, 0.25, 900, fx);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(215, t + 0.18); o.frequency.linearRampToValueAtTime(235, end);
    lfo.frequency.value = 9; dep.gain.value = 0.4; am.gain.value = 0.6; lfo.connect(dep); dep.connect(am.gain); bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 0.9;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.05); g.gain.setValueAtTime(0.2, end - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.05);
    o.connect(bp); bp.connect(am); am.connect(g); g.connect(fx); o.start(t); lfo.start(t); o.stop(end + 0.1); lfo.stop(end + 0.1);
    for (let i = 0; i < 6; i++) burst(t + 0.06 + i / 9, 0.09, 105, 1, 0.55, 60, fx);
    burst(end, 0.3, 170, 0.7, 0.8, 70, fx); burst(end, 0.2, 800, 0.6, 0.2, 260, fx);
  } catch (e) { /* audio is optional */ }
}
