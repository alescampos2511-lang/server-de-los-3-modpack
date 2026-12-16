"""Lee un .schem (Sponge v2) desde cero y dibuja la vista sur y la vista de arriba, para verificar el archivo."""
import gzip, struct, sys, zlib
raw = gzip.open(sys.argv[1]).read(); p = 0
def rd(n):
    global p; b = raw[p:p+n]; p += n; return b
def s(): n = struct.unpack('>H', rd(2))[0]; return rd(n).decode()
def payload(t):
    if t == 1: return rd(1)[0]
    if t == 2: return struct.unpack('>h', rd(2))[0]
    if t == 3: return struct.unpack('>i', rd(4))[0]
    if t == 4: return struct.unpack('>q', rd(8))[0]
    if t == 7: n = payload(3); return rd(n)
    if t == 8: return s()
    if t == 9: et = rd(1)[0]; n = payload(3); return [payload(et) for _ in range(n)]
    if t == 10:
        d = {}
        while True:
            tt = rd(1)[0]
            if tt == 0: return d
            k = s(); d[k] = payload(tt)
    if t == 11: n = payload(3); return [payload(3) for _ in range(n)]
    raise ValueError(t)
assert rd(1)[0] == 10; root_name = s(); root = payload(10)
W, Hh, L = root['Width'], root['Height'], root['Length']
pal = {v: k for k, v in root['Palette'].items()}
bd = root['BlockData']; vals = []; i = 0
while i < len(bd):
    v = 0; sh = 0
    while True:
        b = bd[i]; i += 1; v |= (b & 0x7f) << sh; sh += 7
        if not b & 0x80: break
    vals.append(v)
assert len(vals) == W*Hh*L, (len(vals), W*Hh*L)
print(root_name, 'Version', root['Version'], 'DataVersion', root['DataVersion'], 'tamaño', W, Hh, L, 'paleta', len(pal))
COL = {'stone_bricks':(154,163,171),'cobblestone':(109,115,120),'dark_oak_planks':(107,74,46),'dirt_path':(176,138,85),'water':(63,123,224),
 'iron_bars':(40,44,48),'mossy_cobblestone':(111,127,94),'deepslate_bricks':(75,70,82),'deepslate_tiles':(59,64,76),'dark_prismarine':(46,107,102),
 'polished_deepslate':(92,86,98),'polished_blackstone_bricks':(56,48,58),'red_nether_bricks':(142,42,42),'red_stained_glass':(208,69,58),
 'glass':(168,216,240),'sea_lantern':(205,242,220),'chiseled_stone_bricks':(188,195,201),'stone_brick_stairs':(170,178,185),
 'spruce_stairs':(140,74,50),'spruce_planks':(122,86,52),'oak_leaves':(44,138,60),'farmland':(90,59,34),'sand':(217,196,135),'red_banner':(200,53,43),
 'orange_wool':(224,112,58),'hay_block':(225,193,60),'dark_oak_fence':(138,96,56),'dark_oak_log':(62,42,26),'smooth_stone':(123,132,140),
 'mossy_stone_bricks':(127,144,112),'cracked_stone_bricks':(135,143,150)}
def col(i):
    n = pal[i].split('[')[0].replace('minecraft:', '')
    return None if n == 'air' else COL.get(n, (255, 0, 255))
def png(name, w, h, px, scale):
    rows = b''.join(b'\x00' + bytes(c for x in range(w) for _ in range(scale) for c in px[y][x]) for y in range(h) for _ in range(scale))
    W2, H2 = w*scale, h*scale
    def ch(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(name, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', W2, H2, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(rows)) + ch(b'IEND', b''))
bg = (16, 46, 78)
front = [[bg]*W for _ in range(Hh)]
for y in range(Hh):
    for x in range(W):
        for z in range(L-1, -1, -1):
            c = col(vals[(y*L+z)*W+x])
            if c:
                f = 0.55 + 0.45*z/(L-1); front[Hh-1-y][x] = tuple(int(v*f) for v in c); break
png('vista_sur.png', W, Hh, front, 8)
top = [[(36, 73, 58)]*W for _ in range(L)]
for z in range(L):
    for x in range(W):
        for y in range(Hh-1, -1, -1):
            c = col(vals[(y*L+z)*W+x])
            if c: top[z][x] = c; break
png('vista_arriba.png', W, L, top, 6)
missing = sorted({pal[i] for i in set(vals) if col(i) == (255, 0, 255)})
print('sin color en la vista:', missing)
