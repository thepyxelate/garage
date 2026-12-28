/* ---- the light the car leaves hanging in the air ----
   Two streaks from the tail lights and a glow on the road between them, as in a long-exposure photo, in the colour of the car's
   neon (tail-light red without one); nitro makes them wide and ice blue. They fade within CHASE.life seconds.
   One mesh of SEGS pieces used in turn; only the piece at the car is rewritten, the fading happens in the shader. */
const TRAIL = { SEGS: 520, STEP: 3.6, STRIPS: [[-0.62, 0.72, 0.075, 0], [0.62, 0.72, 0.075, 0], [0, 0.07, 1.25, 1]] }; // strips: sideways, height, half width, 1 = lies on the road
const trail = { mesh: null, i: 0, last: null, live: false };
const trailNew = () => ({ mesh: null, i: 0, last: null, live: false }); // the friend's in a chase for two
function trailMesh() {
  const V = TRAIL.SEGS * TRAIL.STRIPS.length * 4, g = new THREE.BufferGeometry(), idx = [];
  for (const [n, s] of [['position', 3], ['dir', 3], ['dat', 4], ['hot', 1]]) { const a = new THREE.BufferAttribute(new Float32Array(V * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
  for (let v = 0; v < V; v += 4) idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { now: { value: 0 }, life: { value: CHASE.life }, col: { value: new THREE.Color() }, gain: { value: 1 }, eaten: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    // dat: side (-1, 1), half width (negative: lies on the road), time of birth, power. Far away the streaks keep a least width, so they do not break up.
    vertexShader: `uniform float now; uniform float life; uniform float eaten; attribute vec3 dir; attribute vec4 dat; attribute float hot; varying float vS; varying float vA; varying float vH; varying float vR;
      void main() { vec3 view = cameraPosition - position; float d = length( view ), road = step( dat.y, 0.0 ), w = abs( dat.y ) * ( 0.7 + 0.5 * dat.w + 0.9 * hot );
        w = mix( max( w, d * 0.0022 ), w, road ); vec3 s = normalize( mix( cross( dir, view / max( d, 0.01 ) ), cross( dir, vec3( 0.0, 1.0, 0.0 ) ), road ) + 1e-5 );
        float left = clamp( 1.0 - ( now - dat.z ) / life, 0.0, 1.0 ); vA = dat.w * left * ( 0.45 + 0.55 * left ) * ( 1.0 - smoothstep( 300.0, 700.0, d ) ) * smoothstep( 1.0, 4.0, d ) * smoothstep( eaten, eaten + 0.35, dat.z ); // Sukut has put out everything older than that
        vS = dat.x; vH = hot; vR = road; gl_Position = projectionMatrix * viewMatrix * vec4( position + s * w * dat.x, 1.0 ); }`,
    fragmentShader: `uniform vec3 col; uniform float gain; varying float vS; varying float vA; varying float vH; varying float vR;
      void main() { float e = 1.0 - abs( vS ), core = smoothstep( 0.35, 0.9, e ) * ( 1.0 - vR ); vec3 c = mix( col, vec3( 0.22, 0.62, 1.2 ), vH );
        gl_FragColor = vec4( ( c * mix( 2.6 * smoothstep( 0.0, 0.6, e ), 0.62 * e * e, vR ) + vec3( 1.0, 0.92, 0.85 ) * core * 0.9 ) * vA * gain, 1.0 ); }`
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}
const trailColor = (c = cfg) => (/^#/.test(c.neon || '') ? c.neon : '#ff4a26');
function trailStart(T = trail, color = trailColor()) {
  if (!T.mesh) T.mesh = trailMesh(); if (!T.mesh.parent) world.group.add(T.mesh);
  if (T === trail) chase.clock += CHASE.life; // whatever is left of the run before is dead now
  T.mesh.material.uniforms.col.value.set(color); T.mesh.visible = true; T.last = null;
}
function trailHide(T = trail) { if (T.mesh) T.mesh.visible = false; T.last = null; }
function trailWrite(a, b, T) { // one piece from point a to point b
  const A = T.mesh.geometry.attributes, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1, n = TRAIL.STRIPS.length * 4; let v = T.i * n;
  for (const [side, up, w, road] of TRAIL.STRIPS) for (const p of [a, b]) for (const s of [-1, 1]) {
    A.position.setXYZ(v, p.x - Math.sin(p.h) * side, p.y + up, p.z + Math.cos(p.h) * side); A.dir.setXYZ(v, dx / l, dy / l, dz / l); A.dat.setXYZW(v, s, road ? -w : w, p.t, p.k); A.hot.setX(v, p.n); v++;
  }
  for (const k in A) { const q = A[k], s = q.itemSize; if (k === 'position' || k === 'dir' || k === 'dat' || k === 'hot') { q.addUpdateRange(T.i * n * s, n * s); q.needsUpdate = true; } }
}
function trailFrame(power, T = trail, R = roam, burn = chase.burn, eaten = suk.eaten) { // R: whose car, null: nobody is leaving light
  if (!T.mesh || !T.mesh.visible) return; const U = T.mesh.material.uniforms; U.now.value = chase.clock; U.eaten.value = eaten; U.gain.value = smooth01(chase.k); if (!chase.on || !R) { T.last = null; return; }
  const back = 1.95, p = { x: R.x - Math.cos(R.h) * back, y: R.y + ROAD_Y, z: R.z - Math.sin(R.h) * back, h: R.h, t: chase.clock, k: power, n: burn ? 1 : 0 }, a = T.last;
  if (!a || Math.hypot(p.x - a.x, p.z - a.z) > 14) { T.last = p; return; } // the start, or a jump back to the road
  const d = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z); if (d < 0.05) return;
  p.n = a.n + (p.n - a.n) * Math.min(1, d / 3); trailWrite(a, p, T); if (d >= TRAIL.STEP) { T.i = (T.i + 1) % TRAIL.SEGS; T.last = p; }
}
