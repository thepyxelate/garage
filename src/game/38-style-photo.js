/* ---- drift chains ----
   Slide to build a chain; the multiplier grows the longer it lasts, a crash loses it. No running total to grind:
   the HUD shows your best single chain (kept between sessions), and the drift event scores chains on Lantern Hill. */
const style = { best: +store.get('drift-best', '0') || 0, chain: 0, chainT: 0, calm: 0, mult: 1 };
function showPop(text, cls = '') {
  const p = el('p', 'pop ' + cls, text); $('roPops').append(p);
  setTimeout(() => p.remove(), 1600);
  while ($('roPops').children.length > 4) $('roPops').firstChild.remove();
}
const onDriftRoad = () => roam.deck === ev.active.road && !inLookout(roam.x, roam.z) && projectRoad(roam.deck, roam.x, roam.z).s > ev.active.at - 60; // from the crest down
const bestDriftTxt = () => (style.best ? 'BEST DRIFT ' + style.best.toLocaleString() : '');
function scoreDrift(pts, mult) {
  if (ev.active && ev.active.type === 'drift' && ev.phase === 'run' && onDriftRoad()) ev.score += pts;
  const best = pts > style.best && !(amb.call || taxi.fare); // jobs are about driving smooth, not records
  if (best) { style.best = pts; store.set('drift-best', String(pts)); }
  showPop('+' + pts.toLocaleString() + ' DRIFT ×' + mult + (best ? ' · NEW BEST' : ''), best ? 'info' : '');
  $('roStyle').textContent = bestDriftTxt();
}
function bankDrift() {
  const pts = Math.round(style.chain * style.mult);
  if (pts > 60) scoreDrift(pts, style.mult);
  style.chain = 0; style.chainT = 0; style.mult = 1; style.calm = 0;
}
function crashChain(sev = 5) {
  jobsBump(sev);
  if (style.chain > 60) showPop('CRASHED · DRIFT LOST', 'bad');
  style.chain = 0; style.chainT = 0; style.mult = 1; style.calm = 0;
}
function styleUpdate(dt) {
  const R = roam, slide = R.drift && R.slipA > 0.13 ? Math.abs(R.vl) : 0, sp = Math.abs(R.vf);
  if (slide > 2.6 && sp > 7 && R.vf > 0) { style.chain += slide * sp * dt; style.chainT += dt; style.calm = 0; style.mult = Math.min(5, 1 + Math.floor(style.chainT / 1.5)); }
  else if (style.chain > 0) { style.calm += dt; if (style.calm > 0.6) bankDrift(); }
  const ch = $('roChain'), t = style.chain > 60 ? 'DRIFT ' + Math.round(style.chain).toLocaleString() + '  ×' + style.mult : '';
  if (ch.textContent !== t) ch.textContent = t;
  // no points for brushing past traffic at speed: the city rewards nothing reckless (speed belongs on the strip and in events)
}

/* ---- photo mode ---- */
const photoSaved = {};
function setPhoto(on) {
  roam.photo = on; $('stage').classList.toggle('photo', on);
  releaseKeys();
  if (on) {
    Object.assign(photoSaved, { min: controls.minDistance, max: controls.maxDistance, minP: controls.minPolarAngle, maxP: controls.maxPolarAngle });
    Object.assign(controls, { minDistance: 3, maxDistance: 40, minPolarAngle: 0.1, maxPolarAngle: 1.62 });
    controls.target.set(roam.x, roam.y + 0.7, roam.z); controls.enabled = true; controls.update();
    $('phSave').hidden = !dlNs; getDownloads().then((ns) => { $('phSave').hidden = !ns; });
  } else {
    Object.assign(controls, { minDistance: photoSaved.min, maxDistance: photoSaved.max, minPolarAngle: photoSaved.minP, maxPolarAngle: photoSaved.maxP });
    controls.enabled = false;
  }
}
// photos go out through the viewer's download prompt; no prompt available, no Save button
let dlNs = null, dlTried = false;
async function getDownloads() {
  if (dlTried) return dlNs; dlTried = true;
  try { dlNs = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { dlNs = null; }
  return dlNs;
}
function savePhoto() {
  if (!dlNs) return;
  composer.render();
  renderer.domElement.toBlob(async (blob) => {
    if (!blob) return;
    try { await dlNs.save({ filename: 'raven-rs-photo.png', data: blob }); showPop('PHOTO SAVED', 'info'); }
    catch (e) { if (e && e.code === 'declined') return; if (e && e.code === 'rate_limited') { showPop('ONE MOMENT…', 'info'); return; } $('phSave').hidden = true; }
  }, 'image/png');
}
$('phSave').onclick = savePhoto;
$('phExit').onclick = () => setPhoto(false);
$('roRain').onclick = () => { if (roam.active) setRoamRain(!roam.rain); };
