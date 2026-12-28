/* ---- Sukut ("silence"): the pursuer ----
   A black car without headlights, a thin amber line across its nose. It never hurries and never stops: it rides the very path you
   took at one steady pace and puts the light out as it goes. Whoever lifts or crawls is reached, whoever drives well gets away.
   Blue fire, which a slide or the nitro leaves on the road, holds it: it has to put that out first.
   It drives over your path (hunt) or, to get there, over the roads (come), so it never needs to steer round a wall.
   Modes: away, wait (it has just woken: it stands in the road and looks at you), come, hunt, take (it has you). */
const SUKUT = { FIRST: 7, CAP: 110, VMAX: 75, SEE: 38, TURN: 1.3, HOLD: 1.5, GRAB: 8.2, PUTOUT: 36, FIRE: 3.5, PACE: [22, 28, 42] }; // s; metres it lets you get ahead before it speeds up; m/s; metres; s to turn round; s within GRAB metres until it has you; metres; s of fire at most at a time; its pace in m/s: least, at first, most
const suk = { mode: 'away', rig: null, line: null, x: 0, z: 0, y: 0, h: 0, v: 0, s: 0, path: null, off: [0, 0, 0], eaten: 0, eatTo: 0, calm: 0, away: 0, plan: 0, t: 0, grab: 0, turn: 0, hold: 0, hush: 0, d: 1e3, gap: 0, w: 1 };
const track = { p: [] }; // where you have been: { x, z, y, l: metres since the start, c: chase.clock, f: seconds of blue fire, no: it cannot follow here }

function trackAdd() {
  const R = roam, P = track.p, a = P[P.length - 1], d = a ? Math.hypot(R.x - a.x, R.z - a.z) : 0; if (a && d < 2.5) return;
  if (d > 14) { P.length = 0; if (suk.path === P) suk.path = null; } // a jump back to the road: the path is broken
  P.push({ x: R.x, z: R.z, y: R.y, l: a && d <= 14 ? a.l + d : 0, c: chase.clock, f: chase.fire, no: R.z > GLOW.Z1 - 12 || !!R.air || R.sunk > 0 || !!(R.deck && R.deck.jump) });
  duo.fire += chase.fire; chase.fire = 0; if (P.length > 1600) P.splice(0, 200);
}
// the point of a path l metres from its start; paths are lists of { x, z, y, l }
function pathIdx(P, l) { let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m].l <= l) a = m; else b = m; } return a; }
function pathAt(P, l, o) { const i = pathIdx(P, l), a = P[i], b = P[Math.min(i + 1, P.length - 1)], k = b.l > a.l ? clamp((l - a.l) / (b.l - a.l), 0, 1) : 0; o[0] = a.x + (b.x - a.x) * k; o[1] = a.z + (b.z - a.z) * k; o[2] = a.y + (b.y - a.y) * k; return o; }
const _sa = [0, 0, 0], _sb = [0, 0, 0], _sc = [0, 0, 0];
const roadY = (r, s) => (r.hAt ? Math.max(0, r.hAt(s)) : 0);
// a path over the roads: from a place to a place; it enters and leaves the roads at the nearest points
function sukutRoute(x, z, y, h, tx, tz, ty) { // y keeps it on the street under the Skyway, or up on it
  const A = gpsSnap(x, z, y), B = gpsSnap(tx, tz, ty); if (!A || !B) return null; A.dir = Math.cos(h) * A.p.tx + Math.sin(h) * A.p.tz >= 0 ? 1 : -1; const P = [], add = (r, s) => { const p = rPoint(r, s), a = P[P.length - 1], d = a ? Math.hypot(p.x - a.x, p.z - a.z) : 0; if (!a || d > 1) P.push({ x: p.x, z: p.z, y: roadY(r, s), l: a ? a.l + d : 0 }); };
  const along = (r, a, b) => { const n = Math.max(1, Math.ceil(Math.abs(b - a) / 8)); for (let i = 0; i <= n; i++) add(r, a + (b - a) * i / n); };
  if (A.e === B.e) { along(A.e.road, A.s, B.s); return P.length > 1 ? P : null; }
  let best = null; // leave and arrive by the ends that make the shortest way
  for (const u of [1, -1]) for (const w of [1, -1]) {
    const a = u > 0 ? A.e.b : A.e.a, b = w > 0 ? B.e.b : B.e.a, st = a === b ? [] : routeBetween(a, b); if (!st || st.some((q) => q.e.road.jump)) continue;
    const l = (u > 0 ? A.e.s1 - A.s : A.s - A.e.s0) + st.reduce((q, c) => q + c.e.s1 - c.e.s0, 0) + (w > 0 ? B.e.s1 - B.s : B.s - B.e.s0) + (u === A.dir ? 0 : 60); if (!best || l < best.l) best = { l, u, w, st };
  }
  if (!best) return null; along(A.e.road, A.s, best.u > 0 ? A.e.s1 : A.e.s0);
  for (const q of best.st) along(q.e.road, q.dir > 0 ? q.e.s0 : q.e.s1, q.dir > 0 ? q.e.s1 : q.e.s0);
  along(B.e.road, best.w > 0 ? B.e.s1 : B.e.s0, B.s); return P.length > 1 ? P : null;
}
// nothing big stands between the two places
function openLine(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 2);
  for (let i = 1; i < n; i++) {
    const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, L = world.hash.get(Math.floor(x / world.HC) * 4096 + Math.floor(z / world.HC)); if (!L) continue;
    for (const s of L) { if (s.prop || s.t) continue; if (s.o) { const a = x - s.x, b = z - s.z; if (s.hl > 1.5 && s.hw > 1.5 && Math.abs(a * s.c + b * s.s) < s.hl && Math.abs(b * s.c - a * s.s) < s.hw) return false; } else if (s.x1 - s.x0 > 3 && s.z1 - s.z0 > 3 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return false; }
  }
  return true;
}
function sukutRig() {
  const S = suk; if (S.rig) return S.rig; const rig = S.rig = makeLiteRig({ model: 'vanta', vinyl: 'none', sticker: '', neon: 'off', tint: 'limo', spoiler: 'none', rimColor: '#08090c', caliper: '#08090c' }, '#0b0d14');
  const dead = new THREE.MeshStandardMaterial({ color: '#050608', roughness: 0.35, metalness: 0.4 }); let front = 2.2;
  rig.traverse((o) => { if (!o.isMesh) return; const f = (m) => (m === CM.head || m === CM.tail ? dead : m); o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); if (o.geometry.type !== 'PlaneGeometry') { o.geometry.computeBoundingBox(); front = Math.max(front, o.geometry.boundingBox.max.x); } });
  const add = (w, h, col, blend, op) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: radialTex(), color: new THREE.Color(col), transparent: true, opacity: op, depthWrite: false, blending: blend, side: THREE.DoubleSide })); m.renderOrder = 3; rig.add(m); return m; };
  const dark = add(6.4, 3.4, '#000000', THREE.NormalBlending, 0.85); dark.rotation.x = -Math.PI / 2; dark.position.y = 0.05;
  S.pool = add(5, 2.6, '#ffb454', THREE.AdditiveBlending, 0.5); S.pool.rotation.x = -Math.PI / 2; S.pool.position.set(front + 1.5, 0.08, 0);
  // the line: a bright core and a soft halo, a little in front of the nose
  S.line = new THREE.Group(); S.line.position.set(front + 0.06, 0.6, 0); rig.add(S.line);
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffa63c').multiplyScalar(5) })); S.line.add(core);
  const halo = add(2.1, 0.62, '#ff9a2e', THREE.AdditiveBlending, 1); halo.material.color.multiplyScalar(1.15); halo.rotation.y = Math.PI / 2; S.line.add(halo); S.core = core; S.halo = halo; core.material.fog = halo.material.fog = false;
  rig.visible = false; world.group.add(rig); return rig;
}
function sukutStart() { sukutRig().visible = false; track.p.length = 0; Object.assign(suk, { mode: 'away', t: 0, v: 0, path: null, plan: 0, grab: 0, turn: 0, hold: 0, calm: 0, away: 0, hush: 0, eaten: chase.clock, eatTo: chase.clock, d: 1e3, gap: 0 }); }
function sukutStop() { $('roSuk').hidden = true; if (suk.rig) suk.rig.visible = false; suk.mode = 'away'; suk.hush = 0; suk.grab = 0; track.p.length = 0; }
// It shows itself first: it lights its line on the road ahead of you, stands there and looks. Later, when you have run far away from it,
// it cuts through the streets and turns up ahead again, but never out of nothing before your eyes.
function sukutWake(first) {
  const R = roam, S = suk, cx = Math.cos(R.h), cz = Math.sin(R.h), v = Math.hypot(R.vx, R.vz), far = (first ? 95 : 190) + v * (first ? 1.6 : 2.2); let best = null, bs = Infinity;
  for (const n of world.nodes) {
    const dx = n.x - R.x, dz = n.z - R.z, d = Math.hypot(dx, dz), ahead = (dx * cx + dz * cz) / d; if (d < 70 || d > 480 || n.z > 620 || n.x < -900 || n.edges.length < 3) continue;
    const e = n.edges[0], y = roadY(e.road, e.a === n ? e.s0 : e.s1), open = y < 1 && openLine(R.x, R.z, n.x, n.z); if (!first && open && d < 330 && ahead > 0) continue;
    const q = Math.abs(d - far) + (1 - ahead) * 150 + (first && !open ? 120 : 0); if (q < bs) { bs = q; best = { n, y }; }
  }
  if (!best) return false; const n = best.n;
  Object.assign(S, { x: n.x, z: n.z, y: best.y, h: Math.atan2(R.z - n.z, R.x - n.x), v: 0, off: [0, 0, 0], path: null, mode: first ? 'wait' : 'come', t: 0, plan: 0, turn: 0, hold: 0, grab: 0, calm: 5, away: 0, w: first ? 0 : 1, d: Math.hypot(n.x - R.x, n.z - R.z) }); S.rig.visible = true;
  if (first) showPop('SUKUT IS AWAKE', 'bad'); return true;
}
// go over to another path without a jump: the difference melts away on the way
function sukutOn(P, s, mode) { const S = suk; pathAt(P, s, _sa); S.off = [S.x - _sa[0], S.z - _sa[1], S.y - _sa[2]]; S.path = P; S.s = s; S.mode = mode; S.t = 0; }
const sukutHunt = (p) => { const S = suk, P = track.p, q = P[Math.max(0, pathIdx(P, p.l) - 1)], b = P[Math.min(P.length - 1, pathIdx(P, p.l) + 1)];
  if (((b.x - q.x) * Math.cos(S.h) + (b.z - q.z) * Math.sin(S.h)) < 0) { S.v = 0; S.turn = SUKUT.TURN; } // it came from the other way: it has to stop and turn first
  sukutOn(P, p.l, 'hunt'); S.eatTo = Math.max(S.eatTo, p.c); };
function sukutThink(dt) {
  const S = suk, R = roam, P = track.p, end = P[P.length - 1], pd = Math.hypot(R.x - S.x, R.z - S.z); S.d = Math.hypot(pd, R.y - S.y); S.t += dt;
  if (S.mode === 'hunt') {
    if (S.path !== P || !P.length || S.s < P[0].l) { S.mode = 'come'; S.path = null; S.plan = 0; return; }
    const gap = end.l - S.s; S.eatTo = P[pathIdx(P, S.s)].c;
    if (gap > 40 && pd < 14 && Math.abs(R.y - S.y) < 4 && !end.no && openLine(S.x, S.z, R.x, R.z)) { sukutHunt(end); return; } // you came past it: it does not go the long way round
    if (P[Math.min(P.length - 1, pathIdx(P, S.s) + 2)].no && !end.no) { S.mode = 'come'; S.path = null; S.plan = 0; } // you have been over the water and are back
    return;
  }
  if (!end) return; // it always knows where you are: over the roads to the newest place it can reach, then onto your path
  let b = null, bd = Infinity; for (let i = Math.max(0, P.length - 30); i < P.length; i++) { const p = P[i], d = Math.hypot(p.x - S.x, p.z - S.z); if (!p.no && d < bd && Math.abs(p.y - S.y) < 4) { bd = d; b = p; } }
  if (b && (bd < 14 || (pd < SUKUT.SEE && openLine(S.x, S.z, b.x, b.z)))) { sukutHunt(b); return; }
  if (S.mode === 'wait') { if (S.t < 6 && S.d > 45) return; S.mode = 'come'; S.plan = 0; }
  if ((S.plan -= dt) > 0) return; S.plan = 1.6; let to = P.length - 1; while (to > 0 && P[to].no) to--; if (P[to].no) return;
  if (S.path && S.path !== P && S.s > S.path[S.path.length - 1].l - 4 && bd < 45) { sukutHunt(b); return; }
  const Q = sukutRoute(S.x, S.z, S.y, S.h, P[to].x, P[to].z, P[to].y); if (Q) sukutOn(Q, 0, 'come');
}
function sukutFrame(dt) {
  const S = suk, C = chase, R = roam; if (!C.on) return; if (!duoMine()) { duoShow(dt); return; } // in a chase for two the friend's computer may be driving it
  if (S.mode === 'away') { if (ev.time > SUKUT.FIRST && (S.plan -= dt) <= 0) { S.plan = 1; sukutWake(true); } return; }
  S.calm -= dt; S.hold = Math.max(0, S.hold - dt); S.away = S.d > 330 && S.mode === 'come' ? S.away + dt : 0; if (S.away > 5 && !(track.p.length && track.p[track.p.length - 1].no)) { S.away = 0; sukutWake(false); }
  if (S.mode !== 'take') sukutThink(dt);
  const P = S.path, last = P && P[P.length - 1], end = P && last.l, you = P === track.p && last ? end + Math.hypot(R.x - last.x, R.z - last.z) : end; let want = 0; // you: how far along the trail you are yourself
  if (P) {
    // how fast: never faster round a bend than it can take; on the trail a little faster than you were there
    pathAt(P, S.s, _sa); pathAt(P, Math.min(end, S.s + 6), _sb); pathAt(P, Math.min(end, S.s + 8 + S.v * 0.8), _sc);
    const ax = _sb[0] - _sa[0], az = _sb[1] - _sa[1], bx = _sc[0] - _sb[0], bz = _sc[1] - _sb[1], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz), turn = la > 1 && lb > 1 ? 1 - (ax * bx + az * bz) / la / lb : 0;
    if (S.mode === 'hunt') {
      // the steady pace; far behind it catches up to CAP metres, close behind it comes on slowly, so that a slip is not the end at once
      const gap = S.gap = you - S.s, v = Math.hypot(R.vx, R.vz); want = Math.min(SUKUT.VMAX, C.pace + C.hunger + Math.max(0, gap - SUKUT.CAP) * 0.45); if (gap < 34) want = Math.min(want, v + 1.5 + (gap - 6.6) * 0.4);
      if (P[Math.min(P.length - 1, pathIdx(P, S.s) + 2)].no) want = 0;
    } else { const top = Math.max(36, C.pace + 8) + 26 * smooth01((S.d - 120) / 150); want = Math.min(top, top * (1 - clamp(turn, 0, 1)) + 9 * clamp(turn, 0, 1), 6 + (end - S.s) * 0.9); }
  }
  if (S.mode === 'take') want = S.d < 9.5 ? 0 : Math.hypot(R.vx, R.vz); // it drops back a little and stands there looking at you
  if ((S.turn -= dt) > 0 || S.hold > 0) want = 0;
  S.v += clamp(want - S.v, -(S.hold > 0 ? 60 : 26) * dt, (S.d > 100 ? 24 : 13) * dt); S.v = Math.max(0, S.v);
  if (P) {
    const s0 = S.s; S.s = Math.min(S.s + S.v * dt, S.mode === 'hunt' || S.mode === 'take' ? Math.max(S.s, Math.min(end, you - 6)) : end); if (S.mode === 'hunt') for (let i = pathIdx(P, s0); i < P.length && P[i].l <= S.s; i++) if (P[i].f > 0) { if (S.hold <= 0) fireHiss(); S.hold = Math.min(SUKUT.FIRE, S.hold + P[i].f); P[i].f = 0; } // blue fire: it stops and puts it out
    const o = Math.hypot(...S.off), m = S.turn > 0 || o < 0.01 ? 1 : 1 - Math.min(1 - Math.exp(-dt * 2.2), 13 * dt / o); S.off = S.off.map((q) => q * m);
    pathAt(P, Math.max(P[0].l, S.s - 4), _sa); pathAt(P, S.s, _sb); pathAt(P, Math.min(end, S.s + 4), _sc); // the mean of three points rounds the corners off
    const x = (_sa[0] + _sb[0] + _sc[0]) / 3 + S.off[0], z = (_sa[1] + _sb[1] + _sc[1]) / 3 + S.off[1], mx = x - S.x, mz = z - S.z; S.y = (_sa[2] + _sb[2] + _sc[2]) / 3 + S.off[2]; S.x = x; S.z = z;
    if (Math.hypot(mx, mz) > 0.02 || S.turn > 0) { let a = (S.turn > 0 ? Math.atan2(_sc[1] - _sa[1], _sc[0] - _sa[0]) : Math.atan2(mz, mx)) - S.h; while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; S.h += S.turn > 0 ? clamp(a, -dt * 3, dt * 3) : a * Math.min(1, dt * 7); }
  }
  if (duo.on) duoFires(true);
  // it has you once it has been at your bumper for a moment
  if (S.mode === 'hunt') { S.grab = clamp(S.grab + (S.d < SUKUT.GRAB && S.turn <= 0 && S.hold <= 0 && S.calm <= 0 && !duo.dark ? dt : -dt * 1.5), 0, SUKUT.HOLD); if (S.grab >= SUKUT.HOLD) { if (duo.on) duoCaught(); else chaseTaken(); } } else if (S.mode !== 'take') S.grab = 0;
  S.eaten = S.eatTo > S.eaten ? Math.min(S.eatTo, S.eaten + dt * 14) : S.eaten;
  S.hush += (smooth01(1 - (S.d - 35) / 130) - S.hush) * Math.min(1, dt * 2.5);
  sukutShow(dt); sukutMirror();
}
function sukutShow(dt) {
  const S = suk, r = S.rig, c = camera.position, d = Math.hypot(c.x - S.x, c.z - S.z); r.visible = d < 420; r.position.set(S.x, S.y + ROAD_Y, S.z); r.rotation.y = -S.h; farParts(r, d);
  // the line breathes; on the way to you it sweeps wide from side to side, on your trail it narrows; held by the fire it flickers white
  const t = chase.clock / 1.4 * Math.PI * 2, hunt = S.mode === 'hunt' || S.mode === 'take', w = hunt ? 1.1 + 0.14 * Math.sin(t * 2.5) - 0.55 * (S.grab / SUKUT.HOLD) : 1.3 + 0.35 * Math.sin(t); S.w += (w - S.w) * Math.min(1, dt * 6);
  const lit = S.hold > 0 && Math.sin(chase.clock * 46) > -0.2; if (lit !== S.lit) { S.lit = lit; S.core.material.color.set(lit ? '#cfe6ff' : '#ffa63c').multiplyScalar(5); S.halo.material.color.set(lit ? '#7fb8ff' : '#ff9a2e').multiplyScalar(1.15); }
  const big = Math.max(1, d / 38), wide = Math.max(1, d / 10) * (S.mode === 'wait' ? 1.25 : 1), slide = hunt ? 0 : 0.28 * Math.sin(t * 0.5); // from afar it keeps a size that can be made out
  S.core.scale.set(1, big * 1.4, S.w * big); S.core.position.z = slide; S.halo.scale.set(S.w * wide, Math.max(1, d / 15), 1); S.halo.position.y = 0.012 * d; S.halo.position.z = slide; S.pool.material.opacity = hunt ? 0.4 : 0.25;
}
// the same line at the foot of the screen, a mirror of sorts: which side it is on, whether ahead or behind, and how far
function sukutMirror() {
  const S = suk, R = roam, e = $('roSuk'), on = chase.on && ev.phase === 'run' && S.mode !== 'away' && S.d < 400; if (e.hidden === on) e.hidden = !on; if (!on) return;
  const dx = S.x - R.x, dz = S.z - R.z, l = Math.hypot(dx, dz) || 1, f = (dx * Math.cos(R.h) + dz * Math.sin(R.h)) / l, r = (dz * Math.cos(R.h) - dx * Math.sin(R.h)) / l, near = clamp(1 - S.d / 260, 0, 1);
  e.style.transform = `translateX(calc(-50% + ${(r * 110).toFixed(0)}px))`; e.style.opacity = (0.35 + 0.65 * near).toFixed(2); e.firstChild.style.width = Math.round((30 + 120 * near) * (0.8 + 0.25 * S.w)) + 'px';
  const t = (f > 0.3 ? '▲ ' : f < -0.3 ? '▼ ' : r > 0 ? '▶ ' : '◀ ') + Math.round(S.d / 5) * 5 + ' M'; if (e.lastChild.textContent !== t) e.lastChild.textContent = t; e.classList.toggle('held', S.hold > 0);
}
// the fire going out: a soft hiss from behind
function fireHiss() { if (audio) try { burst(audio.ctx.currentTime, 0.7, 2600, 0.5, 0.05 * (1 - 0.7 * clamp(suk.d / 160, 0, 1)), 500, audio.fx); } catch (e) { /* audio is optional */ } }
// a circle of darkness goes with it over the map of lit streets
function sukutDark(A, n, cell, st) {
  const S = suk; if (S.mode === 'away') return; const R = SUKUT.PUTOUT, ci = (S.x + GLOW.HALF) / cell, cj = (S.z + GLOW.HALF) / cell, q = Math.ceil(R / cell);
  for (let j = Math.max(1, Math.floor(cj) - q); j <= Math.min(n - 2, Math.floor(cj) + q); j++) for (let i = Math.max(1, Math.floor(ci) - q); i <= Math.min(n - 2, Math.floor(ci) + q); i++) {
    const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) * cell / R; if (d >= 1) continue; const k = j * n + i, most = smooth01((d - 0.35) / 0.65); if (A[k] > most) A[k] = Math.max(most, A[k] - st * 5);
  }
}
