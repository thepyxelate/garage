/* ---- neon that lights the street, and a city that wakes up ----
   Glow map: after the city is built, every neon tube, sign strip and shop window adds its colour to a coarse map of the
   ground (4 m a cell), which is then blurred. Asphalt, pavements and the lower walls read it, so a pink sign makes a pink
   street, and the road mirrors the lights ahead of the camera the way slightly damp asphalt does. No real lights involved.
   Waking: the mainland dozes with its lights turned down. Where you drive they come up, spreading outward from the car, and
   stay up (kept in the browser). Speed, nitro and drifting reach further. There is no clock on it and nothing to lose. */
const GLOW = { N: 512, HALF: 1000, W: 128, Z1: 700 };
const glowU = { glowMap: { value: null }, wakeMap: { value: null }, glowK: { value: 0 }, glowShine: { value: 0.3 }, pulse: { value: new THREE.Vector4(0, 0, 0, 60) }, wakeR: { value: new THREE.Vector3(0.42, 1, 0) } }; // wakeR: a dozing street, an awake one, the shine of the chase's trail
const GLOW_FN = ['uniform sampler2D glowMap; uniform sampler2D wakeMap; uniform float glowK; uniform float glowShine; uniform vec4 pulse; uniform vec3 wakeR; varying vec3 vGw; float litHere; float hotHere;',
  'vec3 glowAt( vec2 p ) { vec3 g = texture2D( glowMap, p / 2000.0 + 0.5 ).rgb; return g * g * 4.0; }',
  // how awake the place is, plus the wave of light around the player's car
  'float wakeAt( vec2 p ) { float far = step( 700.0, p.y ); vec2 t = texture2D( wakeMap, p / 2000.0 + 0.5 ).rg * ( 1.0 - far ); litHere = t.r; hotHere = t.g; vec2 d = p - pulse.xy; return mix( mix( wakeR.x, wakeR.y, litHere ), 1.0, far ) + pulse.z * max( litHere, far ) * exp( - dot( d, d ) / ( pulse.w * pulse.w ) ); }'].join('\n');
const glowVert = (sh) => { Object.assign(sh.uniforms, glowU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGw = position;'); };
function glowRoad(sh) {
  glowVert(sh);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLOW_FN).replace('#include <emissivemap_fragment>', [
    '{ float wk = wakeAt( vGw.xz ); vec2 v = vGw.xz - cameraPosition.xz; float vd = length( v ); v /= max( vd, 0.01 );',
    '  float graze = pow( 1.0 - clamp( ( cameraPosition.y - vGw.y ) / max( length( vGw - cameraPosition ), 0.01 ), 0.0, 1.0 ), 3.0 );',
    '  vec3 ahead = glowAt( vGw.xz + v * 7.0 ) + glowAt( vGw.xz + v * 15.0 ) * 0.8 + glowAt( vGw.xz + v * 27.0 ) * 0.6;',
    '  totalEmissiveRadiance += ( glowAt( vGw.xz ) * diffuseColor.rgb * 3.2 + ahead * graze * glowShine * ( 0.35 + diffuseColor.r * 2.0 ) ) * glowK * wk;',
    '  totalEmissiveRadiance += mix( vec3( 1.0, 0.52, 0.22 ), vec3( 0.26, 0.66, 1.15 ), hotHere ) * ( 0.05 + diffuseColor.r ) * litHere * litHere * wakeR.z; }'].join('\n'));
}
const glowWall = ['{ float wk = wakeAt( vGw.xz ); totalEmissiveRadiance *= mix( 1.0, wk, glowK ) * mix( vec3( 1.0 ), vec3( 0.55, 0.88, 1.3 ), hotHere );',
  '  totalEmissiveRadiance += glowAt( vGw.xz ) * diffuseColor.rgb * 1.5 * exp( - max( vGw.y, 0.0 ) / 7.0 ) * glowK * wk * ( 1.0 - step( 0.99, vWin.a ) ); }'].join('\n');
// geos: the finished chunk geometries with their win attribute (colour, and how much of the surface shines)
function buildGlow(geos, pools) {
  const { N, HALF } = GLOW, cell = 2 * HALF / N, n3 = N * N * 3; let g = new Float32Array(n3), t = new Float32Array(n3);
  const add = (x, z, r, gg, b, e) => { const i = Math.floor((x + HALF) / cell), j = Math.floor((z + HALF) / cell); if (i < 3 || j < 3 || i > N - 4 || j > N - 4) return; const k = (j * N + i) * 3; g[k] += r * e; g[k + 1] += gg * e; g[k + 2] += b * e; };
  for (const geo of geos) {
    const p = geo.attributes.position.array, w = geo.attributes.win.array, id = geo.index.array;
    for (let q = 0; q < id.length; q += 3) {
      const a = id[q], wa = w[a * 4 + 3]; if (wa < 244) continue;
      const A = a * 3, B = id[q + 1] * 3, C = id[q + 2] * 3, y = (p[A + 1] + p[B + 1] + p[C + 1]) / 3; if (y > 22) continue;
      const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
      const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, k = a * 4;
      add((p[A] + p[B] + p[C]) / 3, (p[A + 2] + p[B + 2] + p[C + 2]) / 3, w[k] / 255, w[k + 1] / 255, w[k + 2] / 255, Math.min(area, 14) * (wa > 251 ? 1.5 : 0.4) / (1 + y * y / 60));
    }
  }
  for (const [x, z, , y0] of pools) if (!(y0 > 2)) add(x, z, 1, 0.62, 0.32, 2.2);
  // three box blurs each way make a soft round spot about 14 m across
  for (let pass = 0; pass < 6; pass++) {
    const s = pass % 2 ? N * 3 : 3, o = pass % 2 ? 3 : N * 3;
    for (let l = 0; l < N; l++) for (let c = 0; c < 3; c++) { const b = l * o + c; for (let i = 2; i < N - 2; i++) { const k = b + i * s; t[k] = pass < 4 ? (g[k - s] + g[k] + g[k + s]) / 3 : (g[k - 2 * s] + g[k - s] + g[k] + g[k + s] + g[k + 2 * s]) / 5; } }
    [g, t] = [t, g];
  }
  const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const r = g[i * 3], a = g[i * 3 + 1], b = g[i * 3 + 2], m = Math.max(r, a, b); if (m <= 1e-4) continue;
    const lv = 1 - Math.exp(-m * 0.42), lo = Math.min(r, a, b) * 0.45; // squeezed to 0..1, a little more colourful than the sum of all lamps
    for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.sqrt((g[i * 3 + c] - lo) / (m - lo) * lv) * 127;
  }
  const tex = new THREE.DataTexture(d, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; glowU.glowMap.value = tex;
  wakeInit();
}

/* ---- waking ---- */
const wake = { a: null, on: null, zone: null, zones: [], tex: null, t: 0, dirty: 0, k: 0 };
const WAKE_KEY = 'wake', wakeCell = (v) => Math.floor((v + GLOW.HALF) / (2 * GLOW.HALF / GLOW.W));
// the parts of town that are counted: a name for every place on a street, or null
function wakeZone(x, z) {
  const q = quarterAt(x, z); if (q) return q.name;
  if (z > 660 || Math.abs(x) > 810 || z < -810) return null;
  return x > 400 ? 'HARBOR' : Math.abs(x) <= 400 && z > -400 && z < 300 ? 'DOWNTOWN' : z >= 300 ? 'SUNSET SHORE' : z < -400 ? 'NORTH HILLS' : 'WESTSIDE';
}
function wakeInit() {
  const n = GLOW.W, W = wake; W.a = new Uint8Array(n * n); W.on = new Uint8Array(n * n); W.zone = new Int8Array(n * n).fill(-1); W.zones = [];
  const tex = new THREE.DataTexture(W.a, n, n, THREE.RedFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; W.tex = glowU.wakeMap.value = tex;
}
// once the streets exist: which cells hold a street, and what was already lit on earlier evenings
function wakeStreets(roads) {
  const W = wake, n = GLOW.W;
  for (const r of roads) if (!r.sky && !r.isBridge && !r.isle && r.type !== 'highway') for (let s = 0; s < r.len; s += 6) {
    const p = rPoint(r, s), k = wakeCell(p.z) * n + wakeCell(p.x), nm = wakeZone(p.x, p.z); if (!nm || W.zone[k] >= 0) continue;
    let z = W.zones.findIndex((q) => q.name === nm); if (z < 0) z = W.zones.push({ name: nm, all: 0, lit: 0 }) - 1; W.zone[k] = z; W.zones[z].all++;
  }
  try { const s = atob(store.get(WAKE_KEY, '') || ''); for (let i = 0; i < n * n; i++) if (s.charCodeAt(i >> 3) >> (i & 7) & 1) { W.on[i] = 1; W.a[i] = 255; if (W.zone[i] >= 0) W.zones[W.zone[i]].lit++; } } catch (e) { /* nothing saved */ }
  W.tex.needsUpdate = true;
}
function wakeSave() { const W = wake, n = GLOW.W * GLOW.W; let s = ''; for (let i = 0; i < n; i += 8) { let b = 0; for (let k = 0; k < 8; k++) if (W.on[i + k]) b |= 1 << k; s += String.fromCharCode(b); } store.set(WAKE_KEY, btoa(s)); }
const wakeShare = (z) => Math.floor(z.lit / z.all * 100);
function wakeFrame(dt) {
  const W = wake, R = roam, n = GLOW.W, cell = 2 * GLOW.HALF / n, v = Math.hypot(R.vx, R.vz); if (!W.a) return;
  // the wave of light that travels with the car
  const p = glowU.pulse.value, want = (0.25 * clamp(v / 30, 0, 1) + (R.nosOn ? 0.45 : 0) + (R.drift ? 0.4 : 0)) * (R.y > 8 ? 0.4 : 1); W.k += (want - W.k) * Math.min(1, dt * 3);
  p.set(R.x + R.vx * 0.5, R.z + R.vz * 0.5, W.k, 46 + v * 0.7);
  if (chase.on || chase.k > 0) return; // nothing is woken for good during a chase
  if ((W.t -= dt) > 0) return; const st = 0.1 - W.t; W.t = 0.1;
  const reach = 40 + (R.nosOn || R.drift ? 26 : 0) + v * 0.25; let moved = false;
  if (v > 2 && R.y < 20 && R.z < GLOW.Z1) {
    const ci = wakeCell(R.x), cj = wakeCell(R.z), m = Math.ceil(reach / cell);
    for (let j = Math.max(1, cj - m); j <= Math.min(n - 2, cj + m); j++) for (let i = Math.max(1, ci - m); i <= Math.min(n - 2, ci + m); i++) {
      const k = j * n + i; if (W.on[k] || Math.hypot((i + 0.5) * cell - GLOW.HALF - R.x, (j + 0.5) * cell - GLOW.HALF - R.z) > reach) continue;
      W.on[k] = 1; W.dirty = 1; const z = W.zones[W.zone[k]]; if (z) { z.lit++; if (z.lit === z.all) wakeDone(z); }
    }
  }
  for (let j = Math.max(0, wakeCell(R.z) - 9), J = Math.min(n - 1, wakeCell(R.z) + 9); j <= J; j++) for (let i = Math.max(0, wakeCell(R.x) - 9), I = Math.min(n - 1, wakeCell(R.x) + 9); i <= I; i++) { const k = j * n + i; if (W.on[k] && W.a[k] < 255) { W.a[k] = Math.min(255, W.a[k] + st * 330); moved = true; } }
  if (moved) W.tex.needsUpdate = true;
  if (W.dirty && (W.dirty += st) > 5) { W.dirty = 0; wakeSave(); }
  const nm = wakeZone(R.x, R.z), z = nm && W.zones.find((q) => q.name === nm), txt = !z || R.y > 8 || ev.active ? '' : z.lit >= z.all ? 'ALL LIGHTS ON' : 'LIGHTS ' + wakeShare(z) + '%';
  if ($('roLights').textContent !== txt) $('roLights').textContent = txt;
}
// a whole part of town is lit: three soft bells and a wide wave
function wakeDone(z) {
  showPop(z.name + ' IS AWAKE', 'info'); wake.k = 1.6; wakeSave(); if (!audio) return;
  try { const { ctx, fx } = audio, t = ctx.currentTime; [392, 523.25, 659.25, 783.99].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), at = t + i * 0.16; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05, at + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.8); o.connect(g); g.connect(fx); o.start(at); o.stop(at + 1.9); }); } catch (e) { /* audio is optional */ }
}
