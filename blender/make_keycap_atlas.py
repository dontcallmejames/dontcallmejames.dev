# Builds the keycap legend atlas (run with normal Python + Pillow, not Blender).
# One cell per key; the cell is filled with the cap colour and carries the legend
# in the top-left like a real printed cap. Writes keycaps.png + keycaps.json.
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from keyboard_layout import keys, COLORS, INK

HERE = os.path.dirname(os.path.abspath(__file__))
CELL_H = 64           # px per 1u height
PX_PER_U = 64         # px per 1u width
ATLAS_W = 1024
font_big = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 22)
font_small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 13)

ks = keys()
# shelf-pack cells
cells, x, y = [], 0, 0
for k in ks:
    w = int(round(k['w'] * PX_PER_U))
    if x + w > ATLAS_W: x, y = 0, y + CELL_H
    cells.append((x, y, w, CELL_H)); x += w
H = y + CELL_H
H2 = 1 << (H - 1).bit_length()
img = Image.new('RGB', (ATLAS_W, H2), (200, 190, 175))
d = ImageDraw.Draw(img)
meta = []
for k, (cx, cy, cw, ch) in zip(ks, cells):
    col, ink = COLORS[k['kind']], INK[k['kind']]
    d.rectangle([cx, cy, cx + cw - 1, cy + ch - 1], fill=col)
    lab = k['label']
    # the visible top of the cap is the middle ~70% of the cell (sides wrap down)
    pad = int(cw * 0.17) if cw < 100 else 12
    tx, ty = cx + pad + 2, cy + 12
    if '\n' in lab:
        top, bot = lab.split('\n')
        d.text((tx, ty), top, font=font_small, fill=ink)
        d.text((tx, ty + 18), bot, font=font_small, fill=ink)
    elif len(lab) == 1:
        d.text((tx, ty), lab, font=font_big, fill=ink)
    elif lab:
        d.text((tx, ty + 2), lab, font=font_small, fill=ink)
    meta.append(dict(**k, u0=cx / ATLAS_W, v0=cy / H2, u1=(cx + cw) / ATLAS_W, v1=(cy + ch) / H2))
img.save(os.path.join(HERE, 'keycaps.png'))
json.dump(meta, open(os.path.join(HERE, 'keycaps.json'), 'w'), indent=0)
print('atlas', img.size, len(meta), 'keys')
