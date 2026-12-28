/* ---- city jobs: the pieces the ambulance and the taxi share ----
   A job is a shift you start at its marker. While on shift, work comes in (a call, a fare), the GPS leads you to a
   pin, you stop to pick someone up, then drive them somewhere. Only one shift runs at a time. */
const JOB_STOP_R = 14; // metres from the pin that count as "here"
// where a prop on the roof of the current car goes: centre x and roof height, measured with the car at the origin.
// The roof is found by a ray straight down through the middle of the car: the bounding box top is often a wing.
const jobRay = new THREE.Raycaster();
function jobRoof() {
  const pos = carRig.position.clone(), rot = carRig.rotation.clone(), body = rigBody(carRig);
  body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); // the prop rides on the body; the next frame poses it again
  carRig.position.set(0, 0, 0); carRig.rotation.set(0, 0, 0); carRig.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(carRig), x = (bb.min.x + bb.max.x) / 2 - 0.1;
  jobRay.set(new THREE.Vector3(x, bb.max.y + 1, 0.03), new THREE.Vector3(0, -1, 0)); // just beside the middle: a ray right on the seam of the two body halves slips through
  const hit = jobRay.intersectObject(carRig, true).find((h) => h.object.visible && h.point.y > 0.5);
  carRig.position.copy(pos); carRig.rotation.copy(rot); carRig.updateMatrixWorld(true);
  return { x, y: (hit ? hit.point.y : bb.max.y) + 0.04 };
}
// take a roof prop off the car (its geometry goes; the job keeps and disposes its own materials)
function jobDropProp(g) { if (!g) return; g.removeFromParent(); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
// a glowing column, like the event markers, that shows where to go
function jobPin(color) {
  const geo = new THREE.CylinderGeometry(2.6, 2.6, 30, 24, 1, true); geo.translate(0, 15, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: columnTex(), color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.visible = false; return m;
}
// a crossing on a plain city street between minD and maxD metres from (x, z): no highways, ramps, bridges or skyway
function jobPickNode(x, z, minD, maxD) {
  const ok = world.nodes.filter((n) => { const d = Math.hypot(n.x - x, n.z - z); return d > minD && d < maxD && n.z < 620 && ![...n.roads].some((r) => r.type === 'highway' || (r.hAt && !r.hump) || r.isBridge || r.sky); });
  return ok[Math.floor(Math.random() * ok.length)] || null;
}
// the HUD line at the top: shared with events, which take it over while they run
const jobHudOwner = { on: false };
function jobHud(txt) {
  if (ev.active) return;
  const box = $('roEvent'); if (box.textContent !== txt) box.textContent = txt;
  box.hidden = false; jobHudOwner.on = true;
}
function jobHudOff() { if (jobHudOwner.on && !ev.active) $('roEvent').hidden = true; jobHudOwner.on = false; }
// a job is "busy" while someone is waiting or riding; then nothing else can start
const jobBusy = () => !!(amb.call || taxi.fare);
const jobShiftOn = () => amb.on || taxi.on;
// new work only comes in while no event or result screen is up
const jobCanDispatch = () => !ev.active && ev.phase !== 'done';
// stopped (almost) at a point
const jobStoppedAt = (x, z, r = JOB_STOP_R) => Math.hypot(x - roam.x, z - roam.z) < r && Math.hypot(roam.vx, roam.vz) < 3;
const jobDist = (x, z) => Math.round(Math.hypot(x - roam.x, z - roam.z)) + ' m';
// E at a job marker: start or end that shift
function jobToggle(type) {
  if (jobBusy()) { showPop('Finish the current job first', 'info'); return; }
  if (type === 'hospital') { if (taxi.on) taxiShift(false); ambShift(!amb.on); }
  else if (type === 'taxi') { if (amb.on) ambShift(false); taxiShift(!taxi.on); }
}
function jobsOff() { if (amb.on) ambShift(false, true); if (taxi.on) taxiShift(false, true); }
function jobsFrame(dt) { ambFrame(dt); taxiFrame(dt); }
function jobsBump(sev) { ambBump(sev); taxiBump(sev); }
