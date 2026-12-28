/* ================= the shapes of our four cars =================
   Side profile and plan as curves over the length (x forward, r up from the car's floor), what each front bumper does to the nose,
   and draw(): the shut lines, lamps and details that give each car its face. Everything else is in 06-car-body.js. */
// FRONT: centre intake [half width, bottom, top], side intakes [from, to, bottom, top], splitter reach
const SHAPES = (() => {
  const { ss, mix, curve, range } = BK, SILL = (L) => curve([[-L, 0.1], [-L + 0.2, 0.035], [-L + 0.45, 0], [L - 0.4, 0], [L, 0.025]]);

  /* ---- Raven RS: a low coupe with a dark blade of light across the nose ---- */
  const raven = {
    L: 2.25, XF: 1.4, XR: -1.36, RW: 0.345, CY: 0.2, RA: 0.385, WID: 0.9,
    plan: curve([[-2.25, 0.9], [-1.9, 0.965], [-1.3, 1.02], [-0.7, 0.995], [0.2, 0.975], [0.9, 0.985], [1.4, 1], [1.9, 0.955], [2.25, 0.87]]),
    crease: curve([[-2.25, 0.655], [-1.9, 0.67], [-1.36, 0.668], [-0.6, 0.615], [0.2, 0.592], [0.9, 0.61], [1.4, 0.628], [1.85, 0.55], [2.25, 0.425]]),
    spine: curve([[-2.25, 0.765], [-2.1, 0.752], [-1.8, 0.748], [-1.3, 0.748], [0, 0.75], [0.9, 0.748], [1.4, 0.703], [1.9, 0.595], [2.12, 0.525], [2.25, 0.468]]),
    sill: curve([[-2.25, 0.1], [-2.05, 0.035], [-1.8, 0], [1.85, 0], [2.25, 0.025]]),
    tuck: curve([[-0.05, -0.09], [0, -0.06], [0.05, -0.022], [0.1, -0.012], [0.2, -0.034], [0.33, -0.05], [0.46, -0.036], [0.6, 0]]),
    noseP: curve([[0, 0.0], [0.07, 0.035], [0.16, 0.03], [0.3, 0.05], [0.38, 0.055], [0.43, 0.035], [0.48, 0]]),
    tailP: curve([[0.08, -0.05], [0.2, 0.02], [0.36, 0.04], [0.47, 0.03], [0.52, -0.005], [0.66, 0.0], [0.78, 0.03]]),
    roof: curve([[-1.8, 0.72], [-1.5, 0.845], [-1.15, 0.985], [-0.75, 1.085], [-0.35, 1.115], [-0.02, 1.095], [0.25, 1.01], [0.55, 0.885], [0.93, 0.715]]),
    cabU: curve([[-1.8, 0.6], [-1.4, 0.75], [-0.9, 0.815], [0, 0.82], [0.6, 0.81], [0.93, 0.79]]),
    FRONT: {
      stock: { c: [0.5, 0.09, 0.47], s: [0.68, 0.88, 0.1, 0.36], out: 0.02, body: 1 },
      street: { c: [0.53, 0.09, 0.5], s: [0.68, 0.89, 0.1, 0.4], out: 0.045 },
      sport: { c: [0.56, 0.08, 0.54], s: [0.68, 0.9, 0.09, 0.46], out: 0.06 },
      aggr: { c: [0.6, 0.07, 0.6], s: [0.7, 0.92, 0.08, 0.52], out: 0.1, can: 1 },
      track: { c: [0.64, 0.06, 0.66], s: [0.73, 0.94, 0.07, 0.6], out: 0.15, can: 2 }
    },
    sx: [...range(-1.8, -1.35, 7), -1.3, ...range(-1.24, -0.76, 9), -0.72, ...range(-0.66, -0.06, 10), -0.02, ...range(0.04, 0.68, 11), 0.72, ...range(0.77, 0.93, 4)],
    draw({ c, FB, Band, Top, Cab, line, patch, disc, seam, L }) {
      const { crease } = raven;
      seam(Band, [[0.78, 0.56], [0.83, 0.42], [0.82, 0.25], [0.76, 0.1], [0.7, 0.075], [-0.22, 0.075], [-0.3, 0.12], [-0.4, 0.3], [-0.45, 0.45], [-0.44, 0.598]]); seam(Band, [[0.78, 0.56], [0.76, crease(0.76)]]);
      seam(Top, [[0.76, 1], [0.72, 0.86]]); seam(Top, [[-0.44, 1], [-0.44, 0.84]]);
      seam(Top, [[1.02, 0.76], [2.02, 0.76], [2.03, 0.4], [2.03, 0]]);
      seam(Top, [[-1.78, 0], [-1.78, 0.72], [-2.2, 0.76]]);
      seam(Band, [[1.79, 0.05], [1.84, 0.3], [1.86, crease(1.86)]]); seam(Band, [[-1.75, 0.05], [-1.82, 0.32], [-1.98, 0.5]]);
      line(Band, [[-0.35, 0.5], [-0.2, 0.505]], 0.022, CM.dark, 0.003); // flush door handle
      line(Band, [[-0.92, 0.12], [0.96, 0.12]], 0.01, CM.dark, 0.0015, 40); // sill line
      disc(Top, -1.22, 0.9, 0.062, CM.dark, 0.0015, 0.056);
      if (c.fenderVents) for (let k = 0; k < 3; k++) line(Band, [[0.965 - k * 0.05, 0.54], [0.93 - k * 0.05, 0.36 + k * 0.03]], 0.024, CM.well, 0.003);
      else patch(Band, [[0.985, 0.5], [0.96, 0.4], [0.965, 0.28]], [[0.95, 0.5], [0.9, 0.42], [0.945, 0.3]], CM.well, 0.003);

      /* ---- lamps: a dark blade from the nose round to the fender, a light line on its upper edge, two projectors ---- */
      const hq = range(1.86, L + 0.56, 26), hu = curve([[1.86, 0.532], [2.05, 0.487], [L, 0.412], [L + 0.25, 0.385], [L + 0.56, 0.345]]), hl = curve([[1.86, 0.52], [2.05, 0.415], [L, 0.315], [L + 0.25, 0.292], [L + 0.56, 0.333]]);
      patch(Band, hq.map((q) => [q, hu(q)]), hq.map((q) => [q, hl(q)]), CM.housing, 0.004, 4);
      line(Band, range(1.9, L + 0.54, 26).map((q) => [q, hu(q) - 0.009]), 0.015, CM.head, 0.008, 1);
      for (const [a, b] of [[L - 0.02, L + 0.1], [L + 0.13, L + 0.25]]) { const m = (q) => mix(hl(q), hu(q), 0.4); line(Band, [[a, m(a)], [b, m(b)]], 0.04, CM.chrome, 0.006, 5); line(Band, [[a + 0.008, m(a)], [b - 0.008, m(b)]], 0.028, CM.head, 0.008, 5); }
      if (['sport', 'aggr'].includes(c.fbumper)) { const q = L + 1 - (FB.s[0] + FB.s[1]) / 2; line(Band, [[q - 0.07, 0.115], [q + 0.07, 0.105]], 0.016, CM.fog, -0.012); }
      // tail: one dark strip over the full width, wrapping onto the haunch
      const tq = range(-L - 1, -2.02, 30), tuR = (q) => 0.628 + (q > -L ? (q + L) * 0.03 : 0), tlR = (q) => (q > -L ? mix(0.545, 0.6, (q + L) / 0.23) : 0.545);
      patch(Band, tq.map((q) => [q, tuR(q)]), tq.map((q) => [q, tlR(q)]), CM.housing, 0.004, 2);
      const glow = (a, b, r, w) => line(Band, range(a, b, 14).map((q) => [q, r]), w, CM.tail, 0.008, 1);
      if (c.taillight === 'led') { glow(-L - 1, -2.06, 0.588, 0.022); } else { glow(-L - 0.58, -2.06, 0.606, 0.016); glow(-L - 0.52, -2.1, 0.568, 0.016); glow(-L - 1, -L - 0.62, 0.588, 0.006); }
    }
  };

  /* ---- Ember R: a short, upright hot hatch on black arches, with a glowing ring in each lamp ---- */
  const ember = {
    L: 2.0, XF: 1.27, XR: -1.27, RW: 0.33, CY: 0.185, RA: 0.37, WID: 0.87, us: 1.125, vs: 0.88, clr: { stock: 0.16, sport: 0.125, stance: 0.09 },
    plan: curve([[-2, 0.93], [-1.65, 0.985], [-1.27, 1.03], [-0.6, 0.995], [0.2, 0.985], [0.8, 0.995], [1.27, 1.025], [1.7, 0.97], [2, 0.89]]),
    crease: curve([[-2, 0.735], [-1.7, 0.752], [-1.27, 0.748], [-0.6, 0.705], [0.2, 0.68], [0.8, 0.685], [1.27, 0.69], [1.7, 0.625], [2, 0.535]]),
    spine: curve([[-2, 0.79], [-1.9, 0.805], [0, 0.82], [0.95, 0.8], [1.3, 0.765], [1.7, 0.685], [1.9, 0.628], [2, 0.585]]),
    sill: SILL(2), tuck: raven.tuck,
    noseP: curve([[0, 0], [0.07, 0.035], [0.16, 0.035], [0.26, 0.02], [0.34, 0.03], [0.46, 0.028], [0.54, 0.012], [0.6, -0.02]]),
    tailP: curve([[0.08, -0.04], [0.2, 0.025], [0.36, 0.045], [0.46, 0.035], [0.52, 0.01], [0.7, 0.0], [0.8, -0.02]]),
    roof: curve([[-1.95, 0.8], [-1.89, 0.99], [-1.81, 1.15], [-1.72, 1.25], [-1.6, 1.298], [-1.1, 1.335], [-0.5, 1.342], [0, 1.318], [0.14, 1.292], [0.36, 1.18], [0.66, 0.985], [0.98, 0.765]]),
    cabU: curve([[-1.95, 0.86], [-1.3, 0.85], [0, 0.835], [0.7, 0.82], [0.98, 0.8]]),
    FRONT: {
      stock: { c: [0.6, 0.1, 0.44], s: [0.72, 0.9, 0.12, 0.4], out: 0.02, body: 1 },
      street: { c: [0.62, 0.1, 0.46], s: [0.72, 0.91, 0.1, 0.42], out: 0.045 },
      sport: { c: [0.62, 0.08, 0.5], s: [0.72, 0.92, 0.09, 0.46], out: 0.06 },
      aggr: { c: [0.64, 0.07, 0.52], s: [0.73, 0.93, 0.08, 0.5], out: 0.1, can: 1 },
      track: { c: [0.68, 0.06, 0.54], s: [0.76, 0.95, 0.07, 0.52], out: 0.15, can: 2 }
    },
    bow: [0.2, 1.5, 0.1, 1.6], hump: [0.012, 0.012], dome: [0.012, 0.75, 1.0, 1.6, 1.85],
    deck: -1.88, hood: [1.08, 1.8], hole: [-1.9, 0.78], hoodX: -0.02, hoodTilt: -0.17,
    cab: { f: 0.98, r: -1.95, wf: [0.2, -0.05], wr: [0.09, 1.2, 1.95], lean: 0.3, rail: 0.05, up: [0.23, 0.1] },
    dlo: [-1.52, 0.77], taper: [-1.62, -1.3], header: 0.13, rear: [-1.93, -1.71], pillars: [[-0.5, -0.5, -0.4, -0.41]], fine: 0.03,
    sit: [0.02, 0.14], mir: 0.68, fin: -1.35, plateR: 0.5, hatch: [0.02, 0.15], roofSp: [-1.52, -1.71], roofX: [-0.45, -1.42, -1.73, 0.026, 0.014], roofY: 1.35, wing: { at: -1.6, shift: 0.4, k: 0.93, sink: 0.13 },
    draw({ c, FB, Band, Top, line, patch, disc, seam, L, CY, RA, XF, XR }) {
      const { crease } = ember;
      seam(Band, [[0.84, 0.64], [0.86, 0.4], [0.82, 0.13], [0.76, 0.1], [-0.38, 0.1], [-0.47, 0.18], [-0.5, 0.45], [-0.48, 0.69]]); seam(Band, [[0.84, 0.64], [0.83, crease(0.83)]]);
      seam(Top, [[0.83, 1], [0.8, 0.86]]); seam(Top, [[-0.48, 1], [-0.48, 0.86]]);
      seam(Top, [[1.08, 0.76], [1.8, 0.76], [1.81, 0.4], [1.81, 0]]);
      seam(Band, [[1.7, 0.05], [1.72, 0.3], [1.72, crease(1.72)]]); seam(Band, [[-1.7, 0.05], [-1.72, 0.32], [-1.85, 0.42], [-L, 0.42], [-L - 1, 0.42]]);
      line(Band, [[-0.4, 0.6], [-0.24, 0.605]], 0.024, CM.dark, 0.004); disc(Band, -1.62, 0.6, 0.055, CM.dark, 0.0015, 0.049);
      // black arches and sills, until wider fenders take their place
      if (c.width === 'stock') for (const xw of [XF, XR]) { const R = (d) => range(-0.04, 1.04, 32).map((t) => { const a = Math.PI * (1 - t); return [xw + (RA + d) * Math.cos(a), Math.max(0.01, CY + (RA + d) * Math.sin(a))]; }); patch(Band, R(0.001), R(0.052), CM.dark, 0.008, 2); }
      const sl = range(XR + RA + 0.045, XF - RA - 0.045, 26); patch(Band, sl.map((x) => [x, 0.004]), sl.map((x) => [x, 0.082]), CM.dark, 0.006, 2);
      if (c.fenderVents) for (let k = 0; k < 3; k++) line(Band, [[0.875 + k * 0.03, 0.655], [0.862 + k * 0.022, 0.55 + k * 0.02]], 0.014, CM.well, 0.003);
      // the face: a black panel from lamp to lamp, and a ring of light round each projector
      const q = range(L + 0.05, L + 1, 30), up = (v) => mix(0.5, 0.478, ss(L + 0.32, L + 0.6, v)) - 0.03 * (1 - ss(L + 0.05, L + 0.14, v)), dn = (v) => mix(0.335, 0.405, ss(L + 0.32, L + 0.5, v)) + 0.03 * (1 - ss(L + 0.05, L + 0.14, v));
      patch(Band, q.map((v) => [v, up(v)]), q.map((v) => [v, dn(v)]), CM.housing, 0.005, 3);
      disc(Band, L + 0.21, 0.418, 0.073, CM.head, 0.009, 0.057); disc(Band, L + 0.21, 0.418, 0.03, CM.head, 0.009); disc(Band, L + 0.21, 0.418, 0.04, CM.chrome, 0.0075, 0.03);
      line(Band, range(L + 0.37, L + 1, 20).map((v) => [v, 0.44]), 0.008, CM.head, 0.008, 1);
      if (['sport', 'aggr'].includes(c.fbumper)) { const v = L + 1 - (FB.s[0] + FB.s[1]) / 2; line(Band, [[v - 0.05, 0.13], [v + 0.05, 0.125]], 0.022, CM.fog, -0.012); }
      // tail: tall lamps up the corners, joined by a black panel above the plate
      const t = range(-L - 1, -1.93, 26); patch(Band, t.map((v) => [v, 0.71]), t.map((v) => [v, v < -L - 0.42 ? 0.625 : mix(0.625, 0.46, ss(-L - 0.42, -L - 0.3, v))]), CM.housing, 0.005, 3);
      const T = [[-L - 0.32, 0.688], [-1.955, 0.688], [-1.955, 0.485], [-L - 0.2, 0.485]];
      if (c.taillight === 'led') { line(Band, range(-L - 1, -1.95, 20).map((v) => [v, 0.668]), 0.018, CM.tail, 0.009, 1); line(Band, [[-1.965, 0.668], [-1.965, 0.49]], 0.02, CM.tail, 0.009); }
      else { line(Band, T, 0.02, CM.tail, 0.009); for (const v of [0.635, 0.59, 0.545]) line(Band, [[-L - 0.2, v], [-1.995, v]], 0.016, CM.tail, 0.009); }
      line(Band, [[-L - 0.5, 0.2], [-L - 0.38, 0.2]], 0.02, CM.tail, 0.008);
    }
  };

  /* ---- Blackjaw: a long, heavy fastback with a tall black mouth, four round lamps and claw marks for tail lights ---- */
  const blackjaw = {
    L: 2.42, XF: 1.55, XR: -1.42, RW: 0.36, CY: 0.205, RA: 0.4, WID: 0.955, us: 0.93, vs: 0.95, clr: { stock: 0.155, sport: 0.12, stance: 0.085 },
    plan: curve([[-2.42, 0.915], [-2.0, 0.985], [-1.42, 1.04], [-0.75, 0.985], [0.2, 0.965], [0.95, 0.985], [1.55, 1.015], [2.1, 0.99], [2.42, 0.935]]),
    crease: curve([[-2.42, 0.7], [-2.0, 0.715], [-1.42, 0.72], [-0.8, 0.66], [0.1, 0.635], [0.95, 0.65], [1.55, 0.665], [2.1, 0.645], [2.42, 0.6]]),
    spine: curve([[-2.42, 0.81], [-2.2, 0.8], [-1.5, 0.8], [0, 0.79], [0.6, 0.785], [1.4, 0.755], [2.05, 0.715], [2.3, 0.69], [2.42, 0.665]]),
    sill: SILL(2.42), tuck: raven.tuck,
    noseP: curve([[0, -0.01], [0.08, 0.025], [0.18, 0.025], [0.3, 0.0], [0.4, 0.0], [0.5, 0.02], [0.58, 0.05], [0.64, 0.045], [0.68, 0.0]]),
    tailP: curve([[0.08, -0.06], [0.2, 0.01], [0.36, 0.035], [0.46, 0.03], [0.52, 0.0], [0.66, 0.0], [0.74, 0.03], [0.82, 0.05]]),
    roof: curve([[-2.15, 0.78], [-1.8, 0.868], [-1.4, 0.985], [-1.0, 1.09], [-0.65, 1.145], [-0.35, 1.14], [-0.2, 1.105], [0.05, 0.995], [0.32, 0.87], [0.62, 0.755]]),
    cabU: curve([[-2.15, 0.58], [-1.7, 0.72], [-1.1, 0.8], [-0.2, 0.815], [0.3, 0.81], [0.62, 0.79]]),
    FRONT: {
      stock: { c: [0.52, 0.09, 0.34], s: [0.68, 0.88, 0.1, 0.3], out: 0.025, body: 1 },
      street: { c: [0.55, 0.09, 0.36], s: [0.68, 0.89, 0.1, 0.32], out: 0.05 },
      sport: { c: [0.58, 0.08, 0.38], s: [0.69, 0.9, 0.09, 0.36], out: 0.065 },
      aggr: { c: [0.62, 0.07, 0.4], s: [0.71, 0.92, 0.08, 0.38], out: 0.105, can: 1 },
      track: { c: [0.66, 0.06, 0.42], s: [0.74, 0.94, 0.07, 0.4], out: 0.16, can: 2 }
    },
    bow: [0.17, 1.95, 0.12, 1.95], crown: 6, hump: [0.03, 0.055], dome: [0.03, 0.62, 0.9, 1.95, 2.3],
    deck: -2.1, hood: [0.72, 2.18], hole: [-1.9, 0.42], hoodX: 0.14, hoodTilt: -0.05,
    cab: { f: 0.62, r: -2.15, wf: [0.2, -0.45], wr: [0.1, 0.9, 2.15], lean: 0.42, rail: 0.055, up: [0.23, 0.3] },
    dlo: [-1.12, 0.42], taper: [-1.35, -0.6], header: -0.22, rear: [-1.95, -0.98], pillars: [[-0.68, -0.7, -0.6, -0.62]],
    sit: [-0.28, 0.03], mir: 0.33, fin: -1.05, plateR: 0.4, roofX: [-0.6, -0.9, -1.06, 0.1, 0.055], roofY: 1.16, roofSp: [-0.8, -0.98], wing: { at: -2.18, shift: -0.17, k: 1.06, sink: 0 },
    draw({ c, FB, Band, Top, line, patch, dense, disc, seam, L }) {
      const { crease } = blackjaw;
      seam(Band, [[0.5, 0.6], [0.55, 0.42], [0.54, 0.25], [0.48, 0.1], [0.42, 0.075], [-0.5, 0.075], [-0.58, 0.12], [-0.66, 0.3], [-0.68, 0.48], [-0.66, 0.64]]); seam(Band, [[0.5, 0.6], [0.48, crease(0.48)]]);
      seam(Top, [[0.48, 1], [0.45, 0.86]]); seam(Top, [[-0.66, 1], [-0.66, 0.84]]);
      seam(Top, [[0.72, 0.76], [2.18, 0.76], [2.2, 0.4], [2.2, 0]]); seam(Top, [[-2.12, 0], [-2.12, 0.74], [-2.36, 0.78]]);
      seam(Band, [[2.03, 0.05], [2.06, 0.3], [2.06, crease(2.06)]]); seam(Band, [[-1.9, 0.05], [-1.98, 0.32], [-2.12, 0.48]]);
      line(Band, [[-0.6, 0.545], [-0.44, 0.55]], 0.024, CM.dark, 0.003); disc(Band, -1.92, 0.6, 0.06, CM.dark, 0.0015, 0.054);
      line(Band, range(-0.98, 1.1, 40).map((x) => [x, 0.12]), 0.012, CM.dark, 0.0015, 1);
      patch(Band, dense([[-0.8, 0.6], [-0.83, 0.5], [-0.84, 0.36]], 6), dense([[-0.92, 0.59], [-0.93, 0.52], [-0.87, 0.38]], 6), CM.well, 0.004, 4); // a scoop ahead of the rear wheel
      if (c.fenderVents) for (let k = 0; k < 3; k++) line(Band, [[1.1 - k * 0.055, 0.56], [1.06 - k * 0.055, 0.38 + k * 0.02]], 0.026, CM.well, 0.003);
      if (c.hood === 'stock') for (const u of [0.17]) line(Top, [[1.62, u], [1.2, u * 1.25]], 0.05, CM.well, 0.003, 10); // twin slots on the dome
      // the mouth: one black opening across the whole nose, slats, two round lamps at each end
      const q = range(L + 0.06, L + 1, 32), end = (v) => 0.05 * (1 - ss(L + 0.06, L + 0.16, v)), up = (v) => 0.565 - end(v), dn = (v) => mix(0.375, 0.345, ss(L + 0.4, L + 0.7, v)) + end(v);
      patch(Band, q.map((v) => [v, up(v)]), q.map((v) => [v, dn(v)]), CM.well, 0.004, 4);
      for (const t of [0.2, 0.4, 0.6, 0.8]) line(Band, range(L + 0.52, L + 1, 14).map((v) => [v, mix(dn(v), up(v), t)]), 0.012, CM.housing, 0.012, 1);
      line(Band, q.slice(2, -1).concat([L + 1]).map((v) => [v, up(v) + 0.001]), 0.012, CM.dark, 0.006, 1);
      for (const v of [L + 0.165, L + 0.355]) { disc(Band, v, 0.468, 0.074, CM.housing, 0.009); disc(Band, v, 0.468, 0.068, CM.head, 0.013, 0.057); disc(Band, v, 0.468, 0.036, CM.head, 0.013); disc(Band, v, 0.468, 0.046, CM.chrome, 0.0115, 0.036); }
      if (['sport', 'aggr'].includes(c.fbumper)) { const v = L + 1 - (FB.s[0] + FB.s[1]) / 2; line(Band, [[v - 0.07, 0.125], [v + 0.07, 0.12]], 0.018, CM.fog, -0.012); }
      // tail: a dark panel with three slanted claw marks at each side
      const t = range(-L - 1, -2.33, 30); patch(Band, t.map((v) => [v, 0.655]), t.map((v) => [v, 0.525]), CM.housing, 0.005, 3);
      if (c.taillight === 'led') { line(Band, range(-L - 1, -2.35, 20).map((v) => [v, 0.635]), 0.014, CM.tail, 0.009, 1); for (let k = 0; k < 3; k++) line(Band, [[-L - 0.1 - k * 0.13, 0.63], [-L - 0.13 - k * 0.13, 0.54]], 0.026, CM.tail, 0.009, 3); }
      else for (let k = 0; k < 3; k++) line(Band, [[-L - 0.06 - k * 0.14, 0.638], [-L - 0.11 - k * 0.14, 0.542]], 0.066, CM.tail, 0.009, 3);
    }
  };

  /* ---- Vanta GT: a mid-engine wedge; the cabin sits forward and the engine breathes through the flanks ---- */
  const vanta = {
    L: 2.25, XF: 1.38, XR: -1.42, RW: 0.345, CY: 0.215, RA: 0.385, WID: 0.965, vs: 1.02, clr: { stock: 0.13, sport: 0.1, stance: 0.08 },
    plan: curve([[-2.25, 0.94], [-1.9, 0.985], [-1.42, 1.03], [-0.85, 0.985], [-0.2, 0.93], [0.5, 0.945], [1.0, 0.98], [1.38, 1.005], [1.85, 0.955], [2.25, 0.85]]),
    crease: curve([[-2.25, 0.665], [-1.9, 0.7], [-1.42, 0.712], [-0.85, 0.645], [-0.1, 0.565], [0.6, 0.57], [1.05, 0.625], [1.38, 0.652], [1.75, 0.565], [2.05, 0.415], [2.25, 0.315]]),
    spine: curve([[-2.25, 0.735], [-1.9, 0.75], [-1.4, 0.755], [-0.9, 0.735], [0, 0.68], [0.9, 0.6], [1.3, 0.565], [1.7, 0.468], [2.1, 0.362], [2.25, 0.325]]),
    sill: SILL(2.25), tuck: raven.tuck,
    noseP: curve([[0, 0.03], [0.05, 0.07], [0.1, 0.06], [0.18, 0.03], [0.26, 0.03], [0.32, 0.0]]),
    tailP: curve([[0.08, -0.07], [0.2, -0.02], [0.36, 0.0], [0.5, 0.0], [0.6, 0.015], [0.68, 0.04], [0.76, 0.05]]),
    roof: curve([[-1.4, 0.735], [-1.05, 0.848], [-0.65, 0.955], [-0.25, 1.005], [0.08, 1.0], [0.28, 0.963], [0.6, 0.845], [0.9, 0.715], [1.2, 0.582]]),
    cabU: curve([[-1.4, 0.5], [-1.0, 0.68], [-0.4, 0.79], [0.3, 0.8], [0.8, 0.775], [1.2, 0.72]]),
    FRONT: {
      stock: { c: [0.3, 0.14, 0.5], s: [0.42, 0.9, 0.14, 0.62], out: 0.03, body: 1 },
      street: { c: [0.3, 0.12, 0.54], s: [0.4, 0.91, 0.12, 0.65], out: 0.055 },
      sport: { c: [0.3, 0.1, 0.6], s: [0.38, 0.92, 0.1, 0.68], out: 0.07 },
      aggr: { c: [0.3, 0.09, 0.66], s: [0.37, 0.93, 0.09, 0.72], out: 0.11, can: 1 },
      track: { c: [0.3, 0.08, 0.7], s: [0.36, 0.95, 0.08, 0.76], out: 0.17, can: 2 }
    },
    bow: [0.36, 1.6, 0.14, 1.8], crown: 3.6, hump: [0.045, 0.04], well: [0.86, 0.74, 0.6, 0.42], dome: [0.006, 1.2, 1.4, 1.8, 2.1],
    deck: -1.98, hood: [1.3, 2.08], covers: [[-1.98, -1.25]], hole: [-1.2, 1.02], hoodX: -2.93, hoodTilt: 0,
    cab: { f: 1.2, r: -1.4, wf: [0.3, -0.05], wr: [0.05, 0.5, 1.4], lean: 0.5, rail: 0.05, up: [0.3, 0.3] },
    dlo: [-0.78, 0.96], taper: [-1.0, -0.25], header: 0.27, rear: [-1.25, -0.6], pillars: [],
    sit: [0.3, -0.12], tub: 1.8, mir: 0.84, fin: -0.52, plateR: 0.32, exY: 0.2, roofX: [-0.1, -0.52, -0.68, 0.075, 0.045], roofY: 1.015, roofSp: [-0.42, -0.6], wing: { at: -2.02, shift: 0, k: 1.06, sink: 0 },
    draw({ c, FB, Band, Top, line, patch, dense, disc, seam, L }) {
      const { crease } = vanta;
      seam(Band, [[0.86, 0.54], [0.9, 0.4], [0.88, 0.22], [0.8, 0.09], [-0.2, 0.09], [-0.34, 0.2], [-0.42, 0.4], [-0.4, 0.55]]); seam(Band, [[0.86, 0.54], [0.84, crease(0.84)]]);
      seam(Top, [[0.84, 1], [0.8, 0.86]]); seam(Top, [[1.3, 0.76], [1.32, 0.3], [1.32, 0]]); seam(Top, [[1.3, 0.76], [2.08, 0.62], [2.1, 0.3], [2.1, 0]]);
      seam(Top, [[-1.25, 0.76], [-1.98, 0.76], [-1.99, 0]]); seam(Band, [[1.77, 0.05], [1.82, 0.3], [1.83, crease(1.83)]]);
      line(Band, [[-0.34, 0.475], [-0.2, 0.47]], 0.02, CM.dark, 0.003);
      // the intake behind the door: a deep black opening, slats, and a strake that runs on over the haunch
      const A = [[-0.46, 0.5], [-0.62, 0.535], [-0.8, 0.555], [-0.96, 0.545]], B = [[-0.52, 0.2], [-0.66, 0.17], [-0.8, 0.165], [-0.93, 0.21]];
      patch(Band, dense(A, 6), dense(B, 6), CM.well, 0.004, 10); for (const t of [0.25, 0.45, 0.65, 0.85]) line(Band, A.map((a, i) => [mix(a[0], B[i][0], t), mix(a[1], B[i][1], t)]), 0.014, CM.housing, 0.008, 6);
      line(Band, [...A.map(([x, r]) => [x, r + 0.012]), [-1.1, 0.625]], 0.03, c.skirt === 'stock' ? CM.plain : CM.carbon, 0.012, 7); line(Band, [[0.62, 0.15], [0.1, 0.145], [-0.4, 0.18], [-0.52, 0.2]], 0.02, CM.dark, 0.003, 12);
      if (c.fenderVents) for (let k = 0; k < 3; k++) line(Band, [[0.965 - k * 0.045, 0.52], [0.94 - k * 0.045, 0.36 + k * 0.02]], 0.022, CM.well, 0.003);
      // engine cover: slats under the rear screen, and a spine
      if (!['louvers', 'vents', 'scoop'].includes(c.hood)) for (let k = 0; k < 6; k++) line(Top, [[-1.36 - k * 0.095, 0], [-1.33 - k * 0.095, 0.56 - k * 0.035]], 0.05, CM.well, 0.004, 8);
      for (const d of [0, 0.075]) line(Top, [[1.7 - d, 0.14], [1.66 - d, 0.32], [1.57 - d, 0.5]], 0.034, CM.well, 0.003, 8); // air let out through the front lid
      // lamps: thin blades swept up the fenders, with a second line hooked into the nose
      const up = [[2.17, 0.56], [2.08, 0.68], [1.95, 0.79], [1.78, 0.875]], dn = [[2.21, 0.72], [2.12, 0.8], [1.97, 0.88], [1.76, 0.905]];
      patch(Top, up, dn, CM.housing, 0.004, 3); line(Top, up.map(([x, u], i) => [mix(x, dn[i][0], 0.3), mix(u, dn[i][1], 0.3)]), 0.017, CM.head, 0.009, 6);
      line(Top, [[2.15, 0.71], [2.06, 0.78]], 0.03, CM.head, 0.009, 4); line(Band, [[L + 0.12, 0.265], [L + 0.3, 0.268], [L + 0.5, 0.262]], 0.012, CM.head, 0.006, 6);
      if (['sport', 'aggr'].includes(c.fbumper)) line(Band, [[L + 0.28, 0.1], [L + 0.4, 0.098]], 0.014, CM.fog, -0.012);
      // tail: one thin line of light over a black mesh panel
      const t = range(-L - 1, -2.1, 30); patch(Band, t.map((v) => [v, 0.628]), t.map((v) => [v, mix(0.4, 0.565, ss(-L - 0.2, -2.12, v))]), CM.housing, 0.004, 4);
      for (let k = 0; k < 4; k++) line(Band, range(-L - 1, -L - 0.16, 16).map((v) => [v, 0.43 + k * 0.034]), 0.007, CM.dark, 0.008, 1);
      const glow = (a, b, r, w) => line(Band, range(a, b, 16).map((v) => [v, r]), w, CM.tail, 0.009, 1);
      if (c.taillight === 'led') glow(-L - 1, -2.12, 0.598, 0.024); else { glow(-L - 0.5, -2.12, 0.605, 0.016); for (let k = 0; k < 4; k++) glow(-L - 0.22 - k * 0.09, -L - 0.16 - k * 0.09, 0.565, 0.026); }
      line(Band, [[-L - 1, 0.17], [-L - 0.94, 0.17]], 0.03, CM.tail, 0.01);
    }
  };
  return { raven, ember, blackjaw, vanta };
})();
const bodyMakers = {}; // built from the shapes on first use
const buildCar = (c) => { const id = Object.hasOwn(SHAPES, c.model) ? c.model : baseOf(c.model); return (bodyMakers[id] || (bodyMakers[id] = makeBody(SHAPES[id])))(c); };
