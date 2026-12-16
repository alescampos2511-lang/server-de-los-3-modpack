// Genera castillo.schem (Sponge v2) con el castillo completo en 3D, usando el mismo código de la página.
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
eval(fs.readFileSync(SRC, 'utf8').replace(/\n}\s*$/, '\nglobal.API={g,s,N,H,TOW,TT,TL,RECTS,keepCell,tcell,cell};\n}'));
const { g, s, N, H, TOW, TT, TL, RECTS, keepCell, tcell, cell } = API;

// ---- Bloques de Minecraft para cada código del plano ----
const ID = {
  sb: 'stone_bricks', cb: 'cobblestone', pl: 'dark_oak_planks', lg: 'dark_oak_log[axis=y]', pa: 'dirt_path', wa: 'water[level=0]',
  po: 'iron_bars', fe: 'dark_oak_fence', hy: 'hay_block[axis=y]', fu: 'furnace[facing=south]', be: 'red_wool', al: 'quartz_block',
  fl: 'poppy', hj: 'oak_leaves[persistent=true]', fa: 'farmland[moisture=7]', ar: 'sand', dn: 'target', pu: 'spruce_planks',
  me: 'stone_bricks', ws: 'smooth_stone', mu: 'mossy_cobblestone', mb: 'mossy_stone_bricks', ck: 'cracked_stone_bricks',
  cr: 'chiseled_stone_bricks', tj: 'deepslate_tiles', tp: 'dark_prismarine', vi: 'glass', ba: 'red_banner[rotation=0]',
  kb: 'deepslate_bricks', kp: 'polished_deepslate', pb: 'polished_blackstone_bricks', rn: 'red_nether_bricks', rr: 'red_stained_glass',
  ab: 'spruce_planks', ea: 'spruce_stairs[facing=north]', st: 'dark_oak_stairs[facing=north]', pm: 'orange_wool',
};
// Las escaleras miran hacia el centro de su pieza: la parte alta queda adentro (talud y ménsulas).
const toward = (dx, dz) => Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? 'west' : 'east') : (dz > 0 ? 'north' : 'south');
function blockFor(code, dx, dz) {
  if (code === 'es') return `stone_brick_stairs[facing=${toward(dx, dz)},half=bottom]`;
  if (code === 'mn') return `stone_brick_stairs[facing=${toward(dx, dz)},half=top]`;
  if (code === 'ag') return 'air';
  return ID[code] || null;
}

// ---- Volumen: y relativo al suelo (0 = nivel donde se paran los muros) ----
const YMIN = -3, YMAX = 64, HY = YMAX - YMIN + 1;
const vox = new Map();
const K = (x, y, z) => (y - YMIN) * N * N + z * N + x;
function set(x, y, z, b) { if (x < 0 || z < 0 || x >= N || z >= N || y < YMIN || y > YMAX || !b) return; vox.set(K(x, y, z), b); }
function clear(x, y, z) { vox.set(K(x, y, z), 'air'); }

const alta = (x, z) => cell('alta', x, z);
const WALLS = ['muroE', 'muroI'], GATES = ['puertaE', 'puertaI'], BLDG = ['salon', 'capilla', 'cocina', 'herreria', 'cuartel', 'granero'];

for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
  const t = g[z][x], k = s[z][x];
  if (k.startsWith('torre') || k === 'homenaje') continue; // van con su modelo
  if (k === 'foso') { for (let y = -3; y <= -1; y++) set(x, y, z, ID.wa); continue; }
  if (k === 'puente') { set(x, -1, z, ID.pu); continue; }
  if (WALLS.includes(k)) {
    set(x, -1, z, ID.cb);
    for (let y = 0; y < H[k]; y++) set(x, y, z, ID.sb);
    if (alta(x, z) === 'me') set(x, H[k], z, ID.me);
    continue;
  }
  if (GATES.includes(k)) {
    const h = H[k];
    set(x, -1, z, t === 'pa' ? ID.pa : t === 'pl' ? ID.pl : ID.cb);
    if (t === 'sb') for (let y = 0; y < h; y++) set(x, y, z, ID.sb);
    if (t === 'pa') for (let y = 6; y < h; y++) set(x, y, z, ID.sb);            // túnel de 6 de alto
    if (t === 'po') { for (let y = 0; y < 6; y++) set(x, y, z, ID.po); for (let y = 6; y < h; y++) set(x, y, z, ID.sb); }
    if (t === 'dr') for (let y = 3; y < h; y++) set(x, y, z, ID.sb);
    if (t === 'st') set(x, 0, z, ID.st);
    set(x, h - 1, z, ID.sb);                                                     // techo de la puerta
    if (alta(x, z) === 'me') set(x, h, z, ID.me);
    continue;
  }
  if (BLDG.includes(k)) {
    const h = H[k];
    set(x, -1, z, t === 'cb' || t === 'fu' ? ID.cb : t === 'sb' ? ID.cb : ID.pl);
    if (t === 'sb') for (let y = 0; y < h; y++) set(x, y, z, ID.sb);
    if (t === 'dr') for (let y = 3; y < h; y++) set(x, y, z, ID.sb);
    if (t === 'lg') for (let y = 0; y < h; y++) set(x, y, z, ID.lg);
    if (t === 'hy') { set(x, 0, z, ID.hy); set(x, 1, z, ID.hy); }
    if (['fu', 'be', 'al', 'st'].includes(t)) set(x, 0, z, ID[t]);
    continue;
  }
  // Patio y lo demás
  if (t === 'pa') set(x, -1, z, ID.pa);
  else if (t === 'fa' || t === 'ar') set(x, -1, z, ID[t]);
  else if (t === 'cb' && (k === 'plaza' || k === 'mercado')) set(x, -1, z, ID.cb);
  else if (t === 'cb' && k === 'pozo') set(x, 0, z, ID.cb);
  else if (t === 'wa' && k === 'pozo') { set(x, -1, z, ID.wa); set(x, -2, z, ID.wa); set(x, -3, z, ID.wa); }
  else if (t === 'wa' && k === 'huerto') set(x, -1, z, ID.wa);
  else if (t === 'wa' && k === 'plaza') { set(x, -1, z, ID.cb); set(x, 0, z, ID.wa); }
  else if (t === 'sb' && k === 'plaza') { set(x, -1, z, ID.cb); set(x, 0, z, ID.sb); if (x === 60 && z === 74) { set(x, 1, z, ID.sb); set(x, 2, z, ID.sb); } }
  else if (t === 'fe') set(x, 0, z, ID.fe);
  else if (t === 'hy') set(x, 0, z, ID.hy);
  else if (t === 'dn') { set(x, -1, z, ID.ar); set(x, 0, z, ID.hy); set(x, 1, z, ID.dn); }
  else if (t === 'hj') { set(x, 0, z, ID.hj); set(x, 1, z, ID.hj); }
  else if (t === 'fl') set(x, 0, z, ID.fl);
  else if (t === 'pm') set(x, -1, z, ID.cb);
  if (k === 'campo' && t !== 'fe' && t !== 'dn') set(x, -1, z, ID.ar);
}

// Puestos del mercado: postes en las esquinas y toldo de lana encima.
for (const x0 of [18, 24, 30, 36, 42]) for (const z0 of [100, 104]) {
  for (const [x, z] of [[x0, z0], [x0 + 2, z0], [x0, z0 + 2], [x0 + 2, z0 + 2]]) for (let y = 0; y <= 2; y++) set(x, y, z, ID.fe);
  for (let x = x0; x <= x0 + 2; x++) for (let z = z0; z <= z0 + 2; z++) set(x, 3, z, ID.pm);
}

// Techos a cuatro aguas de escaleras de abeto sobre cada edificio.
for (const [k, a, b, c, d] of RECTS) {
  if (!BLDG.includes(k)) continue;
  const h = H[k];
  for (let i = 0; ; i++) {
    const x0 = a - 1 + i, z0 = b - 1 + i, x1 = c + 1 - i, z1 = d + 1 - i, y = h + i;
    if (x0 > x1 || z0 > z1) break;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || z === z0 || z === z1;
      if (!edge) continue;
      if (x1 - x0 <= 1 || z1 - z0 <= 1) { set(x, y, z, 'spruce_planks'); continue; }
      const fx = x === x0 ? 'east' : x === x1 ? 'west' : null, fz = z === z0 ? 'south' : z === z1 ? 'north' : null;
      set(x, y, z, `spruce_stairs[facing=${fz || fx}]`);
    }
  }
}

// Torres con su modelo capa por capa.
for (const [cx, cz, r, k] of TOW) {
  const half = TT[k].half;
  for (const l of TL[k]) for (let dz = -half; dz <= half; dz++) for (let dx = -half; dx <= half; dx++) {
    const m = tcell(l, dx, dz);
    if (m) set(cx + dx, l.y, cz + dz, blockFor(m, dx, dz));
  }
}
// Torre del homenaje.
for (let y = -1; y <= 64; y++) for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) {
  let m = keepCell(dx, dz, y);
  if (!m) continue;
  if (m === 'lz') { // ventana: vidrio por fuera y linterna del mar por dentro
    const ox = Math.sign(dx) * (Math.abs(dx) >= Math.abs(dz) ? 1 : 0), oz = Math.sign(dz) * (Math.abs(dz) >= Math.abs(dx) ? 1 : 0);
    set(60 + dx, y, 52 + dz, keepCell(dx + ox, dz + oz, y) === 'lz' ? 'sea_lantern' : 'glass');
    continue;
  }
  set(60 + dx, y, 52 + dz, blockFor(m, dx, dz));
}

// Puertas de las torres (atraviesan muro y zócalo) y entrada desde el camino de ronda.
for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
  const k = s[z][x];
  if (!k.startsWith('torre')) continue;
  if (g[z][x] === 'dr') for (let y = 0; y <= 2; y++) clear(x, y, z);
}
for (const [cx, cz, r, k] of TOW) {
  const wall = k === 'torreI' ? 'muroI' : 'muroE', hw = H[wall];
  for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
    const x = cx + dx, z = cz + dz;
    if (s[z]?.[x] !== wall) continue;
    // Desde la muralla, abre 3 bloques hacia el centro de la torre.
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

// ---- Escribir Sponge Schematic v2 ----
const palette = new Map([['minecraft:air', 0]]);
const data = [];
const full = b => b.startsWith('minecraft:') ? b : 'minecraft:' + b;
const varint = v => { do { let b = v & 0x7f; v >>>= 7; if (v) b |= 0x80; data.push(b); } while (v); };
let count = 0;
for (let y = 0; y < HY; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
  const b = vox.get(y * N * N + z * N + x) || 'air', id = full(b);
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
tag(2, 'Width'); i16(N); tag(2, 'Height'); i16(HY); tag(2, 'Length'); i16(N);
tag(11, 'Offset'); i32(3); i32(0); i32(0); i32(0);
tag(10, 'Metadata'); tag(8, 'Name'); str('Castillo - Server de los 3'); tag(8, 'Author'); str('BurritoMojoJojo'); u8(0);
tag(3, 'PaletteMax'); i32(palette.size);
tag(10, 'Palette'); for (const [id, i] of palette) { tag(3, id); i32(i); } u8(0);
tag(7, 'BlockData'); i32(data.length); parts.push(Buffer.from(data));
tag(9, 'BlockEntities'); u8(10); i32(0);
u8(0);
fs.writeFileSync(OUT, zlib.gzipSync(Buffer.concat(parts)));
console.log(`Bloques: ${count.toLocaleString('es-MX')}, paleta: ${palette.size}, tamaño: ${N}×${HY}×${N}, archivo: ${fs.statSync(OUT).size} bytes`);
fs.writeFileSync(OUT + '.json', JSON.stringify({ N, HY, YMIN, vox: [...vox.entries()].filter(([, b]) => b !== 'air') }));
