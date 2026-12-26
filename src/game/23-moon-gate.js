/* ---- Moon Gate: the broken bridge from the coast boulevard to Lantern Hill ----
   A run-up with booster chevrons, a 12 degree lip, 90 m of open water, a long landing deck, then the hill road (see
   23-lantern-hill.js) all the way down to the island's loop road. It is one road object like the others (projectRoad,
   rPoint and hAt work on it) but it is not in world.roads: only the part after the gap joins the lane graph
   (joinMoonRoad), so GPS and jobs never plan a route across the water. Distances s are metres along its centre line. */
const MOON = (() => {
  const A = [400, 640], B = [-20, 1180], len = Math.hypot(B[0] - A[0], B[1] - A[1]), DX = (B[0] - A[0]) / len, DZ = (B[1] - A[1]) / len;
  const LIP = 300, EDGE = 390, DECK = 595, TL = Math.tan(12 * Math.PI / 180), TOP = 14, KICK = TL * 35; // DECK: the bridge ends, the hill road begins
  const up = (s) => (TOP - KICK) * smooth01((s - 26) / 204) + (s > 230 ? KICK * ((s - 230) / 70) ** 2 : 0);
  const down = (s) => (s < DECK ? 7 - 1.5 * (s - EDGE) / (DECK - EDGE) : HILL.hAt(s - DECK));
  const pts = [A, ...HILL.pts], cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  const h = (s) => (s <= LIP ? up(s) : s >= EDGE ? down(s) : -60);
  const slope = (s) => (s <= LIP ? up(s + 0.5) - up(s - 0.5) : s >= EDGE ? down(s + 0.5) - down(s - 0.5) : 0);
  const at = (s, lat, y) => [A[0] + DX * s - DZ * lat, y, A[1] + DZ * s + DX * lat];
  const arches = [34]; for (let a = 96, st = 21; a < 280; a += st, st = Math.max(10.5, st * 0.93)) arches.push(a);
  return {
    // quiet: traffic and bots stay off it
    road: { type: 'street', w: 14, wAt: (s) => 14 - 3 * clamp((s - DECK) / 40, 0, 1), pts, cum, len: total, closed: false, jump: true, quiet: true, fork: true, hAt: h, slopeAt: slope, marks: [] },
    LIP, EDGE, DECK, TL, DX, DZ, up, down, at, arches, rings: [289, 345, 404],
    BOOST: [140, 295, 9.5, 57], // from s, to s, push (m/s2), and the speed (m/s) it fades out at
    lat: (x, z) => (z - A[1]) * DX - (x - A[0]) * DZ, // metres to the right of the bridge's axis
    // is this point within `pad` metres of the road? Keeps palms and lamps out of the way
    near(x, z, pad = 0) { if (z < 645) return false; const p = projectRoad(this.road, x, z); return p.s > 4 && p.d < 7 + pad; }
  };
})();
const sideOfGap = (s) => (s < (MOON.LIP + MOON.EDGE) / 2 ? 1 : -1); // 1: the city side, -1: the island side

/* ---- in the air ----
   roam.air = { vy, t, side } while the car flies; roam.sunk counts down after it hits the water. */
const JUMP_G = 9.81;
const aloft = (R) => !!(R.air || R.sunk > 0 || (R.deck && (R.y > 0.6 || R.deck.jump))); // nothing on the ground can be hit
// height of what a shadow would fall on, below a car in the air
function moonGround(x, z) { const p = projectRoad(MOON.road, x, z), h = MOON.road.hAt(p.s); return h > 0.02 && Math.abs(p.lat) < 7 ? h : overLand(x, z) ? 0 : -50; }
function takeOff(s) {
  const R = roam, side = sideOfGap(s), along = R.vx * MOON.DX + R.vz * MOON.DZ;
  R.air = { vy: side > 0 ? MOON.TL * Math.max(0, along) : 0, t: 0, side };
  R.deck = null; R.boost = 0; R.drift = false; R.nosOn = false;
}
const overLand = (x, z) => z < 705 || (x > -470 && x < 70 && z > 1075 && z < 1300 && !(x > MARINA[0] && x < MARINA[2] && z > MARINA[1] && z < MARINA[3]));
function airStep(dt) {
  const R = roam, M = MOON, p = R.ph, k = R.keys;
  R.boost = 0; R.nosOn = false; R.drift = false; R.spin = 0; R.rearSlip = 0; R.slipA = 0;
  if (R.sunk > 0) { // sinking: a short pause, then back to the start of the run-up (or the island, if you came from there)
    R.sunk -= dt; R.y -= dt * 1.1; R.vx *= 1 - Math.min(1, dt * 2.5); R.vz *= 1 - Math.min(1, dt * 2.5); R.x += R.vx * dt; R.z += R.vz * dt;
    R.vf = Math.hypot(R.vx, R.vz); R.thr = 0; R.rpm += (p.idle - R.rpm) * Math.min(1, dt * 4); R.slopeF += (-0.25 - R.slopeF) * Math.min(1, dt * 2);
    if (R.sunk <= 0) { R.sunk = 0; if (ev.active && ev.lastCp) placeAtCheckpoint(ev.lastCp); else placeOnMoon(R.sunkSide); }
    return;
  }
  const a = R.air, y0 = R.y; a.t += dt; a.vy -= JUMP_G * dt; R.y += a.vy * dt;
  // a little help in flight: steering nudges the car sideways, and a jump that would miss the ramp is eased back on to it
  let al = R.vx * M.DX + R.vz * M.DZ, la = R.vz * M.DX - R.vx * M.DZ;
  const before = projectRoad(M.road, R.x, R.z);
  if (a.side > 0 && al > 15) {
    const left = Math.max(0.35, (a.vy + Math.sqrt(Math.max(0, a.vy * a.vy + 2 * JUMP_G * (R.y - 4)))) / JUMP_G);
    la += steerInput(k) * 2.5 * dt;
    const lands = M.lat(R.x, R.z) + la * left, miss = lands - clamp(lands, -4.2, 4.2);
    la -= clamp(2 * miss / (left * left), -9, 9) * dt;
  }
  R.vx = M.DX * al - M.DZ * la; R.vz = M.DZ * al + M.DX * la;
  R.x += R.vx * dt; R.z += R.vz * dt;
  const sp = Math.hypot(R.vx, R.vz);
  R.yr *= 1 - Math.min(1, dt * 2);
  if (sp > 8) { let d = Math.atan2(R.vz, R.vx) - R.h; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1.4) R.yr += d * 6 * dt; }
  R.h += R.yr * dt;
  const fx = Math.cos(R.h), fz = Math.sin(R.h);
  R.vf = R.vx * fx + R.vz * fz; R.vl = R.vz * fx - R.vx * fz; R.wheelA += R.vf / p.r * dt;
  const sIn = steerInput(k); R.steer += (sIn * 0.12 - R.steer) * Math.min(1, dt * 8);
  R.thr += ((k.up ? 1 : 0) - R.thr) * Math.min(1, dt * 10); R.shiftT = 0; R.acc += (0 - R.acc) * Math.min(1, dt * 4); R.lat += (0 - R.lat) * Math.min(1, dt * 4);
  R.rpm += ((k.up ? p.redline - 200 : p.idle * 2) - R.rpm) * Math.min(1, dt * 3); // no load: the engine spins up
  R.nos = Math.min(1, R.nos + dt * 0.03); R.bt = Math.max(0, (R.bt || 0) - dt * 0.06);
  R.slopeF = Math.max(-0.16, Math.atan(a.vy / Math.max(12, sp)) * 0.75); // only tilts the car: nothing reads it as a slope here
  // what is under the car now?
  const pr = projectRoad(M.road, R.x, R.z), h = M.road.hAt(pr.s), on = pr.d < M.road.wAt(pr.s) / 2 + 0.6;
  if (on && h > 0 && R.y <= h) {
    if (y0 > h - 1.3) return land(h, M.road);
    if (before.s < M.EDGE && pr.s >= M.EDGE) { // too low: into the end of the ramp
      const back = pr.s - M.EDGE + 2.4; R.x -= M.DX * back; R.z -= M.DZ * back; R.shake = 1; al = -al * 0.12; R.vx = M.DX * al; R.vz = M.DZ * al;
      if (audio) { pop(0.5); pop(0.4, 160); } crashChain(al * -8);
    }
  }
  if (R.y <= 0 && overLand(R.x, R.z)) return land(0, null);
  if (R.y <= -0.3) splash();
}
function land(h, deck) {
  const R = roam, a = R.air, sink = -a.vy; R.air = null; R.deck = deck; R.y = h;
  let la = R.vz * MOON.DX - R.vx * MOON.DZ; la *= 0.35; const al = (R.vx * MOON.DX + R.vz * MOON.DZ) * 0.97;
  if (a.side > 0) { R.vx = MOON.DX * al - MOON.DZ * la; R.vz = MOON.DZ * al + MOON.DX * la; } // the tyres bite and the car straightens
  R.yr *= 0.4; R.shake = Math.min(1, 0.25 + sink / 22);
  if (sink > 6) { spray(26, '#ffb060', 0.55, 6); jobsBump(6); if (audio) { const t = audio.ctx.currentTime; try { burst(t, 0.32, 150, 0.6, 0.9, 60, audio.fx); burst(t + 0.02, 0.2, 1300, 0.8, 0.16, 500, audio.fx); } catch (e) { /* audio is optional */ } } }
  if (a.side > 0 && a.t > 1.8) showPop('MOON GATE · ' + a.t.toFixed(1) + ' s IN THE AIR', 'info');
}
function splash() {
  const R = roam; R.sunkSide = R.air.side; R.air = null; R.deck = null; R.sunk = 1.5; R.y = -0.3; R.vx *= 0.25; R.vz *= 0.25; R.yr = 0; R.shake = 0.7;
  spray(44, '#cfe6ff', 0.2, 13);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; puff(R.x + Math.cos(a) * 1.9, R.z + Math.sin(a) * 1.9); } // foam
  crashChain(8); showPop('SPLASH · BACK TO THE RAMP', 'bad');
  if (audio) { const t = audio.ctx.currentTime; try { burst(t, 0.7, 700, 0.5, 0.6, 180, audio.fx); burst(t + 0.05, 0.9, 2600, 0.6, 0.18, 700, audio.fx); } catch (e) { /* audio is optional */ } }
}
// stand the car on the bridge, facing the way it was going: the run-up on the city side, the start of the climb on the island side
function placeOnMoon(side) {
  const s = side > 0 ? 62 : MOON.DECK - 10, p = MOON.at(s, 0, 0), h = MOON.road.hAt(s);
  Object.assign(roam, { x: p[0], z: p[2], h: Math.atan2(MOON.DZ, MOON.DX), vx: 0, vz: 0, vf: 0, vl: 0, yr: 0, gear: 1, steer: 0, nos: 1, air: null, sunk: 0, deck: h > 0.02 ? MOON.road : null, y: h > 0.02 ? h : 0 });
  deckUpdate(); roam.camH = roam.h; roam.camY = roam.y;
}
// the chevrons push the car while you hold the throttle and head for the lip, enough for every stock car to clear the gap
function moonBoost(s) {
  const R = roam, M = MOON, [b0, b1, push, top] = M.BOOST, v = R.vx * M.DX + R.vz * M.DZ;
  if (s < b0 || s > b1 || !R.keys.up || Math.cos(R.h) * M.DX + Math.sin(R.h) * M.DZ < 0.8) return 0;
  return push * clamp((top - v) / 6, 0, 1);
}

/* ---- sparks and spray: one instanced mesh ---- */
const drops = { mesh: null, list: [], n: 48, i: 0 };
function spray(n, color, keep, rise) {
  if (!drops.mesh) return;
  const R = roam, c = new THREE.Color(color).multiplyScalar(1.6), sp = Math.hypot(R.vx, R.vz), dir = Math.atan2(R.vz, R.vx);
  for (let k = 0; k < n; k++) {
    const j = drops.i++ % drops.n, a = dir + (Math.random() - 0.5) * (rise > 10 ? 6.28 : 0.8), v = rise > 10 ? 2 + Math.random() * 7 : sp * (keep + Math.random() * 0.45);
    drops.list[j] = { x: R.x + (Math.random() - 0.5) * 1.8, y: R.y + 0.15, z: R.z + (Math.random() - 0.5) * 1.8, vx: Math.cos(a) * v, vy: 1 + Math.random() * rise, vz: Math.sin(a) * v, a, t: 0.5 + Math.random() * 0.7, f: R.y };
    drops.mesh.setColorAt(j, c);
  }
  drops.mesh.instanceColor.needsUpdate = true; drops.mesh.visible = true;
}
let moonS = -1; // where the car was along the bridge a frame ago, to hear each arch go by
function moonFrame(dt) {
  const R = roam, m = drops.mesh; if (!m) return;
  if (m.visible) {
    let live = 0;
    for (let j = 0; j < drops.n; j++) {
      const d = drops.list[j]; let s = 0;
      if (d && d.t > 0) { d.t -= dt; d.vy -= JUMP_G * dt; d.x += d.vx * dt; d.y = Math.max(d.f - 2, d.y + d.vy * dt); d.z += d.vz * dt; s = Math.min(1, d.t * 3); live++; }
      tq.setFromEuler(teul.set(0, d ? -d.a : 0, 0)); tm4.compose(tv3.set(d ? d.x : 0, d ? d.y : -90, d ? d.z : 0), tq, new THREE.Vector3(s, s, s)); m.setMatrixAt(j, tm4);
    }
    m.instanceMatrix.needsUpdate = true; if (!live) m.visible = false;
  }
  const near = R.air || (R.deck && R.deck.jump); if (!near) { moonS = -1; return; }
  const s = projectRoad(MOON.road, R.x, R.z).s, v = Math.hypot(R.vx, R.vz);
  if (moonS >= 0 && audio && v > 18) for (const [list, big] of [[MOON.arches, 0], [MOON.rings, 1]]) for (const q of list) if (moonS < q && s >= q) {
    const t = audio.ctx.currentTime, lv = clamp(v / 55, 0.3, 1); try { burst(t, big ? 0.5 : 0.18, big ? 720 : 900, 0.8, (big ? 0.3 : 0.16) * lv, big ? 200 : 360, audio.fx); } catch (e) { /* audio is optional */ }
  }
  moonS = s;
}

/* ---- geometry: called once from buildWorld, writes into the city's chunks ---- */
function buildMoonGate({ chunkOf, mm, group }) {
  const M = MOON, W = M.road.w, { at, up, down, LIP, EDGE, DX, DZ } = M, N = [-DZ, 0, DX], Z4 = [[0, 0], [0, 0], [0, 0], [0, 0]], W0 = [0, 0, 0, 0];
  const DECK = lin('#2a2a33'), RAIL = lin('#4a4752'), STEEL = lin('#8d5a48'), PYL = lin('#3a3c48'), AMB = lin('#ffb04a'), WARM = lin('#ffe2b0'), RED = lin('#ff2a1e'), CAB = lin('#ffd9b0'), CONC = lin('#77727a');
  const g = (c, k = 1) => [c[0] * k, c[1] * k, c[2] * k, 1];
  // the bridge is a landmark: it skips the size tiers, so its thin parts never pop out at a distance
  const big = (p, f) => { const c = chunkOf(p[0], p[2]).city, t = c.tiers; c.tiers = null; f(c); c.tiers = t; };
  const quad = (a, b, c, d, col, win, n) => big(a, (B) => B.quad(a, b, c, d, col, Z4, win, n));
  const unit = new THREE.BoxGeometry(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  const beam = (a, b, t, col, win = W0) => { const P = new THREE.Vector3(...a), Q = new THREE.Vector3(...b), d = Q.clone().sub(P), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()); big(a, (B) => B.geo(unit, new THREE.Matrix4().compose(P.add(Q).multiplyScalar(0.5), q, new THREE.Vector3(t, L, t)), col, win)); };
  const V = [rowV(1, 0), rowV(1, 1)];
  const pave = (a, b, c, d, s, e) => chunkOf(a[0], a[2]).road.quad(a, b, c, d, W0, [[s / 16, V[0]], [e / 16, V[0]], [e / 16, V[1]], [s / 16, V[1]]], W0, [0, 1, 0]);
  const deck = (s0, s1, h) => {
    const H = W / 2;
    for (let s = s0; s < s1 - 0.01; s += 5) {
      const e = Math.min(s1, s + 5), y0 = h(s) + 0.07, y1 = h(e) + 0.07, low = Math.min(y0, y1) < 0.3;
      pave(at(s, -H, y0), at(e, -H, y1), at(e, H, y1), at(s, H, y0), s, e);
      if (!low) quad(at(s, -H, y0 - 1.2), at(s, H, y0 - 1.2), at(e, H, y1 - 1.2), at(e, -H, y1 - 1.2), DECK, W0, [0, -1, 0]);
      for (const q of [-1, 1]) {
        const n = [N[0] * q, 0, N[2] * q], m = [-n[0], 0, -n[2]], o = H * q, i = (H - 0.35) * q, l = o * 1.004;
        quad(at(s, o, y0 - 1.2), at(e, o, y1 - 1.2), at(e, o, y1 + 0.9), at(s, o, y0 + 0.9), RAIL, W0, n);
        quad(at(s, i, y0), at(e, i, y1), at(e, i, y1 + 0.9), at(s, i, y0 + 0.9), RAIL, W0, m);
        quad(at(s, i, y0 + 0.9), at(e, i, y1 + 0.9), at(e, o, y1 + 0.9), at(s, o, y0 + 0.9), WARM, g(AMB, 0.75), [0, 1, 0]);
        if (!low) quad(at(s, l, y0 - 0.5), at(e, l, y1 - 0.5), at(e, l, y1 - 0.25), at(s, l, y0 - 0.25), AMB, g(AMB, 0.8), n);
      }
    }
  };
  // from the boulevard's edge (the bridge leaves it at an angle) to the first rail, then the two halves
  pave(at(7.2, -7, 0.05), at(28, -7, 0.07), at(28, 7, 0.07), at(18.1, 7, 0.05), 0, 20);
  deck(28, LIP, up); deck(EDGE, M.DECK, down);
  for (const s of [80, 125, 170, 215, 255, 282, 404, 450, 500, 550]) { const h = (s < LIP ? up(s) : down(s)) - 1.1; if (h > 0.6) for (const l of [-4.5, 4.5]) beam(at(s, l, -2), at(s, l, h), 1.5, CONC); }
  // the torn ends: girders, bent bars, red lamps
  for (const [s, q, h] of [[LIP, 1, up(LIP)], [EDGE, -1, down(EDGE)]]) {
    for (let k = 0; k <= 12; k++) { const l = -6.6 + k * 1.1, r = Math.abs(Math.sin(k * 12.9 + s)); beam(at(s - q * 0.4, l, h - 0.5), at(s + q * (0.7 + r * 1.7), l + (r - 0.5) * 0.8, h - 0.65 - r * 0.9), 0.09, STEEL); }
    for (const l of [-5, 0, 5]) beam(at(s - q * 5, l, h - 1.4), at(s + q * 2.4, l, h - 1.5), 0.5, STEEL);
    quad(at(s, -W / 2, h - 1.13), at(s, W / 2, h - 1.13), at(s, W / 2, h + 0.07), at(s, -W / 2, h + 0.07), CONC, W0, [DX * q, 0, DZ * q]);
    for (const l of [-W / 2, W / 2]) { beam(at(s - q * 0.3, l, h + 0.9), at(s - q * 0.3, l, h + 2.2), 0.14, PYL); beam(at(s - q * 0.3, l, h + 2.2), at(s - q * 0.3, l, h + 2.6), 0.42, RED, g(RED)); }
  }
  // booster chevrons and the bright line at the lip
  for (let s = M.BOOST[0]; s < LIP - 5; s += 9) { const h = (x) => up(x) + 0.11; for (const q of [-1, 1]) quad(at(s, q * 3.4, h(s)), at(s + 1.3, q * 3.4, h(s + 1.3)), at(s + 4.6, 0, h(s + 4.6)), at(s + 3.3, 0, h(s + 3.3)), AMB, g(AMB, 0.7), [0, 1, 0]); }
  quad(at(LIP - 0.5, -6.5, up(LIP - 0.5) + 0.12), at(LIP - 0.5, 6.5, up(LIP - 0.5) + 0.12), at(LIP - 0.2, 6.5, up(LIP) + 0.12), at(LIP - 0.2, -6.5, up(LIP) + 0.12), WARM, g(WARM, 0.9), [0, 1, 0]);
  // rings and light arches
  const ring = (s, cy, R, a0, a1, th, col, n) => {
    const P = (a, r, o) => at(s + o, Math.cos(a) * r, cy + Math.sin(a) * r), t = th * 1.28, r0 = R - th, r1 = R + th, lw = Math.min(0.4, th);
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, m = (a + b) / 2, out = [N[0] * Math.cos(m), Math.sin(m), N[2] * Math.cos(m)];
      quad(P(a, r1, -t), P(b, r1, -t), P(b, r1, t), P(a, r1, t), PYL, W0, out);
      quad(P(a, r0, -t), P(b, r0, -t), P(b, r0, t), P(a, r0, t), PYL, W0, out.map((v) => -v));
      for (const q of [-1, 1]) { const f = [DX * q, 0, DZ * q], z = q * t, y = z * 1.02; quad(P(a, r0, z), P(b, r0, z), P(b, r1, z), P(a, r1, z), PYL, W0, f); quad(P(a, r0 + 0.05, y), P(b, r0 + 0.05, y), P(b, r0 + lw + 0.05, y), P(a, r0 + lw + 0.05, y), col, g(col), f); }
    }
    return P;
  };
  const s1 = M.rings[0], c1 = up(s1) + 7, R1 = 15, s3 = M.rings[1], s2 = M.rings[2], c2 = down(s2) + 9, R2 = 19, TAU = Math.PI * 2;
  ring(s1, c1, R1, 0, TAU, 0.7, WARM, 64);
  const P2 = ring(s2, c2, R2, Math.PI * 0.68, Math.PI * 2.36, 0.7, WARM, 56); // the far ring was never finished
  for (const a of [Math.PI * 0.68, Math.PI * 2.36]) for (let k = 0; k < 5; k++) beam(P2(a, R2 - 0.5 + k * 0.25, -0.6 + k * 0.3), P2(a + (a > 5 ? 1 : -1) * (0.06 + 0.03 * (k % 3)), R2 - 0.5 + k * 0.25, -0.6 + k * 0.3), 0.1, STEEL);
  for (const [s, c, R] of [[s1, c1, R1], [s2, c2, R2]]) for (const q of [-1, 1]) beam(at(s, q * R * 0.6, -2), at(s, q * R * 0.6, c - R * 0.8), 2.2, PYL);
  ring(s3, 18, 13, 0, TAU, 0.55, AMB, 56); for (const q of [-1, 1]) beam(at(s3, q * 8, -2), at(s3, q * 8, 8.2), 1.5, PYL); // you fly through this one
  for (const a of M.arches) ring(a, up(a) + 0.4, 8.1, -0.05, Math.PI + 0.05, 0.28, a > 225 ? AMB : WARM, 24);
  for (let k = 0; k < 7; k++) for (const q of [-1, 1]) { // stays from the rings back to the deck
    const a = Math.PI / 2 - q * (0.25 + k * 0.07), sB = s1 - 20 - k * 9; beam(at(s1 - 0.9, Math.cos(a) * R1, c1 + Math.sin(a) * R1), at(sB, q * W / 2, up(sB) + 0.9), 0.09, CAB, g(CAB, 0.4));
    const b = q > 0 ? 0.95 - k * 0.05 : Math.PI * 0.7 + k * 0.05, sC = s2 + 24 + k * 14; beam(at(s2 + 0.9, Math.cos(b) * R2, c2 + Math.sin(b) * R2), at(sC, q * W / 2, down(sC) + 0.9), 0.09, CAB, g(CAB, 0.4));
  }
  beam(at(s1, 0, c1 + R1 + 0.7), at(s1, 0, c1 + R1 + 2.4), 0.5, RED, g(RED));
  for (const [s, l] of [[318, -14], [334, 17], [362, -18], [378, 15]]) { beam(at(s, l, -0.6), at(s, l, 0.7), 1.1, RED); beam(at(s, l, 0.7), at(s, l, 1.1), 0.4, AMB, g(AMB)); } // buoys
  const P = (s) => { const p = at(s, 0, 0); return [p[0], p[2]]; };
  mm.push({ k: 'road', type: 'highway', w: W, pts: [P(8), P(LIP)] }, { k: 'road', type: 'highway', w: 12, pts: [P(EDGE), ...HILL.pts] }, { k: 'road', type: 'highway', w: 12, pts: PASS.pts }, { k: 'road', type: 'highway', w: 12, pts: FORK.link.pts });
  drops.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#ffffff' }), drops.n);
  drops.mesh.frustumCulled = false; drops.mesh.visible = false; drops.mesh.setColorAt(0, new THREE.Color('#ffffff')); group.add(drops.mesh);
}
// cut the edge of `road` that passes s = at in two with a new junction there; clr: how far lanes stop short of it
function splitEdge(road, at, node, clr) {
  const { edges } = world, e = edges.find((q) => q.road === road && ((at > q.s0 && at < q.s1) || (at + road.len > q.s0 && at + road.len < q.s1))), s = at > e.s0 && at < e.s1 ? at : at + road.len;
  const rest = { ...e, id: edges.length, s0: s, a: node, cA: clr, xA: false, lo: s + clr }; edges.push(rest);
  e.b.edges.splice(e.b.edges.lastIndexOf(e), 1, rest); // the far half now arrives there
  Object.assign(e, { s1: s, b: node, cB: clr, xB: false, hi: s - clr }); road.marks.push({ s: at, node }); node.roads.add(road); node.edges.push(e, rest);
}
/* Put the hill road on the finished lane graph: it starts as a dead end after the gap and meets the island's loop road at
   a new junction. Done after the city is built, so the street furniture (and with it the fixed random sequence that lays
   the whole city out) stays as it was; existing edges keep their numbers, which online races refer to. */
function joinMoonRoad() {
  const { nodes, edges } = world, r = MOON.road, s0 = MOON.DECK + 5, [x, z] = HILL.end, isle = world.roads.find((q) => q.isle), at = projectRoad(isle, x, z).s;
  const node = (px, pz, ...roads) => { const n = { id: nodes.length, x: px, z: pz, roads: new Set(roads), edges: [] }; nodes.push(n); return n; };
  const p0 = rPoint(r, s0), top = node(p0.x, p0.z, r), foot = node(x, z, r, isle);
  splitEdge(isle, at, foot, 5.5);
  const hill = { id: edges.length, road: r, type: r.type, s0, s1: r.len, a: top, b: foot, cA: 0, cB: 8, xA: false, xB: false, lo: s0, hi: r.len - 8 }; edges.push(hill);
  top.edges.push(hill); foot.edges.push(hill);
}
