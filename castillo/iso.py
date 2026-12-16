"""Vista isométrica del .schem (desde el sureste) para revisar los detalles. Uso: iso.py archivo.schem salida.png [x0 x1 z0 z1 escala ycorte]"""
import gzip, struct, sys
from PIL import Image, ImageDraw
raw = gzip.open(sys.argv[1]).read(); p = 0
def rd(n):
    global p; b = raw[p:p+n]; p += n; return b
def s(): n = struct.unpack('>H', rd(2))[0]; return rd(n).decode()
def payload(t):
    if t == 1: return rd(1)[0]
    if t == 2: return struct.unpack('>h', rd(2))[0]
    if t == 3: return struct.unpack('>i', rd(4))[0]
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
rd(1); s(); root = payload(10)
W, Hh, L = root['Width'], root['Height'], root['Length']
pal = {v: k.replace('minecraft:', '') for k, v in root['Palette'].items()}
bd = root['BlockData']; vals = []; i = 0
while i < len(bd):
    v = 0; sh = 0
    while True:
        b = bd[i]; i += 1; v |= (b & 0x7f) << sh; sh += 7
        if not b & 0x80: break
    vals.append(v)
KW = [('mossy_stone',(120,140,104)),('cracked_stone',(128,134,140)),('chiseled_polished_blackstone',(70,60,72)),('blackstone',(56,48,58)),('stone_brick',(154,163,171)),('mossy_cobble',(100,118,86)),('cobblestone_wall',(105,110,114)),('cobble',(112,117,121)),
 ('deepslate_tile',(59,64,76)),('deepslate',(80,76,88)),('prismarine',(46,107,102)),('nether',(142,42,42)),('red_stained',(208,69,58)),('blue_stained',(60,80,200)),('yellow_stained',(220,200,60)),('purple_stained',(130,60,170)),
 ('sea_lantern',(205,242,220)),('glass',(175,220,240)),('lava',(255,120,20)),('water',(63,123,224)),('dark_oak_log',(62,42,26)),('stripped_dark_oak',(96,70,48)),('dark_oak',(90,62,38)),('oak_log',(100,80,50)),
 ('leaves',(44,138,60)),('spruce',(122,86,52)),('calcite',(226,222,214)),('bricks',(160,82,61)),('campfire',(255,150,60)),('lantern',(255,210,120)),('banner',(200,40,40)),('wool',(224,112,58)),('carpet',(176,42,42)),
 ('hay',(225,193,60)),('farmland',(90,59,34)),('wheat',(200,180,70)),('carrot',(230,140,40)),('potato',(190,170,80)),('beetroot',(160,40,60)),('sugar_cane',(150,210,100)),('bamboo',(95,143,34)),('sapling',(120,190,90)),
 ('sand',(217,196,135)),('mud',(78,64,56)),('gravel',(130,124,120)),('coarse',(110,80,55)),('dirt_path',(176,138,85)),('dirt',(122,84,51)),('smooth_stone',(150,156,162)),('quartz',(236,232,224)),('bookshelf',(140,90,46)),
 ('hopper',(70,74,80)),('chest',(176,122,42)),('barrel',(139,100,64)),('bed',(184,67,63)),('iron_bars',(40,44,48)),('door',(70,50,32)),('ladder',(201,163,107)),('target',(240,230,220)),('fence',(138,96,56)),('slab',(150,156,162))]
def col(n):
    for k, c in KW:
        if k in n: return c
    return (200, 200, 200)
args = sys.argv[3:]
x0, x1, z0, z1, sc, ycut = (int(a) for a in args) if args else (0, W-1, 0, L-1, 3, 99)
# proyección: x hacia la derecha-abajo, z hacia la izquierda-abajo, y hacia arriba
def proj(x, y, z): return ((x - z) * sc * 2, (x + z) * sc - y * sc * 2.4)
pts = [proj(x, y, z) for x in (x0, x1) for z in (z0, z1) for y in (-3, 64)]
ox, oy = -min(q[0] for q in pts) + 10, -min(q[1] for q in pts) + 10
img = Image.new('RGB', (int(max(q[0] for q in pts) + ox + 20), int(max(q[1] for q in pts) + oy + 20)), (16, 46, 78))
dr = ImageDraw.Draw(img)
def shade(c, f): return tuple(int(v * f) for v in c)
for s_ in range(x0 + z0, x1 + z1 + 1):
    for y in range(Hh):
        yy = y - 3
        if yy > ycut: continue
        for x in range(max(x0, s_ - z1), min(x1, s_ - z0) + 1):
            z = s_ - x
            n = pal[vals[(y * L + z) * W + x]]
            if n == 'air': continue
            c = col(n); X, Y = proj(x, yy, z); X += ox; Y += oy
            h = sc * 2.4
            top = [(X, Y - sc), (X + 2 * sc, Y), (X, Y + sc), (X - 2 * sc, Y)]
            dr.polygon([(X - 2 * sc, Y), (X, Y + sc), (X, Y + sc + h), (X - 2 * sc, Y + h)], fill=shade(c, .62))
            dr.polygon([(X, Y + sc), (X + 2 * sc, Y), (X + 2 * sc, Y + h), (X, Y + sc + h)], fill=shade(c, .8))
            dr.polygon(top, fill=c)
img.save(sys.argv[2]); print(img.size)
