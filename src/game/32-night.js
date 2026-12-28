/* ---- night over the bay ----
   How dark it is depends only on where you are (the last glow of the sunset is left over the city, full night on the
   island), so it needs no clock, works the same online and turns while you fly over the Moon Gate's gap or cross the
   Harbor Bridge. */
const night = { n: -1, base: null, beam: -1, dim: 0 };
const CITY_NIGHT = 0.86, nightAt = (z) => CITY_NIGHT + (1 - CITY_NIGHT) * smooth01((z - 890) / 190);
function nightBase() { // the dusk values everything is mixed from
  const b = { far: [], lights: [] };
  world.far.traverse((o) => { if (o.material && o.material.color && o.geometry.type !== 'CircleGeometry') b.far.push([o.material, o.material.color.clone()]); }); // the moon keeps its light
  for (const o of world.group.children) if (o.isLight) b.lights.push([o, o.intensity, o.color.clone()]);
  b.beam = world.beamPivot.children[0].material; b.beamC = b.beam.color.clone(); b.cityEnv = world.cityMat.envMapIntensity; b.seaEnv = world.seaMat.envMapIntensity; b.cloud = world.cloudMat.emissiveIntensity;
  b.sky = world.skyParts;
  b.bloom = [bloom.strength, bloom.radius, bloom.threshold]; return b;
}
const NIGHT_FOG = new THREE.Color('#1a2142'), NIGHT_LIGHT = new THREE.Color('#8fa6ff'), DRY_FOG = new THREE.Color('#c79c96'), WET_FOG = new THREE.Color('#8a8490'), STORM_FOG = new THREE.Color('#161d38'), FLASH_FOG = new THREE.Color('#7f92d8');
// n: how much night; the rain (wet), the storm and its lightning (flash) are mixed in from weather and wetFx
function setNight(n) {
  const b = night.base || (night.base = nightBase()), W = world, w = weather.wet, s = weather.storm, fl = wetFx.flash, mix = (a, c, k) => a + (c - a) * k; night.n = n;
  const dim = [mix(1 - 0.83 * n, 0.05, s) + 0.6 * fl, mix(1 - 0.82 * n, 0.06, s) + 0.66 * fl, mix(1 - 0.7 * n, 0.12, s) + 0.9 * fl]; for (const [m, c] of b.far) m.color.setRGB(c.r * dim[0], c.g * dim[1], c.b * dim[2]);
  for (const [l, i, c] of b.lights) { l.intensity = i * (1 - (l.isDirectionalLight ? 0.94 : 0.8) * Math.max(n, s) + 1.1 * fl) * (1 - 0.45 * chase.k); l.color.copy(c).lerp(NIGHT_LIGHT, n * 0.7); }
  W.fog.color.copy(DRY_FOG).lerp(WET_FOG, w).lerp(NIGHT_FOG, n).lerp(STORM_FOG, s).lerp(FLASH_FOG, fl * 0.7); W.bg.copy(W.fog.color);
  W.fog.near = mix(70 - 40 * w + (120 - 90 * w) * n, 12, s); LOD.far0 = mix(620 - 200 * w + (260 - 130 * w) * n, 330, s); W.fog.far = LOD.far0;
  glowU.glowK.value = n * (1 - 0.25 * s); glowU.glowShine.value = 0.34 + 0.9 * w;
  W.roadMat.roughness = 0.78 - 0.58 * w; W.roadMat.metalness = 0.35 * w;
  W.roadMat.envMapIntensity = (0.8 + 0.45 * w) * (1 - 0.8 * n); W.cityMat.envMapIntensity = b.cityEnv * (1 - 0.9 * n); W.seaMat.envMapIntensity = b.seaEnv * (1 - 0.82 * n); W.cloudMat.emissiveIntensity = mix(b.cloud * (1 - 0.8 * n), 0.15, s) + 2 * fl;
  W.hill.slope.material.color.setRGB(mix(1.5 - 0.5 * n, 0.62, s) + 2.6 * fl, mix(1.25 - 0.25 * n, 0.66, s) + 3 * fl, mix(1.35 - 0.35 * n, 0.8, s) + 4 * fl); W.hill.glow.material.opacity = (0.25 + 0.75 * n) * (1 - 0.38 * w * n);
  const [moon, halo, stars] = b.sky; moon.visible = s < 0.6; halo.material.opacity = 1 - s; stars.material.opacity = mix(0.12, 0.85, n) * (1 - s); // clouds close over them
  renderer.toneMappingExposure = 0.95 + 0.25 * n; bloom.strength = b.bloom[0] + 0.2 * n; bloom.radius = b.bloom[1] + 0.2 * n; bloom.threshold = b.bloom[2] - 0.55 * n;
}
function nightFrame(dt) {
  const t = Math.max(nightAt(roam.z), chase.k), n = night.n < 0 ? t : night.n + clamp(t - night.n, -dt * 0.8, dt * 0.8), now = weather.wet + '|' + weather.storm + '|' + wetFx.flash + '|' + chase.k; // after a reset it turns quickly instead of jumping
  if (n !== night.n || now !== weather.was) { weather.was = now; setNight(n); }
  // up on the dark pass and in the storm the headlights are all you have: they reach further there
  const R = roam, k = Math.max(weather.storm, n * smooth01((-215 - R.x) / 40) * smooth01((R.z - 1290) / 60), n * smooth01((-600 - R.x) / 60)); if (k !== night.beam || chase.dim !== night.dim) { night.beam = k; night.dim = chase.dim; for (const l of beams) { l.intensity = (60 + 360 * k) * (1 - 0.8 * chase.dim); l.distance = 55 + 40 * k; l.angle = 0.42 + 0.04 * k; } }
  // the lighthouse's beams fade while the camera is up in them, on the climb past the lamp
  const p = world.beamPivot.position, c = camera.position, b = night.base, d = Math.hypot(c.x - p.x, c.z - p.z);
  b.beam.color.copy(b.beamC).multiplyScalar((1 - 0.8 * n) * (1 - smooth01((c.y - 9) / 8) * (1 - smooth01((d - 150) / 40))));
}
// leaving the city: the garage and the races share the renderer and the bloom pass
function nightOff() { if (night.base) [bloom.strength, bloom.radius, bloom.threshold] = night.base.bloom; night.n = -1; night.beam = -1; }
