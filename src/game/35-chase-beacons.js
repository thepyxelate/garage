/* ---- the three beacons of the night chase ----
   Landmarks that light up when you come past them at speed. Each one wakes its part of the city, fills the nitro and throws Sukut back;
   the third wakes the whole city and wins. Which is next: the one nearest to you; any other counts as well when you come past it. */
const BEACON = { V: 60 / 3.6, HOLD: 3, R: 170, ALL: 420 }; // least speed, m/s; s that Sukut is held; metres of city one of them wakes; m/s of the light at the end
const BEACONS = [
  { name: 'NEON CIRCLE', x: CIRCLE.x, z: CIRCLE.z, r: 62 },
  { name: 'OLD TOWN CLOCK', x: SQUARE.x, z: SQUARE.z, r: 60 },
  { name: 'CANAL BRIDGE', bridge: 1, r: 34 }
];
const beacons = { next: null, left: 0, limit: 0, slow: 0, retry: 0, won: 0, mesh: null };
const beaconsLit = () => BEACONS.filter((b) => b.lit).length;
function beaconMesh() {
  const B = beacons; if (B.mesh) return B.mesh; const geo = new THREE.CylinderGeometry(3.2, 4.2, 190, 24, 1, true); geo.translate(0, 95, 0); B.mesh = new THREE.Group();
  for (const b of BEACONS) {
    if (b.bridge !== undefined) { const r = CANAL.bridges[b.bridge], p = rPoint(r, r.hump); b.x = p.x; b.z = p.z; }
    b.beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: columnTex(), color: '#ffffff', transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); b.beam.position.set(b.x, 0, b.z); b.beam.renderOrder = 3; b.beam.frustumCulled = false; B.mesh.add(b.beam);
  }
  world.group.add(B.mesh); return B.mesh;
}
function beaconsStart() { const B = beacons; beaconMesh().visible = true; for (const b of BEACONS) b.lit = 0; Object.assign(B, { next: null, slow: 0, won: 0, retry: 0 }); beaconNext();
  const R = roam, g = R.gpsR, sn = g && g.uturn && gpsSnap(R.x, R.z, R.y); if (!sn || sn.e.road.oneway) return; // you start facing the first beacon, in the right lane
  const dir = Math.cos(R.h) * sn.p.tx + Math.sin(R.h) * sn.p.tz >= 0 ? -1 : 1, p = lanePose(sn.e, dir, laneOff(sn.e.type, 0), sn.s); Object.assign(R, { x: p.x, z: p.z, h: Math.atan2(p.tz, p.tx), vx: 0, vz: 0, vf: 0, vl: 0, yr: 0, steer: 0, gear: 1 }); R.camH = R.h; attachAt(sn.e, sn.s); deckUpdate(); setWaypoint(B.next.x, B.next.z, true);
}
function beaconsStop() { if (beacons.mesh) beacons.mesh.visible = false; if (beacons.next) { beacons.next = null; clearGps(); } }
function beaconNext() {
  const B = beacons, R = roam; let n = null, bd = Infinity; for (const b of BEACONS) { const d = Math.hypot(b.x - R.x, b.z - R.z); if (!b.lit && d < bd) { bd = d; n = b; } }
  B.next = n; clearGps(); if (!n) return; setWaypoint(n.x, n.z, true); const g = roam.gpsR; B.limit = 14 + (g ? g.cum[g.cum.length - 1] : bd * 1.4) / 19; B.left = 0; // the time a fair driver needs, and some
}
function beaconsFrame(dt) {
  const B = beacons, R = roam, n = B.next; if (B.mesh) for (const b of BEACONS) { // asleep: a faint blue column that breathes, the next one stronger; lit: gold
    const m = b.beam.material, t = chase.clock, k = b.lit ? 0.75 + 0.9 * Math.exp(-(t - b.lit) * 1.5) : b === n ? 0.5 + 0.18 * Math.sin(t * 3) : 0.16; m.color.set(b.lit ? '#ffcf7a' : '#7fb4ff').multiplyScalar(k * smooth01(chase.k)); b.beam.scale.x = b.beam.scale.z = b.lit ? 1.5 : 1;
  }
  if (!chase.on || ev.phase !== 'run' || suk.mode === 'take' || B.won || !n) return;
  if (duo.dark) return; const v = Math.hypot(R.vx, R.vz), at = BEACONS.find((b) => !b.lit && Math.hypot(b.x - R.x, b.z - R.z) < b.r); B.left += dt; chase.hunger = Math.max(0, B.left - B.limit) * 0.5; B.slow -= dt;
  if (!roam.wp && (B.retry -= dt) <= 0) { B.retry = 1.5; setWaypoint(n.x, n.z, true); }
  if (!at || R.y > 9) return;
  if (v < BEACON.V) { if (B.slow <= 0) { B.slow = 3; showPop('FASTER! PASS IT AT ' + Math.round(BEACON.V * 3.6) + ' KM/H', 'bad'); } return; }
  beaconWake(at);
}
function beaconWake(n, who) { // who: the friend who did it, in a chase for two
  const B = beacons; n.lit = chase.clock; if (!who) roam.nos = 1; suk.hold = BEACON.HOLD; chase.hunger = 0; if (audio) try { const t = audio.ctx.currentTime; burst(t, 1.1, 300, 0.6, 0.12, 1600, audio.fx); } catch (e) { /* audio is optional */ }
  if (beaconsLit() < BEACONS.length) { showPop((who ? who.toUpperCase() + ' LIT ' : '') + n.name + ' · ' + beaconsLit() + ' OF ' + BEACONS.length, 'info'); if (!who || n === B.next) beaconNext(); else B.left = 0; return; }
  if (suk.mode === 'take') { suk.mode = 'hunt'; roam.keys.back = false; } duo.lost = false; duo.dark = 0; // the friend was faster than the night
  B.next = null; clearGps(); B.won = chase.clock; showPop('THE CITY IS AWAKE', 'info');
}
// the parts of the city that are awake for good: a floor under the map of light that spreads from the beacon
function beaconsLight(A, n, cell) {
  for (const b of BEACONS) {
    if (!b.lit) continue; const last = beacons.won === b.lit, t = chase.clock - b.lit, R = last ? 60 + t * BEACON.ALL : BEACON.R * smooth01(t / 1.6 + 0.2), ci = (b.x + GLOW.HALF) / cell, cj = (b.z + GLOW.HALF) / cell, q = Math.ceil(R / cell);
    for (let j = Math.max(1, Math.floor(cj - q)); j <= Math.min(n - 2, cj + q); j++) for (let i = Math.max(1, Math.floor(ci - q)); i <= Math.min(n - 2, ci + q); i++) { const w = 0.8 * smooth01((1 - Math.hypot(i + 0.5 - ci, j + 0.5 - cj) * cell / R) * 2.5), k = j * n + i; if (A[k] < w) A[k] = w; }
  }
}
