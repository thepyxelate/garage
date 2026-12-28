/* ---- the night chase for two ----
   One Sukut hunts two drivers, each on their own computer. It goes for whoever is nearer, so one can draw it away from the other;
   blue fire of either holds it; the beacons are shared. Whoever it catches goes dark: no light, a crawl, until the friend comes past
   at speed and lights them again. Both dark: the night wins.
   Sukut is driven by the computer of the one it hunts (so being caught never depends on the network), the other one only draws it.
   Who that is follows from one number, the epoch: even = the host, odd = the guest. Handing over means epoch + 1, and both sides keep
   the larger number they have seen, so they always agree in the end, whatever gets lost on the way.
   What the other must know rides at the end of the ordinary position message (net.publishState) as state, not as events. */
const DUO = { WAKE: 16, V: 50 / 3.6, LIMP: 9, LOST: 6, LATE: 0.15, STAY: 3, STAND: 5 }; // metres and m/s to light a dark friend; m/s a dark car can do; s of no news until the friend is gone; s Sukut is drawn in the past; s before it may change its mind; s it stands over a car it has put out
const duo = { on: false, id: '', n: '', key: 0, role: 0, name: '', color: '#ffffff', epoch: 0, mine: true, age: 0, near: 0, dark: 0, both: 0, fire: 0, lost: false, ended: true, data: null,
  him: { t: 0, dark: false, lost: false, fire: 0, p: 0, burn: 0, d: 1e3, x: 0, z: 0, y: 0, h: 0, v: 0, seen: false }, fires: [], pts: [], buf: [], off: [0, 0], trail: null, eaten: 0, eatTo: 0, beam: null };
const DUO_MODES = ['away', 'wait', 'come', 'hunt', 'take'];
const duoMine = () => !duo.on || (duo.epoch + duo.role) % 2 === 0;
const duoNow = () => performance.now() / 1000;

// where it starts: on the host's street, the guest a little behind. The host sends this along with the invitation
function duoPlan() { const sn = snapToRoad(roam.x, roam.z, roam.h); return sn && { e: world.edges.indexOf(sn.e), d: sn.dir, s: Math.round(sn.s), p: +(+store.get('chasePace2', SUKUT.PACE[1]) || SUKUT.PACE[1]).toFixed(1) }; }
function duoStart(p, n, data, role) {
  const D = duo, e = world.edges[data.e], def = EVENTS.find((q) => q.type === 'chase'); if (!e || !Number.isFinite(data.s)) { mp.race = null; mpSend(p.id, { k: 'quit', n }); return; }
  if (ev.active) closeResult(); // "again" while the last result is still on the screen
  const dir = data.d < 0 ? -1 : 1, lo = e.lo + 3, hi = Math.max(lo, e.hi - 3); let s = clamp(data.s, lo, hi); if (role === 'guest') { const b = clamp(s - dir * 13, lo, hi); s = Math.abs(b - s) > 7 ? b : clamp(s + dir * 13, lo, hi); }
  const q = lanePose(e, dir, laneOff(e.type, 0), s); Object.assign(roam, { x: q.x, z: q.z, h: Math.atan2(q.tz, q.tx), vx: 0, vz: 0, vf: 0, vl: 0, yr: 0, gear: 1, steer: 0 }); attachAt(e, s); roam.camH = roam.h; deckUpdate();
  Object.assign(D, { on: true, id: p.id, n, key: parseInt(n, 36) || 1, role: role === 'host' ? 0 : 1, name: p.name, color: p.color, epoch: 0, mine: role === 'host', age: 0, near: 0, dark: 0, both: 0, fire: 0, lost: false, ended: false, data, fires: [], pts: [], buf: [], off: [0, 0] });
  Object.assign(D.him, { t: duoNow(), dark: false, lost: false, fire: 0, p: 0, burn: 0, d: 1e3, seen: false });
  mp.race = { id: p.id, m: 'chase', n, role }; chaseStart(def, data);
  if (!D.trail) D.trail = trailNew(); trailStart(D.trail, trailColor(p.look)); D.eaten = D.eatTo = chase.clock - 0.1;
  if (!D.beam) { D.beam = new THREE.Mesh(BEACONS[0].beam.geometry, BEACONS[0].beam.material.clone()); D.beam.renderOrder = 3; D.beam.frustumCulled = false; world.group.add(D.beam); } D.beam.visible = false;
  showPop('WITH ' + p.name.toUpperCase(), 'info');
}
const duoClear = () => { duo.on = false; duo.ended = true; duo.dark = 0; duo.data = null; }; // a chase on your own
function duoStop() { // the chase is over or left
  const D = duo; if (D.beam) D.beam.visible = false; D.dark = 0; if (!D.on) return; duoNeon(); D.on = false; mp.race = null;
  mpSend(D.id, { k: 'quit', n: D.n });
}
function duoHide() { if (duo.trail) trailHide(duo.trail); duo.pts = []; }
const duoOver = () => duo.lost || !!beacons.won || ev.phase !== 'run';
function duoLeft() { // the friend is gone: it goes on for you alone
  const D = duo; if (!D.on) return; const over = duoOver(); D.on = false; mp.race = null; if (D.beam) D.beam.visible = false; if (over) return;
  showPop(D.name.toUpperCase() + ' LEFT · THE CHASE GOES ON', 'info'); if (D.dark) { D.dark = 0; roam.nos = 1; } duoNeon(); if (!D.mine) duoTake();
}

// ---- messages: nonce, epoch, flags, beacons, seconds of blue fire left so far, light; then Sukut, if this computer drives it
function duoPack() {
  const D = duo, S = suk, r = (v, k = 100) => Math.round(v * k) / k; if (!D.on) return [];
  const a = [D.key, D.epoch, (D.dark ? 1 : 0) + (D.lost ? 2 : 0), BEACONS.reduce((q, b, i) => q + (b.lit ? 1 << i : 0), 0), r(D.fire), r(chase.power)];
  return duoMine() && S.mode !== 'away' ? [...a, r(S.x), r(S.z), r(S.y), r(S.h), r(S.v, 10), r(S.hold), DUO_MODES.indexOf(S.mode)] : a;
}
function duoIn(id, a) {
  const D = duo, H = D.him; if (!D.on || id !== D.id || a.length < 11 || a[5] !== D.key) return; const t = duoNow(), was = H.dark; H.t = t;
  if (Number.isInteger(a[6]) && a[6] > D.epoch && a[6] < 1e6) { D.epoch = a[6]; D.age = 0; }
  H.dark = !!(a[7] & 1); H.lost = !!(a[7] & 2); H.p = clamp(a[10], 0, 1);
  if (ev.phase === 'run' && !beacons.won) BEACONS.forEach((b, i) => { if ((a[8] >> i) & 1 && !b.lit) beaconWake(b, D.name); });
  const f = clamp(a[9] - H.fire, 0, 2); H.fire = Math.max(H.fire, a[9]); if (f > 0) { H.burn = t; D.fires.push({ x: a[0], z: a[1], y: a[2], f, t }); if (D.fires.length > 160) D.fires.shift(); }
  if (was !== H.dark && !duoOver()) { if (H.dark) showPop('SUKUT PUT ' + D.name.toUpperCase() + ' OUT', 'bad'); else { showPop('YOU WOKE ' + D.name.toUpperCase(), 'info'); if (duoMine()) suk.hold = Math.max(suk.hold, 2); } }
  if (a.length >= 18) { D.buf.push({ t, e: a[6], x: a[11], z: a[12], y: a[13], h: a[14], v: a[15], hold: a[16], mode: DUO_MODES[a[17]] || 'come' }); if (D.buf.length > 20) D.buf.shift(); }
}

// ---- every frame
function duoFrame(dt) {
  const D = duo, H = D.him, S = suk, R = roam; if (D.trail && D.trail.mesh && D.trail.mesh.visible) duoTrail(dt); if (!D.on || ev.phase !== 'run') return;
  const p = net.players.get(D.id), now = duoNow(); if (!p || now - H.t > DUO.LOST) { duoLeft(); return; }
  if (p.x !== undefined && p.buf.length) { Object.assign(H, { x: p.x, z: p.z, y: p.y || 0, h: p.h, v: Math.abs(p.buf[p.buf.length - 1].v), seen: true }); H.d = Math.hypot(H.x - R.x, H.z - R.z); }
  const b = D.beam; b.visible = H.dark && H.seen && !duoOver(); if (b.visible) { b.position.set(H.x, H.y, H.z); b.scale.set(0.6, 1, 0.6); b.material.color.set(D.color).multiplyScalar(0.55 + 0.3 * Math.sin(chase.clock * 5)); }
  duoNeon(); D.age += dt; if (duoOver()) return;
  if (H.lost) { duoLose(); return; }
  if (D.dark) { D.dark += dt; if (D.dark > 2.5 && !H.dark && H.d < DUO.WAKE && Math.abs(H.y - R.y) < 4 && H.v > DUO.V) duoWake(); }
  D.both = D.dark && H.dark ? D.both + dt : 0; if (D.both > 0.8) { duoLose(); return; } // the wait: the friend may have been lit at the very moment you went out
  const mine = duoMine(); if (mine !== D.mine) { D.mine = mine; if (mine) duoTake(); else duoGive(); }
  // Sukut makes up its mind: whoever is clearly nearer, or cuts in right before its nose, but not a dark one
  if (mine && H.seen && !H.dark && S.mode !== 'away') {
    const hd = Math.hypot(H.x - S.x, H.z - S.z), me = Math.hypot(R.x - S.x, R.z - S.z), sea = H.z > GLOW.Z1; D.near = !sea && (hd < Math.max(me * 0.65 - 3, Math.min(me - 1.5, 9)) || chase.away > 2) ? D.near + dt : 0;
    if (D.dark || (D.near > 0.7 && D.age > DUO.STAY)) { D.epoch++; D.age = 0; D.near = 0; }
  }
  // the friend was to take it over but nothing came: back to you
  if (!mine && !D.dark && D.age > 2 && !(D.buf.length && D.buf[D.buf.length - 1].e >= D.epoch) && (S.mode !== 'away' || ev.time > SUKUT.FIRST + 4)) { D.epoch++; D.age = 0; }
}
function duoTake() { // this computer drives it from now on, from where it is seen
  const S = suk; S.path = null; S.plan = 0; S.grab = 0; S.turn = 0; S.calm = 1.5; S.away = 0; if (S.mode !== 'away' && S.mode !== 'take') { S.mode = 'come'; S.t = 0; if (duo.on && duo.him.dark) S.hold = DUO.STAND; if (!duo.dark && duo.on) showPop('SUKUT TURNS TO YOU', 'bad'); }
}
function duoGive() { const D = duo; D.buf.length = 0; D.off = [0, 0]; suk.grab = 0; if (suk.mode !== 'away' && suk.mode !== 'take' && !D.dark) showPop('SUKUT TURNS TO ' + D.name.toUpperCase(), 'info'); }
// Sukut as the friend's computer sees it, a moment in the past; between two owners it simply rolls on
function duoShow(dt) {
  const D = duo, S = suk, R = roam, B = D.buf; if (S.mode === 'take') { S.v = 0; sukutShow(dt); return; }
  let i = 0; while (i < B.length && B[i].e < D.epoch) i++; if (i) B.splice(0, i);
  if (!B.length) { if (S.mode === 'away') return; S.x += Math.cos(S.h) * S.v * dt; S.z += Math.sin(S.h) * S.v * dt; S.v *= Math.exp(-dt * 0.6); }
  else {
    const rt = duoNow() - DUO.LATE; let j = B.length - 1; while (j > 0 && B[j - 1].t > rt) j--; const b = B[j], a = B[Math.max(0, j - 1)], k = b.t > a.t ? clamp((rt - a.t) / (b.t - a.t), 0, 1.6) : 1;
    let dh = b.h - a.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; const jump = Math.hypot(b.x - a.x, b.z - a.z) > 40, q = jump ? 1 : k, x = a.x + (b.x - a.x) * q, z = a.z + (b.z - a.z) * q;
    if (S.mode === 'away') { showPop('SUKUT IS AWAKE', 'bad'); D.off = [0, 0]; } else if (D.last !== D.epoch) D.off = [S.x - x, S.z - z]; D.last = D.epoch; const m = Math.exp(-dt * 3); D.off = Math.hypot(...D.off) > 60 ? [0, 0] : D.off.map((v) => v * m);
    Object.assign(S, { x: x + D.off[0], z: z + D.off[1], y: a.y + (b.y - a.y) * q, h: a.h + dh * Math.min(1, k), v: b.v, hold: b.hold, mode: b.mode === 'take' ? 'hunt' : b.mode });
  }
  S.d = Math.hypot(S.x - R.x, S.z - R.z, S.y - R.y); S.grab = 0; S.hush += (smooth01(1 - (S.d - 35) / 130) - S.hush) * Math.min(1, dt * 2.5);
  for (const p of track.p) if (p.f > 0 && Math.hypot(p.x - S.x, p.z - S.z) < 6) p.f = 0; // your fire that it has put out over there
  for (const p of chase.pts) if (p.c > S.eatTo && Math.hypot(p.x - S.x, p.z - S.z) < 9) S.eatTo = p.c;
  S.eaten = S.eatTo > S.eaten ? Math.min(S.eatTo, S.eaten + dt * 14) : S.eaten; duoFires(false); sukutShow(dt); sukutMirror();
}
// the friend's blue fire holds it too
function duoFires(hold) {
  const D = duo, S = suk, t = duoNow(); for (let i = D.fires.length - 1; i >= 0; i--) {
    const f = D.fires[i]; if (t - f.t > CHASE.life) { D.fires.splice(i, 1); continue; } if (Math.hypot(f.x - S.x, f.z - S.z) > 5.5 || Math.abs(f.y - S.y) > 4) continue;
    D.fires.splice(i, 1); if (hold) { if (S.hold <= 0) fireHiss(); S.hold = Math.min(SUKUT.FIRE, S.hold + f.f); }
  }
}
// the friend's trail: the same streaks in the colour of the friend's car
function duoTrail(dt) {
  const D = duo, H = D.him, C = chase, S = suk, live = D.on && H.seen && !H.dark, burn = duoNow() - H.burn < 0.25 && H.burn > 0;
  if (live) { const l = D.pts[D.pts.length - 1]; if (!l || Math.hypot(l.x - H.x, l.z - H.z) > 11) { D.pts.push({ x: H.x, z: H.z, t: ev.time, c: C.clock, k: H.p, n: burn }); } }
  while (D.pts.length && chaseGlow(D.pts[0]) <= 0) D.pts.shift();
  if (S.mode !== 'away') for (const p of D.pts) if (p.c > D.eatTo && Math.hypot(p.x - S.x, p.z - S.z) < 9) D.eatTo = p.c;
  D.eaten = D.eatTo > D.eaten ? Math.min(D.eatTo, D.eaten + dt * 14) : D.eaten;
  trailFrame(live ? H.p : 0, D.trail, live ? H : null, burn, D.eaten);
}

// ---- dark and lit
function duoNeon() { const on = !duo.dark && /^#/.test(cfg.neon || ''); if (glow.visible !== on) glow.visible = glowL.visible = on; } // the underglow goes out as well
function duoCaught() { const D = duo; if (D.him.dark) { duoLose(); return; } D.dark = 0.001; suk.grab = 0; roam.keys.nos = false; showPop('YOUR LIGHT IS OUT', 'bad'); if (audio) try { burst(audio.ctx.currentTime, 0.9, 90, 0.7, 0.16, 38, audio.fx); } catch (e) { /* audio is optional */ } }
function duoWake() { const D = duo; D.dark = 0; roam.nos = 1; showPop(D.name.toUpperCase() + ' WOKE YOU', 'info'); if (audio) try { burst(audio.ctx.currentTime, 0.9, 300, 0.6, 0.12, 1600, audio.fx); } catch (e) { /* audio is optional */ } }
function duoLose() { duo.lost = true; duo.beam.visible = false; chaseTaken(); }
function duoText() {
  const D = duo, H = D.him, n = D.name.toUpperCase(), m = Math.round(H.d / 10) * 10; if (!D.on) return '';
  return D.dark ? n + ' CAN WAKE YOU · ' + m + ' M' : H.dark ? n + ' IS DARK · PASS FAST · ' + m + ' M' : !D.mine && suk.mode !== 'away' ? 'SUKUT IS AFTER ' + n : '';
}
function duoMini(g, s, k) { // the friend's trail on the little map
  const D = duo, P = D.pts, H = D.him; if (!D.on) return; g.strokeStyle = D.color;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[i + 1] || H, l = chaseGlow(p); if (l <= 0 || p.c < D.eaten || Math.hypot(p.x - q.x, p.z - q.z) > 60) continue; g.globalAlpha = 0.2 + 0.6 * l; g.lineWidth = (3 + 8 * p.k) / k; g.beginPath(); g.moveTo((p.x - MAP.x) * s, (p.z - MAP.z) * s); g.lineTo((q.x - MAP.x) * s, (q.z - MAP.z) * s); g.stroke(); }
  g.globalAlpha = 1;
}
function duoAgain() { const D = duo, id = D.id; closeResult(); if (!net.players.has(id)) { showPop(D.name + ' is not in the city', 'info'); return; } mp.pick = id; mpInvite('chase'); }
