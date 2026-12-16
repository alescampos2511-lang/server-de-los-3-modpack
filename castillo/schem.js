// Genera castillo.schem (Sponge v2) con el castillo y el barrio de las granjas en 3D, usando el mismo código de la página.
// Uso: node schem.js <s.js> <salida.schem>
const fs = require('fs'), zlib = require('zlib');
const [, , SRC, OUT] = process.argv;

// DOM falso: el script de la página solo necesita lo mínimo para correr.
const ctx = new Proxy({}, { get: (t, p) => p in t ? t[p] : () => {}, set: (t, p, v) => (t[p] = v, true) });
const el = () => ({ parentElement: { clientWidth: 320 }, getContext: () => ctx, addEventListener() {}, style: {}, setAttribute() {}, append() {},
  textContent: '', innerHTML: '', clientWidth: 700, clientHeight: 600, value: 0, dataset: {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) });
const els = {};
global.document = { getElementById: id => els[id] || (els[id] = el()), createElement: el, querySelectorAll: () => [] };
global.window = { devicePixelRatio: 1 }; global.localStorage = { getItem: () => null, setItem() {} }; global.ResizeObserver = class { observe() {} };
eval(fs.readFileSync(SRC, 'utf8').replace(/\n}\s*$/, '\nglobal.API={g,s,NX,NZ,H,TOW,TOWG,TT,TL,RECTS,LEAN,BEDS,keepCell,tcell,cell};\n}'));
const { g, s, NX, NZ, H, TOW, TOWG, TT, TL, RECTS, LEAN, BEDS, keepCell, tcell, cell } = API;

// ---- Bloques de Minecraft para cada código del plano ----
const ID = {
  sb: 'stone_bricks', cb: 'cobblestone', pl: 'dark_oak_planks', lg: 'dark_oak_log[axis=y]', pa: 'dirt_path', wa: 'water[level=0]',
  po: 'iron_bars', fe: 'dark_oak_fence', hy: 'hay_block[axis=y]', al: 'quartz_block',
  hj: 'oak_leaves[persistent=true]', ar: 'sand', dn: 'target', pu: 'spruce_planks',
  me: 'stone_bricks', mu: 'mossy_cobblestone', mb: 'mossy_stone_bricks', ck: 'cracked_stone_bricks',
  cr: 'chiseled_stone_bricks', tj: 'deepslate_tiles', tp: 'dark_prismarine', vi: 'glass', ba: 'red_banner[rotation=0]',
  kb: 'deepslate_bricks', kp: 'polished_deepslate', pb: 'polished_blackstone_bricks', rn: 'red_nether_bricks', rr: 'red_stained_glass',
  ab: 'spruce_planks', ea: 'spruce_stairs[facing=north]', ws: 'smooth_stone',
};
const DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }, OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const FACE = { n: 'north', s: 'south', e: 'east', w: 'west' };
const dirOf = (dx, dz) => dx > 0 ? 'e' : dx < 0 ? 'w' : dz > 0 ? 's' : 'n';
// Las escaleras de las torres miran hacia el centro de su pieza: la parte alta queda adentro (talud y ménsulas).
const toward = (dx, dz) => Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? 'west' : 'east') : (dz > 0 ? 'north' : 'south');
function blockFor(code, dx, dz) {
  if (code === 'es') return `stone_brick_stairs[facing=${toward(dx, dz)},half=bottom]`;
  if (code === 'mn') return `stone_brick_stairs[facing=${toward(dx, dz)},half=top]`;
  if (code === 'ag') return 'air';
  return ID[code] || null;
}
// Número pseudoaleatorio fijo por bloque: el plano sale igual cada vez.
const rnd = (x, y, z) => ((Math.imul(x + 31, 73856093) ^ Math.imul(z + 57, 19349663) ^ Math.imul(y + 11, 83492791)) >>> 0) % 10007 / 10007;

// ---- Volumen: y relativo al suelo (0 = nivel donde se paran los muros) ----
const YMIN = -3, YMAX = 64, HY = YMAX - YMIN + 1, LAYER = NX * NZ;
const vox = new Map();
const K = (x, y, z) => (y - YMIN) * LAYER + z * NX + x;
const inside = (x, y, z) => x >= 0 && z >= 0 && x < NX && z < NZ && y >= YMIN && y <= YMAX;
function set(x, y, z, b) { if (inside(x, y, z) && b) vox.set(K(x, y, z), b); }
function clear(x, y, z) { if (inside(x, y, z)) vox.set(K(x, y, z), 'air'); }
const get = (x, y, z) => inside(x, y, z) ? vox.get(K(x, y, z)) : undefined;
const empty = (x, y, z) => { const b = get(x, y, z); return !b || b === 'air'; };
function setIfEmpty(x, y, z, b) { if (empty(x, y, z)) set(x, y, z, b); }
const codeAt = (x, z) => g[z]?.[x], zoneAt = (x, z) => s[z]?.[x];

const alta = (x, z) => cell('alta', x, z);
const WALLS = ['muroE', 'muroI', 'muroG'], GATES = ['puertaE', 'puertaI', 'puertaF'];
const LEANK = LEAN.map(l => l.k);
const FARMS = RECTS.map(r => r[0]).filter(k => !GATES.includes(k));
const HIP = ['criadero', 'comercio', 'encant', 'mina', 'pollos'];
const INNER = ['salon', 'capilla', 'cocina', 'guardia'];

// ---- Muebles y cosas sueltas en y = 0 (front: hacia dónde da el frente del cuarto) ----
const FLOORISH = ['pl', 'cb', 'pa', 'gr', 'ad', 'ap', 'ti', 'ar', 'fa'];
function openSide(x, z, pref) {
  if (pref) { const [dx, dz] = DIR[pref]; if (FLOORISH.includes(codeAt(x + dx, z + dz))) return pref; }
  for (const d of ['s', 'e', 'n', 'w']) { const [dx, dz] = DIR[d]; if (FLOORISH.includes(codeAt(x + dx, z + dz))) return d; }
  return pref || 's';
}
const FLOWERS = ['poppy', 'dandelion', 'cornflower', 'allium', 'azure_bluet', 'oxeye_daisy'];
const WORK = ['lectern[facing=east]', 'composter[level=0]', 'blast_furnace[facing=east]', 'smoker[facing=east]', 'cartography_table',
  'brewing_stand', 'barrel[facing=up]', 'fletching_table', 'cauldron', 'grindstone[face=floor,facing=east]', 'loom[facing=east]', 'smithing_table'];
function tree(x, z) {
  for (let y = 0; y <= 4; y++) set(x, y, z, 'oak_log[axis=y]');
  const L = 'oak_leaves[persistent=true]';
  for (let y = 2; y <= 5; y++) {
    const r = y <= 3 ? 2 : 1;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) === r && Math.abs(dz) === r && (r === 1 || rnd(x + dx, y, z + dz) < .6)) continue;
      if (y === 5 && Math.abs(dx) + Math.abs(dz) > 1) continue;
      setIfEmpty(x + dx, y, z + dz, L);
    }
  }
  setIfEmpty(x, 6, z, L);
}
function crop(x, z, k) {
  const C = ['wheat[age=7]', 'carrots[age=7]', 'potatoes[age=7]', 'beetroots[age=3]'];
  if (k === 'criadero') return C[1];
  if (k === 'huerto') return C[Math.floor((x - 41) / 5) % 2];
  return C[Math.floor((z - 81) / 8) % 4];
}
function furnish(x, z, t, k, front) {
  const f = d => FACE[openSide(x, z, d)];
  switch (t) {
    case 'mt': set(x, 0, z, 'dark_oak_slab[type=top]'); break;
    case 'si': {
      let face = FACE[front];
      for (const d of ['n', 's', 'e', 'w']) { const [dx, dz] = DIR[d]; if (codeAt(x + dx, z + dz) === 'mt') face = FACE[OPP[d]]; }
      set(x, 0, z, `dark_oak_stairs[facing=${face},half=bottom]`); break;
    }
    case 'st': set(x, 0, z, `dark_oak_stairs[facing=${FACE[front]},half=bottom]`); break;
    case 'tn': set(x, 0, z, `dark_oak_stairs[facing=${FACE[OPP[front]]},half=bottom]`); set(x, 1, z, 'red_carpet'); break;
    case 'fu': set(x, 0, z, `furnace[facing=${f(front)},lit=false]`); break;
    case 'ah': set(x, 0, z, `smoker[facing=${f(front)},lit=false]`); break;
    case 'hf': set(x, 0, z, `blast_furnace[facing=${f(front)},lit=false]`); break;
    case 'ch': set(x, 0, z, `chest[facing=${f(front)},type=single]`); break;
    case 'bl': set(x, 0, z, 'barrel[facing=up,open=false]'); break;
    case 'cm': set(x, 0, z, 'crafting_table'); break;
    case 'yu': set(x, 0, z, 'anvil[facing=north]'); break;
    case 'mh': set(x, 0, z, 'smithing_table'); break;
    case 'am': set(x, 0, z, `grindstone[face=floor,facing=${f(front)}]`); break;
    case 'ca': set(x, 0, z, 'water_cauldron[level=3]'); break;
    case 'lv': set(x, 0, z, 'lava_cauldron'); break;
    case 'cp': set(x, 0, z, 'composter[level=0]'); break;
    case 'ln': set(x, 0, z, `lectern[facing=${f(front)},has_book=false]`); break;
    case 'em': set(x, 0, z, 'enchanting_table'); break;
    case 'bs': set(x, 0, z, 'bookshelf'); set(x, 1, z, 'bookshelf'); break;
    case 'co': set(x, 0, z, `stonecutter[facing=${f(front)}]`); break;
    case 'ap': set(x, 0, z, 'red_carpet'); break;
    case 'fg': set(x, 0, z, 'campfire[facing=north,lit=true,signal_fire=false]'); break;
    case 'al': set(x, 0, z, 'quartz_block'); set(x, 1, z, 'white_candle[candles=3,lit=true]'); break;
    case 'hy': set(x, 0, z, ID.hy); set(x, 1, z, ID.hy); if (k === 'granero') set(x, 2, z, ID.hy); break;
    case 'tb': set(x, 0, z, WORK[(Math.floor((z - 19) / 2) + (x > 155 ? 6 : 0)) % WORK.length]); break;
    case 'mo': set(x, 0, z, 'spruce_planks'); break;
    case 'gl': for (let y = 0; y <= 2; y++) set(x, y, z, 'glass'); break;
    case 'hp': set(x, 0, z, 'hopper[facing=down]'); break;
    case 'sb': set(x, 0, z, ID.sb); break;
    case 'fe': set(x, 0, z, ID.fe); break;
    case 'cw': set(x, -1, z, ID.cb); set(x, 0, z, 'cobblestone_wall'); break;
    case 'pv': {
      const ew = ['fe', 'cw', 'sb', 'en', 'lg'].includes(codeAt(x - 1, z)) || ['fe', 'cw', 'sb', 'en', 'lg'].includes(codeAt(x + 1, z));
      set(x, 0, z, `dark_oak_fence_gate[facing=${ew ? 'north' : 'east'},in_wall=false,open=false]`); break;
    }
    case 'fr': set(x, 0, z, ID.fe); set(x, 1, z, ID.fe); set(x, 2, z, 'lantern[hanging=false]'); break;
    case 'tr': tree(x, z); break;
    case 'sp': set(x, -1, z, 'dirt'); set(x, 0, z, 'birch_sapling[stage=0]'); break;
    case 'cz': set(x, -1, z, 'sand'); set(x, 0, z, 'sugar_cane[age=0]'); set(x, 1, z, 'sugar_cane[age=0]'); break;
    case 'bm': set(x, -1, z, 'dirt'); for (let y = 0; y <= 2; y++) set(x, y, z, 'bamboo[age=0,leaves=none,stage=0]'); set(x, 3, z, 'bamboo[age=0,leaves=large,stage=0]'); break;
    case 'fa': set(x, -1, z, 'farmland[moisture=7]'); set(x, 0, z, crop(x, z, k)); break;
    case 'dn': set(x, 0, z, ID.hy); set(x, 1, z, ID.dn); break;
    case 'hj': set(x, 0, z, ID.hj); set(x, 1, z, ID.hj); break;
    case 'fl': set(x, 0, z, FLOWERS[Math.floor(rnd(x, 0, z) * FLOWERS.length)]); break;
  }
}
function pathBlock(x, z) {
  const r = rnd(x, -1, z);
  if (x >= 33 && x <= 87 && z >= 33 && z <= 87) return r < .5 ? 'stone_bricks' : r < .8 ? 'cobblestone' : 'mossy_cobblestone';
  return r < .1 ? 'gravel' : r < .22 ? 'coarse_dirt' : 'dirt_path';
}
const door = (face, half) => `dark_oak_door[facing=${face},half=${half},hinge=left,open=false]`;

// ---- Murallas, puertas, granjas y patios ----
for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
  const t = g[z][x], k = s[z][x];
  if (k.startsWith('torre') || k === 'homenaje' || LEANK.includes(k)) continue; // van con su modelo
  if (k === 'foso') { for (let y = -3; y <= -1; y++) set(x, y, z, ID.wa); continue; }
  if (k === 'puente') {
    set(x, -1, z, ID.pu);
    if (['n', 's', 'e', 'w'].some(d => zoneAt(x + DIR[d][0], z + DIR[d][1]) === 'foso')) { set(x, 0, z, 'spruce_fence'); if ((x + z) % 4 === 0) set(x, 1, z, 'lantern[hanging=false]'); }
    continue;
  }
  if (WALLS.includes(k)) {
    set(x, -1, z, t === 'pa' ? pathBlock(x, z) : ID.cb);
    for (let y = t === 'pa' ? 4 : 0; y < H[k]; y++) set(x, y, z, ID.sb);
    if (alta(x, z) === 'me') set(x, H[k], z, ID.me);
    continue;
  }
  if (GATES.includes(k)) {
    const h = H[k];
    set(x, -1, z, t === 'pa' ? pathBlock(x, z) : t === 'pl' ? ID.pl : ID.cb);
    if (t === 'sb') for (let y = 0; y < h; y++) set(x, y, z, ID.sb);
    if (t === 'pa') for (let y = 6; y < h; y++) set(x, y, z, ID.sb);            // túnel de 6 de alto
    if (t === 'po') { for (let y = 0; y < 6; y++) set(x, y, z, ID.po); for (let y = 6; y < h; y++) set(x, y, z, ID.sb); }
    if (t === 'dr') { for (let y = 3; y < h; y++) set(x, y, z, ID.sb); }
    if (t === 'st') set(x, 0, z, 'dark_oak_stairs[facing=north,half=bottom]');
    set(x, h - 1, z, ID.sb);                                                     // techo de la puerta
    if (alta(x, z) === 'me') set(x, h, z, ID.me);
    continue;
  }
  if (FARMS.includes(k)) {
    const [, a, b, c, d] = RECTS.find(r => r[0] === k && x >= r[1] && x <= r[3] && z >= r[2] && z <= r[4]);
    const h = H[k], edge = x === a || x === c || z === b || z === d;
    if (edge) {
      set(x, -1, z, ID.cb);
      const out = x === a ? 'w' : x === c ? 'e' : z === b ? 'n' : 's';
      if (t === 'dr') { set(x, 0, z, door(FACE[out], 'lower')); set(x, 1, z, door(FACE[out], 'upper')); for (let y = 2; y < h; y++) set(x, y, z, ID.sb); }
      else if (t === 'pv') { furnish(x, z, 'pv', k); for (let y = 2; y < h; y++) set(x, y, z, ID.sb); }
      else for (let y = 0; y < h; y++) set(x, y, z, (y === 0 ? ID.cb : ID.sb));
      continue;
    }
    set(x, -1, z, t === 'pl' ? ID.pl : ID.cb);
    furnish(x, z, t, k, 's');
    continue;
  }
  // Patios, granjas al aire libre y lo demás
  if (t === 'pa') set(x, -1, z, pathBlock(x, z));
  else if (t === 'cb') { set(x, -1, z, ID.cb); if (k === 'pozo') { set(x, 0, z, ID.cb); } }
  else if (t === 'ar' || t === 'ti') set(x, -1, z, t === 'ar' ? 'sand' : 'dirt');
  else if (t === 'lo') set(x, -1, z, 'mud');
  else if (t === 'wa' && k === 'pozo') { for (let y = -3; y <= -1; y++) set(x, y, z, ID.wa); }
  else if (t === 'wa' && k === 'plaza') { set(x, -1, z, ID.cb); set(x, 0, z, ID.wa); }
  else if (t === 'wa' && k === 'cantera') set(x, -1, z, ID.wa);
  else if (t === 'wa') set(x, -1, z, ID.wa);
  else if (t === 'sb' && k === 'plaza') {
    set(x, -1, z, ID.cb); set(x, 0, z, 'stone_brick_wall');
    if (x === 60 && z === 75) { set(x, 0, z, ID.sb); set(x, 1, z, 'chiseled_stone_bricks'); set(x, 2, z, ID.sb); set(x, 3, z, 'water[level=0]'); }
  }
  else if (t === 'pm') set(x, -1, z, ID.cb);
  else furnish(x, z, t, k, 's');
  if (k === 'tiro' && t !== 'fe' && t !== 'pv' && t !== 'dn') set(x, -1, z, ID.ar);
  if ((k === 'plaza' || k === 'mercado') && ['tr', 'fr'].includes(t)) set(x, -1, z, ID.cb);
}

// Puestos del mercado: postes en las esquinas, toldo de lana a rayas y un barril de mostrador.
for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
  if (codeAt(x, z) !== 'pm' || codeAt(x - 1, z) === 'pm' || codeAt(x, z - 1) === 'pm') continue;
  for (const [px, pz] of [[x, z], [x + 2, z], [x, z + 2], [x + 2, z + 2]]) for (let y = 0; y <= 2; y++) set(px, y, pz, ID.fe);
  for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) set(x + i, 3, z + j, i % 2 ? 'white_wool' : (x % 8 < 4 ? 'orange_wool' : 'red_wool'));
  set(x + 1, 0, z + 2, 'barrel[facing=up]'); set(x + 1, 0, z + 1, 'spruce_slab[type=top]');
}

// Techos a cuatro aguas de abeto sobre las granjas chicas; azotea de losas sobre las grandes.
for (const [k, a, b, c, d] of RECTS) {
  if (GATES.includes(k)) continue;
  const h = H[k];
  if (!HIP.includes(k)) {
    for (let z = b; z <= d; z++) for (let x = a; x <= c; x++) { set(x, h, z, ID.cb); set(x, h + 1, z, 'smooth_stone_slab[type=bottom]'); }
    continue;
  }
  for (let i = 0; ; i++) {
    const x0 = a - 1 + i, z0 = b - 1 + i, x1 = c + 1 - i, z1 = d + 1 - i, y = h + i;
    if (x0 > x1 || z0 > z1) break;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (!(x === x0 || x === x1 || z === z0 || z === z1)) continue;
      if (x1 - x0 <= 1 || z1 - z0 <= 1) { set(x, y, z, 'spruce_planks'); continue; }
      const fx = x === x0 ? 'east' : x === x1 ? 'west' : null, fz = z === z0 ? 'south' : z === z1 ? 'north' : null;
      set(x, y, z, `spruce_stairs[facing=${fz || fx},half=bottom]`);
    }
  }
}

// ---- Torres redondas con su modelo capa por capa, y su escalera de mano ----
for (const [cx, cz, r, k] of TOW) {
  const half = TT[k].half;
  for (const l of TL[k]) for (let dz = -half; dz <= half; dz++) for (let dx = -half; dx <= half; dx++) {
    const m = tcell(l, dx, dz);
    if (m) set(cx + dx, l.y, cz + dz, blockFor(m, dx, dz));
  }
  // La escalera sube pegada al muro norte hasta la azotea o el ático; donde el muro queda lejos, lleva un pilar detrás.
  const kk = k === 'torreM' ? 5 : 4;
  const top = Math.max(...TL[k].filter(l => l.parts?.some(p => !p.din && p.d >= 13 && (p.m === 'ws' || p.m === 'pl'))).map(l => l.y));
  for (const l of TL[k]) {
    if (l.y < 0 || l.y > top) continue;
    set(cx, l.y, cz - kk, 'ladder[facing=south]');
    const back = tcell(l, 0, -kk - 1);
    if (!back || back === 'ag') set(cx, l.y, cz - kk - 1, ID.sb);
  }
  // En las de esquina el techo cónico tapa la azotea: una puertita al parapeto.
  if (k === 'torreE') for (const y of [top + 1, top + 2]) clear(cx, y, cz - 6);
  // Faroles colgando en cada piso.
  for (const l of TL[k]) if (l.parts?.some(p => !p.din && p.m === 'pl') && l.y < top) { setIfEmpty(cx + 2, l.y - 1, cz + 2, 'lantern[hanging=true]'); }
}
// Torre del homenaje.
for (let y = -1; y <= 64; y++) for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) {
  const m = keepCell(dx, dz, y);
  if (!m) continue;
  if (m === 'lz') { // ventana: vidrio por fuera y linterna del mar por dentro
    const ox = Math.sign(dx) * (Math.abs(dx) >= Math.abs(dz) ? 1 : 0), oz = Math.sign(dz) * (Math.abs(dz) >= Math.abs(dx) ? 1 : 0);
    set(60 + dx, y, 52 + dz, keepCell(dx + ox, dz + oz, y) === 'lz' ? 'sea_lantern' : 'glass');
    continue;
  }
  set(60 + dx, y, 52 + dz, blockFor(m, dx, dz));
}
for (let y = 0; y <= 25; y++) set(62, y, 43, 'ladder[facing=south]');
for (const [x, z] of [[54, 46], [66, 46], [54, 58], [66, 58]]) for (const y of [7, 15]) setIfEmpty(x, y, z, 'lantern[hanging=true]');
setIfEmpty(60, 0, 52, 'red_carpet');

// ---- Torres de vigilancia cuadradas del barrio ----
for (const [x0, z0, south] of TOWG) {
  const h = H.torreG;
  for (let z = z0; z <= z0 + 6; z++) for (let x = x0; x <= x0 + 6; x++) {
    const ringC = x === x0 || x === x0 + 6 || z === z0 || z === z0 + 6;
    set(x, -1, z, ID.cb);
    if (ringC) {
      for (let y = 0; y < h; y++) set(x, y, z, y === 0 ? ID.cb : ID.sb);
      if ((x + z) % 2 === 0) set(x, h, z, ID.sb);
      const mid = x === x0 + 3 || z === z0 + 3, outside = !['muroG'].includes(zoneAt(x + (x === x0 ? -1 : x === x0 + 6 ? 1 : 0), z + (z === z0 ? -1 : z === z0 + 6 ? 1 : 0)));
      if (mid && outside && codeAt(x, z) !== 'dr') for (const y of [7, 8, 11]) clear(x, y, z);
    } else for (const y of [4, 9, 13]) set(x, y, z, y === 13 ? ID.ws : ID.pl);
  }
  const dz = south ? 0 : 6;
  set(x0 + 3, 0, z0 + dz, door(south ? 'north' : 'south', 'lower')); set(x0 + 3, 1, z0 + dz, door(south ? 'north' : 'south', 'upper'));
  const lz = south ? z0 + 5 : z0 + 1;
  for (let y = 0; y <= 13; y++) set(x0 + 3, y, lz, `ladder[facing=${south ? 'north' : 'south'}]`);
  set(x0 + 3, 14, z0 + 3, ID.fe); set(x0 + 3, 15, z0 + 3, ID.fe); set(x0 + 3, 16, z0 + 3, 'red_banner[rotation=0]');
  for (const [x, z] of [[x0 + 1, z0 + 1], [x0 + 5, z0 + 5]]) if (!(x === x0 + 3)) set(x, 14, z, 'lantern[hanging=false]');
}

// Puertas de las torres (atraviesan muro y zócalo) y entrada desde el camino de ronda.
for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
  const k = s[z][x];
  if (!k.startsWith('torre') || k === 'torreG') continue;
  if (g[z][x] === 'dr') for (let y = 0; y <= 2; y++) clear(x, y, z);
}
for (const [cx, cz, r, k] of TOW) {
  const wall = k === 'torreI' ? 'muroI' : 'muroE', hw = H[wall];
  for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
    const x = cx + dx, z = cz + dz;
    if (s[z]?.[x] !== wall) continue;
    const sx = Math.sign(-dx), sz = Math.sign(-dz), ax = Math.abs(dx) >= Math.abs(dz);
    for (let i = 1; i <= 3; i++) {
      const xx = ax ? x + sx * i : x, zz = ax ? z : z + sz * i;
      if (!s[zz]?.[xx]?.startsWith('torre')) continue;
      const d = (xx - cx) ** 2 + (zz - cz) ** 2;
      if (d < (r - 2) ** 2) { set(xx, hw - 1, zz, ID.pl); break; }
      for (let y = hw; y <= hw + 2; y++) clear(xx, y, zz);
      set(xx, hw - 1, zz, ID.sb);
    }
  }
}

// ---- Edificios adosados a la muralla: zócalo, entramado, ventanas, techo de una caída, chimeneas y muebles ----
const BEDCOLOR = { cuartel: 'red_bed', guardia: 'blue_bed', criadero: 'white_bed', hierro: 'white_bed' };
const STAINED = ['red', 'blue', 'yellow', 'purple', 'blue', 'red'];
for (const L of LEAN) {
  const { k, a, b, c, d, f, e, D } = L, ew = f === 'e' || f === 'w', inner = INNER.includes(k);
  const backFace = FACE[OPP[f]], W = ew ? d - b : c - a;
  const dep = (x, z) => f === 'e' ? c - x : f === 'w' ? x - a : f === 's' ? d - z : z - b;
  const at = (i, u) => ew ? [f === 'e' ? c - i : a + i, b + u] : [a + u, f === 's' ? d - i : b + i];
  const floor = ['herreria', 'cocina', 'panaderia', 'establo'].includes(k) ? ID.cb : inner ? ID.pl : 'spruce_planks';
  const gable = inner ? 'dark_oak_planks' : 'spruce_planks', roof = inner ? 'deepslate_tile' : 'spruce';
  const isWall = (x, z) => zoneAt(x, z) === k && ['en', 'lg', 'dr'].includes(codeAt(x, z));
  const winRows = k === 'capilla' ? [2, 3, 4, 5, 6] : e >= 8 ? [2, 3, 5, 6] : [2, 3];
  for (let z = b; z <= d; z++) for (let x = a; x <= c; x++) {
    const t = g[z][x], i = dep(x, z), u = ew ? z - b : x - a, roofY = e + i;
    if (isWall(x, z)) {
      set(x, -1, z, ID.cb); set(x, 0, z, ID.cb);
      const along = i === 0 ? (ew ? 'z' : 'x') : (ew ? 'x' : 'z');
      const [p1, p2] = i === 0 ? [at(i, u - 1), at(i, u + 1)] : [at(i - 1, u), at(i + 1, u)];
      const win = t === 'en' && codeAt(...p1) === 'en' && codeAt(...p2) === 'en';
      for (let y = 1; y < e; y++) {
        let bk = t === 'lg' ? 'dark_oak_log[axis=y]' : (y === e - 1 || (e >= 8 && y === 4 && k !== 'capilla')) ? `stripped_dark_oak_log[axis=${along}]` : 'calcite';
        if (win && winRows.includes(y) && t === 'en') bk = k === 'capilla' ? `${STAINED[u % STAINED.length]}_stained_glass_pane` : 'glass_pane';
        set(x, y, z, bk);
      }
      if (t === 'dr') { set(x, 0, z, door(FACE[f], 'lower')); set(x, 1, z, door(FACE[f], 'upper')); }
      if (i > 0) for (let y = e; y < roofY; y++) set(x, y, z, gable);
      continue;
    }
    set(x, -1, z, floor);
    if (t === 'cn') { for (let y = 0; y <= roofY + 2; y++) set(x, y, z, 'bricks'); set(x, roofY + 3, z, 'campfire[facing=north,lit=true,signal_fire=false]'); continue; }
    if (t !== 'be') furnish(x, z, t, k, f);
  }
  // Techo: escaleras que suben hacia la muralla, con alero al frente y a los lados.
  for (let i = -1; i < D; i++) for (let u = -1; u <= W + 1; u++) {
    const [x, z] = at(i, u), y = e + i, b2 = `${roof}_stairs[facing=${backFace},half=bottom]`;
    if (codeAt(x, z) === 'cn' && zoneAt(x, z) === k) continue;
    if (i === -1 || u === -1 || u === W + 1) setIfEmpty(x, y, z, b2); else set(x, y, z, b2);
  }
  // Faroles colgando del techo a media profundidad, y estandartes en la muralla del fondo.
  const mi = Math.floor(D / 2);
  for (let u = 2; u < W; u += 5) { const [x, z] = at(mi, u); if (empty(x, e + mi - 1, z)) set(x, e + mi - 1, z, 'lantern[hanging=true]'); }
  if (['salon', 'capilla', 'cuartel', 'guardia'].includes(k)) for (let u = 2; u < W; u += 4) {
    const [x, z] = at(D - 1, u), y = k === 'salon' || k === 'capilla' ? 5 : 3;
    if (empty(x, y, z)) set(x, y, z, `${k === 'capilla' ? 'white' : 'red'}_wall_banner[facing=${FACE[f]}]`);
  }
}
// Camas de dos bloques: la cabecera hacia la pared.
for (const [hx, hz, fx, fz] of BEDS) {
  const col = BEDCOLOR[zoneAt(hx, hz)] || 'red_bed', face = FACE[dirOf(hx - fx, hz - fz)];
  const y = zoneAt(hx, hz) === 'hierro' ? 15 : 0;
  set(hx, y, hz, `${col}[facing=${face},part=head,occupied=false]`); set(fx, y, fz, `${col}[facing=${face},part=foot,occupied=false]`);
}

// ---- Detalles de las murallas: cornisa, contrafuertes, aspilleras, estandartes, almenas de dos alturas y faroles ----
const OUTER = {
  muroE: (x, z) => x === 8 ? 'w' : x === 112 ? 'e' : z === 8 ? 'n' : z === 112 ? 's' : null,
  muroI: (x, z) => x === 30 ? 'w' : x === 90 ? 'e' : z === 30 ? 'n' : z === 90 ? 's' : null,
  muroG: (x, z) => x === 121 ? 'w' : x === 206 ? 'e' : z === 2 ? 'n' : z === 118 ? 's' : null,
};
const INNERROW = {
  muroE: (x, z) => x === 10 || x === 110 || z === 10 || z === 110,
  muroI: (x, z) => x === 32 || x === 88 || z === 32 || z === 88,
  muroG: (x, z) => x === 122 || x === 205 || z === 3 || z === 117,
};
for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
  const k = s[z][x];
  if (!WALLS.includes(k) || g[z][x] === 'pa') continue;
  const h = H[k], o = OUTER[k](x, z);
  if (o) {
    const [dx, dz] = DIR[o], ox = x + dx, oz = z + dz, u = o === 'w' || o === 'e' ? z : x;
    const free = zoneAt(ox, oz) === '' && ['gr', 'pa'].includes(codeAt(ox, oz));
    const inFace = FACE[OPP[o]];
    if (k !== 'muroG') setIfEmpty(ox, h - 2, oz, `stone_brick_stairs[facing=${inFace},half=top]`);
    if (u % 12 < 2 && free) {
      const bh = Math.floor(h / 2);
      set(ox, -1, oz, ID.cb);
      for (let y = 0; y < bh; y++) set(ox, y, oz, ID.sb);
      set(ox, bh, oz, `stone_brick_stairs[facing=${inFace},half=bottom]`);
    } else if (u % 12 === 6 && free && k !== 'muroG') set(ox, h - 4, oz, `red_wall_banner[facing=${FACE[o]}]`);
    if (u % 6 === 3) {
      const sy = Math.floor(h / 2);
      for (const y of [sy, sy + 1]) { clear(x, y, z); if (k !== 'muroG') clear(x - dx, y, z - dz); }
    }
    if (u % 6 === 0 && alta(x, z) === 'me') set(x, h + 1, z, 'stone_brick_wall');
  }
  if (INNERROW[k](x, z) && (x + z) % 8 === 4 && empty(x, h, z)) set(x, h, z, 'lantern[hanging=false]');
}
// Puertas: marco de piedra negra en cada boca del túnel, matacanes por fuera y estandartes a los lados.
const GDEF = { puertaE: ['z', 60, 's'], puertaI: ['z', 60, 's'], puertaF: ['x', 35, 'e'] };
for (const [k, a, b, c, d] of RECTS) {
  if (!GATES.includes(k)) continue;
  const [ax, m0, out] = GDEF[k], h = H[k], P = (u, v) => ax === 'z' ? [u, v] : [v, u];
  const [v0, v1] = ax === 'z' ? [b, d] : [a, c], [u0, u1] = ax === 'z' ? [a, c] : [b, d];
  for (const v of [v0, v1]) {
    for (let y = 0; y <= 6; y++) for (const u of [m0 - 3, m0 + 3]) { const [x, z] = P(u, v); set(x, y, z, ID.pb); }
    for (let u = m0 - 2; u <= m0 + 2; u++) { const [x, z] = P(u, v); set(x, 6, z, u === m0 ? 'chiseled_polished_blackstone' : ID.pb); }
  }
  const vo = v1 + 1, of = FACE[OPP[out]];
  for (let u = u0; u <= u1; u++) { const [x, z] = P(u, vo); setIfEmpty(x, h - 3, z, `stone_brick_stairs[facing=${of},half=top]`); }
  for (const u of [m0 - 5, m0 + 5]) { const [x, z] = P(u, vo); setIfEmpty(x, h - 5, z, `red_wall_banner[facing=${FACE[out]}]`); }
  for (const u of [m0 - 4, m0 + 4]) { const [x, z] = P(u, vo); setIfEmpty(x, 3, z, `lantern[hanging=false]`); set(x, 2, z, 'stone_brick_wall'); set(x, 1, z, 'stone_brick_wall'); set(x, 0, z, 'stone_brick_wall'); }
}

// ---- Granjas: las piezas que no salen solas del plano ----
// Granja de hierro: plataforma con agua a y 9, cápsula de aldeanos a y 14, foso con cuchilla de lava y cofre abajo.
{
  for (let z = 9; z <= 25; z++) for (let x = 128; x <= 144; x++) {
    const hole = x >= 136 && x <= 137 && z >= 17 && z <= 18;
    if (!hole && !(x === 128 && z === 24)) set(x, 9, z, ID.cb);
    const rim = (x === 129 || x === 143) && z >= 10 && z <= 24 || (z === 10 || z === 24) && x >= 129 && x <= 143;
    if (rim) { set(x, 10, z, 'glass'); set(x, 11, z, 'glass'); }
    const src = (x === 130 || x === 142) && z >= 11 && z <= 23 || (z === 11 || z === 23) && x >= 130 && x <= 142;
    if (src) set(x, 10, z, ID.wa);
  }
  for (let z = 16; z <= 19; z++) for (let x = 135; x <= 138; x++) {
    const ringC = x === 135 || x === 138 || z === 16 || z === 19;
    if (ringC) { for (let y = 0; y <= 8; y++) set(x, y, z, ID.sb); if (z === 19 && x >= 136 && x <= 137) { clear(x, 0, z); clear(x, 1, z); } }
  }
  for (const x of [136, 137]) {
    set(x, 0, 17, ID.sb); set(x, 1, 17, 'hopper[facing=south]');
    set(x, 0, 18, 'chest[facing=south,type=single]'); set(x, 1, 18, 'hopper[facing=down]');
    for (const z of [17, 18]) { set(x, 3, z, `oak_wall_sign[facing=${x === 136 ? 'east' : 'west'}]`); set(x, 4, z, 'lava[level=0]'); }
  }
  for (let y = 0; y <= 9; y++) set(128, y, 24, 'ladder[facing=east]');
  for (let y = 10; y <= 15; y++) set(128, y, 18, 'ladder[facing=east]');
  for (let x = 129; x <= 133; x++) set(x, 14, 18, 'glass');
  for (let z = 15; z <= 20; z++) for (let x = 134; x <= 139; x++) {
    set(x, 14, z, 'glass'); set(x, 17, z, 'glass');
    if (x === 134 || x === 139 || z === 15 || z === 20) { set(x, 15, z, 'glass'); set(x, 16, z, 'glass'); }
  }
  set(134, 15, 18, 'dark_oak_fence_gate[facing=east,in_wall=false,open=false]');
  for (const x of [135, 136, 137]) { set(x, 15, 16, 'white_bed[facing=north,part=head,occupied=false]'); set(x, 15, 17, 'white_bed[facing=north,part=foot,occupied=false]'); }
  for (let z = 16; z <= 18; z++) for (let x = 140; x <= 142; x++) {
    set(x, 14, z, 'glass'); set(x, 17, z, 'glass');
    if (!(x === 141 && z === 17)) { set(x, 15, z, 'glass'); set(x, 16, z, 'glass'); }
  }
  for (const [x, z] of [[130, 11], [142, 11], [130, 22], [142, 22], [133, 20], [140, 20]]) set(x, 0, z, 'lantern[hanging=false]');
}
// Monstruos y experiencia: piso de aparición a y 22 con 4 canales de agua, caída de 22 y ventana para rematar.
{
  for (let z = 7; z <= 24; z++) for (let x = 179; x <= 196; x++) {
    for (let y = 22; y <= 26; y++) set(x, y, z, ID.cb);
    const ns = x >= 187 && x <= 188, we = z >= 15 && z <= 16;
    if (ns || we) for (let y = 23; y <= 25; y++) clear(x, y, z);
    if (ns && we) clear(x, 22, z);
  }
  for (const [x, z] of [[187, 7], [188, 7], [187, 24], [188, 24], [179, 15], [179, 16], [196, 15], [196, 16]]) set(x, 23, z, ID.wa);
  for (let z = 14; z <= 17; z++) for (let x = 186; x <= 189; x++) {
    if (!(x === 186 || x === 189 || z === 14 || z === 17)) continue;
    for (let y = 0; y <= 21; y++) set(x, y, z, ID.sb);
  }
  for (const x of [187, 188]) {
    set(x, 0, 15, 'hopper[facing=south]'); set(x, 0, 16, 'hopper[facing=south]');
    set(x, 0, 17, 'chest[facing=south,type=single]'); set(x, 1, 17, 'stone_brick_slab[type=bottom]'); set(x, 2, 17, 'glass');
  }
  for (const [x, z] of [[181, 9], [194, 9], [181, 22], [194, 22], [184, 19], [191, 19], [184, 12], [191, 12]]) set(x, 0, z, 'lantern[hanging=false]');
}
// Sala de comercio: techo bajo sobre las celdas para que el aldeano no brinque el mostrador.
for (let z = 19; z <= 30; z++) for (const x of [149, 150, 151, 158, 159, 160]) {
  set(x, 2, z, ID.sb);
  if (codeAt(x, z) === 'sb') set(x, 1, z, ID.sb);
}
for (const [x, z] of [[153, 20], [156, 20], [153, 29], [156, 29]]) set(x, 0, z, 'lantern[hanging=false]');
// Gallinero: las tolvas pasan los huevos al cofre del extremo; vidrio sobre el cofre para que no se suban las gallinas.
for (const z of [64, 70]) {
  for (let x = 149; x <= 158; x++) set(x, 0, z, 'hopper[facing=west]');
  set(148, 0, z, 'chest[facing=west,type=single]'); set(148, 1, z, 'glass'); set(148, 2, z, 'glass');
}
// Hornos: cofre arriba → tolva → horno → tolva → cofre al frente; el combustible entra por atrás.
for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
  if (zoneAt(x, z) !== 'hornos' || codeAt(x, z) !== 'fu') continue;
  set(x, 0, z, 'hopper[facing=south]'); set(x, 1, z, 'furnace[facing=south,lit=false]'); set(x, 2, z, 'hopper[facing=down]'); set(x, 3, z, 'chest[facing=south,type=single]');
  set(x, 0, z + 1, 'chest[facing=south,type=single]');
  set(x, 1, z - 1, 'hopper[facing=south]'); set(x, 2, z - 1, 'chest[facing=north,type=single]'); set(x, 0, z - 1, ID.sb);
}
// Cantera: lava | adoquín | hueco un bloque más hondo | agua. La lava va tapada con losa.
for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
  if (zoneAt(x, z) !== 'cantera' || codeAt(x, z) !== 'la') continue;
  for (let i = 0; i <= 3; i++) for (let j = -1; j <= 1; j++) { set(x + i, -2, z + j, ID.sb); set(x + i, -3, z + j, ID.sb); if (j) set(x + i, -1, z + j, ID.sb); }
  set(x - 1, -1, z, ID.sb); set(x + 4, -1, z, ID.sb);
  set(x, -1, z, 'lava[level=0]'); set(x, 0, z, 'stone_brick_slab[type=bottom]');
  set(x + 1, -1, z, ID.cb);
  clear(x + 2, -1, z); clear(x + 2, -2, z);
  set(x + 3, -1, z, ID.wa);
}
// Mina: hueco con escalera hacia abajo.
for (let y = -3; y <= -1; y++) { set(201, y, 28, 'ladder[facing=south]'); for (const [x, z] of [[201, 27], [200, 28], [202, 28], [201, 29]]) set(x, y, z, ID.cb); }
set(199, 0, 27, 'lantern[hanging=false]'); set(203, 0, 30, 'barrel[facing=up]'); set(203, 0, 27, 'chest[facing=west,type=single]');
// Sala de encantamientos: luz.
for (const [x, z] of [[168, 10], [174, 10], [168, 15], [174, 15]]) set(x, 0, z, 'lantern[hanging=false]');

// ---- Textura: musgo y grietas revueltos, más musgo cerca del suelo ----
for (const [key, b] of vox) {
  const y = Math.floor(key / LAYER) + YMIN, rest = key % LAYER, z = Math.floor(rest / NX), x = rest % NX;
  const r = rnd(x, y, z);
  if (b === 'stone_bricks') {
    const pm = Math.max(.03, .2 - .02 * y);
    if (r < pm) vox.set(key, 'mossy_stone_bricks'); else if (r < pm + .06) vox.set(key, 'cracked_stone_bricks');
  } else if (b === 'cobblestone' && y >= 0 && r < .15) vox.set(key, 'mossy_cobblestone');
}

// ---- Escribir Sponge Schematic v2 ----
const palette = new Map([['minecraft:air', 0]]);
const data = [];
const full = b => b.startsWith('minecraft:') ? b : 'minecraft:' + b;
const varint = v => { do { let b = v & 0x7f; v >>>= 7; if (v) b |= 0x80; data.push(b); } while (v); };
let count = 0;
for (let y = 0; y < HY; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
  const b = vox.get(y * LAYER + z * NX + x) || 'air', id = full(b);
  if (id !== 'minecraft:air') count++;
  if (!palette.has(id)) palette.set(id, palette.size);
  varint(palette.get(id));
}
// Escritor NBT mínimo.
const parts = [];
const u8 = v => parts.push(Buffer.from([v & 255]));
const i16 = v => { const b = Buffer.alloc(2); b.writeInt16BE(v); parts.push(b); };
const i32 = v => { const b = Buffer.alloc(4); b.writeInt32BE(v); parts.push(b); };
const str = v => { const b = Buffer.from(v, 'utf8'); i16(b.length); parts.push(b); };
const tag = (type, name) => { u8(type); str(name); };
tag(10, 'Schematic');
tag(3, 'Version'); i32(2);
tag(3, 'DataVersion'); i32(5023);
tag(2, 'Width'); i16(NX); tag(2, 'Height'); i16(HY); tag(2, 'Length'); i16(NZ);
tag(11, 'Offset'); i32(3); i32(0); i32(0); i32(0);
tag(10, 'Metadata'); tag(8, 'Name'); str('Castillo - Server de los 3'); tag(8, 'Author'); str('BurritoMojoJojo'); u8(0);
tag(3, 'PaletteMax'); i32(palette.size);
tag(10, 'Palette'); for (const [id, i] of palette) { tag(3, id); i32(i); } u8(0);
tag(7, 'BlockData'); i32(data.length); parts.push(Buffer.from(data));
tag(9, 'BlockEntities'); u8(10); i32(0);
u8(0);
fs.writeFileSync(OUT, zlib.gzipSync(Buffer.concat(parts)));
console.log(`Bloques: ${count.toLocaleString('es-MX')}, paleta: ${palette.size}, tamaño: ${NX}×${HY}×${NZ}, archivo: ${fs.statSync(OUT).size} bytes`);
