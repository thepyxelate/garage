/* ---- weather: rain and the storm over the hill ----
   T switches the rain on and off anywhere. Up on Lantern Hill and the mountain pass a storm also comes and goes by
   itself: fog, lightning, thunder and a wet road that mirrors every lamp. Its timetable is read off the clock, so
   everyone online drives through the same storm without a message being sent. */
const STORM = { every: 900, grow: 40, hold: 210, fade: 60 }; // seconds: one storm in every quarter of an hour, at a different moment each time
const weather = { user: false, auto: 0, id: -1, muted: -1, storm: 0, wet: 0, was: '', far: null };
function stormClock(t) { // [how strong, which storm]
  const id = Math.floor(t / STORM.every), h = Math.sin(id * 12.9898) * 43758.5453, len = STORM.grow + STORM.hold + STORM.fade, k = t - id * STORM.every - 60 - (h - Math.floor(h)) * (STORM.every - len - 90);
  return [clamp(Math.min(k / STORM.grow, (len - k) / STORM.fade), 0, 1), id];
}
const stormPlace = (x, z) => Math.max(smooth01((z - 1240) / 140), smooth01((-430 - x) / 150) * smooth01((z - 780) / 220)); // the marina stays dry
const underRoof = (x, z) => inTunnel(x, z) || (!!roam.deck && roam.deck.pass && PASS.near(x, z)[0] < 9 && PASS.under(PASS.near(x, z)[1].s));
// T and the button: what you switch off stays off, what you switch on is a full storm up on the hill
function setRoamRain(on) {
  const W = weather; W.user = on; W.muted = on ? -1 : W.id;
  try { localStorage.setItem('raven-rs-rain', on ? '1' : '0'); } catch (e) { /* storage unavailable */ }
  weatherRain(on);
}
function weatherRain(on) {
  roam.rain = on; if (on && !world.rainMesh) { world.rainMesh = makeRain(); world.group.add(world.rainMesh); }
  const b = $('roRain'); b.textContent = 'Rain (T): ' + (on ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(on));
}
function weatherReset(on) { // entering the city: whatever the weather is there, it is already so
  Object.assign(weather, { user: on, muted: -1, was: '' }); weatherRain(on); weatherStep(1e3); wetFx.age = 9;
}
function weatherStep(dt) {
  const W = weather, R = roam, [k, id] = stormClock(Date.now() / 1000);
  if (!ev.active) { W.auto = id === W.muted ? 0 : k; W.id = id; } // the weather holds while an event runs
  const goal = stormPlace(R.x, R.z) * Math.max(W.auto, W.user ? 1 : 0), old = W.storm;
  W.storm += clamp(goal - W.storm, -dt * 0.35, dt * 0.35);
  const rain = W.user || W.storm > (R.rain ? 0.2 : 0.3); if (rain !== R.rain) weatherRain(rain);
  W.wet += clamp((R.rain ? 1 : 0) - W.wet, -dt * 0.5, dt * 0.9);
  if (old <= 0.3 && W.storm > 0.3 && dt < 1 && !ev.active) showPop('A STORM IS COMING IN', 'info');
}
function weatherFrame(dt) {
  weatherStep(dt); const W = weather, r = world.rainMesh, c = camera.position;
  if (r) {
    r.visible = W.wet > 0.02 && !underRoof(c.x, c.z); r.material.opacity = 0.35 * W.wet + 0.15 * W.storm;
    if (r.visible) { updateRain(r, dt); r.position.y = Math.max(0, c.y - 13); } // it falls around the camera, however high the road is
  }
  wetFrame(dt);
}

/* ---- what the wet adds to the picture ----
   A reflection is one stretched quad per lamp, placed where a mirror in the road would show it: no second render of the
   scene. Around the car: shafts of headlight in the fog, tail lights on the asphalt. Banks of mist hang over the road. */
const wetFx = { group: null, edge: null, streaks: null, shafts: [], tails: [], banks: [], bolt: null, wet: { value: 0 }, shaft: { value: 0 }, age: 9, next: 5, flash: 0 };
function buildWet(lamps, edge) {
  const F = wetFx, group = F.group = new THREE.Group(), n = lamps.length, soft = radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), c = new THREE.Color(); F.edge = edge; group.add(edge);
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), A = { lamp: new Float32Array(n * 3), base: new Float32Array(n * 3), dir: new Float32Array(n * 4), tint: new Float32Array(n * 3) }; g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
  lamps.forEach((e, i) => { A.lamp.set([e[0], e[1], e[2]], i * 3); A.base.set(e[3], i * 3); A.dir.set([Math.cos(e[4]), Math.sin(e[4]), e[5], e[8] === 'lake' ? 1 : 0], i * 4); c.set(e[6]).multiplyScalar(e[7]); A.tint.set([c.r, c.g, c.b], i * 3); });
  for (const k in A) g.setAttribute(k, new THREE.InstancedBufferAttribute(A[k], A[k].length / n));
  // lamp: the light; base: the road under it; dir: the road's direction, its slope, 1 = over the lake
  const m = new THREE.ShaderMaterial({ uniforms: { t: passFx.time, wet: F.wet, tex: { value: soft } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 lamp,base,tint; attribute vec4 dir; varying vec2 u; varying vec3 c; varying vec2 w; varying float lat, lake;
    void main(){ u=position.xy+.5; lake=dir.w; vec3 N=normalize(vec3(-dir.x*dir.z,1.,-dir.y*dir.z)); float hc=dot(cameraPosition-base,N), hl=dot(lamp-base,N); vec3 M=lamp-2.*hl*N; vec3 R=mix(cameraPosition,M,hc/max(.01,hc+hl)); vec3 d=R-cameraPosition; float D=length(d); vec3 f=normalize(d-N*dot(d,N)), s=normalize(cross(N,f)); float len=lake>.5?26.+D*.05:5.+D*.5, wd=lake>.5?2.2:.8+D*.016;
    vec3 P=R+f*(position.y*len)+s*(position.x*wd)+N*.12; w=P.xz; lat=dot(P-base,vec3(-dir.y,0.,dir.x)); float k=hc>.4?1.:0.; k*=1.-smoothstep(170.,320.,D)*(1.-lake); if(lake<.5&&wet<.01)k=0.; c=tint*k; vec4 o=projectionMatrix*viewMatrix*vec4(P,1.); o.z-=.0009*o.w; gl_Position=k>0.?o:vec4(2.,2.,2.,1.); if(k<=0.){w=vec2(0.);lat=99.;} }`.replace('attribute vec3 lamp', 'uniform float wet; attribute vec3 lamp'),
    fragmentShader: `uniform sampler2D tex; uniform float t,wet; varying vec2 u,w; varying vec3 c; varying float lat, lake; float h(vec2 p){p=fract(p*vec2(123.3,456.2));p+=dot(p,p+45.3);return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}
    void main(){ float a=texture2D(tex,u).a; float r=n(w*2.6+vec2(0.,t*2.))*.6+n(w*7.-vec2(t*3.,0.))*.4; float road=lake>.5?1.:1.-smoothstep(5.,6.2,abs(lat)); float k=lake>.5?.55:wet; gl_FragColor=vec4(c*a*a*(.35+1.1*r)*k*road*1.15,1.); }` });
  const st = F.streaks = new THREE.Mesh(g, m); st.frustumCulled = false; st.renderOrder = 3; group.add(st);
  const cg = new THREE.ConeGeometry(2.6, 20, 20, 1, true); cg.translate(0, -10, 0); cg.rotateZ(Math.PI / 2);
  const cm = new THREE.ShaderMaterial({ uniforms: { k: F.shaft }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float x; varying vec3 n,v; void main(){ x=position.x/20.; n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float k; varying float x; varying vec3 n,v; void main(){ float e=pow(clamp(abs(dot(normalize(n+vec3(1e-5)),normalize(v))),.0001,1.),1.4); gl_FragColor=vec4(vec3(.8,.88,1.)*k*e*pow(clamp(1.-x,.0001,1.),1.6),1.); }' });
  F.shafts = [1, -1].map(() => { const o = new THREE.Mesh(cg, cm); o.renderOrder = 5; o.frustumCulled = false; group.add(o); return o; });
  const tm = new THREE.MeshBasicMaterial({ map: soft, color: '#ff2a1c', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), tg = new THREE.PlaneGeometry(1, 1); tg.rotateX(-Math.PI / 2); F.tails = [1, -1].map(() => { const o = new THREE.Mesh(tg, tm); o.renderOrder = 3; group.add(o); return o; });
  let sd = 91; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 110; i++) { const p = i < 60 ? HILL.RD[430 + Math.floor(R() * 700)] : PASS.at(60 + R() * 3600), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: i % 3 ? '#7f90bd' : '#c79a78', transparent: true, opacity: 0, depthWrite: false })), l = (R() - 0.5) * 46; s.position.set(p.x - Math.sin(p.h) * l, p.y + 1.5 + R() * 5, p.z + Math.cos(p.h) * l); s.scale.set(30 + R() * 26, 9 + R() * 7, 1); s.userData = { x: s.position.x, k: R() * 6, o: 0.07 + R() * 0.09 }; s.renderOrder = 4; s.visible = false; group.add(s); F.banks.push(s); }
  F.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfd8ff').multiplyScalar(4), fog: false, side: THREE.DoubleSide, transparent: true })); F.bolt.frustumCulled = false; F.bolt.renderOrder = -1; F.bolt.visible = false; F.bolt.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); group.add(F.bolt);
}
// a bolt 600 m off in the direction given, and its thunder a moment later
function strike(dx, dz) {
  const F = wetFx, c = camera.position, v = [], R = Math.random; if (!F.bolt) return;
  const seg = (a, b, w) => { const x = -dz * w, z = dx * w; v.push(a[0] - x, a[1], a[2] - z, a[0] + x, a[1], a[2] + z, b[0] + x, b[1], b[2] + z, a[0] - x, a[1], a[2] - z, b[0] + x, b[1], b[2] + z, b[0] - x, b[1], b[2] - z); };
  const run = (p, n, w, lean) => { for (let i = 0; i < n && p[1] > 20; i++) { const l = (R() - 0.5 + lean) * 34, q = [p[0] - dz * l, p[1] - 14 - R() * 16, p[2] + dx * l]; seg(p, q, w); p = q; if (w > 1 && R() < 0.3) run(p, 5, w * 0.45, (R() - 0.5) * 1.6); } };
  run([c.x + dx * 600, 330, c.z + dz * 600], 24, 1.7, 0); F.bolt.geometry.dispose(); F.bolt.geometry = new THREE.BufferGeometry(); F.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); F.age = 0;
  thunder(0.7 + R() * 1.8, 0.5 + 0.5 * R());
}
function thunder(delay, power) {
  if (!audio) return; const t = audio.ctx.currentTime + delay, to = audio.fx, v = power * (underRoof(roam.x, roam.z) ? 0.45 : 1);
  try { burst(t, 0.5, 900, 0.4, 0.22 * v, 160, to); burst(t + 0.05, 2.6, 120, 0.4, 1.1 * v, 42, to); for (let i = 0; i < 4; i++) burst(t + 0.35 + i * (0.45 + Math.random() * 0.35), 1.3 + Math.random(), 95 - i * 8, 0.5, (0.75 - i * 0.14) * v, 36, to); } catch (e) { /* audio is optional */ }
}
function wetFrame(dt) {
  const F = wetFx, W = weather, R = roam, s = W.storm, c = camera.position;
  F.age += dt; if (s > 0.6 && !R.mapOpen) { F.next -= dt; if (F.next <= 0) { F.next = 5 + Math.random() * 11; const a = Math.atan2(camera.matrixWorld.elements[10], camera.matrixWorld.elements[8]) + Math.PI + (Math.random() - 0.5) * 1.3; strike(Math.cos(a), Math.sin(a)); } }
  const t = F.age; F.flash = s * 0.42 * (t < 0.07 ? 1 : t < 0.13 ? 0.25 : t < 0.2 ? 0.85 : t < 0.75 ? 0.6 * (1 - (t - 0.2) / 0.55) : 0); passFx.flash.value = F.flash;
  if (!passFx.ready) return; const near = c.z > 600 && passAway(c.x, c.z) < 500; F.group.visible = near; if (!near) return;
  F.wet.value = W.wet; F.edge.visible = W.wet > 0.02; F.edge.material.color.setScalar(W.wet); F.streaks.visible = W.wet > 0.01 || c.x < -600;
  F.bolt.visible = t < 0.3 && s > 0; F.bolt.material.opacity = t < 0.22 ? 1 : 0.4;
  for (const b of F.banks) { const u = b.userData, d = s > 0.02 ? b.position.distanceTo(c) : 999; b.visible = d < 190; if (!b.visible) continue; b.position.x = u.x + Math.sin(passFx.time.value * 0.13 + u.k) * 9; b.material.opacity = u.o * s * smooth01((d - 7) / 16) * (1 - smooth01((d - 130) / 60)) * (1 + 1.5 * F.flash); }
  const fx = Math.cos(R.h), fz = Math.sin(R.h), D = rigDims(), nf = D.front - 0.05, rr = D.rear - 2.1, tilt = Math.atan(R.slopeF || 0), wetHere = W.wet > 0.02 && !R.air && !(R.deck && R.deck.pass && underRoof(R.x, R.z)) && night.n > 0.3;
  F.tails.forEach((o, i) => { const e = i ? -0.62 : 0.62; o.visible = wetHere; if (!wetHere) return; o.position.set(R.x + fx * rr - fz * e, R.y + 0.13 + rr * (R.slopeF || 0), R.z + fz * rr + fx * e); o.rotation.set(0, -R.h, tilt, 'YXZ'); o.scale.set(4.6, 1, 0.75); o.material.opacity = 0.85 * W.wet; });
  F.shafts.forEach((o, i) => { const e = i ? -0.55 : 0.55; o.visible = s > 0.02; o.position.set(R.x + fx * nf - fz * e, R.y + 0.64, R.z + fz * nf + fx * e); o.rotation.set(0, -R.h, tilt - 0.03, 'YXZ'); }); F.shaft.value = 0.2 * s;
}
