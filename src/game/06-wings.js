/* ---- rear wings ----
   Drawn for the Raven's trunk; y is the height of the trunk under the stands. shift moves the wing along the car and k makes
   it wider or narrower, for the .glb cars. */
function wingGroup(kind, wm, y, shift = 0, k = 1) {
  const out = new THREE.Group(), add = (g, mat) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; out.add(m); return m; };
  const slab = (P, th) => { const s = new THREE.Shape(); P.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); g.translate(0, 0, -th / 2); return g; };
  const foil = (x, h, chord, half, pitch, drop = 0.035) => { // an aerofoil that dips slightly toward its ends
    const N = 12, C = 24, sec = [], p = [], n = [], u = [], ix = [], cp = Math.cos(pitch), sp = Math.sin(pitch);
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, t = (1 + Math.cos(a)) / 2, th = 0.075 * Math.pow(t, 0.9) * Math.pow(1 - t, 0.5) * 1.6 + 0.004; sec.push([-chord * (1 - t), (Math.sin(a) >= 0 ? th * 0.35 : -th) * chord * 1.5 + 0.09 * chord * (1 - t) ** 2]); }
    for (let j = 0; j <= C; j++) {
      const w = j / C * 2 - 1, d = Math.abs(w) ** 3, q = 1 - 0.12 * d, R = sec.map(([a, b]) => [x + shift + (a * cp + b * sp) * q, h + (-a * sp + b * cp) * q - drop * d, w * half * k]);
      R.forEach((v, i) => { const a = R[(i - 1 + N) % N], b = R[(i + 1) % N], m = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...m) || 1; p.push(...v); n.push(m[0] / l, m[1] / l, 0); u.push(v[0] * 0.11, (v[1] + v[2]) * 0.22); });
      if (j) for (let i = 0; i < N; i++) { const a = (j - 1) * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); add(g, wm);
  };
  const plate = (x, h, half, w, t) => { for (const s of [1, -1]) add(slab(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), f = (v) => Math.sign(v) * Math.sqrt(Math.abs(v)); return [w * (f(C) - 1) / 2 - S * t * 0.18, t * f(S) / 2 * (1 - 0.22 * C)]; }), 0.012), wm).position.set(x + 0.03 + shift, h, s * half * k); };
  const strut = (P0, w, half) => { const c3 = new THREE.CatmullRomCurve3(P0.map(([a, b]) => new THREE.Vector3(a, b, 0))), n = 14, A = [], B = []; for (let i = 0; i <= n; i++) { const p = c3.getPoint(i / n), t = c3.getTangent(i / n), q = w * (1 - 0.35 * i / n); A.push([p.x - t.y * q, p.y + t.x * q]); B.unshift([p.x + t.y * q, p.y - t.x * q]); } for (const s of [1, -1]) add(slab([...A, ...B], 0.02), CM.dark).position.set(shift, 0, s * half * k); };
  if (kind === 'gt') { strut([[-1.93, y - 0.03], [-1.98, y + 0.12], [-2.06, y + 0.255]], 0.045, 0.42); foil(-1.93, y + 0.27, 0.36, 0.86, 0.1); plate(-1.93, y + 0.245, 0.86, 0.4, 0.15); }
  if (kind === 'swan') { strut([[-1.84, y - 0.03], [-1.86, y + 0.2], [-1.92, y + 0.38], [-2.02, y + 0.44], [-2.12, y + 0.41], [-2.14, y + 0.35]], 0.034, 0.4); foil(-1.96, y + 0.34, 0.38, 0.89, 0.12); plate(-1.96, y + 0.31, 0.89, 0.43, 0.18); }
  if (kind === 'tri') { strut([[-1.93, y - 0.03], [-1.98, y + 0.12], [-2.06, y + 0.265]], 0.045, 0.42); foil(-1.92, y + 0.28, 0.32, 0.86, 0.06); foil(-2.2, y + 0.35, 0.17, 0.86, 0.45); plate(-1.92, y + 0.29, 0.86, 0.46, 0.2); }
  return out;
}
