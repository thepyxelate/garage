/* ---- taxi job: the opposite of a race ----
   Start a shift at the taxi stand. Fares come in; the GPS leads to the passenger, you stop to let them in, then drive
   them across town. There is no clock to beat: the score is the passenger's comfort. Hard launches, hard braking,
   fast corners, speeding, sliding and crashes all cost comfort, and the passenger tells you so. At the end they rate
   the ride with stars; your average rating stays between sessions. Nothing to buy, nothing to grind. */
const TAXI_FARES = [
  { who: 'Momo', why: 'off to the bazaar to buy wheat for Navro‘z sumalak', bye: 'Rahmat, bolam! May your road always be smooth.', fragile: 1.3 },
  { who: 'A student', why: 'going to the university for an exam', bye: 'I even had time to read my notes. Thank you!' },
  { who: 'A new father', why: 'rushing to the maternity ward to meet his daughter', bye: 'I am a dad! Rahmat, rahmat!' },
  { who: 'Bobo', why: 'going to Friday prayer at the mosque', bye: 'Barakalla. Drive safe, bolam.', fragile: 1.2 },
  { who: 'A night nurse', why: 'starting her shift at the hospital', bye: 'A calm ride before a long night. Thank you.' },
  { who: 'A tourist', why: 'wants to see the city lights', bye: 'What a city! Rahmat!' },
  { who: 'A neighbour', why: 'going to a hashar: the street is fixing an old man’s roof', bye: 'Come and help after your shift if you can!' },
  { who: 'A mother with a baby', why: 'taking the baby to the clinic for a check-up', bye: 'She slept the whole way. Thank you so much.', fragile: 1.5 },
  { who: 'A wedding cook', why: 'carrying a hot kazan of osh to the wedding hall', bye: 'Not one grain of rice spilled. Rahmat!', fragile: 1.4 },
  { who: 'A football coach', why: 'taking the kids’ new kits to the mahalla pitch', bye: 'The kids will be so happy. Thanks, driver!' }
];
const TAXI_SAY = {
  acc: ['Easy on the gas!', 'We are not at the drag strip!', 'My head hit the seat!'],
  brake: ['Gently with the brakes!', 'Whoa! Everything slid forward!'],
  turn: ['Slower in the corners, please!', 'I am sliding around back here!'],
  speed: ['Sekinroq, iltimos! Slow down!', 'This is a city, not a race track.'],
  drift: ['No drifting with a passenger!', 'Why is the car going sideways?!'],
  hit: ['Ouch!', 'Was that a wall?!', 'Are you all right? I am not!'],
  calm: ['Nice and calm. Thank you.', 'You drive like my son. Carefully!', 'So smooth I could fall asleep.', 'Finally, a driver who doesn’t rush.']
};
const TAXI_LIMIT = 75 / 3.6; // m/s: above this in town the passenger gets nervous
const taxi = { on: false, fare: null, nextT: 0, rides: +store.get('taxi-rides', '0') || 0, stars: +store.get('taxi-stars', '0') || 0, sign: null, pin: null, sayT: 0 };
const taxiRating = () => (taxi.rides ? (taxi.stars / taxi.rides).toFixed(1) + ' ★' : 'no rating yet');
const taxiRidesTxt = () => taxi.rides + (taxi.rides === 1 ? ' ride' : ' rides');
const starsOf = (c) => (c >= 90 ? 5 : c >= 75 ? 4 : c >= 55 ? 3 : c >= 30 ? 2 : 1);
function taxiSignTex(lit) {
  const c = mkCanvas(256, 72), g = c.getContext('2d');
  g.fillStyle = lit ? '#ffd23f' : '#5a4a16'; g.fillRect(0, 0, 256, 72);
  g.fillStyle = '#111'; g.font = 'italic 700 52px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', 128, 38);
  return canvasTex(c);
}
// the roof sign: lit while free for hire, dark while a passenger is on board (as real taxis do)
function taxiSignLit(lit) {
  const s = taxi.sign; if (!s || s.lit === lit) return; s.lit = lit;
  for (const m of s.face) { if (m.map) m.map.dispose(); m.map = taxiSignTex(lit); m.needsUpdate = true; }
  s.plain.color.set(lit ? '#ffd23f' : '#5a4a16');
}
function taxiShift(on, quiet) {
  if (on === taxi.on) return;
  taxi.on = on;
  if (on) {
    taxi.nextT = 3 + Math.random() * 5;
    const roof = jobRoof(), plain = new THREE.MeshBasicMaterial({ color: '#ffd23f' }), face = [0, 1].map(() => new THREE.MeshBasicMaterial({ map: taxiSignTex(true) }));
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.56), [face[0], face[1], plain, plain, plain, plain]);
    g.position.set(roof.x, roof.y + 0.04, 0); rigBody(carRig).add(g);
    taxi.sign = { g, face, plain, lit: true };
    if (!taxi.pin) taxi.pin = jobPin('#ffd23f');
    world.group.add(taxi.pin); taxi.pin.visible = false;
    if (!quiet) showPop('TAXI SHIFT STARTED · WAIT FOR A FARE', 'info');
  } else {
    if (taxi.fare) taxiClose();
    if (taxi.sign) { taxi.sign.plain.dispose(); for (const m of taxi.sign.face) { m.map.dispose(); m.dispose(); } jobDropProp(taxi.sign.g); taxi.sign = null; }
    if (taxi.pin) taxi.pin.visible = false;
    jobHudOff();
    if (!quiet) showPop('TAXI SHIFT ENDED · ' + taxiRidesTxt().toUpperCase() + ' · ' + taxiRating(), 'info');
  }
}
function taxiNewFare() {
  const R = roam, from = jobPickNode(R.x, R.z, 150, 700); if (!from) { taxi.nextT = 4; return; }
  const to = jobPickNode(from.x, from.z, 350, 1000); if (!to) { taxi.nextT = 4; return; }
  const f = TAXI_FARES[Math.floor(Math.random() * TAXI_FARES.length)];
  taxi.fare = { ...f, fragile: f.fragile || 1, x: from.x, z: from.z, tx: to.x, tz: to.z, to: areaName(to.x, to.z), phase: 'go', comfort: 100, fa: 0, fl: 0, calmT: 0, praised: false, t: 0, rideT: 0, boardT: 0, hitT: 0, dist: 0 };
  taxi.pin.position.set(from.x, 0, from.z); taxi.pin.visible = true;
  setWaypoint(from.x, from.z, true);
  showPop('NEW FARE · ' + f.who.toUpperCase(), 'info');
}
// the passenger speaks: a bubble over your car, at most every 3.5 s
function taxiSay(kind) {
  if (roamT - taxi.sayT < 3.5) return; taxi.sayT = roamT;
  const lines = TAXI_SAY[kind], line = lines[Math.floor(Math.random() * lines.length)];
  const t = tagFor('me'); t.msg = line; t.msgT = 3; t.bb.textContent = '“' + line + '”'; t.el.classList.add('says');
}
function taxiHurt(amount, kind) {
  const f = taxi.fare; if (!f || f.phase !== 'ride') return;
  f.comfort = Math.max(0, f.comfort - amount * f.fragile); f.calmT = 0;
  if (kind) taxiSay(kind);
}
function taxiBump(sev) {
  const f = taxi.fare; if (!f || f.phase !== 'ride' || roamT - f.hitT < 0.6) return; // one crash counts once
  f.hitT = roamT; taxiHurt(Math.min(20, 4 + sev * 0.8), 'hit');
}
function taxiClose() { taxi.fare = null; clearGps(); if (taxi.pin) taxi.pin.visible = false; taxiSignLit(true); taxi.nextT = 6 + Math.random() * 10; }
function taxiFinish(ok) {
  const f = taxi.fare, st = starsOf(f.comfort);
  if (ok) { taxi.rides++; taxi.stars += st; store.set('taxi-rides', String(taxi.rides)); store.set('taxi-stars', String(taxi.stars)); }
  const rows = [['Passenger', f.who], ['Trip', (f.dist / 1000).toFixed(1) + ' km in ' + fmtT(f.rideT)], ['Comfort', Math.round(f.comfort) + ' %']];
  if (ok) rows.push(['Rating', '★'.repeat(st) + '☆'.repeat(5 - st)]);
  rows.push(['Your rides', taxiRidesTxt() + ' · ' + taxiRating()]);
  const sub = !ok ? 'The passenger asked to get out and walked the rest of the way.' : st >= 4 ? '“' + f.bye + '”' : st === 3 ? 'The passenger thanked you, a little shaken.' : 'The passenger got out quickly and did not look back.';
  showResult(ok ? (st >= 4 ? 'SMOOTH RIDE' : 'ARRIVED') : 'PASSENGER GOT OUT', sub, rows);
  taxiClose();
}
function taxiFrame(dt) {
  if (!taxi.on) return;
  const R = roam, f = taxi.fare, sp = Math.hypot(R.vx, R.vz);
  if (taxi.pin && taxi.pin.visible) taxi.pin.material.opacity = 0.7 + Math.sin(roamT * 5) * 0.3;
  if (!f) {
    if (jobCanDispatch()) { taxi.nextT -= dt; if (taxi.nextT <= 0) taxiNewFare(); }
    jobHud('TAXI ON DUTY   ·   WAITING FOR A FARE   ·   ' + taxiRidesTxt().toUpperCase() + '   ·   ' + taxiRating());
    return;
  }
  f.t += dt;
  if (f.phase === 'go' && jobStoppedAt(f.x, f.z)) { f.phase = 'board'; f.boardT = 1.6; showPop(f.who.toUpperCase() + ' IS GETTING IN…', 'info'); }
  else if (f.phase === 'board') {
    if (sp > 3) { f.phase = 'go'; showPop('STOP AND WAIT FOR THE PASSENGER', 'bad'); }
    else if ((f.boardT -= dt) <= 0) {
      f.phase = 'ride'; taxi.pin.position.set(f.tx, 0, f.tz); setWaypoint(f.tx, f.tz, true); taxiSignLit(false);
      showPop(f.who.toUpperCase() + ' · ' + f.why.toUpperCase(), 'info');
    }
  } else if (f.phase === 'ride') {
    f.rideT += dt; f.dist += sp * dt; f.calmT += dt;
    if (f.calmT > 25 && !f.praised && sp > 5) { f.praised = true; taxiSay('calm'); }
    // comfort: only what a passenger would feel. Forces are smoothed over ~0.6 s, so a tap on the gas or a calm stop
    // costs nothing (keyboard throttle is all-or-nothing); holding full throttle, braking hard or a fast corner does.
    const k = Math.min(1, dt * 1.6);
    f.fa += (R.acc / G - f.fa) * k; f.fl += (Math.abs(R.lat) / G - f.fl) * k;
    if (f.fa > 0.45) taxiHurt((f.fa - 0.45) * 16 * dt, f.fa > 0.6 ? 'acc' : null);
    if (f.fa < -0.6) taxiHurt((-f.fa - 0.6) * 16 * dt, f.fa < -0.8 ? 'brake' : null);
    if (f.fl > 0.6) taxiHurt((f.fl - 0.6) * 16 * dt, f.fl > 0.8 ? 'turn' : null);
    if (sp > TAXI_LIMIT) taxiHurt((sp - TAXI_LIMIT) * 0.25 * dt, sp > TAXI_LIMIT + 4 ? 'speed' : null);
    if (R.drift && R.slipA > 0.2) taxiHurt(10 * dt, 'drift');
    if (f.comfort <= 0) { taxiFinish(false); return; }
    if (jobStoppedAt(f.tx, f.tz, 16)) { taxiFinish(true); return; }
  }
  const ride = f.phase === 'ride';
  jobHud(['TAXI · ' + f.who.toUpperCase(), ride ? 'TO ' + f.to : f.phase === 'board' ? 'BOARDING' : 'TO PICKUP', jobDist(ride ? f.tx : f.x, ride ? f.tz : f.z), ride ? 'COMFORT ' + Math.round(f.comfort) + '%' : 'WAITING'].join('   ·   '));
}
// what E does at the taxi stand
function taxiPrompt() { return amb.call ? 'Taxi stand · finish the emergency call first' : taxi.on ? (taxi.fare ? 'Fare in progress: follow the GPS' : 'End taxi shift · ' + taxiRidesTxt() + ' · ' + taxiRating()) : 'Start taxi shift: give people a smooth ride'; }
