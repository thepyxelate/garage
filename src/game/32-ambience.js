/* ---- the sound of the night ----
   Water and rigging at the marina, wind and crickets up on the hill, and an echo of the engine between the walls of the
   serpentine; in the city a low hum of far traffic, the air between the houses and now and then a ship's horn from the
   harbor. All of it is synthesised. */
function cricketBuffer(ctx) { // an 8 s loop of four insects at different pitches, places and rhythms
  const T = 8, sr = ctx.sampleRate, b = ctx.createBuffer(2, T * sr, sr), ch = [b.getChannelData(0), b.getChannelData(1)], n = Math.floor(0.028 * sr);
  for (const [f, pan, count, v, at] of [[4150, -0.7, 9, 0.04, 0], [4480, 0.5, 8, 0.03, 0.3], [3890, 0.9, 6, 0.014, 0.6], [4720, -0.2, 7, 0.009, 0.1]]) for (let c = 0; c < count; c++) {
    if ((c * 7 + count) % 9 === 0) continue; // a rest now and then
    for (let k = 0; k < 4; k++) { const i0 = Math.floor((at + (c + (c % 3) * 0.05) * (T - 1) / count + k * 0.042) * sr); for (let i = 0; i < n; i++) { const s = v * Math.sin(Math.PI * i / n) ** 2 * Math.sin(2 * Math.PI * f * i / sr); ch[0][i0 + i] += s * Math.cos((pan + 1) * Math.PI / 4); ch[1][i0 + i] += s * Math.sin((pan + 1) * Math.PI / 4); } }
  }
  return b;
}
function ambienceStart(a) {
  const { ctx } = a, G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const P = (v, to) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
  const noise = (to) => { const s = ctx.createBufferSource(); s.buffer = a.nb; s.loop = true; s.connect(to); s.start(0, Math.random() * 1.9); };
  const swell = (param, depth, period) => { const o = ctx.createOscillator(), g = G(depth, param); o.frequency.value = 1 / period; o.connect(g); o.start(); };
  const sea = G(0, a.fx), air = G(0, a.fx), echo = G(0, a.fx);
  for (const [pan, p1, p2] of [[-0.7, 6.5, 9.1], [0.7, 7.3, 10.4]]) { // left and right swell out of step
    const to = P(pan, sea), low = G(0.5, to), wash = G(0.05, to); noise(F('lowpass', 420, 0.5, low)); noise(F('bandpass', 2400, 0.4, wash)); swell(low.gain, 0.22, p1); swell(wash.gain, 0.045, p1); swell(low.gain, 0.12, p2);
    const w = G(0.3, P(pan * 0.8, air)); noise(F('lowpass', 300, 0.5, w)); swell(w.gain, 0.12, p1 * 1.6);
  }
  const cr = ctx.createBufferSource(); cr.buffer = cricketBuffer(ctx); cr.loop = true; cr.connect(G(1, air)); cr.start();
  // echo: four early reflections, the last one feeding back into a short tail
  const tail = ctx.createDelay(0.5), fb = G(0.34); tail.delayTime.value = 0.241;
  for (const [t, v, pan] of [[0.058, 0.5, -0.6], [0.097, 0.42, 0.7], [0.163, 0.3, -0.3]]) { const d = ctx.createDelay(0.5); d.delayTime.value = t; a.comp.connect(d); d.connect(F('lowpass', 2400, 0.4, G(v, P(pan, echo)))); }
  a.comp.connect(tail); tail.connect(fb); fb.connect(F('lowpass', 1700, 0.4, tail)); fb.connect(P(0.4, echo));
  // rain on the roof and the road; the waterfall: a deep roar with spray on top
  const rain = G(0, a.fx), fall = G(0, a.fx); noise(F('highpass', 1500, 0.3, G(0.16, rain))); noise(F('bandpass', 620, 0.5, G(0.3, rain))); noise(F('lowpass', 260, 0.4, G(1.1, fall))); noise(F('bandpass', 1500, 0.3, G(0.28, fall)));
  // the city: a deep hum of distant streets, a breath of air above it, both swelling slowly and never quite together
  const town = G(0, a.fx); for (const [pan, p1, p2] of [[-0.6, 11, 17], [0.6, 13, 19]]) { const to = P(pan, town), hum = G(0.75, to), air2 = G(0.09, to); noise(F('lowpass', 150, 0.5, hum)); swell(hum.gain, 0.22, p1); noise(F('bandpass', 620, 0.5, air2)); swell(air2.gain, 0.05, p2); }
  a.night = { sea, air, echo, rain, fall, town, ting: 1, horn: 25 };
}
// ropes tapping on the masts
function rigging(a, vol) {
  const { ctx } = a, t = ctx.currentTime, f = 1900 + Math.random() * 1500, p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.6 - 0.8; p.connect(a.fx);
  for (const [k, v] of [[1, 1], [2.41, 0.5]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.connect(g); g.connect(p); o.start(t); o.stop(t + 0.5); }
}
// a ship far out: two low notes that swell and die away
function shipHorn(a, vol) {
  const { ctx } = a, t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = 420; p.pan.value = Math.random() * 1.2 - 0.6; f.connect(g); g.connect(p); p.connect(a.fx);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.9); g.gain.setValueAtTime(vol, t + 2.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
  for (const [hz, v] of [[98, 1], [146.8, 0.6]]) { const o = ctx.createOscillator(), k = ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz; k.gain.value = v; o.connect(k); k.connect(f); o.start(t); o.stop(t + 5.1); }
}
function ambienceFrame(dt) {
  const a = audio; if (!a || !roam.active) return;
  if (!a.night) { if (night.n <= 0 && !roam.rain) return; try { ambienceStart(a); } catch (e) { a.night = { failed: true }; } }
  const N = a.night; if (N.failed) return;
  const R = roam, t = a.ctx.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, t, 0.35), n = Math.max(0, night.n), v = Math.hypot(R.vx, R.vz), calm = (1 - 0.55 * clamp(v / 30, 0, 1)) * (1 + 0.35 * rest.off) * (1 - 0.95 * suk.hush); // Sukut brings silence with it
  const dx = Math.max(MARINA[0] - R.x, 0, R.x - MARINA[2]), dz = Math.max(MARINA[1] - R.z, 0, R.z - MARINA[3]), quay = clamp(1 - Math.hypot(dx, dz, R.y * 1.5) / 170, 0, 1), open = R.z > 655 && R.z < 1110 ? 0.45 : 0.22 * smooth01((R.z - 520) / 120) * (R.z < 1110 ? 1 : 0); // open water under the bridges, the surf along the coast boulevard
  const city = 1 - smooth01((R.z - 640) / 260);
  const sea = Math.max(quay ** 1.5, open) * n * calm, high = smooth01((R.y - 6) / 26) * n * calm, dry = 1 - 0.8 * weather.wet, q = R.deck && R.deck.pass ? PASS.near(R.x, R.z)[1].s : -1, roof = q >= 0 && PASS.under(q), tun = q > PASS.TUN[0] && q < PASS.TUN[1];
  set(N.sea, sea * 0.8 + high * 0.1); set(N.air, tun ? 0 : (high * 0.75 + n * calm * 0.12 * (1 - city)) * dry); set(N.town, inTunnel(R.x, R.z) ? 0.05 : city * 0.13 * (1 - 0.95 * suk.hush) * (1 - 0.4 * clamp(v / 40, 0, 1)));
  N.horn -= dt; if (N.horn <= 0) { N.horn = 55 + Math.random() * 70; if (city > 0.1 && weather.storm < 0.3) shipHorn(a, 0.012 + 0.022 * smooth01((R.z + 300) / 900)); } // no crickets in the rain
  set(N.rain, weather.wet * (0.5 + 0.5 * weather.storm) * (roof || inTunnel(R.x, R.z) ? 0.12 : 1)); set(N.fall, q >= 0 && !tun ? 0.9 * clamp(1 - Math.abs(q - PASS.FALL) / 260, 0, 1) ** 2 : 0);
  const s = R.deck && R.deck.jump ? projectRoad(R.deck, R.x, R.z).s - MOON.DECK : 0;
  set(N.echo, tun ? 0.95 : roof ? 0.6 : s > 0 ? 0.55 * smooth01((s - HILL.CREST - 40) / 50) * (1 - smooth01((s - HILL.FOOT + 30) / 60)) * (inLookout(R.x, R.z) ? 0.3 : 1) : 0);
  N.ting -= dt; if (N.ting <= 0) { N.ting = 0.7 + Math.random() * 2.6; if (quay * n > 0.25) rigging(a, 0.02 * quay * calm); }
  a.out.gain.setTargetAtTime(1.3 * (1 - rest.off) * (1 - 0.35 * suk.hush), t, 0.05); // the engine stops while you rest at the lookout
}
