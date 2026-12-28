/* ---- player driving ---- */
const roam = { active: false, y: 0, deck: null, rain: false, gps: null, wp: null, spawn: null, photo: false, mapOpen: false, x: 2.2, z: 200, h: -Math.PI / 2, vx: 0, vz: 0, vf: 0, vl: 0, yr: 0, steer: 0, gear: 1, rpm: 950, shiftT: 0, thr: 0, nos: 1, nosOn: false, drift: false, wheelA: 0, keys: {}, camMode: 0, camH: -Math.PI / 2, shake: 0, chat: false, ph: null, eng: null, smokeT: 0, areaT: 0, meTag: null, saved: null, acc: 0, lat: 0 };
// let go of every key (opening chat, the map or photo mode, or the window losing focus)
function releaseKeys() { for (const k in roam.keys) roam.keys[k] = false; }
// -1 full left to 1 full right: the arrow keys, or anything between from the touch slider
const steerInput = (k) => clamp((k.right ? 1 : 0) - (k.left ? 1 : 0) + (k.turn || 0), -1, 1);
const RKEYS = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'hb', Shift: 'nos', n: 'nos', N: 'nos', b: 'back', B: 'back' };
// Tyre model: sideways force against slip angle. It builds fast, peaks near 9 degrees and then lets go a
// little, which is what makes a slide progressive instead of the car turning as if on rails.
const DRIFT_GRIP = 0.62, SPIN_DAMP = 3.5;
// Handling modes. Realistic is the original model. Balanced keeps the physics but gives more steering lock at speed,
// less artificial yaw damping and a lighter car to turn. Arcade has a sideways model of its own (arcadeTurn): the keys ask
// for a turn, the car makes it, and it slides only when you want it to.
//   lock: steering lock = lock[0] + lock[1] / (1 + (speed / lock[2])^2)   damp: extra yaw damping per second
//   iz: turning inertia factor   follow: how much the wheels self-align with a slide [steering, not steering]
//   rate: steering speed [steering, centring]   grip: lateral grip factor
const HANDLING = {
  realistic: { label: 'Realistic', lock: [0.045, 0.5, 11], damp: 0.9, iz: 1.15, follow: [0.5, 0.85], rate: [7, 9], grip: 1 },
  balanced: { label: 'Balanced', lock: [0.07, 0.48, 16], damp: 0.45, iz: 1.0, follow: [0.35, 0.7], rate: [9, 10], grip: 1.05 },
  arcade: { label: 'Arcade', arcade: true, lock: [0.09, 0.46, 20], follow: [0.2, 0.6], rate: [10, 11], grip: 1 }
};
let handling = HANDLING[store.get('handling2', 'arcade')] ? store.get('handling2', 'arcade') : 'arcade'; // (handling2: everyone starts again from the reworked arcade mode)
function setHandling(id, quiet) {
  handling = id; store.set('handling2', id);
  if (!quiet && roam.active) showPop('HANDLING: ' + HANDLING[id].label.toUpperCase(), 'info');
}
const cycleHandling = () => { const ids = Object.keys(HANDLING); setHandling(ids[(ids.indexOf(handling) + 1) % ids.length]); };
/* The arcade model. ARC.grip is the sideways pull the tyres hold (m/s2, about twice a road car's), so the tightest turn at
   a speed is known: speed / radius up to that pull, and a tight circle when slow. The heading goes there within a tenth of
   a second and the direction of travel follows it. Handbrake while turning (or brake and gas together) breaks the rear
   loose: the nose swings further than the car travels, gas and steering hold the slide, letting go of the keys ends it. */
const ARC = { grip: 23, tight: 5.5, keys: [7, 13], brake: 1.7 };
// vf, vl: speed forward and to the right. Returns [vf, vl, yaw rate, sideways pull]
function arcadeTurn(R, dt, vf, vl, yr, sIn, mu, { gas, brk, hb }) {
  const av = Math.abs(vf), sp = Math.hypot(vf, vl), dir = vf < 0 ? -1 : 1, A = ARC.grip * Math.sqrt(mu / 1.1), beta = sp > 3 && vf > 0 ? Math.atan2(vl, vf) : 0, ab = Math.abs(beta);
  R.sa = (R.sa || 0) + (sIn - (R.sa || 0)) * Math.min(1, dt * ARC.keys[Math.abs(sIn) >= Math.abs(R.sa || 0) && sIn * (R.sa || 0) >= 0 ? 0 : 1]);
  const go = vf > 7 && ((hb && Math.abs(sIn) > 0.2) || (gas && brk && Math.abs(sIn) > 0.5 && vf > 12)), hold = vf > 7 && gas && ab > 0.14;
  R.slide = clamp((R.slide || 0) + (go ? 8 : hold && R.slide > 0.4 ? (Math.abs(sIn) > 0.2 ? 1 : -1.6) : -3.5) * dt, 0, 1);
  const q = R.slide, s = R.sa;
  // how fast the nose turns
  let want = s * mixN(Math.min(av / ARC.tight, A / Math.max(av, 1) * (brk && !gas ? 1.15 : 1)), Math.min(av / 4.5, A * 1.65 / Math.max(av, 1)), q);
  if (q > 0.01) { if (want * beta < 0) want *= 1 - smooth01((ab - 0.5) / 0.4); want += beta * (Math.abs(sIn) > 0.2 ? 0.4 : 3.4) * q; } // no further than about 45 degrees; the slide catches itself
  want *= dir; const H = steerHelp(R, dt, vf, sIn, A, hb || q > 0.25 || (gas && brk)); if (H.k > 0) want += (H.yaw - want) * H.k;
  if (H.lim && vf > H.lim) vf = Math.max(H.lim, vf - HELP.brake * dt);
  yr += (want - yr) * Math.min(1, dt * (11 - 5 * q));
  // the car's path follows its nose, as hard as the tyres can pull; what sideways speed is lost partly comes back as forward speed
  const pull = clamp(-vl * mixN(12, 2.3, q), -A * mixN(1.35, 0.95, q), A * mixN(1.35, 0.95, q)), nl = vl + pull * dt;
  if (vf > 1) vf = Math.sqrt(vf * vf + Math.max(0, vl * vl - nl * nl) * mixN(0.7, 0.25, q));
  if (hb && av > 0.2) vf -= Math.min(av, (q > 0.5 ? 4.5 : 8) * dt) * dir;
  return [vf, nl, yr, pull];
}
const TYRE = (x) => Math.sin(1.35 * Math.atan(15 * x));
function stepPlayer(dt) {
  const R = roam, p = R.ph, k = R.keys, gas = !!k.up, brk = !!k.down, hb = !!k.hb, D = rigDims();
  const fx = Math.cos(R.h), fz = Math.sin(R.h), rx = -fz, rz = fx;
  let vf = R.vx * fx + R.vz * fz, vl = R.vx * rx + R.vz * rz, yr = R.yr || 0; // forward, to the right, turning
  const av = Math.abs(vf), sp = Math.hypot(vf, vl);
  const HM = HANDLING[handling] || HANDLING.balanced;
  const gm = R.rain ? 0.8 : 1, mu = p.grip / 0.74 * 1.1 * gm, m = p.mass, muL = mu * HM.grip;
  const a = D.xf, b = -D.xr, L = a + b, Iz = m * a * b * HM.iz;
  // steering: less lock at speed; the wheels also follow the direction of travel a little,
  // so a slide is caught by easing off the key rather than by perfect opposite lock
  const sIn = steerInput(k), sMax = HM.lock[0] + HM.lock[1] / (1 + (av / HM.lock[2]) * (av / HM.lock[2]));
  const beta = sp > 5 && vf > 1 ? Math.atan2(vl, vf) : 0;
  const tgt = clamp(sIn * sMax + clamp(beta, -0.5, 0.5) * (HM.follow[1] + (HM.follow[0] - HM.follow[1]) * Math.abs(sIn)), -0.58, 0.58);
  R.steer += (tgt - R.steer) * Math.min(1, dt * (sIn ? HM.rate[0] : HM.rate[1]));
  // automatic gearbox: shifts up at the redline under power and early when cruising, kicks down when the
  // throttle opens, and drops gears under braking
  const fwd = gas && vf > -0.5, rev = brk && vf < 0.5 && !gas;
  R.liftT = fwd ? 0 : (R.liftT || 0) + dt;
  let ratio = p.gears[R.gear - 1] * p.final, wheelRpm = av / p.r * ratio * 30 / Math.PI;
  if (R.shiftT > 0) R.shiftT -= dt;
  else if (vf > 1) {
    const low = R.gear > 1 ? wheelRpm * p.gears[R.gear - 2] / p.gears[R.gear - 1] : Infinity;
    if (R.gear < 6 && (wheelRpm > p.redline * (HM.arcade && !R.nosOn && !ev.active ? 0.8 : 0.93) || // cruising the city it changes up early: calmer, and hardly slower
      (!fwd && !brk && R.liftT > 0.9 && wheelRpm > p.redline * 0.58))) { R.gear++; R.shiftT = p.shiftTime; if (R.thr > 0.6) flutter(true); }
    else if (low < p.redline * (fwd ? 0.7 : brk ? 0.6 : 0.36)) { R.gear--; R.shiftT = p.shiftTime * 0.5; if (audio && !fwd) pop(0.05); }
    ratio = p.gears[R.gear - 1] * p.final; wheelRpm = av / p.r * ratio * 30 / Math.PI;
  } else if (R.gear > 1) R.gear = 1;
  R.thr += ((fwd || rev ? 1 : 0) - R.thr) * Math.min(1, dt * 10);
  // nitro: hold Shift; refills slowly, faster while drifting
  R.nosOn = !!k.nos && R.nos > 0.02 && (cfg.nitro > 0 || R.infNos || chase.on) && fwd;
  if (R.infNos) R.nos = 1;
  else if (R.nosOn) R.nos = Math.max(0, R.nos - dt * 0.3); else R.nos = Math.min(1, R.nos + dt * (R.drift ? 0.1 : 0.03));
  // drive force at the rear wheels; past the tyres' limit they spin
  let Fd = 0, spin = 0;
  const capD = p.grip * 1.3 * m * G * gm;
  if (fwd && R.shiftT <= 0 && wheelRpm < p.redline * 1.01) { // the limiter holds the car at the redline in top gear
    let T = p.tpk * p.curve(Math.min(1, R.rpm / p.redline)) * R.thr;
    if (R.nosOn) T *= p.nosMult;
    Fd = T * ratio / p.r * 0.88;
    if (Fd > capD) { spin = Math.min(1, Fd / capD - 1); Fd = capD; }
  } else if (!rev && !fwd && av > 0.3 && R.shiftT <= 0) Fd = -(8 + 0.011 * R.rpm) * ratio / p.r * Math.sign(vf); // engine braking
  if (rev && vf > -11) Fd = -m * 4.2;
  R.spin = spin;
  const slipR = R.gear === 1 && vf < 7 ? p.idle + (p.redline * 0.55 - p.idle) * R.thr : 0;
  R.rpm += (Math.max(p.idle, wheelRpm * (1 + 0.2 * spin), slipR) - R.rpm) * Math.min(1, dt * 14);
  if (R.rpm > p.redline) R.rpm = p.redline - Math.random() * 150;
  // weight moves to the rear under power and to the front under brakes
  const dW = m * clamp(R.acc, -12, 9) * 0.42 / L * (R.acc < 0 ? 0.22 : 0.5);
  const Fzf = Math.max(0.2 * m * G, m * G * b / L - dW), Fzr = Math.max(0.2 * m * G, m * G * a / L + dW);
  const drag = ROAD_DRAG * p.cda * vf * Math.abs(vf) + (av > 0.2 ? 0.015 * m * G * Math.sign(vf) : 0);
  let ax, ay, rearSlip = beta;
  if (HM.arcade) {
    // flat out at full lock the engine eases off by itself: the car slows to what the corner allows
    const lift = R.help && R.help.turn ? 0 : 1 - 0.8 * Math.abs(R.sa || 0) * smooth01((av - 12) / 14) * (1 - (R.slide || 0));
    ax = ((Fd > 0 ? Fd * lift : Fd) - drag) / m - G * (R.slopeF || 0) + (R.boost || 0); vf += ax * dt;
    [vf, vl, yr, ay] = arcadeTurn(R, dt, vf, vl, yr, sIn, mu, { gas, brk, hb }); ay *= 0.48; // what the passengers and the body roll feel
  } else {
    // a drift is held by staying on the power and steering into the turn; ease off either and the rear grips again
    R.dg = (R.dg || 1) + ((R.drift && fwd && sIn * beta < 0 ? DRIFT_GRIP : 1) - (R.dg || 1)) * Math.min(1, dt * 5);
    // front tyres: slip angle between where the wheel points and where it is going
    const V0 = 3.5, cs = Math.cos(R.steer), sn = Math.sin(R.steer);
    const vyf = vl + a * yr, latF = vyf * cs - vf * sn, lonF = vf * cs + vyf * sn;
    const FyF = -muL * Fzf * TYRE(Math.atan2(latF, Math.max(Math.abs(lonF), V0)));
    // rear tyres: power uses up part of their grip (so a heavy foot swings the tail out);
    // the handbrake locks them, and a locked tyre just drags against the way it is sliding
    const vyr = vl - b * yr; rearSlip = Math.atan2(vyr, Math.max(av, V0));
    let FyR, FxR = 0;
    if (hb) { const vr = Math.max(Math.hypot(vf, vyr), V0), f = 0.72 * mu * Fzr; FyR = -f * vyr / vr; FxR = -f * vf / vr; }
    else { const use = Math.min(1, Math.abs(Fd) / capD); FyR = -muL * 1.07 * Fzr * TYRE(rearSlip) * Math.sqrt(1 - 0.62 * use * use) * (1 - 0.2 * spin) * R.dg; }
    ax = (Fd - drag - FyF * sn + FxR) / m - G * (R.slopeF || 0) + (R.boost || 0);
    ay = (FyF * cs + FyR) / m;
    // past about 35 degrees of slide the car resists spinning further, unless the handbrake is on
    yr += ((a * FyF * cs - b * FyR) / Iz - yr * (HM.damp + (hb ? 0 : SPIN_DAMP * smooth01((Math.abs(beta) - 0.45) / 0.45)))) * dt;
    vf += ax * dt; vl += ay * dt;
  }
  let B = 0;
  // brakes heat up with hard stops from speed and cool while you drive; hot stock brakes lose bite
  const bk = (p.brakeK || 0.78) * (1 - (p.fade || 0) * smooth01(((R.bt || 0) - 0.55) / 0.45));
  if (brk && vf > 0.5) B = mu * G * 0.95 * bk; if (gas && vf < -0.5) B = mu * G * 0.95 * bk; if (HM.arcade) B *= gas && brk ? 0.35 : ARC.brake;
  R.bt = clamp((R.bt || 0) + (B && av > 3 ? B / (HM.arcade ? ARC.brake : 1) * av * dt / 1800 : 0) - dt * (0.025 + av * 0.0006), 0, 1);
  if (R.bt > 0.8 && p.fade > 0.1 && roamT - (R.btPop || -9) > 6) { R.btPop = roamT; showPop('BRAKES FADING · LET THEM COOL', 'bad'); }
  if (B) { const dv = B * dt; vf = Math.abs(vf) <= dv ? 0 : vf - Math.sign(vf) * dv; }
  if (!gas && !brk && Math.hypot(vf, vl) < 0.3 && Math.abs(R.slopeF || 0) < 0.02) { vf = 0; vl = 0; yr = 0; }
  R.vx = fx * vf + rx * vl; R.vz = fz * vf + rz * vl;
  R.h += yr * dt; R.yr = yr;
  R.x += R.vx * dt; R.z += R.vz * dt;
  R.rearSlip = Math.abs(rearSlip); R.slipA = Math.abs(beta);
  R.drift = sp > 6 && (hb || (HM.arcade ? R.slide > 0.4 && R.slipA > 0.1 : R.rearSlip > 0.2));
  R.acc += (ax - (B ? B * Math.sign(vf || 1) : 0) - R.acc) * Math.min(1, dt * 4); R.lat += (ay - R.lat) * Math.min(1, dt * 4);
  R.vf = vf; R.vl = vl; R.wheelA += (vf / p.r + spin * 14) * dt;
}
/* A wall, a rail, a building: (nx, nz) points back to where the car may be. Only the speed into the wall is lost; along it
   the car keeps sliding, minus the scrape, which is a share of how hard it is pressed on. It must never be a share of the
   speed: this runs 180 times a second while the car leans on a rail, and used to stop it dead. wallTurn then points the
   nose along the wall, so the engine pulls the car on instead of into it. */
function wallHit(nx, nz, dt = 0) {
  const R = roam, vn = R.vx * nx + R.vz * nz; if (vn >= 0) return 0;
  const tx = -nz, tz = nx, e = -vn > 5 ? 0.2 : 0, vt = R.vx * tx + R.vz * tz, nt = Math.sign(vt) * Math.max(0, Math.abs(vt) + 0.16 * (1 + e) * vn);
  R.vx = tx * nt - nx * vn * e; R.vz = tz * nt - nz * vn * e;
  R.wall = [nx, nz, 0.3];
  if (dt) R.scrape = Math.max(R.scrape || 0, Math.min(1, 0.5 - vn * 0.08));
  if (-vn > 4) { R.shake = Math.max(R.shake, Math.min(1, -vn / 20)); if (audio) pop(Math.min(0.5, -vn / 40)); if (Math.abs(nt) > 6) spray(Math.min(14, 4 + Math.round(-vn)), '#ffb060', 0.5, 3); crashChain(-vn); }
  return -vn;
}
// for a moment after a touch the nose swings along the wall. Which way? The way the car slides; head-on, the way it points or steers
function wallTurn(dt) {
  const R = roam, W = R.wall, k = R.keys; if (!W || (W[2] -= dt) <= 0 || k.down || R.vf < -0.5) return;
  const [nx, nz] = W, tx = -nz, tz = nx, vt = R.vx * tx + R.vz * tz, fx = Math.cos(R.h), fz = Math.sin(R.h), ft = fx * tx + fz * tz; if (fx * nx + fz * nz > 0.03) return;
  const g = Math.abs(vt) > 2 && vt * ft > -0.1 ? Math.sign(vt) : Math.abs(ft) > 0.12 ? Math.sign(ft) : Math.sign(steerInput(k)) || Math.sign(ft) || 1;
  const c = tx * g + nx * 0.04, d = tz * g + nz * 0.04, turn = Math.atan2(fx * d - fz * c, fx * c + fz * d);
  R.h += clamp(turn * 9, -3.4, 3.4) * Math.min(1, Math.hypot(R.vx, R.vz) / 6 + (k.up ? 0.8 : 0)) * dt; if (R.yr * turn < 0) R.yr = 0;
}
// push the car out of buildings, props, the sea and the edge of the world
const rigDims = () => (carRig && carRig.userData.dims) || { front: 2.25, rear: -2.25, xf: 1.4, xr: -1.36, r: 0.33, exY: 0.28, exZ: 0.55 };
// three collision circles along the body, sized to the current car
const bodyCircles = () => { const o = rigDims().front - 0.8; return [-o, 0, o]; };
function collideStatic(dt = 0) {
  const R = roam, fx = Math.cos(R.h), fz = Math.sin(R.h), HC = world.HC;
  for (let it = 0; it < 2; it++) for (const o of bodyCircles()) {
    const cx = R.x + fx * o, cz = R.z + fz * o, r = 1.0;
    const list = world.hash.get(Math.floor(cx / HC) * 4096 + Math.floor(cz / HC)); if (!list) continue;
    for (const s of list) {
      let nx, nz, pen;
      if (s.prop) {
        if (s.prop.down) continue;
        const sp = Math.hypot(R.vx, R.vz);
        if (sp > 4 && Math.hypot(cx - s.x, cz - s.z) < r + s.r) { knockDown(s.prop, R.vx / sp, R.vz / sp, sp); ambBump(4); R.vx *= 0.88; R.vz *= 0.88; R.shake = Math.min(1, R.shake + 0.25); if (audio) pop(0.18); continue; }
      }
      if (s.o) { // a box turned to any angle: solved in its own axes
        const dx = cx - s.x, dz = cz - s.z, u = dx * s.c + dz * s.s, v = dz * s.c - dx * s.s, pu = clamp(u, -s.hl, s.hl), pv = clamp(v, -s.hw, s.hw), eu = u - pu, ev = v - pv, d2 = eu * eu + ev * ev; let a, b;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); a = eu / d; b = ev / d; pen = r - d; }
        else if (s.hl - Math.abs(u) < s.hw - Math.abs(v)) { a = Math.sign(u) || 1; b = 0; pen = s.hl - Math.abs(u) + r; } else { a = 0; b = Math.sign(v) || 1; pen = s.hw - Math.abs(v) + r; }
        nx = a * s.c - b * s.s; nz = a * s.s + b * s.c;
      } else if (s.t) { const dx = cx - s.x, dz = cz - s.z, d = Math.hypot(dx, dz); if (d >= r + s.r || d < 1e-6) continue; nx = dx / d; nz = dz / d; pen = r + s.r - d; }
      else {
        const px = clamp(cx, s.x0, s.x1), pz = clamp(cz, s.z0, s.z1), dx = cx - px, dz = cz - pz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = r - d; }
        else { const e = [[cx - s.x0, -1, 0], [s.x1 - cx, 1, 0], [cz - s.z0, 0, -1], [s.z1 - cz, 0, 1]].sort((a, b) => a[0] - b[0])[0]; nx = e[1]; nz = e[2]; pen = e[0] + r; }
      }
      R.x += nx * pen; R.z += nz * pen;
      wallHit(nx, nz, dt);
    }
  }
}
// Knocked-over props: the prop's vertices in its chunk mesh are collapsed to a point (hidden), and a copy of exactly
// those vertices tips over away from the car, lies on the ground, then sinks. The original comes back later, out of sight.
const fallen = [];
const _fq = new THREE.Quaternion(), _fa = new THREE.Vector3();
function knockDown(p, dx, dz, sp) {
  p.down = true; p.downT = roamT; p.saved = [];
  const g = new THREE.Group(); g.position.set(p.x, p.y, p.z);
  for (const [k, v0, v1, i0, i1] of p.ranges) {
    const m = p.ch.meshes[k]; if (!m) continue;
    const src = m.geometry, ng = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(src.attributes)) {
      const n = a.itemSize, arr = a.array.slice(v0 * n, v1 * n);
      if (name === 'position') for (let j = 0; j < arr.length; j += 3) { arr[j] -= p.x; arr[j + 1] -= p.y; arr[j + 2] -= p.z; }
      ng.setAttribute(name, new THREE.BufferAttribute(arr, n, a.normalized));
    }
    const idx = src.index.array, ni = new Uint32Array(i1 - i0);
    for (let j = i0; j < i1; j++) ni[j - i0] = idx[j] - v0;
    ng.setIndex(new THREE.BufferAttribute(ni, 1)); ng.computeBoundingSphere();
    g.add(new THREE.Mesh(ng, m.material));
    const pos = src.attributes.position; p.saved.push([m, v0, pos.array.slice(v0 * 3, v1 * 3)]);
    for (let j = v0; j < v1; j++) pos.setXYZ(j, p.x, p.y - 30, p.z);
    if (pos.addUpdateRange) pos.addUpdateRange(v0 * 3, (v1 - v0) * 3);
    pos.needsUpdate = true;
  }
  if (p.sig !== undefined) { const M = new THREE.Matrix4().makeScale(0, 0, 0); world.sigMesh.setMatrixAt(p.sig, M); world.sigMesh.instanceMatrix.needsUpdate = true; }
  world.group.add(g);
  // tip about the horizontal axis at right angles to the hit, so the top falls the way the car was going
  fallen.push({ p, g, ax: dz, az: -dx, dx, dz, ang: 0, w: Math.min(2.2, 0.4 + sp * 0.06), slide: Math.min(4, sp * 0.12), t: 0 });
}
function restoreProp(p) {
  for (const [m, v0, arr] of p.saved) {
    const pos = m.geometry.attributes.position; pos.array.set(arr, v0 * 3);
    if (pos.addUpdateRange) pos.addUpdateRange(v0 * 3, arr.length);
    pos.needsUpdate = true;
  }
  if (p.sig !== undefined) { const h = world.sigHeads[p.sig]; world.sigMesh.setMatrixAt(p.sig, new THREE.Matrix4().makeTranslation(h.x, 5.05, h.z)); world.sigMesh.instanceMatrix.needsUpdate = true; }
  p.saved = null; p.down = false;
}
function fallenFrame(dt) {
  for (let i = fallen.length - 1; i >= 0; i--) {
    const f = fallen[i]; f.t += dt;
    if (f.ang < 1.42) { f.w += 3.2 * Math.sin(f.ang + 0.08) * dt; f.ang = Math.min(1.42, f.ang + f.w * dt); if (f.ang >= 1.42) f.w = 0; }
    if (f.slide > 0) { const d = f.slide * dt; f.g.position.x += f.dx * d; f.g.position.z += f.dz * d; f.slide = Math.max(0, f.slide - dt * 6); }
    _fa.set(f.ax, 0, f.az); f.g.quaternion.copy(_fq.setFromAxisAngle(_fa, f.ang));
    if (f.t > 14) f.g.position.y -= dt * 0.6; // sink into the ground
    if (f.t > 18) { world.group.remove(f.g); f.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); fallen.splice(i, 1); }
  }
  // put props back after a while, once the player is far enough not to see it happen
  if (!world.props) return;
  for (const p of world.props) if (p.down && p.saved && roamT - p.downT > 45 && Math.hypot(p.x - roam.x, p.z - roam.z) > 90 && !fallen.some((f) => f.p === p)) restoreProp(p);
}
// ramps, the viaduct, the bridge and the Skyway: ride the deck, bounce off its rails, can't drive into its sides
function deckUpdate(dt = 0) {
  if (dt) wallTurn(dt);
  const R = roam, fx = Math.cos(R.h), fz = Math.sin(R.h), bounce = (nx, nz) => wallHit(nx, nz, dt);
  R.slopeF = 0; R.boost = 0;
  if (R.deck) {
    if (R.deck.jump && lookoutHold(R, bounce)) return;
    let r = R.deck, pr = projectRoad(r, R.x, R.z); const half = (q) => (q.wAt ? q.wAt(pr.s) : q.w) / 2 - 1.05, fork = r.fork && FORK.close(R.x, R.z);
    if (fork && (Math.abs(pr.lat) > half(r) || (r.pass && (pr.s < 0.5 || pr.s > r.len - 0.5)))) { const o = forkSwitch(R, r); if (o) { r = R.deck = o; pr = projectRoad(r, R.x, R.z); } }
    const h = r.hAt(pr.s);
    if (r.jump && pr.s > MOON.LIP && pr.s < MOON.EDGE) { takeOff(pr.s); return; } // off the end of the broken bridge
    const ramp = r.hump && !humpWall(r, pr.s);
    if (pr.d > (ramp ? r.w / 2 : r.w) || h < 0.02) { R.deck = null; R.y = 0; return; }
    R.y = fork ? FORK.lay(R.x, R.z, h) : h;
    const t = rPoint(r, pr.s), nx = -t.tz, nz = t.tx;
    // the rails stop the body, not its middle: a car at an angle reaches them with a corner. On the pass they stand back from the asphalt
    const lim = half(r) + (fork ? 0 : 0.1 - 1.1 * Math.abs(fx * nx + fz * nz) + (r.pass ? 0.8 * smooth01((pr.s - 70) / 30) * smooth01((r.len - 20 - pr.s) / 30) : 0));
    if (!ramp && Math.abs(pr.lat) > lim) { const sg = Math.sign(pr.lat), push = Math.abs(pr.lat) - lim, past = r.hump ? Math.abs(pr.s - r.hump) - CANAL.half + 2.4 : 0; R.x -= nx * sg * push; R.z -= nz * sg * push;
      // the last metres of a canal bridge's wall turn a car that comes along the quay back onto the quay
      if (past > 0) { const o = Math.sign(pr.s - r.hump) * 0.85; bounce(t.tx * o - nx * sg * 0.53, t.tz * o - nz * sg * 0.53); } else bounce(-nx * sg, -nz * sg); }
    if (r.jump) R.boost = moonBoost(pr.s);
    R.slopeF = (r.slopeAt ? r.slopeAt(pr.s) : (r.hAt(pr.s + 1) - r.hAt(pr.s - 1)) / 2) * (fx * t.tx + fz * t.tz); if (fork) { const k = FORK.w(R.x, R.z); R.slopeF += (fx * FORK.slope[0] + fz * FORK.slope[1] - R.slopeF) * k; }
    return;
  }
  R.y = 0;
  for (const r of ELEVATED) {
    const pr = projectRoad(r, R.x, R.z), w = r.wAt ? r.wAt(pr.s) : r.w; if (pr.d > w / 2 + 1.5) continue;
    const h = r.hAt(pr.s), a = Math.abs(pr.lat);
    if (a < w / 2 - 0.4 && h < 0.5) { if (h > 0.02) { R.deck = r; R.y = h; } continue; }
    if (a < w / 2 + 0.9 && h >= 0.5 && h < 4.6) {
      const t = rPoint(r, pr.s), nx = -t.tz, nz = t.tx, sg = Math.sign(pr.lat) || 1, push = w / 2 + 0.9 - a;
      R.x += nx * sg * push; R.z += nz * sg * push; bounce(nx * sg, nz * sg);
    }
  }
}
function collideVehicles() {
  const R = roam, fx = Math.cos(R.h), fz = Math.sin(R.h);
  for (const c of veh) {
    if (!c.bot) continue; // street traffic is a ghost: you drive straight through it
    if (Math.abs(c.x - R.x) > 7 || Math.abs(c.z - R.z) > 7 || Math.abs((c.y || 0) - R.y) > 2) continue;
    for (const o of bodyCircles()) for (const q of [-1.2, 1.2]) {
      const px = R.x + fx * o, pz = R.z + fz * o, qx = c.x + c.tx * q, qz = c.z + c.tz * q;
      const dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz); if (d >= 2 || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d, pen = 2 - d;
      R.x += nx * pen; R.z += nz * pen;
      const rvx = R.vx - c.tx * c.v, rvz = R.vz - c.tz * c.v, vn = rvx * nx + rvz * nz;
      if (vn < 0) { R.vx -= 1.25 * vn * nx; R.vz -= 1.25 * vn * nz; if (-vn > 3) { R.shake = Math.min(1, -vn / 18); if (audio) pop(Math.min(0.5, -vn / 40)); crashChain(-vn); } }
      c.hitT = c.bot ? 0.6 : 2.2;
    }
  }
}
function attachAt(e, s) { roam.air = null; roam.sunk = 0; const hA = e.road.hAt, h = hA ? hA(s) : 0; roam.deck = h > 0.02 ? e.road : null; roam.y = roam.deck ? h : 0; }
function resetToRoad() {
  // on the Moon Gate: back to the same side of the gap, never across it
  if (roam.air || roam.sunk > 0) { placeOnMoon(roam.air ? roam.air.side : roam.sunkSide); return; }
  if (roam.deck && roam.deck.jump) { const s = projectRoad(MOON.road, roam.x, roam.z).s; if (s < MOON.DECK + 5) { placeOnMoon(s < MOON.EDGE ? 1 : -1); return; } }
  let best = null, bd = Infinity;
  for (const e of world.edges) for (let s = e.lo + 6; s < e.hi - 6; s += 10) { const p = rPoint(e.road, s), d = Math.hypot(p.x - roam.x, p.z - roam.z) + (e.road.hAt ? Math.abs(e.road.hAt(s) - (e.road.quiet ? roam.y : 0)) * 3 : 0); if (d < bd) { bd = d; best = { e, s }; } }
  if (!best) return;
  const p = lanePose(best.e, 1, laneOff(best.e.type, 0), best.s);
  Object.assign(roam, { x: p.x, z: p.z, h: Math.atan2(p.tz, p.tx), vx: 0, vz: 0, vf: 0, vl: 0, yr: 0, gear: 1, steer: 0 });
  attachAt(best.e, best.s); deckUpdate();
  roam.camH = roam.h;
}
function areaName(x, z) {
  if (roam.deck && roam.deck.pass) { const s = PASS.near(x, z)[1].s, P = PASS; return s > P.TUN[0] && s < P.TUN[1] ? 'PASS TUNNEL' : s > P.BOWL[0] && s < P.BOWL[1] ? 'WATERFALL GALLERY' : s > P.VIA[0] && s < P.VIA[1] ? 'LAKE VIADUCT' : s > 3560 ? 'WEST SHORE ROAD' : 'MOUNTAIN PASS'; }
  if (z > 652 && z < 1085 && x > 40 && MOON.near(x, z, 6)) return 'MOON GATE';
  if (roam.deck && roam.deck.jump && inLookout(x, z)) return 'HILLTOP LOOKOUT';
  if (z > 1290 || (roam.deck && roam.deck.jump)) return 'LANTERN HILL';
  if (z > 1070) return 'NEON ISLAND';
  if (Math.abs(x + 200) < 12 && z > 650) return 'HARBOR BRIDGE';
  if (inTunnel(x, z)) return 'WEST TUNNEL';
  if (Math.abs(z + 900) < 14 && Math.abs(x) < 620) return 'NORTH VIADUCT';
  if (x > 805 && x < 905 && z > -260 && z < -140) return 'SKYWAY RAMP';
  if (z > 645) return x > 455 && x < 805 ? 'HARBOR PIER' : 'PALM COAST BEACH';
  if (Math.abs(z - 640) < 12) return 'COAST BOULEVARD';
  if (Math.abs(x) > 820 || z < -820) return 'RING HIGHWAY';
  { const q = quarterAt(x, z); if (q) return q.name; }
  if (x > 400) return 'HARBOR DISTRICT';
  if (Math.abs(x) <= 400 && z > -400 && z < 300) return 'DOWNTOWN';
  if (z >= 300) return 'SUNSET SHORE';
  if (z < -400) return 'NORTH HILLS';
  return 'WESTSIDE';
}
