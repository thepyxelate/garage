/* ---- tuning for the built-in .glb cars ----
   When such a car has loaded it is taken apart once (bakeGlbCar): every material becomes one mesh with a role - paint, wing,
   brake, glass or plain body - and each wheel is kept on its own. A rig is then put together from those shared parts and what
   the player picked: own paint and vinyl on the body, our rims, our wings, the ride height. "factory" keeps the car's own part. */
const SKIN_X = 2.9, SKIN_TOP = 1.47; // the vinyl sheet of these cars: metres each way along the car, and metres up to its middle line
const riseOver = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// one mesh as plain float geometry in the given space (the files store quantized numbers, which cannot be moved or joined)
function bakeMesh(o, M) {
  const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(M);
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), u = new Float32Array(n * 2), ix = new Uint32Array(g.index ? g.index.count : n), turn = M.determinant() < 0;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(p, i * 3);
    if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(q, i * 3);
    if (U) { u[i * 2] = U.getX(i); u[i * 2 + 1] = U.getY(i); }
  }
  for (let i = 0; i < ix.length; i++) { const k = turn ? i - (i % 3) + [0, 2, 1][i % 3] : i; ix[i] = g.index ? g.index.getX(k) : k; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(q, 3)); out.setAttribute('uv', new THREE.BufferAttribute(u, 2)); out.setIndex(new THREE.BufferAttribute(ix, 1));
  if (!N) out.computeVertexNormals();
  return out;
}
// sorts the triangles of a geometry into several: pick(first index) gives the name of the pile
function sortTris(g, pick) {
  const ix = g.index.array, piles = new Map(), A = ['position', 'normal', 'uv'].map((k) => g.attributes[k]), out = {};
  for (let i = 0; i < ix.length; i += 3) { const k = pick(i); let l = piles.get(k); if (!l) piles.set(k, (l = [])); l.push(ix[i], ix[i + 1], ix[i + 2]); }
  if (piles.size === 1) { out[[...piles.keys()][0]] = g; return out; }
  for (const [k, l] of piles) {
    const at = new Map(), order = [], id = l.map((i) => { let j = at.get(i); if (j === undefined) { at.set(i, (j = order.length)); order.push(i); } return j; }), ng = new THREE.BufferGeometry();
    ['position', 'normal', 'uv'].forEach((name, a) => { const s = A[a].itemSize, src = A[a].array, d = new Float32Array(order.length * s); order.forEach((i, j) => { for (let c = 0; c < s; c++) d[j * s + c] = src[i * s + c]; }); ng.setAttribute(name, new THREE.BufferAttribute(d, s)); });
    ng.setIndex(new THREE.BufferAttribute(new Uint32Array(id), 1)); out[k] = ng;
  }
  return out;
}
// which triangles belong to a separate piece of the mesh that stands at the tail and above minY: the car's own wing
function wingPieces(g, minY) {
  const P = g.attributes.position.array, ix = g.index.array, n = P.length / 3, at = new Map(), up = new Uint32Array(n), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 1e4) + ',' + Math.round(P[i * 3 + 1] * 1e4) + ',' + Math.round(P[i * 3 + 2] * 1e4), j = at.get(k); if (j === undefined) at.set(k, i); up[i] = j === undefined ? i : j; }
  for (let i = 0; i < ix.length; i += 3) { up[find(ix[i + 1])] = find(ix[i]); up[find(ix[i + 2])] = find(ix[i]); }
  const bad = new Set(); for (const i of ix) if (P[i * 3] > -1.6 || P[i * 3 + 1] < minY) bad.add(find(i));
  return (i) => !bad.has(find(ix[i]));
}
/* Vinyl coordinates for a body that was never made for our vinyls. The flank is laid out by height, the hood, roof and trunk
   by the distance from the middle line, and the surface's own slope blends one into the other over the shoulder, so a pattern
   runs on without a seam. Round the nose and the tail the sheet goes on sideways. Triangles across the middle line are cut. */
function skinGeo(g, S, L) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, ix = g.index.array, p = [], n = [], u = [], { floor, vs, w: W } = S;
  const put = (v, s) => {
    const az = v[2] * s, top = riseOver(0.42, 0.82, v[4]), x = v[0], run = 0.72 * Math.max(0, W - 0.08 - Math.max(0, az)) * riseOver(L - 0.75, L - 0.25, Math.abs(x)) * (1 - top);
    const along = Math.max(-SKIN_X + 0.02, Math.min(SKIN_X - 0.02, x + Math.sign(x) * run)), up = (1 - top) * (v[1] - floor) * vs + top * (SKIN_TOP - az);
    p.push(v[0], v[1], v[2]); n.push(v[3], v[4], v[5]); u.push((s > 0 ? 0 : 0.5) + (along + SKIN_X) / (2 * SKIN_X) * 0.5, Math.max(0.002, Math.min(0.998, up / 2)));
  };
  const cut = (a, b) => { const t = a[2] / (a[2] - b[2]); return a.map((k, i) => (i === 2 ? 0 : k + (b[i] - k) * t)); };
  for (let i = 0; i < ix.length; i += 3) {
    const T = [0, 1, 2].map((k) => { const j = ix[i + k] * 3; return [P[j], P[j + 1], P[j + 2], N[j], N[j + 1], N[j + 2]]; }), z = T.map((v) => v[2]);
    for (const s of [1, -1]) {
      if (Math.max(...z.map((q) => q * s)) <= 1e-6 && !(s > 0 && z.every((q) => Math.abs(q) <= 1e-6))) continue; // nothing of it on this side
      const poly = []; for (let k = 0; k < 3; k++) { const a = T[k], b = T[(k + 1) % 3]; if (a[2] * s >= -1e-6) poly.push(a); if ((a[2] * s < -1e-6 && b[2] * s > 1e-6) || (a[2] * s > 1e-6 && b[2] * s < -1e-6)) poly.push(cut(a, b)); }
      for (let k = 1; k + 1 < poly.length; k++) { put(poly[0], s); put(poly[k], s); put(poly[k + 1], s); }
    }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  return weld(out);
}
// the height of the trunk, on a 2 cm grid over its right half: where our lips and wings stand
function deckMap(list, rear) {
  const D = 0.02, NX = 42, NZ = 49, H = new Float32Array(NX * NZ).fill(-1);
  for (const g of list) {
    const P = g.attributes.position.array, ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], ax = (P[a] - rear) / D, bx = (P[b] - rear) / D, cx = (P[c] - rear) / D, az = P[a + 2] / D, bz = P[b + 2] / D, cz = P[c + 2] / D;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(NX - 1, Math.floor(Math.max(ax, bx, cx))), z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), z1 = Math.min(NZ - 1, Math.floor(Math.max(az, bz, cz))), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (x0 > x1 || z0 > z1 || Math.abs(d) < 1e-9) continue;
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const s = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, t = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (s < -0.001 || t < -0.001 || s + t > 1.001) continue; const y = P[a + 1] * s + P[b + 1] * t + P[c + 1] * (1 - s - t), k = x * NZ + z; if (y > H[k]) H[k] = y; }
    }
  }
  const at = (x, z) => { const i = Math.max(0, Math.min(NX - 1, Math.round((x - rear) / D))), j = Math.min(NZ - 1, Math.round(Math.abs(z) / D)); return H[i * NZ + j]; };
  // the trailing edge at each width: the rearmost point that is still as high as the deck
  const edge = [], y0 = Math.max(...Array.from({ length: 22 }, (_, i) => at(rear + i * D, 0.1)));
  for (let j = 0; j < NZ; j++) {
    const z = j * D; let top = -1, xe = null; for (let i = 0; i < 24; i++) top = Math.max(top, H[i * NZ + j]);
    if (top < y0 - 0.09) break;
    for (let i = 0; i < 24 && xe === null; i++) if (H[i * NZ + j] > top - 0.03) xe = rear + i * D;
    edge.push([xe, z]);
  }
  const even = edge.map(([, z], j) => { const l = edge.slice(Math.max(0, j - 4), j + 5); return [l.reduce((s, e) => s + e[0], 0) / l.length, z]; });
  return { at, edge: even };
}

function bakeGlbCar(id, cc) {
  const S = GLB_CARS[id], rig = makeGlbRig(cc), piles = new Map(), D = rig.userData.dims, L = Math.max(D.front, -D.rear); rig.updateMatrixWorld(true);
  const wheels = rig.userData.wheels.map((w) => {
    const by = new Map(); w.children.forEach((o) => { o.updateMatrix(); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(bakeMesh(o, o.matrix)); });
    const parts = [...by].map(([mat, l]) => ({ mat, geo: l.length > 1 ? mergeGeometries(l, false) : l[0] })), b = new THREE.Box3(); parts.forEach((p) => { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); });
    return { pos: w.position.clone(), s: Math.sign(w.position.z) || 1, out: w.position.z > 0 ? w.position.z + b.max.z : -(w.position.z + b.min.z), width: b.max.z - b.min.z, r: w.userData.r, parts };
  }), spin = new Set(rig.userData.wheels);
  const add = (role, mat, geo) => { const k = role + '|' + mat.uuid; if (!piles.has(k)) piles.set(k, { role, mat, list: [] }); piles.get(k).list.push(geo); };
  (function walk(o) {
    if (!o.visible || spin.has(o)) return;
    if (o.isMesh) {
      const g = bakeMesh(o, o.matrixWorld), name = o.material.name || '', paint = S.paint.test(name), P = g.attributes.position.array, ix = g.index.array, base = paint ? 'paint' : 'body';
      const isWing = S.wing[0].test(name) ? wingPieces(g, S.wing[1]) : null, glass = S.glass && S.glass.test(name);
      const mid = (i, a) => (P[ix[i] * 3 + a] + P[ix[i + 1] * 3 + a] + P[ix[i + 2] * 3 + a]) / 3;
      const piled = sortTris(g, (i) => {
        if (isWing && isWing(i)) return 'wing';
        if (paint) return base;
        const x = mid(i, 0), y = mid(i, 1), z = mid(i, 2);
        if (glass) return x > -1.9 && x < 1.3 && y > 0.7 ? 'glass' : base; // not the lamp covers
        for (const w of wheels) if (Math.hypot(x - w.pos.x, y - w.pos.y) < w.r * 0.9 && z * w.s > w.pos.z * w.s - 0.24) return 'brake';
        return base;
      });
      for (const [role, geo] of Object.entries(piled)) add(role, o.material, geo);
    }
    for (const c of o.children) walk(c);
  })(rig);
  const parts = [...piles.values()].map(({ role, mat, list }) => ({ role, mat, geo: list.length > 1 ? mergeGeometries(list, false) : list[0] }));
  const skin = parts.filter((p) => p.role === 'paint'), deck = deckMap(skin.map((p) => p.geo), D.rear);
  for (const p of skin) p.skin = skinGeo(p.geo, S.skin, L);
  for (const p of [...parts, ...wheels.flatMap((w) => w.parts)]) for (const g of [p.geo, p.skin]) if (g) g.userData.shared = true;
  // materials that follow the menu are copies: one set for the player's car, one with the lights on for everybody else's
  const copies = (mine) => {
    const M = new Map(), all = new Set([...parts, ...wheels.flatMap((w) => w.parts)].map((p) => p.mat));
    for (const m of all) for (const k of ['rim', 'caliper', 'head', 'tail']) if (S[k] && S[k].test(m.name || '') && (mine || k === 'head' || k === 'tail')) {
      const c = m.clone(); M.set(m, c);
      if (k === 'caliper') { c.map = null; c.metalness = 0.3; c.roughness = 0.35; c.metalnessMap = c.roughnessMap = null; }
      if (k === 'rim' && c.metalness > 0.9) c.roughness = Math.max(0.22, c.roughness);
      if (k === 'head' || k === 'tail') { // a lamp that already glows keeps its own light; the others get it from their picture, or a plain colour
        const lit = c.emissive.getHex() !== 0; if (!lit) { if (c.map) { c.emissiveMap = c.map; c.emissive.set('#ffffff'); } else c.emissive.set(k === 'head' ? '#eef3ff' : '#ff2b3a'); c.emissiveIntensity = k === 'head' ? 1.5 : 1.8; }
        c.userData.on = c.emissiveIntensity; c.userData.plain = !c.emissiveMap;
      }
      c.userData.k = k;
    }
    return M;
  };
  const near = new Set(parts.filter((p) => { p.geo.computeBoundingBox(); const s = p.geo.boundingBox.getSize(new THREE.Vector3()); return ['paint', 'wing', 'glass'].includes(p.role) || (S.head && S.head.test(p.mat.name)) || S.tail.test(p.mat.name) || s.x > 3; }).map((p) => p.geo)); // still drawn on a car far away
  return { parts, wheels, deck, near, L, dims: { ...D }, mine: copies(true), theirs: copies(false) };
}
// the player's copies follow the colours in the menu
function updateGlbMats() {
  const cc = glbCar(cfg.model); if (!cc) return;
  for (const m of cc.baked.mine.values()) {
    const k = m.userData.k;
    if (k === 'rim') m.color.set(cfg.rimColor);
    if (k === 'caliper') m.color.set(cfg.caliper);
    if (k === 'head' && m.userData.plain) m.emissive.copy(CM.head.emissive);
    if (k === 'head' || k === 'tail') m.emissiveIntensity = m.userData.on * (cfg.lightsOn ? 1 : 0.15);
  }
}
// a lip grown out of the trailing edge of the trunk, following its curve
function deckLip(deck, chord, h, back) {
  const E = deck.edge.slice(0, Math.max(4, deck.edge.length - 1)), n = E.length - 1, rows = [];
  for (let j = -n; j <= n; j++) {
    const [x, z] = E[Math.abs(j)], k = 1 - 0.75 * (Math.abs(j) / n) ** 4, s = Math.sign(j), yb = deck.at(x + 0.02, z), yf = deck.at(x + chord, z), H = h * k, B = back * k;
    rows.push([[x + chord, yf - 0.004], [x + chord * 0.45, (yb + yf) / 2 + H * 0.36], [x - B, yb + H], [x - B - 0.004, yb + H - 0.014], [x + 0.03, yb - 0.03]].map(([a, b]) => [a, b, z * s]));
  }
  return stripGeo(rows);
}
// a surface through rows of points, with a hard edge along each strip
function stripGeo(rows) {
  const p = [], u = [], ix = [], m = rows[0].length;
  for (let j = 0; j < m - 1; j++) {
    const o = p.length / 3;
    for (const r of rows) for (const q of [r[j], r[j + 1]]) { p.push(...q); u.push(q[0] * 0.11, (q[1] + q[2]) * 0.22); }
    for (let i = 0; i < rows.length - 1; i++) { const a = o + i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/* c: what is fitted. o: { paint, plain } other paints than the player's own; mats: replacements for the car's own materials;
   solid: never show the original livery; all: one material for everything (the see-through ghost). */
function makeTunedRig(cc, c, o = {}) {
  const B = cc.baked, S = GLB_CARS[c.model], rig = new THREE.Group(), body = new THREE.Group(), mats = o.mats || B.mine, own = c.rimStyle !== 'factory', livery = c.vinyl === 'factory' && !o.solid;
  const paint = o.paint || CM.paint, plain = o.plain || CM.plain, sw = (m) => o.all || (m === CM.plain ? plain : m === CM.paint ? paint : m);
  const put = (parent, geo, mat) => { const m = new THREE.Mesh(geo, o.all || mat); m.castShadow = true; parent.add(m); return m; };
  for (const p of B.parts) {
    if ((p.role === 'brake' && own) || (p.role === 'wing' && c.spoiler !== 'factory')) continue;
    const painted = S.paint.test(p.mat.name || '') && !livery;
    if (painted) put(body, p.skin || p.geo, p.role === 'wing' ? (c.wingColor === 'carbon' ? CM.carbon : plain) : paint);
    else put(body, p.geo, p.role === 'glass' ? CM.glass : mats.get(p.mat) || p.mat);
  }
  if (c.spoiler === 'lip' || c.spoiler === 'duck') { // part of the body: the pattern runs on over it
    const g = c.spoiler === 'lip' ? deckLip(B.deck, 0.15, 0.035, 0.03) : deckLip(B.deck, 0.24, 0.085, 0.05); put(body, livery ? g : skinGeo(g, S.skin, B.L), livery ? plain : paint);
  }
  if (['gt', 'swan', 'tri'].includes(c.spoiler)) {
    const xe = B.deck.edge[Math.min(21, B.deck.edge.length - 1)][0], shift = xe + 2.21, k = S.skin.w / 0.9, z = 0.42 * k;
    const g = mergeByMaterial(wingGroup(c.spoiler, c.wingColor === 'body' ? CM.plain : CM.carbon, Math.min(B.deck.at(-1.93 + shift, z), B.deck.at(-1.98 + shift, z)), shift, k)); g.children.forEach((m) => { m.material = sw(m.material); }); body.add(g);
  }
  body.position.y = ({ stock: 0, sport: -0.025, stance: -0.05 })[c.susp]; rig.add(body);
  rig.userData.dims = B.dims;
  rig.userData.wheels = B.wheels.map((w) => {
    let g;
    if (own) {
      const k = Math.min(1.35, Math.max(1, w.width / 0.25)); g = mergeByMaterial(buildWheel(c, w.pos.x > 0, w.r)); g.scale.z = k; g.userData.side = w.s;
      g.children.forEach((m) => { m.material = sw(m.material); }); g.position.set(w.pos.x, w.r, w.s * (w.out - 0.004 - 0.124 * k)); if (w.s < 0) g.rotation.y = Math.PI;
    } else { g = new THREE.Group(); g.position.copy(w.pos); g.userData.side = 1; for (const p of w.parts) put(g, p.geo, mats.get(p.mat) || p.mat); }
    rig.add(g); return g;
  });
  rig.traverse((m) => { m.receiveShadow = false; });
  return rig;
}
// frees what was made for this rig alone; the shared parts of a .glb car stay
function disposeRig(rig) { rig.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
