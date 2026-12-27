/* ================= camera views ================= */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let tween = null;
function flyTo(az, el) {
  const d = camera.position.distanceTo(controls.target);
  const from = camera.position.clone().sub(controls.target);
  const a = az * Math.PI / 180, e = el * Math.PI / 180;
  const to = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d);
  if (reduce) { camera.position.copy(controls.target).add(to); return; }
  tween = { from: new THREE.Spherical().setFromVector3(from), to: new THREE.Spherical().setFromVector3(to), t0: performance.now() };
  let dt = tween.to.theta - tween.from.theta; if (dt > Math.PI) tween.to.theta -= Math.PI * 2; if (dt < -Math.PI) tween.to.theta += Math.PI * 2;
}
const VIEWS = [['Front 3/4', 42, 9], ['Side', 0, 6], ['Rear 3/4', -140, 12], ['Front', 90, 6], ['Top', 42, 52]];
const viewsEl = document.getElementById('views');
for (const [label, az, el] of VIEWS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip-btn'; b.textContent = label; b.onclick = () => { setSpin(false); flyTo(az, el); }; viewsEl.append(b); }
const spinBtn = document.createElement('button'); spinBtn.type = 'button'; spinBtn.className = 'chip-btn'; spinBtn.textContent = 'Auto-spin';
spinBtn.setAttribute('aria-pressed', 'false');
function setSpin(on) { controls.autoRotate = on; spinBtn.setAttribute('aria-pressed', String(on)); }
spinBtn.onclick = () => setSpin(!controls.autoRotate);
viewsEl.append(spinBtn);
const qBtn = document.createElement('button'); qBtn.type = 'button'; qBtn.className = 'chip-btn';
const LOD = { k: 1, ms: 16, sv: 0, t: 0, lock: false, far0: 620, far: 620, R: [0, 0], chunks: 0, on: [0, 0], PIX: 5, prs: 1, prT: 0, wait: 0, back: 4, up: false };
function applyQuality() {
  const L = qLevel, dpr = window.devicePixelRatio || 1;
  view.base = Math.min(dpr, L === 'high' ? 1.5 : L === 'medium' ? 1 : 0.8); view.msaa = L === 'high' ? 4 : L === 'medium' ? 2 : 0;
  if (!(LOD.k < 1)) view.k = LOD.prs = 1; // otherwise the picture stays the size the frame budget settled on
  bloom.enabled = L !== 'low'; mirror.visible = L !== 'low';
  if (L !== 'low') { const sz = L === 'high' ? 1024 : 512; mirror.getRenderTarget().setSize(sz, sz); }
  for (const e of Object.values(ENVS)) e.sun.castShadow = L !== 'low';
  floor.material.transparent = L !== 'low'; floor.material.needsUpdate = true;
  renderer.shadowMap.needsUpdate = true; resize();
  qBtn.textContent = 'Quality: ' + (qPref === 'eco' ? 'Eco · 30 fps' : (qPref === 'auto' ? 'Auto · ' : '') + L.charAt(0).toUpperCase() + L.slice(1));
}
function setQuality(pref) {
  LOD.k = 1; qPref = pref; qLevel = pref === 'auto' ? 'high' : pref === 'eco' ? 'low' : pref;
  try { localStorage.setItem('raven-rs-quality', pref); } catch (e) { /* storage unavailable */ }
  applyQuality();
}
qBtn.onclick = () => { const order = ['auto', 'high', 'medium', 'low', 'eco']; setQuality(order[(order.indexOf(qPref) + 1) % order.length]); };
viewsEl.append(qBtn);
// Auto quality: step down when continuous rendering runs under ~40 fps
let fpsAcc = 0, fpsN = 0, lastDrop = 0;
// what this machine settled on in the city last time, so the next visit starts smooth instead of finding out again
const AUTO_KEY = 'raven-rs-auto';
function autoSave() { if (qPref !== 'auto' || LOD.lock) return; try { localStorage.setItem(AUTO_KEY, JSON.stringify({ k: +LOD.k.toFixed(2), q: qLevel })); } catch (e) { /* storage unavailable */ } }
function autoLoad() {
  if (qPref === 'auto' && !LOD.sv) {
    LOD.sv = 1; LOD.k = 0.8; // a first visit starts in the middle and grows within seconds if the machine can do more
    try { const s = JSON.parse(localStorage.getItem(AUTO_KEY)); if (s && s.k >= 0.45 && s.k <= 1.25) { LOD.k = Math.min(1.25, s.k + 0.02); if (s.q === 'medium' && qLevel === 'high') { qLevel = 'medium'; applyQuality(); } } } catch (e) { /* nothing usable was kept */ }
  }
  LOD.prs = view.k = lodSize(); LOD.prT = performance.now(); LOD.ms = 17; sizeScene();
}
// the share of the full picture size that goes with the frame budget, in steps of a tenth
function lodSize() { return Math.round(clamp(LOD.k, 0.6, 1) * 10) / 10; }
function trackFps(dt) {
  if (qPref !== 'auto' || qLevel === 'low' || dt > 0.25) return;
  if (roam.active && LOD.k > 0.56) { fpsAcc = fpsN = 0; return; } // the city first gives up picture size and distance (lodUpdate); bloom goes last
  fpsAcc += dt; fpsN++;
  if (fpsN < 90) return;
  const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
  if (fps < (roam.active ? 30 : 40) && performance.now() - lastDrop > 4000) { lastDrop = performance.now(); qLevel = qLevel === 'high' ? 'medium' : 'low'; applyQuality(); say('Graphics lowered to keep it smooth.'); }
}
controls.addEventListener('start', () => { tween = null; });
controls.addEventListener('change', invalidate);
