import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ================= config ================= */
// id, name, one-line character for the Car menu
const MODEL_LIST = [
  ['raven', 'Raven RS', 'Balanced street coupe. The all-rounder this garage was built around.'],
  ['ember', 'Ember R', 'Light hot hatch: short, tall and eager. Revs high, turns in sharp, small engine.'],
  ['blackjaw', 'Blackjaw', 'Heavy muscle fastback. Long hood, wide haunches and a wall of low-end torque.'],
  ['vanta', 'Vanta GT', 'Mid-engine wedge supercar. Low, light and slippery, with the highest top speed.'],
  ['supra', 'Toyota Supra', 'Tuned Japanese GT. Handles like the Raven RS.'],
  ['rx7', 'Mazda RX-7', 'Light rotary coupe on a wide body kit. Drives like the Ember R.'],
  ['m4', 'BMW M4 Widebody', 'Heavy widebody bruiser. Drives like the Blackjaw.'],
  ['audi90', 'Audi 90 GTO', 'Boxy race car from the IMSA era. Drives like the Vanta GT.']
];
// Cars that come from a .glb in public/cars. Power and handling come from `base`; each has its own engine voice (ENGINE_VOICE).
// `wheels` matches the materials that spin; parts shared by both sides are split into four corners on load.
// For the tuning (08-tuned-cars.js) the other patterns name the materials of the paint, glass, lamps, rims and calipers; `wing` also gives
// the height above which a loose piece at the tail is the car's own wing. `skin` lays out the vinyl: height of the sill, scale of the
// height, half width at the doors. `livery`: the paint is a picture that can be kept. `look`: how the car comes.
const GLB_CARS = {
  supra: { file: 'cars/supra.glb', base: 'raven', length: 4.55, wheels: /^(wheel|Brake_Disc)$/, paint: /^(Livery|material)$/, livery: true, wing: [/^(Spoiler|screw)$/, 0.8], glass: /^Glass$/, head: /^headlights$/, tail: /^Tail_Lights$/, caliper: /^Brake_Caliper$/, skin: { floor: 0.17, vs: 0.98, w: 0.9 }, look: { color: '#1fb5ad', tint: 'dark', caliper: '#9be22d' } },
  rx7: { file: 'cars/rx7.glb', base: 'ember', length: 4.4, wheels: /^(Tyres|Rims|Rims_2|Material\.001|Disk|Disk_2)$/, paint: /^Body$/, wing: [/^(Carbon_Fiber_Wing|Screw_dark_001_001)$/, 0.8], head: /^Glass_2$/, tail: /^Brakelamp$/, rim: /^Rims(_2)?$/, caliper: /^Caliper$/, skin: { floor: 0.17, vs: 1, w: 0.94 }, look: { color: '#b01019', finish: 'metal', rimColor: '#24262c' } },
  m4: { file: 'cars/m4.glb', base: 'blackjaw', length: 4.85, wheels: /^(sidetyre|main|disk\.001|metalblack|Material\.001)$/, paint: /PaintTNR/, wing: [/Base_Material1\.001$/, 0.95], glass: /^glasswindshiled$/, head: /^emit$/, tail: /^wmit_red$/, rim: /^main$/, caliper: /^Material\.002$/, skin: { floor: 0.2, vs: 0.86, w: 0.98 }, look: { color: '#0f4a4a', finish: 'metal', rimColor: '#3a3d45', caliper: '#ff6a1a', headlight: 'amber', tint: 'dark' } },
  audi90: { file: 'cars/audi90.glb', base: 'vanta', length: 4.6, wheels: /^(GENERIC_TREAD_SLICK|GENERIC_TIRE_GOODYEAR|AUDI_90_WHEEL)\b/, paint: /^AUDI_90_PAINT\./, livery: true, wing: [/^AUDI_90_PAINT\./, 0.78], glass: /^GENERIC_WINDOWS/, tail: /^AUDI_90_(TAIL)?LIGHTS/, skin: { floor: 0.12, vs: 0.88, w: 1 }, wingPaint: true, look: { color: '#f2f2f2', tint: 'dark', wingColor: 'body' } }
};
const baseOf = (id) => (GLB_CARS[id] ? GLB_CARS[id].base : id);
const DEFAULTS = {
  color: '#d42a3c', color2: '#2a6cff', finish: 'gloss', width: 'stock', susp: 'stock', fbumper: 'stock', rbumper: 'stock',
  skirt: 'stock', hood: 'stock', spoiler: 'none', wingColor: 'carbon', exhaust: 'dual', vinyl: 'none', vinylColor: '#f2f2f2', vinylColor2: '#ffb300', vinylColor3: '#f2f2f2', raceNum: 27,
  sticker: 'RAVEN', stickerColor: '#f2f2f2', rimStyle: 'classic', rimSize: 18, rimColor: '#c9ced6', caliper: '#e0262f',
  brakes: 'stock', tint: 'light', neon: 'off', headlight: 'white', taillight: 'red', lightsOn: false,
  roof: 'none', mirrors: 'stock', fenderVents: false, finalDrive: 4.1, ecu: 'balanced', nitroTune: 'balanced',
  engine: 0, turbo: 'none', nitro: 0, gearbox: 'stock', tires: 'street', model: 'raven', custom: false, bov: 'soft', tuned: false
};
// The looks a car comes with (factoryLook); the rest of a build is power, brakes, neon and the like. `tuned` marks a .glb car's
// build made since these cars can be changed; without it (an old save, code or ghost) the car appears as it was, untouched.
const PER_CAR = ['color', 'color2', 'finish', 'width', 'susp', 'fbumper', 'rbumper', 'skirt', 'hood', 'spoiler', 'wingColor', 'exhaust', 'vinyl', 'vinylColor', 'vinylColor2', 'vinylColor3', 'sticker', 'stickerColor', 'rimStyle', 'rimSize', 'rimColor', 'caliper', 'tint', 'headlight', 'taillight', 'roof', 'mirrors', 'fenderVents'];
const pickKeys = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const OWN_LOOKS = { ember: { color: '#ff6a1a', sticker: '' }, blackjaw: { color: '#c9a227', sticker: '' }, vanta: { color: '#9be22d', sticker: '' } };
const factoryLook = (id) => ({ ...pickKeys(DEFAULTS, PER_CAR), ...OWN_LOOKS[id], ...(GLB_CARS[id] ? { sticker: '', rimStyle: 'factory', spoiler: 'factory', vinyl: GLB_CARS[id].livery ? 'factory' : 'none', ...GLB_CARS[id].look } : {}), tuned: true });
const wingOf = (c) => (c.spoiler === 'factory' ? 'gt' : c.spoiler); // for the numbers: every factory wing is a big one
// Full-body wraps, drawn in 01-wraps.js: name, one line for the menu, what each pattern colour paints, and ready colour sets
// (set name, body colour, then the pattern colours).
const WRAPS = {
  adras: { name: 'Adras', desc: 'Uzbek ikat cloth with frayed threads, woven into the paint.', slots: ['Cloth', 'Rings', 'Threads'], sets: [['Crimson', '#16203f', '#c2183a', '#f0b32e', '#f4ead6'], ['Emerald', '#f1ece0', '#0f7a5a', '#f0b32e', '#f7f2e6'], ['Violet', '#15151a', '#5a2a9c', '#2ec4b6', '#f4ead6']] },
  feather: { name: 'Raven feathers', desc: 'A wing opening backwards from the front wheel.', slots: ['Feathers', 'Tips'], sets: [['Night', '#15161c', '#2b2f45', '#36e0d0'], ['Ivory', '#e9e6df', '#c9c2b4', '#b3202c'], ['Amber', '#2a0d3a', '#5a1f7a', '#ffb03a']] },
  sunset: { name: 'Sunset', desc: 'Halftone fade, a striped sun and palms.', slots: ['Front', 'Middle', 'Rear'], sets: [['Dusk', '#1b1230', '#ff3d8b', '#ff7a45', '#ffc24a'], ['Lagoon', '#062a3a', '#1590c9', '#39d0c8', '#e8f7c8'], ['Candy', '#f2efe8', '#7a3df0', '#ff4fa0', '#ff9a5a']] },
  race: { name: 'Race team', desc: 'Your number, and your decal text as the team name.', slots: ['Rear and stripe', 'Accent'], sets: [['Blue', '#f2f2f2', '#1546c8', '#ff4326'], ['Gold', '#15161c', '#d9a520', '#f2f2f2'], ['Green', '#f2f2f2', '#0c7a4b', '#ffb300']] },
  topo: { name: 'Pass map', desc: 'Height lines of the mountain pass all over the body.', slots: ['Front lines', 'Rear lines'], sets: [['Copper', '#1d2b2a', '#ff8a3c', '#f2e3c4'], ['Paper', '#e6e1d3', '#1f4f46', '#c2542a'], ['Aurora', '#1b1c3a', '#5fd0ff', '#f07ad0']] },
  shard: { name: 'Shards', desc: 'The rear breaks up like glass.', slots: ['Shards', 'Rear end', 'Sparks'], sets: [['Violet', '#d9dce6', '#6d2fd6', '#16122b', '#2ee6d6'], ['Ember', '#15161c', '#e0262f', '#6a0c18', '#ffb03a'], ['Ice', '#1546c8', '#0b1f66', '#050a26', '#f2f2f2']] },
  girih: { name: 'Girih', desc: 'Eight-pointed stars of glazed tilework.', slots: ['Lines', 'Tiles'], sets: [['Turquoise', '#0e6f7c', '#f0c96a', '#35c3c9'], ['Porcelain', '#efe9dc', '#1c4fa0', '#4fb0d8'], ['Garnet', '#6d1730', '#f0c96a', '#c8334c']] }
};
const WRAP_KEYS = ['color', 'vinylColor', 'vinylColor2', 'vinylColor3'];
const wrapSet = (id, i) => Object.fromEntries(WRAPS[id].sets[i].slice(1).map((hex, k) => [WRAP_KEYS[k], hex]));
const PLAIN_VINYLS = ['none', 'stripes', 'twotone'];
const SHOWCASE = {
  color: '#16203f', color2: '#2a6cff', finish: 'gloss', width: 'wide', susp: 'stance', fbumper: 'aggr', rbumper: 'diff',
  skirt: 'carbon', hood: 'vents', spoiler: 'gt', wingColor: 'body', vinyl: 'adras', vinylColor: '#c2183a', vinylColor2: '#f0b32e', vinylColor3: '#f4ead6', sticker: '',
  rimStyle: 'six', rimSize: 18, rimColor: '#3a3d45', caliper: '#e0262f', brakes: 'ceramic', neon: '#ff3da8', lightsOn: true,
  headlight: 'xenon', tint: 'dark', taillight: 'red', roof: 'none', mirrors: 'aero', fenderVents: true, tuned: true, engine: 3, turbo: 'big', nitro: 1, gearbox: 'race', tires: 'slick', exhaust: 'dual'
};
const STORE_KEY = 'raven-rs-3d-v1';
// every part a build may name; anything else (a broken code, a stranger's message) falls back to the stock part
const CHOICES = {
  finish: ['gloss', 'metal', 'mat', 'pearl', 'chameleon'], width: ['stock', 'wide', 'over'], susp: ['stock', 'sport', 'stance'],
  fbumper: ['stock', 'street', 'sport', 'aggr', 'track'], rbumper: ['stock', 'clean', 'sport', 'diff', 'track'], skirt: ['stock', 'sport', 'carbon', 'aero'],
  hood: ['stock', 'bulge', 'scoop', 'vents', 'louvers', 'carbon'], spoiler: ['none', 'factory', 'lip', 'duck', 'roof', 'gt', 'swan', 'tri'], wingColor: ['carbon', 'body'],
  exhaust: ['single', 'dual', 'quad', 'center'], rimStyle: ['factory', 'classic', 'six', 'mesh', 'y', 'aero', 'deep'], rimSize: [17, 18, 19, 20], brakes: ['stock', 'sport', 'ceramic'],
  tint: ['none', 'light', 'dark', 'limo'], headlight: ['white', 'xenon', 'amber'], taillight: ['red', 'smoke', 'led'], roof: ['none', 'scoop', 'vortex', 'louvers'], mirrors: ['stock', 'aero'],
  engine: [0, 1, 2, 3, 4], turbo: ['none', 'small', 'big'], nitro: [0, 1, 2], gearbox: ['stock', 'sport', 'race'], tires: ['street', 'sport', 'slick'], bov: ['off', 'soft', 'flutter'], ecu: ['low', 'balanced', 'high'], nitroTune: ['long', 'balanced', 'power']
};
const clean = (o) => {
  const out = { ...DEFAULTS };
  if (o && typeof o === 'object') for (const k of Object.keys(DEFAULTS)) if (o[k] !== undefined && typeof o[k] === typeof DEFAULTS[k]) out[k] = o[k];
  out.sticker = String(out.sticker).slice(0, 14);
  if (!Object.hasOwn(WRAPS, out.vinyl) && ![...PLAIN_VINYLS, 'factory'].includes(out.vinyl)) out.vinyl = out.vinyl === 'line' ? 'stripes' : 'none'; // a pattern taken out of the game, from a saved car, a code or an older client
  for (const k of Object.keys(CHOICES)) if (!CHOICES[k].includes(out[k])) out[k] = DEFAULTS[k];
  for (const k of [...WRAP_KEYS, 'color2', 'rimColor', 'caliper', 'stickerColor']) if (!/^#[0-9a-f]{6}$/i.test(out[k])) out[k] = DEFAULTS[k];
  out.raceNum = Math.max(0, Math.min(99, Math.round(out.raceNum) || 0));
  if (!MODEL_LIST.some((m) => m[0] === out.model)) out.model = 'raven';
  const S = GLB_CARS[out.model];
  if (S && !out.tuned) Object.assign(out, factoryLook(out.model));
  if (!S) { for (const k of ['rimStyle', 'spoiler', 'vinyl']) if (out[k] === 'factory') out[k] = DEFAULTS[k]; }
  else if (out.vinyl === 'factory' && !S.livery) out.vinyl = 'none';
  return out;
};
/* ---- the garage: every car keeps its own build, saved in this browser as it is changed ----
   { last: the car shown, edited: the car changed last, cars: { id: build } }. A car nobody has touched yet is not in it: it comes
   in its factory look with the power, brakes and neon of the car changed last, so that no car feels slower than the one before. */
const GARAGE_KEY = 'raven-rs-cars-v1';
const isCar = (id) => MODEL_LIST.some((m) => m[0] === id);
function readGarage() {
  try {
    const r = JSON.parse(localStorage.getItem(GARAGE_KEY)), out = { last: 'raven', edited: 'raven', cars: {} };
    if (r && r.cars && typeof r.cars === 'object') {
      for (const [id] of MODEL_LIST) { const b = r.cars[id]; if (b && typeof b === 'object') out.cars[id] = clean({ ...b, model: id, custom: false }); }
      const have = Object.keys(out.cars); if (!have.length) return null;
      out.edited = have.includes(r.edited) ? r.edited : have[0]; out.last = isCar(r.last) ? r.last : out.edited; return out;
    }
    const old = JSON.parse(localStorage.getItem(STORE_KEY)); // the single car that "Save my car" kept before
    if (old && typeof old === 'object') { const c = clean({ ...old, custom: false }); return { last: c.model, edited: c.model, cars: { [c.model]: c } }; }
  } catch (e) { /* nothing usable was kept */ }
  return null;
}
let canSave = true, myCars = readGarage() || { last: 'raven', edited: 'raven', cars: { raven: clean({ ...DEFAULTS, ...SHOWCASE }) } };
const buildOf = (id) => myCars.cars[id] || clean({ ...myCars.cars[myCars.edited], ...factoryLook(id), model: id });
let cfg = { ...buildOf(myCars.last) };
// Another tab may have changed other cars meanwhile, so each write starts from what is stored now.
function garageSync() { if (!canSave) return; const g = readGarage(); if (g) myCars = g; }
function garageWrite() { try { localStorage.setItem(GARAGE_KEY, JSON.stringify(myCars)); canSave = true; } catch (e) { canSave = false; } } // without storage the cars are still kept until the page closes
function keepCar() { garageSync(); myCars.cars[cfg.model] = { ...cfg, custom: false }; myCars.last = myCars.edited = cfg.model; garageWrite(); }
function showCar() { garageSync(); myCars.last = cfg.model; garageWrite(); } // only looked at: not a build of its own yet

const BODY_COLS = [['#d42a3c', 'Red'], ['#ff6a1a', 'Orange'], ['#f2c230', 'Yellow'], ['#9be22d', 'Lime'], ['#1e9e5a', 'Green'], ['#2ec4e6', 'Cyan'], ['#1f5fd6', 'Blue'], ['#6d2fd6', 'Purple'], ['#ff3da8', 'Pink'], ['#f2f2f2', 'White'], ['#9aa3ad', 'Silver'], ['#4a4f57', 'Graphite'], ['#121316', 'Black'], ['#c9a227', 'Gold']];
const VINYL_COLS = [['#f2f2f2', 'White'], ['#121316', 'Black'], ['#d9dce6', 'Silver'], ['#2ee6d6', 'Neon cyan'], ['#ff3da8', 'Neon pink'], ['#ffb300', 'Yellow'], ['#e0262f', 'Red'], ['#2a6cff', 'Blue']];
const KITS = [
  ['Factory', 'Stock bumpers, no wing. Clean slate.', { fbumper: 'stock', rbumper: 'stock', skirt: 'stock', width: 'stock', hood: 'stock', spoiler: 'none', roof: 'none', mirrors: 'stock', fenderVents: false }],
  ['Street', 'Sport bumpers and skirts with a trunk lip.', { fbumper: 'sport', rbumper: 'sport', skirt: 'sport', width: 'stock', hood: 'stock', spoiler: 'lip', roof: 'none', mirrors: 'stock', fenderVents: false }],
  ['Sleeper', 'Smooth front lip, tucked rear and a ducktail.', { fbumper: 'street', rbumper: 'clean', skirt: 'stock', width: 'stock', hood: 'bulge', spoiler: 'duck', roof: 'none', mirrors: 'stock', fenderVents: false }],
  ['Drift Missile', 'Bolt-on overfenders, vented hood, twin-element wing.', { fbumper: 'aggr', rbumper: 'sport', skirt: 'carbon', width: 'over', hood: 'vents', spoiler: 'tri', roof: 'none', mirrors: 'aero', fenderVents: true }],
  ['Widebody Show', 'Riveted widebody, diffuser and a GT wing.', { fbumper: 'aggr', rbumper: 'diff', skirt: 'carbon', width: 'wide', hood: 'carbon', spoiler: 'gt', roof: 'louvers', mirrors: 'aero', fenderVents: true }],
  ['Time Attack', 'Huge splitter, louvers, swan-neck wing, roof fins.', { fbumper: 'track', rbumper: 'track', skirt: 'aero', width: 'wide', hood: 'louvers', spoiler: 'swan', roof: 'vortex', mirrors: 'aero', fenderVents: true }]
];
function groupsFor(t) {
  const F = GLB_CARS[cfg.model]; // a car with parts of its own
  const P = (title, key, opts) => ({ type: 'pills', title, key, opts });
  const S = (title, key, opts) => ({ type: 'swatch', title, key, opts });
  // the colours of the fitted wrap's sets come first in its lists
  const W = WRAPS[cfg.vinyl], setCols = (key, list) => { const own = W ? W.sets.map((s) => [s[1 + WRAP_KEYS.indexOf(key)], s[0] + ' set']).filter(([hex], i, a) => a.findIndex((x) => x[0] === hex) === i) : []; return [...own, ...list.filter(([hex]) => !own.some((x) => x[0] === hex))]; };
  if (t === 'kits') return [{ type: 'kits' }];
  if (t === 'body') return [
    P('Front bumper', 'fbumper', [['stock', 'Stock'], ['street', 'Street lip'], ['sport', 'Sport'], ['aggr', 'Aggressive'], ['track', 'Time attack']]),
    P('Rear bumper', 'rbumper', [['stock', 'Stock'], ['clean', 'Tucked'], ['sport', 'Sport'], ['diff', 'Diffuser'], ['track', 'Time attack']]),
    P('Side skirts', 'skirt', [['stock', 'Stock'], ['sport', 'Sport'], ['carbon', 'Carbon'], ['aero', 'Aero winglets']]),
    P('Fenders', 'width', [['stock', 'Stock'], ['wide', 'Riveted widebody'], ['over', 'Bolt-on overfenders']]),
    P('Fender vents', 'fenderVents', [[false, 'None'], [true, 'Vented']]),
    P('Exhaust', 'exhaust', [['single', 'Single'], ['dual', 'Dual'], ['quad', 'Quad'], ['center', 'Center exit']])
  ];
  if (t === 'aero' && F) return [
    P('Spoiler', 'spoiler', [['factory', 'Original'], ['none', 'None'], ['lip', 'Trunk lip'], ['duck', 'Ducktail'], ['gt', 'GT wing'], ['swan', 'Swan-neck'], ['tri', 'Twin-element']]),
    ...(['gt', 'swan', 'tri'].includes(cfg.spoiler) || (F.wingPaint && cfg.spoiler === 'factory' && cfg.vinyl !== 'factory') ? [P('Wing finish', 'wingColor', [['carbon', 'Carbon'], ['body', 'Body color']])] : [])
  ];
  if (t === 'aero') return [
    P('Spoiler', 'spoiler', [['none', 'None'], ['lip', 'Trunk lip'], ['duck', 'Ducktail'], ['roof', 'Roof spoiler'], ['gt', 'GT wing'], ['swan', 'Swan-neck'], ['tri', 'Twin-element']]),
    P('Wing finish', 'wingColor', [['carbon', 'Carbon'], ['body', 'Body color']]),
    P('Hood', 'hood', [['stock', 'Stock'], ['bulge', 'Power bulge'], ['scoop', 'Scoop'], ['vents', 'Vented carbon'], ['louvers', 'Louvered'], ['carbon', 'Carbon']]),
    P('Roof', 'roof', [['none', 'Clean'], ['scoop', 'Roof scoop'], ['vortex', 'Vortex fins'], ['louvers', 'Rear louvers']]),
    P('Mirrors', 'mirrors', [['stock', 'Stock'], ['aero', 'Aero']])
  ];
  if (t === 'paint') return [
    S('Body color', 'color', setCols('color', BODY_COLS)),
    P('Finish', 'finish', [['gloss', 'Gloss'], ['metal', 'Metallic'], ['mat', 'Matte'], ['pearl', 'Pearl'], ['chameleon', 'Chameleon']]),
    S('Chameleon flip color', 'color2', [['#2a6cff', 'Blue'], ['#2ee6d6', 'Cyan'], ['#9b5cff', 'Violet'], ['#ff3da8', 'Pink'], ['#ffb300', 'Gold'], ['#3bd16f', 'Green']])
  ];
  if (t === 'vinyl') return [
    P('Pattern', 'vinyl', [...(F && F.livery ? [['factory', 'Original livery', 'The paint this car came with.']] : []), ['none', 'None', 'Plain paint.'], ...Object.entries(WRAPS).map(([id, w]) => [id, w.name, w.desc]), ['stripes', 'Racing stripes', 'Two stripes over the hood, roof and trunk.'], ['twotone', 'Two-tone', 'The lower half in a second color.']]),
    ...(W ? [{ type: 'sets', title: 'Color set' }, S('Body color', 'color', setCols('color', BODY_COLS)), ...W.slots.map((title, i) => S(title, WRAP_KEYS[i + 1], setCols(WRAP_KEYS[i + 1], VINYL_COLS)))] : !['none', 'factory'].includes(cfg.vinyl) ? [S('Pattern color', 'vinylColor', VINYL_COLS)] : []),
    ...(cfg.vinyl === 'race' ? [{ type: 'number', title: 'Race number' }] : []),
    ...(cfg.vinyl === 'factory' ? [] : [{ type: 'sticker' }, S('Decal color', 'stickerColor', VINYL_COLS)])
  ];
  if (t === 'wheels') return [
    P('Rim style', 'rimStyle', [...(F ? [['factory', 'Original']] : []), ['classic', 'Five-spoke'], ['six', 'Twin-spoke'], ['mesh', 'Mesh'], ['y', 'Turbine'], ['aero', 'Aero'], ['deep', 'Deep dish']]),
    ...(cfg.rimStyle === 'factory' ? [] : [P('Size', 'rimSize', [[17, '17"'], [18, '18"'], [19, '19"'], [20, '20"']])]),
    ...(cfg.rimStyle === 'factory' && !(F && F.rim) ? [] : [S('Rim color', 'rimColor', [['#c9ced6', 'Silver'], ['#3a3d45', 'Gunmetal'], ['#16171b', 'Black'], ['#c9a227', 'Gold'], ['#8c5a2b', 'Bronze'], ['#ededed', 'White'], ['#c8202e', 'Red'], ['#2ec4e6', 'Cyan']])]),
    ...(cfg.rimStyle === 'factory' && !(F && F.caliper) ? [] : [S('Brake caliper', 'caliper', [['#e0262f', 'Red'], ['#ffcc00', 'Yellow'], ['#ff6a1a', 'Orange'], ['#9be22d', 'Lime'], ['#2a6cff', 'Blue'], ['#3bd16f', 'Green'], ['#ff3da8', 'Pink'], ['#1a1a1a', 'Black']])])
  ];
  if (t === 'lights') return [
    S('Underglow', 'neon', [['off', 'Off'], ['#2ee6d6', 'Cyan'], ['#ff3da8', 'Pink'], ['#3d7bff', 'Blue'], ['#9b5cff', 'Violet'], ['#3bff8a', 'Green'], ['#ff3b3b', 'Red'], ['#ffffff', 'White']]),
    P('Headlights', 'lightsOn', [[false, 'Off'], [true, 'On']]),
    P('Headlight color', 'headlight', [['white', 'White'], ['xenon', 'Xenon'], ['amber', 'Amber']]),
    ...(F ? [] : [P('Taillights', 'taillight', [['red', 'Red'], ['smoke', 'Smoked'], ['led', 'LED bar']])]),
    ...(F && !F.glass ? [] : [P('Window tint', 'tint', [['none', 'None'], ['light', 'Light'], ['dark', 'Dark'], ['limo', 'Limo']])])
  ];
  return [
    P('Engine', 'engine', [[0, 'Stock'], [1, 'Stage 1'], [2, 'Stage 2'], [3, 'Stage 3'], [4, 'Stage 4']]),
    P('Turbo', 'turbo', [['none', 'None'], ['small', 'Small'], ['big', 'Big']]),
    P('Blow-off sound', 'bov', [['off', 'Off'], ['soft', 'Soft whoosh'], ['flutter', 'Flutter']]),
    P('Nitro', 'nitro', [[0, 'None'], [1, '1 bottle'], [2, '2 bottles']]),
    P('Gearbox', 'gearbox', [['stock', 'Stock'], ['sport', 'Sport'], ['race', 'Race']]),
    P('Suspension', 'susp', [['stock', 'Stock'], ['sport', 'Sport'], ['stance', 'Stance']]),
    P('Tires', 'tires', [['street', 'Street'], ['sport', 'Sport'], ['slick', 'Slick']]),
    P('Brakes', 'brakes', [['stock', 'Stock · fade when hot'], ['sport', 'Sport · stronger'], ['ceramic', 'Carbon-ceramic · no fade']]),
    P('Final drive', 'finalDrive', [[3.5, '3.50 · top speed'], [3.8, '3.80'], [4.1, '4.10 · balanced'], [4.4, '4.40'], [4.7, '4.70 · launch']]),
    P('ECU map', 'ecu', [['low', 'Low-end torque'], ['balanced', 'Balanced'], ['high', 'High-rpm power']]),
    P('Nitro tune', 'nitroTune', [['long', 'Long and soft'], ['balanced', 'Balanced'], ['power', 'Short and hard']])
  ];
}

function stats(c) {
  const B = modelOf(c).base;
  const hp = B.hp + [0, 40, 90, 160, 300][c.engine] + ({ none: 0, small: 50, big: 110 })[c.turbo];
  const weight = B.weight + ({ stock: 0, wide: 25, over: 15 })[c.width] + ({ none: 0, lip: 2, duck: 4, roof: 3, gt: 12, swan: 11, tri: 15 })[wingOf(c)] - (c.hood === 'carbon' || c.hood === 'vents' ? 12 : 0)
    + ({ stock: 0, sport: 6, carbon: 2, aero: 4 })[c.skirt] + ({ stock: 0, street: 2, sport: 4, aggr: 6, track: 9 })[c.fbumper] + ({ none: 0, scoop: 3, vortex: 1, louvers: 4 })[c.roof] + (c.turbo !== 'none' ? 15 : 0);
  const gear = ({ stock: 0, sport: 1, race: 2 })[c.gearbox], tire = ({ street: 0, sport: 1, slick: 2 })[c.tires];
  const t100 = 1.6 + 5.2 * Math.pow((weight / hp) / 6.944, 0.75) - [0, 0.15, 0.3][gear] - [0, 0.15, 0.35][tire] - [0, 0.3, 0.55][c.nitro];
  const vmax = topSpeed(c, hp, weight);
  const handling = Math.min(100, 40 + B.handling + ({ stock: 0, sport: 20, stance: 12 })[c.susp] + [0, 12, 22][tire] + ({ none: 0, lip: 2, duck: 5, roof: 3, gt: 12, swan: 14, tri: 15 })[wingOf(c)] + ({ stock: 0, wide: 6, over: 5 })[c.width]
    + ({ stock: 0, street: 1, sport: 2, aggr: 3, track: 6 })[c.fbumper] + (c.rbumper === 'track' || c.rbumper === 'diff' ? 2 : 0) + (c.roof === 'vortex' ? 2 : 0) + ({ 17: 0, 18: 2, 19: 4, 20: 5 })[c.rimSize]);
  const braking = Math.min(100, 40 + ({ stock: 0, sport: 25, ceramic: 45 })[c.brakes] + [0, 8, 15][tire]);
  const cl = (v) => Math.max(3, Math.min(100, Math.round(v)));
  return { hp, weight, t100, vmax: Math.round(vmax), bars: [['Acceleration', cl((8 - t100) / 5.2 * 100)], ['Top speed', cl((vmax - 200) / 170 * 100)], ['Handling', handling], ['Braking', braking]] };
}
