/* ---- the arcade mode knows the streets ----
   Keys are all or nothing and a corner between houses leaves a few metres, so without help a turn works only if the key
   is pressed and released within a fraction of a second. Three helps, all of them only while the driver asks for them:
   - hold a direction before a crossing and the car takes that street: it slows to what the corner allows, turns in at
     the right place and comes out in its lane, however early the key was pressed
   - let go of the keys and the nose lines up with the street
   - in a bend the street carries part of the turn, the driver adds the rest
   The handbrake, a slide or the opposite key switch it off at once. */
const HELP = { ahead: 1.15, brake: 13, bend: 0.42 };
const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// the street under the car that runs most nearly the way it points; dir -1: it is driven against its direction
function helpRoad(R) {
  let best = null, bv = 0.72; const fx = Math.cos(R.h), fz = Math.sin(R.h);
  for (const r of R.deck ? [R.deck] : world.roads) {
    const b = r.box; if (b && (R.x < b[0] - 14 || R.x > b[2] + 14 || R.z < b[1] - 14 || R.z > b[3] + 14)) continue;
    const g = projectRoad(r, R.x, R.z); if (g.d > r.w / 2 + 5 || (r.hAt && Math.abs(r.hAt(g.s) - R.y) > 1.5)) continue;
    const p = rPoint(r, g.s), c = p.tx * fx + p.tz * fz, v = Math.abs(c) - Math.max(0, g.d - r.w / 2) * 0.03; if (v > bv) { bv = v; best = { r, dir: c > 0 ? 1 : -1 }; }
  }
  return best;
}
// the street the driver means: the crossing just ahead, the way out of it on the side of the pressed key
function helpCorner(R, v, sg) {
  if (R.deck && R.y > 1) return null;
  const fx = Math.cos(R.h), fz = Math.sin(R.h); let best = null, bv = Infinity;
  for (const n of world.nodes) {
    const dx = n.x - R.x, dz = n.z - R.z, a = dx * fx + dz * fz; if (a < -3 || a > 34 + v * HELP.ahead || Math.abs(dz * fx - dx * fz) > 15 || n.edges.length < 2) continue;
    for (const e of n.edges) for (const dir of e.a === n ? (e.b === n ? [1, -1] : [1]) : [-1]) {
      if (!canGo(e, dir)) continue;
      const s = dir > 0 ? Math.min(e.s1, e.s0 + e.cA + 7) : Math.max(e.s0, e.s1 - e.cB - 7), p = lanePose(e, dir, laneOff(e.type, 0), s), ph = wrapA(Math.atan2(p.tz, p.tx) - R.h) * sg;
      if (ph < 0.65 || ph > 2.4 || (e.road.hAt && e.road.hAt(s) > 1.5)) continue;
      // how wide an arc fits between the kerbs: a right turn has only its own lane and a little pavement to cut
      const w = e.road.w, r = clamp((w - 11) * 0.7 + (sg > 0 ? 16 : 21), 14, 30), D = ((p.x - R.x) * p.tz - (p.z - R.z) * p.tx) * sg; if (D < -4 || D > r + 4 + v * HELP.ahead) continue;
      const c = Math.abs(D - r) + Math.abs(ph - Math.PI / 2) * 6; if (c < bv) { bv = c; best = { x: p.x, z: p.z, tx: p.tx, tz: p.tz, r }; }
    }
  }
  return best;
}
// returns the yaw rate it wants, how much it counts (k) and the speed the corner allows (lim)
const helpOut = { yaw: 0, k: 0, lim: 0 };
function steerHelp(R, dt, vf, sIn, A, free) {
  const H = R.help || (R.help = { t: 0, road: null, turn: null, held: 0, sg: 0, done: 0, fin: 0 }), o = helpOut; o.yaw = o.k = o.lim = 0;
  const sg = Math.abs(sIn) > 0.4 ? Math.sign(sIn) : 0;
  // a key pressed or let go: after a turn the car straightens up quickly, after a tap gently
  if (sg !== H.sg) { if (H.turn && !sg) { const ph = Math.abs(wrapA(Math.atan2(H.turn.tz, H.turn.tx) - R.h)); H.fin = ph < 1.05 ? 1 : 0; } else if (!sg && (H.done > 0 || H.held > 0.45)) H.fin = 0.7; H.sg = sg; H.held = 0; H.turn = null; H.done = 0; }
  if (free || vf < 4 || R.air) { H.turn = null; H.fin = 0; return o; }
  H.held += dt; H.fin = Math.max(0, H.fin - dt); H.t -= dt; if (H.t <= 0) { H.t = 0.07; H.road = helpRoad(R); }
  if (sg && !H.turn && !H.done && H.held < 0.9) H.turn = helpCorner(R, vf, sg);
  const T = H.turn; if (T && T.ph0 === undefined) T.ph0 = wrapA(Math.atan2(T.tz, T.tx) - R.h) * sg;
  if (T) {
    const ph = wrapA(Math.atan2(T.tz, T.tx) - R.h) * sg, D = ((T.x - R.x) * T.tz - (T.z - R.z) * T.tx) * sg;
    if (ph < 0.1) { H.turn = null; H.done = 0.5; H.t = 0; } // there: a key let go a little late does no harm
    else {
      const r = Math.max(5, D / Math.max(0.02, 1 - Math.cos(ph))), on = smooth01(H.held / 0.12);
      o.lim = Math.sqrt(A * clamp(r, 9, T.r)); o.k = on;
      o.yaw = sg * (r > T.r * 1.04 && ph > 1 ? (T.ph0 - ph < 0.09 ? 0.5 : 0) : // too early: lean towards that side and wait for the corner
         Math.min(vf / r * 1.06, A * 1.4 / Math.max(vf, 1), 2.6)); return o;
    }
  }
  if (H.done > 0) H.done = Math.max(sg ? 0.001 : 0, H.done - dt);
  const G = H.road; if (!G) return o;
  const g = projectRoad(G.r, R.x, R.z), p = rPoint(G.r, g.s + G.dir * vf * 0.28), e = wrapA(Math.atan2(p.tz * G.dir, p.tx * G.dir) - R.h);
  if (Math.abs(e) > 1.1) return o;
  const lat = g.lat * G.dir, room = G.r.w / 2 - 1.3, back = Math.abs(lat) > room ? clamp((Math.abs(lat) - room) * 0.05, 0, 0.12) * -Math.sign(lat) : 0;
  if (H.done > 0.01 || !sg) { const top = H.fin > 0 || H.done > 0.01 ? 2.2 : HELP.bend, k = 1 - Math.abs(sIn) * (sg ? 0 : 0.8); o.yaw = clamp((e + back) * (H.fin > 0 || H.done ? 5.5 : 2.2), -top, top); o.yaw = clamp(o.yaw, -A * 1.2 / vf, A * 1.2 / vf); o.k = k * (sg ? 1 : H.fin > 0 ? 1 : smooth01(H.held / 0.4)); }
  return o;
}
