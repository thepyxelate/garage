/* ================= post-processing ================= */
// Only the scene itself is drawn with multisampling, into a buffer of its own that is resolved once and copied on. When the
// composer's own buffers were multisampled, bloom and the speed streaks each resolved the whole screen again: on a small
// built-in GPU that cost more than drawing the city.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
const scenePass = new RenderPass(scene, camera);
scenePass.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
scenePass.copy = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = texture2D( tDiffuse, vUv ); }'
});
scenePass.setSize = function (w, h) { this.rt.setSize(w, h); };
scenePass.setSamples = function (n) { if (this.rt.samples !== n) { this.rt.samples = n; this.rt.dispose(); } };
{ const draw = scenePass.render; scenePass.render = function (r, write, read, dt, mask) { draw.call(this, r, write, this.rt, dt, mask); this.copy.render(r, read, this.rt, dt, false); }; }
composer.addPass(scenePass);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.18, 0.3, 1.45);
composer.addPass(bloom);
// sense of speed: the picture streaks outward from the vanishing point (sharp in the middle, blurred at the edges),
// the corners darken and the colours split slightly; all of it scales with speed and nitro
const speedFx = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, amt: { value: 0 }, vig: { value: 0 }, ctr: { value: new THREE.Vector2(0.5, 0.52) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: [
    'uniform sampler2D tDiffuse; uniform float amt; uniform float vig; uniform vec2 ctr; varying vec2 vUv;',
    'void main() {',
    '  vec2 d = vUv - ctr; float r = length( d ), w = amt * smoothstep( 0.1, 0.7, r );',
    '  float j = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );',
    '  vec3 c = vec3( 0.0 );',
    '  for ( int i = 0; i < 10; i++ ) { float t = ( float( i ) + j ) / 10.0; c += texture2D( tDiffuse, vUv - d * w * t ).rgb; }',
    '  c /= 10.0;',
    '  c.r = mix( c.r, texture2D( tDiffuse, vUv - d * w * 1.25 ).r, 0.35 ); c.b = mix( c.b, texture2D( tDiffuse, vUv + d * w * 0.25 ).b, 0.35 );',
    '  c *= 1.0 - vig * smoothstep( 0.3, 0.95, r );',
    '  gl_FragColor = vec4( c, 1.0 );',
    '}'].join('\n')
});
speedFx.enabled = false; composer.addPass(speedFx);
// The last pass also smooths edges (after FXAA) whenever the scene is drawn without multisampling, and sharpens flat areas a
// little to make up for the smaller picture. On a small GPU that costs a fraction of multisampling.
const outPass = new OutputPass();
outPass.uniforms.px = { value: new THREE.Vector2(1, 1) }; outPass.uniforms.fine = { value: 0 };
{
  const m = outPass.material, a = 'gl_FragColor = texture2D( tDiffuse, vUv );';
  if (!m.fragmentShader.includes(a)) console.warn('three.js changed: no edge smoothing');
  m.fragmentShader = m.fragmentShader.replace('varying vec2 vUv;', ['varying vec2 vUv; uniform vec2 px; uniform float fine;',
    'float top3( vec3 c ) { return max( c.r, max( c.g, c.b ) ); }',
    'vec3 at( vec2 p ) { vec3 c = max( texture2D( tDiffuse, p ).rgb, 0.0 ); return c / ( 1.0 + top3( c ) ); }', // squeezed, so one bright lamp does not outweigh its neighbours
    'float lum( vec3 c ) { return sqrt( dot( c, vec3( 0.299, 0.587, 0.114 ) ) ); }',
    'vec3 smoothAt( vec2 p ) {',
    '  vec3 c = at( p ), nw = at( p - px ), se = at( p + px ), ne = at( p + vec2( px.x, - px.y ) ), sw = at( p + vec2( - px.x, px.y ) );',
    '  float lc = lum( c ), a = lum( nw ), b = lum( ne ), d = lum( sw ), e = lum( se ), lo = min( lc, min( min( a, b ), min( d, e ) ) ), hi = max( lc, max( max( a, b ), max( d, e ) ) );',
    '  if ( hi - lo < max( 0.035, hi * 0.12 ) ) { c = clamp( c + ( c * 4.0 - nw - ne - sw - se ) * 0.12, 0.0, 0.995 ); return c / ( 1.0 - top3( c ) ); }',
    '  vec2 g = vec2( ( d + e ) - ( a + b ), ( a + d ) - ( b + e ) );',
    '  g = clamp( g / ( min( abs( g.x ), abs( g.y ) ) + max( ( a + b + d + e ) * 0.03, 0.008 ) ), - 6.0, 6.0 ) * px;',
    '  vec3 A = 0.5 * ( at( p - g / 6.0 ) + at( p + g / 6.0 ) ), B = A * 0.5 + 0.25 * ( at( p - g * 0.5 ) + at( p + g * 0.5 ) );',
    '  float lb = lum( B ); c = min( lb < lo || lb > hi ? A : B, 0.995 ); return c / ( 1.0 - top3( c ) );',
    '}'].join('\n')).replace(a, 'gl_FragColor = fine > 0.5 ? vec4( smoothAt( vUv ), 1.0 ) : texture2D( tDiffuse, vUv );');
}
composer.addPass(outPass);

// How large the picture is drawn: base is the quality setting's share of screen pixels, k the frame budget's (lodUpdate).
// Multisampling is given up first, as soon as the picture has to shrink.
const view = { base: renderer.getPixelRatio(), k: 1, msaa: 4 };
function sizeScene() {
  const cv = renderer.domElement, w = cv.clientWidth || 1, h = cv.clientHeight || 1, pr = view.base * view.k, n = view.k >= 1 ? view.msaa : view.k >= 0.9 ? Math.min(2, view.msaa) : 0;
  scenePass.setSamples(n); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer._pixelRatio = pr; composer.setSize(w, h);
  outPass.uniforms.fine.value = n ? 0 : 1; outPass.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr));
}
function resize() {
  const r = stage.getBoundingClientRect();
  const w = Math.max(1, Math.floor(r.width)), h = Math.max(1, Math.floor(r.height));
  renderer.setSize(w, h, false); sizeScene();
  camera.aspect = w / h;
  camera.fov = w / h < 1.1 ? 42 : 30;
  camera.updateProjectionMatrix();
  invalidate();
}
new ResizeObserver(resize).observe(stage);
resize();
