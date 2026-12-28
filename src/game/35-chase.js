/* ---- night chase ----
   The city falls asleep and only speed wakes it: the car leaves a trail of light that fades within CHASE.life seconds.
   Fast is bright and wide, coasting is dark, nitro burns ice blue. The pursuer (35-chase-sukut.js) follows this very trail.
   While it runs the shaders read chase.tex in place of the saved map of awake streets (24-city-glow.js), which is left alone.
   k: how far the city has fallen asleep, 0 to 1. The trail exists only on the mainland, like the glow map (z < GLOW.Z1). */
const CHASE = { W: 256, life: 25, sleep: 2.6, slow: 7, fast: 42, AWAY: 25 }; // cells a side; seconds; seconds; m/s where the light starts and where it is full; s over the water
const chase = { on: false, k: 0, dim: 0, t: 0, clock: 0, a: null, hot: null, out: null, tex: null, pts: [], power: 0, gas: 1, burn: false, fire: 0, pace: 28, hunger: 0, away: 0 }; // burn: the car is leaving blue fire now, fire: how many seconds of it since the last point of the track; pace, hunger: how fast Sukut is; away: s spent over the water
const CHASE_AWAKE = [0.42, 1, 0], CHASE_ASLEEP = [0.05, 1.8, 0.55]; // wakeR: street without light, street in full light, the trail's own shine on the asphalt
function chaseStart(def, two) { // two: what the host of a chase for two has sent (35-chase-duo.js)
  const C = chase, n = CHASE.W; if (!two) duoClear(); roam.infNos = false; clearGps();
  if (!C.a) { C.a = new Float32Array(n * n); C.hot = new Float32Array(n * n); C.out = new Uint8Array(n * n * 2); C.tex = new THREE.DataTexture(C.out, n, n, THREE.RGFormat); // red: light, green: how much of it is nitro
    C.tex.magFilter = C.tex.minFilter = THREE.LinearFilter; }
  C.a.fill(0); C.hot.fill(0); Object.assign(C, { on: true, t: 0, pts: [], power: 0, gas: 0, burn: false, fire: 0, hunger: 0, away: 0, pace: clamp((two ? +two.p : +store.get('chasePace', SUKUT.PACE[1])) || SUKUT.PACE[1], SUKUT.PACE[0], SUKUT.PACE[2]) }); roam.nos = 1;
  Object.assign(ev, { active: def, phase: 'run', t: 0, steps: null, pts: null, cps: null, racers: [], score: 0, time: 0, lastCp: null });
  markers.forEach((m) => { m.group.visible = false; }); $('roEvent').hidden = false; $('roResult').hidden = true; $('padBack').hidden = false;
  trailStart(); sukutStart(); beaconsStart(); chaseMap(0); showPop('LIGHT THE THREE BEACONS · STAY ON THE GAS', 'info');
}
const chaseStop = () => { duoStop(); chase.on = false; sukutStop(); beaconsStop(); $('padBack').hidden = true; roam.keys.back = false; }; // the lights come back in chaseLight
function chaseReset() { trailHide(); duoHide(); sukutStop(); beaconsStop(); Object.assign(chase, { on: false, k: 0, dim: 0, pts: [], power: 0 }); glowU.wakeMap.value = wake.tex; glowU.wakeR.value.set(...CHASE_AWAKE); }
// how much light the car gives off now: 0 to 1, and how far it reaches in metres
function chasePower() {
  const R = roam, v = Math.hypot(R.vx, R.vz), s = clamp((v - CHASE.slow) / (CHASE.fast - CHASE.slow), 0, 1);
  // the light comes from the gas: lift off and the trail gets faint at once, slow and off the gas there is none
  return [v < 3 || duo.dark ? 0 : (chase.gas * (v < 14 ? 1 : 0.7) + (v < 14 ? 0 : 0.3)) * Math.min(1, 0.1 + 0.75 * Math.pow(s, 0.65) + (R.nosOn ? 0.25 : 0) + (R.drift ? 0.15 : 0)), 13 + 33 * s + (R.nosOn ? 28 : 0) + (R.drift ? 16 : 0)];
}
// one tick of the map: everything fades, the streets around the car light up; the saved map shines through while the city falls asleep or wakes
function chaseMap(st) {
  const C = chase, W = wake, n = CHASE.W, m = GLOW.W, r = n / m, cell = 2 * GLOW.HALF / n, R = roam, A = C.a, H = C.hot, fade = st / CHASE.life, base = 1 - smooth01(C.k);
  for (let i = 0; i < A.length; i++) if (A[i] > 0) { A[i] = Math.max(0, A[i] - fade); H[i] = Math.max(0, H[i] - fade * 0.7); }
  if (C.on && R.y < 20 && R.z < GLOW.Z1) {
    const [p, reach] = chasePower(); C.power += (p - C.power) * Math.min(1, st * 5); chaseSplat(R.x + R.vx * 0.22, R.z + R.vz * 0.22, p, reach, C.burn, st);
    const l = C.pts[C.pts.length - 1]; if (!l || Math.hypot(l.x - R.x, l.z - R.z) > 11) C.pts.push({ x: R.x, z: R.z, t: ev.time, c: C.clock, k: p, n: C.burn });
  } else C.power += (0 - C.power) * Math.min(1, st * 5);
  if (C.on && duo.on && duo.him.seen && duo.him.y < 20 && duo.him.z < GLOW.Z1 && !duo.him.dark) { const F = duo.him, s = clamp((F.v - CHASE.slow) / (CHASE.fast - CHASE.slow), 0, 1), b = duoNow() - F.burn < 0.25; chaseSplat(F.x + Math.cos(F.h) * F.v * 0.22, F.z + Math.sin(F.h) * F.v * 0.22, F.p, 13 + 33 * s + (b ? 20 : 0), b, st); }
  if (C.on) sukutDark(A, n, cell, st); if (suk.mode === 'take') for (let i = 0; i < A.length; i++) A[i] *= 0.7; // all the lights go out
  else if (C.on) beaconsLight(A, n, cell);
  while (C.pts.length && (chaseGlow(C.pts[0]) <= 0 || C.pts[0].c < suk.eaten)) C.pts.shift();
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const b = base > 0 ? W.a[Math.floor(j / r) * m + Math.floor(i / r)] / 255 * base : 0; C.out[k * 2] = Math.max(A[k], b) * 255; C.out[k * 2 + 1] = H[k] * Math.min(1, A[k] * 3) * 255; } // the blue goes out together with the light
  C.tex.needsUpdate = true;
}
// the light of one car on the map: so strong, so far, blue or not
function chaseSplat(x, z, p, reach, burn, st) {
  const A = chase.a, H = chase.hot, n = CHASE.W, cell = 2 * GLOW.HALF / n, ci = (x + GLOW.HALF) / cell, cj = (z + GLOW.HALF) / cell, q = Math.ceil(reach / cell);
  for (let j = Math.max(1, Math.floor(cj) - q); j <= Math.min(n - 2, Math.floor(cj) + q); j++) for (let i = Math.max(1, Math.floor(ci) - q); i <= Math.min(n - 2, Math.floor(ci) + q); i++) {
    const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) * cell / reach; if (d >= 1) continue;
    const k = j * n + i, want = p * smooth01((1 - d) * 1.6); if (A[k] < want) A[k] = Math.min(want, A[k] + st * 4);
    H[k] = clamp(H[k] + (burn ? st * 5 : -st * 1.5) * smooth01((1 - d) * 1.6), 0, 1);
  }
}
const chaseGlow = (p) => p.k - (ev.time - p.t) / CHASE.life; // what is left of the light at a point of the trail
// every frame, also after the end until the city is awake again
function chaseLight(dt) {
  const C = chase; if (!C.on && C.k === 0) return;
  C.k = clamp(C.k + (C.on ? dt : -dt) / CHASE.sleep, 0, 1); if (!C.on && C.k === 0) { chaseReset(); return; }
  const s = smooth01(C.k), R = roam, L = CHASE_AWAKE.map((a, i) => a + (CHASE_ASLEEP[i] - a) * s); glowU.wakeMap.value = C.tex; glowU.wakeR.value.set(...L);
  C.dim = clamp(C.dim + (suk.mode === 'take' || duo.dark ? dt / 1.4 : -dt / 0.35), 0, 1);
  C.gas += ((R.keys.up || R.nosOn || R.drift ? 1 : 0) - C.gas) * Math.min(1, dt * 4); C.clock += dt; const pw = suk.mode === 'take' ? 0 : chasePower()[0]; chaseFire(dt); trailFrame(pw); duoFrame(dt); beaconsFrame(dt); if (C.on && ev.phase === 'run' && !beacons.won) { trackAdd(); sukutFrame(dt); }
  if ((C.t -= dt) <= 0) { const st = Math.min(0.2, 0.1 - C.t); C.t = 0.1; chaseMap(st); }
  const M = suk.mode, txt = !C.on || ev.phase !== 'run' || M === 'take' || beacons.won ? '' : C.away > 0 && !duo.dark ? 'THE NIGHT WINS IN ' + Math.ceil(CHASE.AWAY - C.away) + ' S · GO BACK' : duoText() || (M === 'wait' ? 'SUKUT SEES YOU' : suk.hold > 0 ? 'THE FIRE HOLDS SUKUT' : M !== 'away' && C.gas < 0.3 ? 'SUKUT GAINS ON YOU · GAS!' : C.hunger > 1 ? 'SUKUT IS GETTING FASTER' : M === 'away' ? '' : 'SUKUT IS ON YOUR TRAIL'); if ($('roLights').textContent !== txt) { $('roLights').textContent = txt; $('roLights').style.color = txt.startsWith('SUKUT') ? '#ffb454' : ''; }
}
// a real slide or the nitro leaves blue fire on the road, so many seconds of it for each second
function chaseFire(dt) {
  const C = chase, R = roam, v = Math.hypot(R.vx, R.vz), slide = R.drift && v > 9 && Math.abs(R.vl) > 0.24 * v; C.burn = C.on && (slide || R.nosOn);
  if (C.burn) C.fire += dt * (slide ? 1.2 : 0.55);
}
const chaseClock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function chaseEnd(won, title, sub) { // it learns: a little faster after a win, slower after a loss
  const C = chase, def = ev.active, t = ev.time, two = duo.data, q = two ? '2' : '', best = +store.get('chaseBest' + q, '0') || 0, rec = won && (!best || t < best); if (rec) store.set('chaseBest' + q, t.toFixed(2)); // for two: a pace and a best time of its own
  store.set('chasePace' + q, clamp(C.pace + (won ? 1 : -1.5), SUKUT.PACE[0], SUKUT.PACE[2])); suk.rig.visible = false; $('roSuk').hidden = true;
  showResult(title, sub, [...(two ? [['With', duo.name]] : []), ['Beacons', beaconsLit() + ' of ' + BEACONS.length], ['Time', chaseClock(t)], ...(best || won ? [['Best', chaseClock(rec ? t : best)]] : [])], ['Again', two ? duoAgain : () => { closeResult(); chaseStart(def); }]);
}
function chaseFrame(dt) {
  if (ev.phase !== 'run') return; const R = roam, C = chase; if (!beacons.won) ev.time += dt; renderEventHud();
  if (beacons.won) { suk.rig.visible = false; $('roSuk').hidden = true; if (C.clock - beacons.won > 3) chaseEnd(true, 'THE CITY IS AWAKE', 'Sukut is gone, until the next night.'); return; }
  C.away = R.z > GLOW.Z1 && suk.mode !== 'take' ? C.away + dt : 0; if (duo.on && C.away > CHASE.AWAY) { C.away = 0; if (!duo.dark) duoCaught(); }
  if (duo.dark) { const v = Math.hypot(R.vx, R.vz); R.keys.nos = false; if (v > DUO.LIMP) { const k = Math.max(DUO.LIMP / v, Math.exp(-dt * 1.6)); R.vx *= k; R.vz *= k; } } // dark: it only crawls
  if (C.away > CHASE.AWAY) { chaseEnd(false, 'THE NIGHT WINS', 'The beacons are in the city. Over the water you are safe, but not for long.'); return; }
  if (suk.mode !== 'take') return;
  // it has you: the car rolls out, you look round at the amber line, then the result
  const k = Math.exp(-dt * 1.8); R.vx *= k; R.vz *= k; R.keys.up = R.keys.nos = false; R.keys.back = true; if ((suk.t += dt) < 2.4) return;
  R.keys.back = false; if (duo.lost) { chaseEnd(false, 'THE NIGHT TOOK YOU BOTH', 'One dark car can be woken: the other has to come past it at speed. Two cannot.'); return; }
  chaseEnd(false, 'SUKUT CAUGHT YOU', 'It never stops. Off the gas it gains on you; a slide or the nitro leaves blue fire that holds it.');
}
function chaseTaken() { suk.mode = 'take'; suk.t = 0; suk.eatTo = chase.clock; if (audio) try { burst(audio.ctx.currentTime, 0.9, 90, 0.7, 0.16, 38, audio.fx); } catch (e) { /* audio is optional */ } }
function chaseHud() { // short enough for a phone and a small window; the look-back hint takes the line for a few seconds
  const touch = !!document.querySelector('.touch'), n = Math.min(3, beaconsLit() + 1) + '/3', t = ev.time;
  if (!touch && t > 4 && t < 11) return ['BEACON ' + n, 'HOLD B TO LOOK BACK'];
  return [(touch ? '' : 'BEACON ') + n, ...(beacons.next ? [beacons.next.name] : []), chaseClock(t), ...(touch || innerWidth < 1200 ? [] : ['E TO END'])];
}
// the trail on the little map, under everything else; the context is already in map coordinates
function chaseMini(g, s, k) {
  const P = chase.pts; if (!chase.on) return; g.lineCap = 'round'; duoMini(g, s, k);
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[i + 1] || roam, l = chaseGlow(p); if (l <= 0 || Math.hypot(p.x - q.x, p.z - q.z) > 60) continue; // no line across a jump back to the road
    g.strokeStyle = `rgba(${p.n ? '130,205,255' : `255,${Math.round(150 + 80 * l)},${Math.round(70 + 110 * l)}`},${(0.25 + 0.75 * l).toFixed(2)})`; g.lineWidth = (4 + 12 * p.k) / k;
    g.beginPath(); g.moveTo((p.x - MAP.x) * s, (p.z - MAP.z) * s); g.lineTo((q.x - MAP.x) * s, (q.z - MAP.z) * s); g.stroke();
  }
  for (const b of BEACONS) { g.fillStyle = b.lit ? '#ffcf7a' : b === beacons.next ? '#7fb4ff' : '#44587a'; g.beginPath(); g.arc((b.x - MAP.x) * s, (b.z - MAP.z) * s, 9 / k, 0, Math.PI * 2); g.fill(); }
  if (suk.mode !== 'away') { g.fillStyle = '#ffb454'; g.beginPath(); g.arc((suk.x - MAP.x) * s, (suk.z - MAP.z) * s, 9 / k, 0, Math.PI * 2); g.fill(); g.fillStyle = '#0b0d14'; g.beginPath(); g.arc((suk.x - MAP.x) * s, (suk.z - MAP.z) * s, 5.5 / k, 0, Math.PI * 2); g.fill(); }
}
