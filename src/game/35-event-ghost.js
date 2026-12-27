/* ---- event ghost: race your own best run ----
   Sprint and circuit events record the player's car ten times a second. A run that sets a new best time is kept (per
   event, in this browser), and the next time you race that event a see-through copy of the car drives it again, so
   there is always someone your own speed to race. Online 1v1 races have no ghost. */
const EV_GHOST_DT = 0.1;
const evGhost = { rec: null, data: null, rig: null, rigKey: '', j: 0, delta: null };
const evGhostKey = (id) => 'evGhost-' + evVer(id);
function evGhostLoad(id) {
  try { const g = JSON.parse(store.get(evGhostKey(id), 'null')); return g && Array.isArray(g.d) && g.d.length >= 8 ? g : null; } catch (e) { return null; }
}
// a see-through copy of the current car (rebuilt only when the car changes)
function evGhostRig() {
  const key = cfg.model + '|' + cfg.color;
  if (evGhost.rig && evGhost.rigKey === key) return evGhost.rig;
  if (evGhost.rig) { world.group.remove(evGhost.rig); evGhost.rig.traverse((o) => { if (o.isMesh) { for (const m of [].concat(o.material)) m.dispose(); } }); }
  const rig = makeLiteRig({ ...cfg }, '#7fd6ff');
  rig.traverse((o) => {
    if (!o.isMesh) return;
    o.material = [].concat(o.material).map((m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.32; c.depthWrite = false; return c; });
    if (o.material.length === 1) o.material = o.material[0];
    o.renderOrder = 2;
  });
  evGhost.rig = rig; evGhost.rigKey = key; rig.visible = false; world.group.add(rig);
  return rig;
}
function evGhostStart(def) {
  evGhost.rec = def.id === '1v1' ? null : [];
  evGhost.data = evGhost.rec ? evGhostLoad(def.id) : null; evGhost.j = 0; evGhost.delta = null;
  if (evGhost.data) { evGhostRig().visible = false; showPop('GHOST: YOUR BEST ' + fmtT(evGhost.data.t), 'info'); }
}
function evGhostStop() { evGhost.rec = null; evGhost.data = null; evGhost.delta = null; if (evGhost.rig) evGhost.rig.visible = false; }
// called every frame of an event's run: record the player and drive the ghost
function evGhostFrame() {
  const R = roam, t = ev.time;
  if (evGhost.rec && t >= evGhost.rec.length / 4 * EV_GHOST_DT) evGhost.rec.push(+R.x.toFixed(2), +R.z.toFixed(2), +(R.y || 0).toFixed(2), +R.h.toFixed(3));
  const g = evGhost.data; if (!g || !evGhost.rig) return;
  evGhostDelta(g.d);
  const n = g.d.length / 4, f = t / EV_GHOST_DT, i = Math.floor(f);
  if (i >= n - 1) { evGhost.rig.visible = false; return; } // the ghost has finished
  const k = f - i, a = i * 4, b = a + 4, d = g.d;
  let dh = d[b + 3] - d[a + 3]; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
  const x = d[a] + (d[b] - d[a]) * k, z = d[a + 1] + (d[b + 1] - d[a + 1]) * k;
  evGhost.rig.position.set(x, d[a + 2] + (d[b + 2] - d[a + 2]) * k + ROAD_Y, z); evGhost.rig.rotation.y = -(d[a + 3] + dh * k);
  // fade out when it overlaps the player, so it never hides your own car
  evGhost.rig.visible = Math.hypot(x - R.x, z - R.z) > 2.5;
}
// the run finished in time t: keep it if it is the best so far
function evGhostFinish(id, t) {
  const rec = evGhost.rec; evGhost.rec = null;
  if (!rec || id === '1v1' || rec.length < 8) return false;
  const old = evGhostLoad(id); if (old && old.t <= t) return false;
  store.set(evGhostKey(id), JSON.stringify({ t: +t.toFixed(3), d: rec }));
  return true;
}
// how far ahead (+) or behind (−) the ghost you are: when was the ghost where you are now? The search only moves
// forward along the recording (a few samples back for jitter), so the laps of a circuit never get mixed up.
function evGhostDelta(d) {
  const R = roam, n = d.length / 4;
  let bj = -1, bd = 25;
  for (let j = Math.max(0, evGhost.j - 5); j < Math.min(n, evGhost.j + 80); j++) { const dd = Math.hypot(d[j * 4] - R.x, d[j * 4 + 1] - R.z); if (dd < bd) { bd = dd; bj = j; } }
  if (bj < 0 || ev.time < 0.5) { evGhost.delta = null; return; }
  evGhost.j = bj; evGhost.delta = ev.time - bj * EV_GHOST_DT;
}
