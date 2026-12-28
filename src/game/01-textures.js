/* ================= textures ================= */
import { mkCanvas, canvasTex } from '../lib/canvas.js';

const vinylCanvas = mkCanvas(2048, 1024);
const vinylTex = canvasTex(vinylCanvas);
const PXM = 2048 * 0.5 / 4.6;            // canvas px per metre along the car
const VX = (h, x) => (h * 0.5 + (x + 2.3) / 4.6 * 0.5) * 2048;
const VY = (y) => 1024 - y * 512;         // side: height above body floor
const VT = (f) => 0.28 * f * 1024;        // top: |z| / half-width
const SIDE_STRIPES = [[0.44, 0.5], [0.4, 0.415]]; // side: from, to (m above the floor)
const LOW_DECAL = { x: [-0.32, 0.3], y: 0.17, size: 0.125 }; // on a pattern the decal goes small and low on the door
const lumOf = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
const rimOf = (c) => { const L = lumOf(c.stickerColor); return Math.abs(lumOf(c.color) - L) > 0.35 ? c.color : L > 0.5 ? '#121316' : '#f2f2f2'; }; // body colour, unless the letters would sink into it
let vinylKey = '';
// The .glb cars have one sheet per side instead of a flank and a top (skinGeo in 08-tuned-cars.js): it is longer, for the nose and the tail
// are laid out on it too, and past the end of a design it carries on as its mirror image.
const sheetOf = (c) => (GLB_CARS[c.model] ? { whole: true, px: 1024 / (2 * SKIN_X), x: (h, x) => h * 1024 + (x + SKIN_X) / (2 * SKIN_X) * 1024, top: (z) => 1024 - (SKIN_TOP - z) * 512 } : { px: PXM, x: VX, top: (z) => VT(z / 0.85) });
const vinylKeyOf = (c) => JSON.stringify([c.vinyl, ...WRAP_KEYS.map((k) => c[k]), c.raceNum, c.sticker, c.stickerColor, c.model]);
// the player's car; nothing is drawn again while nothing on it has changed (force: the lettering's font has just loaded)
function drawVinyl(force) { const key = vinylKeyOf(cfg); if (key === vinylKey && !force) return; vinylKey = key; paintVinyl(vinylCanvas, cfg); vinylTex.needsUpdate = true; }
// paint the vinyl canvas of any car; a smaller canvas gets the same picture at a lower size
function paintVinyl(canvas, c) {
  const g = canvas.getContext('2d'), k = canvas.width / 2048, wrap = WRAPS[c.vinyl], Q = sheetOf(c);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = c.color; g.fillRect(0, 0, 2048, 1024);
  WRAP_ART(g, c, Q);
  g.fillStyle = c.vinylColor;
  for (const h of [0, 1]) {
    if (c.vinyl === 'twotone') g.fillRect(h * 1024, VY(0.3), 1024, 1024 - VY(0.3));
    if (c.vinyl === 'stripes') {
      for (const [a, b] of SIDE_STRIPES) g.fillRect(h * 1024, VY(b), 1024, (b - a) * 512);
      for (const [a, b] of Q.whole ? [[-2.9, 2.9]] : [[0.78, 2.3], [-0.82, 0.02], [-2.3, -1.44]]) g.fillRect(Q.x(h, a), Q.top(0.085), (b - a) * Q.px, Q.top(0.204) - Q.top(0.085));
    }
    if (c.sticker && c.vinyl !== 'race') { // the race wrap has its own place for it
      g.save(); g.fillStyle = c.stickerColor;
      const M = modelOf(c), D = (Q.whole ? !wrap && c.vinyl !== 'stripes' && { x: [-0.72, 0.72], y: 0.34, size: 0.17 } : M.decal) || (wrap || c.vinyl === 'stripes' ? LOW_DECAL : { x: [-0.8 + (M.decalX || 0), 0.86], y: 0.36, size: 0.17 });
      g.font = `italic 700 ${Math.round(D.size * Q.px)}px "Chakra Petch", "Arial Narrow", sans-serif`;
      g.textBaseline = 'alphabetic'; g.translate(Q.x(h, D.x[h]), VY(D.y)); g.scale(h ? -1 : 1, 512 / Q.px);
      if (wrap || c.vinyl === 'twotone') { g.strokeStyle = rimOf(c); g.lineWidth = D.size * Q.px * 0.22; g.lineJoin = 'round'; g.strokeText(c.sticker, 0, 0); } // a rim keeps it readable on a pattern
      g.fillText(c.sticker, 0, 0); g.restore();
    }
  }
}
// a car that is not the player's: its own small vinyl texture on the given paint
function wrapPaint(c, paint) {
  const canvas = mkCanvas(1024, 512); paintVinyl(canvas, c);
  const m = paint.clone(); m.map = canvasTex(canvas); m.color.set('#ffffff'); return m;
}

function carbonTexture() {
  const c = mkCanvas(64, 64), g = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = ((i + (j >> 1)) % 2) ? '#22252c' : '#15171b'; g.fillRect(i * 8, j * 8, 8, 8); }
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(120, 60); return t;
}
const plateCanvas = mkCanvas(256, 64), plateTex = canvasTex(plateCanvas);
function drawPlate() {
  const g = plateCanvas.getContext('2d');
  g.fillStyle = '#e9e9e4'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#1b1c20'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58);
  g.fillStyle = '#16171b'; g.font = 'italic 700 36px "Chakra Petch", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText((cfg.sticker || 'RAVEN RS').slice(0, 10), 128, 34); plateTex.needsUpdate = true;
}
function bannerTexture() {
  const c = mkCanvas(1024, 320), g = c.getContext('2d');
  g.fillStyle = '#12131b'; g.fillRect(0, 0, 1024, 320);
  g.strokeStyle = '#2a2c3c'; g.lineWidth = 6; g.strokeRect(8, 8, 1008, 304);
  // original raven-head mark
  g.fillStyle = '#b8bccb';
  g.beginPath(); g.moveTo(70, 250); g.lineTo(110, 120); g.lineTo(170, 80); g.lineTo(230, 92); g.lineTo(300, 128); g.lineTo(236, 134); g.lineTo(206, 150); g.lineTo(196, 182); g.lineTo(170, 240); g.lineTo(150, 214); g.lineTo(128, 262); g.lineTo(112, 226); g.closePath(); g.fill();
  g.fillStyle = '#e4e6ee'; g.beginPath(); g.moveTo(230, 92); g.lineTo(300, 128); g.lineTo(250, 120); g.closePath(); g.fill();
  g.fillStyle = '#12131b'; g.beginPath(); g.arc(196, 112, 9, 0, Math.PI * 2); g.fill();
  g.font = 'italic 700 150px "Chakra Petch", "Arial Narrow", sans-serif'; g.textBaseline = 'middle';
  g.fillStyle = '#d7d9e2'; g.fillText('RAVEN', 330, 172);
  const w = g.measureText('RAVEN ').width; g.fillStyle = '#ff3d5a'; g.fillText('RS', 330 + w, 172);
  return canvasTex(c);
}
function slatTexture() {
  const c = mkCanvas(256, 256), g = c.getContext('2d');
  for (let y = 0; y < 256; y += 16) { g.fillStyle = '#2a2d3b'; g.fillRect(0, y, 256, 13); g.fillStyle = '#12131a'; g.fillRect(0, y + 13, 256, 3); }
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 4); return t;
}
function concreteTexture() {
  const c = mkCanvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#1b1c25'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = 22 + Math.random() * 18 | 0; g.fillStyle = `rgba(${v},${v},${v + 8},0.55)`; g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  g.strokeStyle = '#13141b'; g.lineWidth = 3; for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return t;
}
function puddleAlpha() {
  const c = mkCanvas(512, 512), g = c.getContext('2d');
  g.fillStyle = 'rgb(205,205,205)'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(95,95,95,0.9)'); gr.addColorStop(1, 'rgba(205,205,205,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * (0.4 + Math.random() * 0.5), Math.random() * 3, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}
function radialTex(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = mkCanvas(256, 256), g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
}
