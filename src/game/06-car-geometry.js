/* ================= car numbers and wheels ================= */
// What the physics needs to know about each car: R is the tyre radius it drives on, base its engine, weight and character.
// How the cars look is in 06-car-shapes.js.
const CAR_MODELS = {
  raven: { R: 0.33, base: { hp: 180, weight: 1250, vmax: 0, handling: 0, redline: 7600, bias: 0, cda: 0, grip: 1 } },
  ember: { R: 0.31, base: { hp: 158, weight: 1030, vmax: -12, handling: 8, redline: 8000, bias: -0.04, cda: 0.05, grip: 1.02 } },
  blackjaw: { R: 0.345, base: { hp: 225, weight: 1600, vmax: 4, handling: -8, redline: 6800, bias: 0.1, cda: 0.03, grip: 0.98 } },
  vanta: { R: 0.33, base: { hp: 190, weight: 1180, vmax: 20, handling: 10, redline: 8300, bias: 0, cda: -0.1, grip: 1.06 } }
};
const modelOf = (c) => CAR_MODELS[baseOf(c.model)] || CAR_MODELS.raven;
const modelName = (id) => (MODEL_LIST.find((m) => m[0] === id) || MODEL_LIST[0])[1];

// One wheel: a low tyre, a stepped barrel with a lip, a drilled disc with its caliper, and spokes cut from one drawn shape,
// bevelled and dished toward the hub. Spoke shapes are drawn pointing up, in units of the rim radius.
const SPOKES = {
  classic: { n: 5, dish: 0.045, P: [[[-0.15, 0.12], [-0.105, 0.5], [-0.2, 0.97], [0.2, 0.97], [0.105, 0.5], [0.15, 0.12]]] },
  six: { n: 7, dish: 0.035, P: [[[-0.13, 0.12], [-0.115, 0.45], [-0.23, 0.97], [-0.12, 0.97], [0, 0.46], [0.12, 0.97], [0.23, 0.97], [0.115, 0.45], [0.13, 0.12]]] },
  mesh: { n: 10, dish: 0.03, P: [[[-0.05, 0.14], [0.27, 0.97], [0.34, 0.95], [0.035, 0.14]], [[0.05, 0.14], [-0.27, 0.97], [-0.34, 0.95], [-0.035, 0.14]]] },
  y: { n: 9, dish: 0.03, P: [[[-0.09, 0.12], [-0.1, 0.4], [-0.02, 0.7], [0.2, 0.96], [0.36, 0.91], [0.13, 0.66], [0.04, 0.4], [0.07, 0.12]]] },
  aero: { n: 5, dish: 0.012, P: [[[-0.16, 0.12], [-0.3, 0.45], [-0.5, 0.82], [-0.3, 0.925], [0, 0.97], [0.3, 0.925], [0.5, 0.82], [0.3, 0.45], [0.16, 0.12]]] },
  deep: { n: 5, dish: 0.0, z: 0.03, len: 0.74, P: [[[-0.17, 0.12], [-0.15, 0.5], [-0.22, 0.97], [0.22, 0.97], [0.15, 0.5], [0.17, 0.12]]] }
};
function buildWheel(c, front, R = 0.33) {
  const g = new THREE.Group(), S = SPOKES[c.rimStyle] || SPOKES.classic, deep = c.rimStyle === 'deep';
  const add = (geo, mat, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; g.add(m); return m; };
  const zc = (geo) => { geo.rotateX(Math.PI / 2); return geo; };
  const turn = (P, n) => zc(new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(r, z)), n)); // a profile of [radius, distance outward]
  const rr = R * ({ 17: 0.66, 18: 0.71, 19: 0.76, 20: 0.81 })[c.rimSize], sw = (R - rr) * 0.45;
  add(turn([[rr - 0.004, -0.112], [rr + sw * 0.5, -0.123], [rr + sw, -0.124], [R - 0.014, -0.114], [R, -0.092], [R, -0.034], [R - 0.006, -0.03], [R - 0.006, -0.024], [R, -0.02], [R, 0.02], [R - 0.006, 0.024], [R - 0.006, 0.03], [R, 0.034], [R, 0.092], [R - 0.014, 0.114], [rr + sw, 0.124], [rr + sw * 0.5, 0.123], [rr - 0.004, 0.112]], 40), CM.tire, 0, 0, 0);
  const lip = deep ? 0.2 : 0.045, ri = rr * (1 - lip);
  add(turn([[rr, 0.108], [rr + 0.003, 0.118], [rr - 0.006, 0.12], [ri + 0.003, deep ? 0.112 : 0.114], [ri, 0.104]], 40), deep ? CM.chrome : CM.rim, 0, 0, 0);
  add(turn([[ri, 0.104], [ri - 0.004, 0.0], [ri - 0.012, -0.1]], 32), deep ? CM.chrome : CM.rimDark, 0, 0, 0);
  add(new THREE.CircleGeometry(rr * 0.98, 28), CM.well, 0, 0, -0.07);
  // brake: a disc with a dark hat, drilled, and a caliper hugging its edge
  const big = c.brakes === 'ceramic' ? 0.93 : (c.brakes === 'sport' ? 0.87 : 0.79), br = ri * big;
  add(turn([[br * 0.45, 0.012], [br, 0.012], [br, -0.012], [br * 0.45, -0.012]], 32), CM.disc, 0, 0, 0);
  add(turn([[0, 0.02], [br * 0.45, 0.02], [br * 0.47, 0.012]], 20), CM.rimDark, 0, 0, 0);
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = br * (i % 2 ? 0.64 : 0.82); add(new THREE.CircleGeometry(0.0055, 6), CM.rimDark, Math.cos(a) * r, Math.sin(a) * r, 0.0128); }
  { const s = new THREE.Shape(), ca = front ? 2.75 : 0.4, a = 0.48; s.absarc(0, 0, br * 1.045, -a, a, false); s.absarc(0, 0, br * 0.66, a * 0.86, -a * 0.86, true); s.closePath(); add(new THREE.ExtrudeGeometry(s, { depth: 0.036, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 8 }), CM.caliper, 0, 0, -0.012, ca); }
  // spokes
  const k = S.len ? ri * S.len / 0.74 : ri, zf = S.z || 0.082, th = 0.02;
  for (const P of S.P) {
    const s = new THREE.Shape(); P.forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k))); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: k * 0.012, bevelThickness: 0.006, bevelSegments: 1 }), V = geo.attributes.position;
    for (let i = 0; i < V.count; i++) { const r = Math.hypot(V.getX(i), V.getY(i)) / k; V.setZ(i, V.getZ(i) - S.dish * Math.pow(Math.max(0, 1 - r), 1.3)); }
    geo.computeVertexNormals();
    for (let i = 0; i < S.n; i++) add(i ? geo.clone() : geo, CM.rim, 0, 0, zf, 0.3 + i * Math.PI * 2 / S.n);
  }
  // hub: a dished centre, five nuts, a cap
  const hz = zf + th - S.dish * 0.85;
  add(turn([[0, hz], [rr * 0.17, hz], [rr * 0.2, hz - 0.008], [rr * 0.2, 0.0]], 20), CM.rim, 0, 0, 0);
  for (let i = 0; i < 5; i++) { const a = 0.6 + i * Math.PI * 2 / 5; add(zc(new THREE.CylinderGeometry(rr * 0.028, rr * 0.028, 0.012, 6)), CM.chrome, Math.cos(a) * rr * 0.13, Math.sin(a) * rr * 0.13, hz + 0.003); }
  add(zc(new THREE.CylinderGeometry(rr * 0.07, rr * 0.08, 0.014, 14)), CM.rimDark, 0, 0, hz + 0.004);
  return g;
}

let carRig = null;
