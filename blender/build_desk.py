# Deterministic generator for the dontcallmejames.dev desk scene.
# Run:  blender --background --factory-startup --python blender/build_desk.py -- blender/export/desk.glb blender/desk.blend [--bake --hq]
#       then `npm run model` compresses it (webp + meshopt) into src/assets/desk.glb
# Blender is Z-up, -Y is "toward the viewer". The glTF exporter converts to Y-up.
# Objects the site interacts with live under Empties named  pick_<projectId>.
# Objects whose material is swapped at runtime are named  tex_<name>  (screen, posters, pad...).
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
FLAGS = [a for a in argv if a.startswith('--')]
argv = [a for a in argv if not a.startswith('--')]
OUT_GLB = argv[0] if argv else 'desk.glb'
OUT_BLEND = argv[1] if len(argv) > 1 else None
BAKE = '--bake' in FLAGS
BAKE_RES = 4096 if '--hq' in FLAGS else 2048
BAKE_SAMPLES = 1024 if '--hq' in FLAGS else 384

# ---------------------------------------------------------------- reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- materials
MATS = {}
def mat(name, color, rough=0.6, metal=0.0, emit=None, strength=0.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    c = tuple(int(color[i:i+2], 16) / 255 for i in (1, 3, 5))
    # sRGB -> linear
    c = tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        e = tuple(int(emit[i:i+2], 16) / 255 for i in (1, 3, 5))
        b.inputs['Emission Color'].default_value = (*e, 1)
        b.inputs['Emission Strength'].default_value = strength
    MATS[name] = m
    return m

BEIGE = mat('crt_beige', '#c4b99f', 0.6)
BEIGE_D = mat('crt_beige_dark', '#b3a88f', 0.6)
BEZEL = mat('bezel_black', '#16131a', 0.45)
WOOD = mat('wood_walnut', '#4a2c1c', 0.48)
WOOD_D = mat('wood_dark', '#2d1a12', 0.6)
PLUM = mat('plum_paint', '#2a1626', 0.85)
WALL = mat('wall_plum', '#22121e', 0.92)
FLOOR = mat('floor', '#150b12', 0.8)
FELT = mat('desk_mat', '#1b1420', 0.95)
STITCH = mat('stitch_magenta', '#fb55b1', 0.6)
KEY = mat('keycap', '#ddd4c2', 0.5)
KEY_D = mat('keycap_mod', '#8d8478', 0.55)
KEY_M = mat('keycap_magenta', '#fb55b1', 0.45, emit='#fb55b1', strength=0.4)
KEY_C = mat('keycap_cyan', '#5de8f6', 0.45, emit='#5de8f6', strength=0.3)
BLACK = mat('plastic_black', '#141016', 0.4)
METAL = mat('metal', '#9a9aa2', 0.3, 0.9)
BRASS = mat('brass', '#c9a24a', 0.3, 1.0)
LAMP = mat('lamp_enamel', '#e9dfcb', 0.32, 0.0)
BRASS = mat('lamp_brass', '#c8963e', 0.3, 1.0)
LINER = mat('lamp_liner', '#ffd9a0', 0.4, emit='#ffc27a', strength=3)
BULB = mat('bulb', '#ffe2b0', 0.2, emit='#ffd9a0', strength=12)
D20 = mat('d20_resin', '#c0287f', 0.18, emit='#5a0b38', strength=0.6)
YELLOW = mat('handheld_yellow', '#ffd23f', 0.4)
SCREEN_OFF = mat('lcd_gray', '#9aa08a', 0.6)
PAPER = mat('paper', '#f4f1e8', 0.9)
PENCIL = mat('pencil_yellow', '#f2b632', 0.5)
PINK = mat('eraser_pink', '#ff8aa6', 0.8)
GRAPHITE = mat('graphite', '#333333', 0.5)
WOODRAW = mat('wood_raw', '#e0b888', 0.7)
MUG = mat('mug_cyan', '#5de8f6', 0.3)
COFFEE = mat('coffee', '#2a160c', 0.1)
CERAMIC = mat('ceramic_white', '#efe9e2', 0.35)
LEAF = mat('leaf', '#2b6b3c', 0.5)
LEAF2 = mat('leaf_edge', '#7fa94a', 0.5)
SOIL = mat('soil', '#2a1d14', 0.95)
TERRA = mat('terracotta', '#b8603e', 0.8)
RUBBER = mat('rubber', '#202020', 0.85)
BAR_G = mat('bar_green', '#aff84d', 0.4, emit='#aff84d', strength=4)
BAR_C = mat('bar_cyan', '#5de8f6', 0.4, emit='#5de8f6', strength=4)
BAR_M = mat('bar_magenta', '#fb55b1', 0.4, emit='#fb55b1', strength=4)
LED_G = mat('led_green', '#aff84d', 0.3, emit='#aff84d', strength=8)
GLASS_D = mat('display_glass', '#0a0a0e', 0.15)
FRAME = mat('frame_black', '#100b0f', 0.5)
CABLE = mat('cable', '#1a1a1a', 0.6)
BOOKS = [mat(f'book_{i}', c, 0.7) for i, c in enumerate(['#5de8f6', '#fb55b1', '#e8dcc8', '#3b2a55', '#aff84d', '#ff9f6e', '#1d1d2a', '#c8b8c2'])]
SPEAKER = mat('speaker_grill', '#26212a', 0.9)
NEON = mat('neon_tube', '#fb55b1', 0.3, emit='#fb55b1', strength=6)

# ---------------------------------------------------------------- helpers
def link(o, parent=None):
    if o.name not in scene.collection.objects:
        try: scene.collection.objects.link(o)
        except RuntimeError: pass
    if parent is not None:
        o.parent = parent
    return o

def finish(o, m, bevel=0.0, segs=3, smooth=True, harden=True, parent=None):
    if m is not None:
        o.data.materials.clear(); o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    if bevel > 0:
        md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = segs
        md.limit_method = 'ANGLE'; md.angle_limit = math.radians(40); md.harden_normals = harden
        md.miter_outer = 'MITER_ARC'
    if parent is not None: o.parent = parent
    return o

def mesh_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); return o

def box(name, size, loc, m, bevel=0.004, segs=3, parent=None, rot=(0, 0, 0), taper=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    if taper:  # (axis, side_sign, sx, sz) scale verts on one side
        ax, sign, s1, s2 = taper
        for v in bm.verts:
            if v.co[ax] * sign > 0:
                if ax == 1: v.co.x *= s1; v.co.z *= s2
                elif ax == 2: v.co.x *= s1; v.co.y *= s2
    o = mesh_obj(name, bm); o.location = loc; o.rotation_euler = rot
    return finish(o, m, bevel, segs, parent=parent)

def cyl(name, r, h, loc, m, verts=32, r2=None, bevel=0.002, parent=None, rot=(0, 0, 0), smooth=True, cap=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=verts, radius1=r, radius2=(r if r2 is None else r2), depth=h)
    o = mesh_obj(name, bm); o.location = loc; o.rotation_euler = rot
    return finish(o, m, bevel, 2, smooth=smooth, parent=parent)

def cyl_between(name, a, b, r, m, verts=16, parent=None):
    a, b = Vector(a), Vector(b); d = b - a
    o = cyl(name, r, d.length, (a + b) / 2, m, verts=verts, bevel=0, parent=parent)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return o

def sphere(name, r, loc, m, parent=None, segs=24):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=r)
    o = mesh_obj(name, bm); o.location = loc
    return finish(o, m, 0, parent=parent)

def plane(name, w, h, loc, m, rot=(math.pi / 2, 0, 0), parent=None, sub=1):
    bm = bmesh.new(); bm.loops.layers.uv.new('UVMap')
    bmesh.ops.create_grid(bm, x_segments=sub, y_segments=sub, size=0.5, calc_uvs=True)
    for v in bm.verts: v.co.x *= w; v.co.y *= h
    o = mesh_obj(name, bm); o.location = loc; o.rotation_euler = rot
    return finish(o, m, 0, smooth=False, parent=parent)

def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None); e.location = loc; link(e, parent); return e

def curve_tube(name, pts, r, m, parent=None):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cu); scene.collection.objects.link(o)
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o

DESK_Z = 0.78

# ---------------------------------------------------------------- room
room = empty('room')
plane('floor', 8, 8, (0, 0, 0), FLOOR, rot=(0, 0, 0), parent=room)
plane('wall_back', 8, 4, (0, 0.62, 2.0), WALL, parent=room)
plane('wall_left', 4, 4, (-2.2, -1.2, 2.0), WALL, rot=(math.pi / 2, 0, math.pi / 2), parent=room)
box('baseboard', (8, 0.02, 0.1), (0, 0.6, 0.05), WOOD_D, 0.002, parent=room)
plane('rug', 2.6, 1.6, (0.1, -0.35, 0.003), mat('rug', '#3a1d38', 0.98), rot=(0, 0, 0), parent=room)

# ---------------------------------------------------------------- desk
desk = empty('desk')
box('desk_top', (2.5, 1.0, 0.045), (0, 0.05, DESK_Z - 0.0225), WOOD, 0.008, 4, parent=desk)
box('desk_apron', (2.36, 0.04, 0.08), (0, 0.5, DESK_Z - 0.085), WOOD_D, 0.003, parent=desk)
for x in (-1.18, 1.18):
    for y in (-0.38, 0.48):
        cyl(f'desk_leg_{x}_{y}', 0.025, DESK_Z - 0.045, (x, y, (DESK_Z - 0.045) / 2), METAL, 20, bevel=0, parent=desk)
# drawer unit
box('drawers', (0.42, 0.8, 0.62), (-0.92, 0.06, 0.36), PLUM, 0.01, 3, parent=desk)
for i, z in enumerate((0.56, 0.36, 0.16)):
    box(f'drawer_face_{i}', (0.4, 0.012, 0.18), (-0.92, -0.345, z), mat('drawer_face', '#341b30', 0.7), 0.006, parent=desk)
    box(f'drawer_pull_{i}', (0.12, 0.014, 0.012), (-0.92, -0.358, z + 0.05), BRASS, 0.003, parent=desk)
# desk mat with magenta stitching
box('desk_mat', (1.0, 0.42, 0.004), (-0.02, -0.18, DESK_Z + 0.002), FELT, 0.002, parent=desk)
for sx in (-1, 1):
    box(f'stitch_x{sx}', (0.002, 0.40, 0.0012), (-0.02 + sx * 0.49, -0.18, DESK_Z + 0.0045), STITCH, 0, parent=desk)
for sy in (-1, 1):
    box(f'stitch_y{sy}', (0.98, 0.002, 0.0012), (-0.02, -0.18 + sy * 0.2, DESK_Z + 0.0045), STITCH, 0, parent=desk)

# ---------------------------------------------------------------- CRT monitor
crt = empty('pick___boot', (0, 0.30, 0))
SY = 1.07
cyl('crt_base', 0.15, 0.022, (0, 0, DESK_Z + 0.011), BEIGE_D, 48, r2=0.13, bevel=0.004, parent=crt)
cyl('crt_neck', 0.07, 0.05, (0, 0.02, DESK_Z + 0.045), BEIGE_D, 32, bevel=0.003, parent=crt)
# front shell
front_bm = bmesh.new(); bmesh.ops.create_cube(front_bm, size=1.0)
for v in front_bm.verts: v.co.x *= 0.66; v.co.y *= 0.12; v.co.z *= 0.52
# round the outer edges in bmesh (no modifier) so the opening can be cut cleanly afterwards
bmesh.ops.bevel(front_bm, geom=list(front_bm.edges), offset=0.03, segments=5, profile=0.5, affect='EDGES', clamp_overlap=True)
face = max((f for f in front_bm.faces if f.normal.y < -0.99), key=lambda f: f.calc_area())
ins = bmesh.ops.inset_region(front_bm, faces=[face], thickness=0.01, depth=0.0)
# place the inner quad exactly on the screen opening (local coords; box is centred on SY)
for v in face.verts:
    v.co.x = math.copysign(0.27, v.co.x)
    v.co.z = 0.012 + math.copysign(0.20, v.co.z - 0.012)
ext = bmesh.ops.extrude_face_region(front_bm, geom=[face])
tunnel_end = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMFace)]
for f_ in tunnel_end:
    for v in f_.verts: v.co.y += 0.04
bmesh.ops.delete(front_bm, geom=tunnel_end + [face], context='FACES')
bmesh.ops.recalc_face_normals(front_bm, faces=front_bm.faces)
front = mesh_obj('crt_front', front_bm); front.location = (0, -0.19, SY)
finish(front, BEIGE, 0, parent=crt)
for poly in front.data.polygons:
    n = poly.normal; poly.use_smooth = max(abs(n.x), abs(n.y), abs(n.z)) < 0.999
# back housing, tapered
box('crt_back', (0.58, 0.40, 0.46), (0, 0.06, SY + 0.005), BEIGE, 0.05, 5, parent=crt, taper=(1, 1, 0.72, 0.72))
# bezel ring inside recess
box('crt_bezel', (0.555, 0.02, 0.415), (0, -0.215, SY + 0.012), BEZEL, 0.02, 4, parent=crt)
# the screen: subdivided curved plane, UV 0..1, faces -Y
bmS = bmesh.new(); bmS.loops.layers.uv.new('UVMap')
bmesh.ops.create_grid(bmS, x_segments=32, y_segments=24, size=0.5, calc_uvs=True)
for v in bmS.verts:
    x, y = v.co.x, v.co.y
    v.co.x = x * 0.50; v.co.y = y * 0.375
    v.co.z = 0.012 * (1 - (x * x + y * y) / 0.5)
scr = mesh_obj('tex_screen', bmS); scr.rotation_euler = (math.pi / 2, 0, 0); scr.location = (0, -0.226, SY + 0.012)
finish(scr, mat('screen_placeholder', '#0a1f12', 0.2, emit='#1aff7a', strength=0.5), 0, parent=crt)
# vents on top
for i in range(9):
    box(f'crt_vent_{i}', (0.012, 0.16, 0.004), (-0.16 + i * 0.04, 0.08, SY + 0.236), BEZEL, 0.002, parent=crt)
# badge, power button, LED
box('crt_badge', (0.09, 0.004, 0.014), (-0.22, -0.252, SY - 0.235), BEIGE_D, 0.002, parent=crt)
box('crt_power', (0.026, 0.01, 0.016), (0.255, -0.252, SY - 0.235), BEIGE_D, 0.003, parent=crt)
sphere('crt_led', 0.0045, (0.215, -0.252, SY - 0.235), LED_G, parent=crt)
# knobs
for i in range(3):
    cyl(f'crt_knob_{i}', 0.007, 0.01, (0.04 + i * 0.025, -0.252, SY - 0.235), BEIGE_D, 16, rot=(math.pi / 2, 0, 0), parent=crt)
# sticky note -> goal coach
coach = empty('pick_coach', (0.30, -0.255, SY + 0.17), crt)
plane('tex_sticky', 0.085, 0.085, (0, 0, 0), mat('sticky_yellow', '#ffe27a', 0.9), rot=(math.pi / 2, 0, -0.12), parent=coach)

# ---------------------------------------------------------------- keyboard
# Real 87-key ANSI TKL layout (see keyboard_layout.py), 19.05 mm pitch,
# sculpted rows, printed legends from keycaps.png (make_keycap_atlas.py).
import json, os as _os
HERE = _os.path.dirname(_os.path.abspath(__file__))
KEYS = json.load(open(_os.path.join(HERE, 'keycaps.json')))
U = 0.01905
KB_W, KB_D = 18.25 * U, 6.5 * U
kb = empty('keyboard', (-0.04, -0.25, DESK_Z))
kb.rotation_euler = (0, 0, math.radians(-1.5))
CASE_FRONT, CASE_BACK = 0.022, 0.036
def slope_z(y):  # y in metres from front edge of key field
    return CASE_FRONT + (CASE_BACK - CASE_FRONT) * (y + 0.012) / (KB_D + 0.024)
# case: wedge with rounded edges
bmK = bmesh.new(); bmesh.ops.create_cube(bmK, size=1.0)
for v in bmK.verts:
    v.co.x *= KB_W + 0.026; v.co.y *= KB_D + 0.026
    if v.co.z > 0: v.co.z = slope_z(v.co.y + KB_D / 2) 
    else: v.co.z = 0.0
case = mesh_obj('kb_case', bmK); finish(case, BEIGE, 0.006, 4, parent=kb)
# recessed plate
bmP = bmesh.new(); bmesh.ops.create_cube(bmP, size=1.0)
for v in bmP.verts:
    v.co.x *= KB_W + 0.004; v.co.y *= KB_D + 0.004
    v.co.z = slope_z(v.co.y + KB_D / 2) + (0.0005 if v.co.z > 0 else -0.004)
plate = mesh_obj('kb_plate', bmP); finish(plate, mat('kb_plate', '#5a5248', 0.8), 0.001, 1, parent=kb)
# rubber feet + lock LEDs + badge
for x in (-KB_W / 2, KB_W / 2):
    for y in (-KB_D / 2, KB_D / 2):
        cyl(f'kb_foot_{x:.2f}_{y:.2f}', 0.006, 0.003, (x, y, -0.0015), RUBBER, 12, parent=kb)
for i in range(3):
    sphere(f'kb_led_{i}', 0.0016, (KB_W / 2 - 0.045 + i * 0.012, KB_D / 2 + 0.008, CASE_BACK - 0.0005), LED_G if i == 1 else mat('led_off', '#2a3a20', 0.5), parent=kb)
box('kb_badge', (0.03, 0.006, 0.0008), (-KB_W / 2 + 0.02, KB_D / 2 + 0.008, CASE_BACK), mat('badge_dark', '#3a3430', 0.4), 0.001, parent=kb)

KEYCAP_MAT = bpy.data.materials.new('keycaps'); KEYCAP_MAT.use_nodes = True
_nt = KEYCAP_MAT.node_tree; _b = _nt.nodes.get('Principled BSDF')
_img = bpy.data.images.load(_os.path.join(HERE, 'keycaps.png')); _img.colorspace_settings.name = 'sRGB'
_tx = _nt.nodes.new('ShaderNodeTexImage'); _tx.image = _img; _tx.name = 'legend'
_uvn = _nt.nodes.new('ShaderNodeUVMap'); _uvn.uv_map = 'UVMap'
_nt.links.new(_uvn.outputs['UV'], _tx.inputs['Vector']); _nt.links.new(_tx.outputs['Color'], _b.inputs['Base Color'])
_b.inputs['Roughness'].default_value = 0.45
ROW_H = {1: 0.0105, 2: 0.0092, 3: 0.0088, 4: 0.0094}
ROW_TILT = {1: -9, 2: -4, 3: 0, 4: 6}
GAP = 0.0012
def keycap_mesh(k):
    w = k['w'] * U - GAP; d = U - GAP; h = ROW_H[k['row']]
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
    bmesh.ops.create_cube(bm, size=1.0)
    top_in = 0.0028
    for v in bm.verts:
        v.co.x *= w; v.co.y *= d; v.co.z = (v.co.z + 0.5) * h
        if v.co.z > h / 2:
            v.co.x -= math.copysign(top_in, v.co.x); v.co.y -= math.copysign(top_in, v.co.y)
    # UVs: every face maps into the key's atlas cell (sides pick up the cap colour)
    u0, v0, u1, v1 = k['u0'], 1 - k['v1'], k['u1'], 1 - k['v0']
    for f in bm.faces:
        for l in f.loops:
            fx = (l.vert.co.x / w) + 0.5; fy = (l.vert.co.y / d) + 0.5
            l[uv].uv = (u0 + (u1 - u0) * (0.05 + 0.9 * fx), v0 + (v1 - v0) * (0.05 + 0.9 * fy))
    # dish the top a touch
    for v in bm.verts:
        if v.co.z > h * 0.9 and abs(v.co.x) < w / 2 - top_in - 0.0001: v.co.z -= 0.0004
    return bm
for i, k in enumerate(KEYS):
    bm = keycap_mesh(k)
    o = mesh_obj(f'key_{i:02d}', bm); finish(o, KEYCAP_MAT, 0.0012, 2, parent=kb)
    cx = -KB_W / 2 + (k['x'] + k['w'] / 2) * U
    cy = -KB_D / 2 + (k['y'] + 0.5) * U
    o.location = (cx, cy, slope_z(cy + KB_D / 2) - 0.0005)
    o.rotation_euler = (math.radians(ROW_TILT[k['row']]), 0, 0)
# mouse
mouse = empty('mouse', (0.27, -0.24, DESK_Z + 0.006))
bmM = bmesh.new(); bmesh.ops.create_uvsphere(bmM, u_segments=24, v_segments=14, radius=0.5)
for v in bmM.verts:
    v.co.x *= 0.06; v.co.y *= 0.10; v.co.z = max(v.co.z, -0.1) * 0.05
mo = mesh_obj('mouse_body', bmM); finish(mo, BEIGE, 0, parent=mouse); mo.location = (0, 0, 0.012)
box('mouse_split', (0.002, 0.04, 0.004), (0, -0.028, 0.035), BEIGE_D, 0, parent=mouse)
# cables
curve_tube('kb_cable', [(-0.04, -0.18, DESK_Z + 0.03), (-0.05, -0.06, DESK_Z + 0.006), (-0.12, 0.12, DESK_Z + 0.005), (-0.08, 0.32, DESK_Z + 0.02), (0.0, 0.42, DESK_Z + 0.12)], 0.0028, CABLE)
curve_tube('mouse_cable', [(0.27, -0.19, DESK_Z + 0.008), (0.34, -0.06, DESK_Z + 0.005), (0.22, 0.12, DESK_Z + 0.005), (0.12, 0.34, DESK_Z + 0.03)], 0.0022, CABLE)

# ---------------------------------------------------------------- lamp
lamp = empty('lamp', (-0.98, 0.26, DESK_Z))
cyl('lamp_base', 0.085, 0.022, (0, 0, 0.011), LAMP, 48, r2=0.075, bevel=0.004, parent=lamp)
J0, J1, J2 = Vector((0, 0, 0.03)), Vector((0.12, -0.05, 0.42)), Vector((0.46, -0.22, 0.56))
sphere('lamp_j0', 0.017, J0, BRASS, parent=lamp)
sphere('lamp_j1', 0.015, J1, BRASS, parent=lamp)
sphere('lamp_j2', 0.015, J2, BRASS, parent=lamp)
for off in (-0.012, 0.012):
    o = Vector((0, off, 0)).normalized() * 0 + Vector((off, off * 0.4, 0))
    cyl_between(f'lamp_arm1_{off}', J0 + o, J1 + o, 0.005, LAMP, parent=lamp)
    cyl_between(f'lamp_arm2_{off}', J1 + o, J2 + o, 0.005, LAMP, parent=lamp)
# Counterbalance spring, Anglepoise-style: anchored on a bracket low on the lower arm,
# hooked onto a lever on the upper arm just past the elbow. It runs beside the arm
# pair (offset across the plane of the two rods) so it never passes through a rod.
_d1, _d2 = (J1 - J0).normalized(), (J2 - J1).normalized()
_spread = Vector((1, 0.4, 0)).normalized()   # the two rods sit at +-0.013 along this
_rod = _spread * 0.013                       # the outer (+) rod
_lo_on_rod, _hi_on_rod = J0 + _d1 * 0.07 + _rod, J1 + _d2 * 0.06 + _rod
_lo, _hi = J0 + _d1 * 0.07 + _spread * 0.034, J1 + _d2 * 0.06 + _spread * 0.034
cyl_between('lamp_spring_tab0', _lo_on_rod, _lo, 0.0028, BRASS, parent=lamp)
cyl_between('lamp_spring_tab1', _hi_on_rod, _hi, 0.0028, BRASS, parent=lamp)
cyl_between('lamp_spring1', _lo, _hi, 0.0018, BRASS, parent=lamp)
_n = 30                                       # tight coil bands so it reads as a spring
for _i in range(1, _n + 1):
    _t = 0.1 + 0.8 * (_i - 1) / (_n - 1)
    _c = _lo.lerp(_hi, _t); _ax = (_hi - _lo).normalized() * 0.0013
    cyl_between(f'lamp_spring_coil{_i}', _c - _ax, _c + _ax, 0.0040, BRASS, verts=12, parent=lamp)
cyl('lamp_base_ring', 0.078, 0.004, (0, 0, 0.0235), BRASS, 48, bevel=0.001, parent=lamp)
shade_dir = Vector((0.25, -0.15, -1)).normalized()
shade = cyl('lamp_shade', 0.04, 0.12, J2 + shade_dir * 0.06, LAMP, 40, r2=0.085, bevel=0, parent=lamp, cap=False)
# create_cone puts radius1 (narrow) at local -Z and radius2 (wide) at +Z: aim +Z along
# shade_dir so the open mouth faces the desk and the narrow end sits at the hinge
shade.rotation_mode = 'QUATERNION'; shade.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(shade_dir)
sol = shade.modifiers.new('thick', 'SOLIDIFY'); sol.thickness = 0.003
for p in shade.data.polygons: p.use_smooth = True
liner = cyl('lamp_liner', 0.036, 0.105, J2 + shade_dir * 0.065, LINER, 40, r2=0.079, bevel=0, parent=lamp, cap=False)
liner.rotation_mode = 'QUATERNION'; liner.rotation_quaternion = shade.rotation_quaternion.copy()
for p_ in liner.data.polygons: p_.use_smooth = True
cyl('lamp_shade_rim', 0.087, 0.006, J2 + shade_dir * 0.121, BRASS, 48, bevel=0.002, parent=lamp).rotation_mode = 'QUATERNION'
bpy.data.objects['lamp_shade_rim'].rotation_quaternion = shade.rotation_quaternion.copy()
sphere('lamp_bulb', 0.028, J2 + shade_dir * 0.075, BULB, parent=lamp)

# ---------------------------------------------------------------- d20 -> AI D&D
dnd = empty('pick_dnd', (0.74, -0.28, DESK_Z + 0.04))
bmD = bmesh.new(); bmesh.ops.create_icosphere(bmD, subdivisions=1, radius=0.042)
d = mesh_obj('d20', bmD); finish(d, D20, 0.004, 2, smooth=False, harden=False, parent=dnd)
d.rotation_euler = (0.6, 0.4, 0.2)
# dice tray
box('dice_tray', (0.16, 0.16, 0.02), (0.74, -0.28, DESK_Z + 0.01), mat('tray_leather', '#3a1430', 0.9), 0.008)

# ---------------------------------------------------------------- usage meter -> CodexBar
cb = empty('pick_codexbar', (0.74, 0.18, DESK_Z))
cb.rotation_euler = (0, 0, math.radians(-22))
box('meter_body', (0.20, 0.08, 0.13), (0, 0, 0.065), BLACK, 0.012, 4, parent=cb, taper=(2, 1, 1, 0.8))
box('meter_glass', (0.17, 0.004, 0.095), (0, -0.04, 0.07), GLASS_D, 0.004, parent=cb)
for i, (mm, w) in enumerate(((BAR_G, 0.72), (BAR_C, 0.45), (BAR_M, 0.88))):
    box(f'meter_track_{i}', (0.14, 0.002, 0.016), (0, -0.0425, 0.1 - i * 0.028), mat('track', '#2a2a30', 0.8), 0, parent=cb)
    b = box(f'anim_bar_{i}', (0.14, 0.003, 0.016), (0, -0.0435, 0.1 - i * 0.028), mm, 0, parent=cb)
sphere('meter_led', 0.004, (0.085, -0.042, 0.022), LED_G, parent=cb)
cyl('meter_foot_l', 0.01, 0.006, (-0.08, 0, 0.003), RUBBER, 16, parent=cb)
cyl('meter_foot_r', 0.01, 0.006, (0.08, 0, 0.003), RUBBER, 16, parent=cb)

# ---------------------------------------------------------------- sketch pad -> FieldSketch
pad = empty('pick_fieldsketch', (-0.56, -0.26, DESK_Z + 0.006))
pad.rotation_euler = (0, 0, math.radians(14))
box('pad_board', (0.30, 0.22, 0.01), (0, 0, 0.0), mat('pad_back', '#4a4a52', 0.8), 0.002, parent=pad)
plane('tex_pad', 0.29, 0.21, (0, 0, 0.0055), PAPER, rot=(0, 0, 0), parent=pad)
for i in range(14):
    t = bpy.data.objects.new(f'pad_ring_{i}', None)
    o = cyl(f'pad_ring_{i}', 0.0045, 0.002, (-0.13 + i * 0.02, 0.108, 0.006), METAL, 12, bevel=0, parent=pad, rot=(0, math.pi / 2, 0))
pencil = empty('pencil', (0.10, -0.02, 0.012), pad)
pencil.rotation_euler = (0, math.pi / 2, math.radians(30))
cyl('pencil_body', 0.0045, 0.15, (0, 0, 0), PENCIL, 6, bevel=0.0005, parent=pencil, smooth=False)
cyl('pencil_wood', 0.0012, 0.016, (0, 0, -0.083), WOODRAW, 6, r2=0.0045, bevel=0, parent=pencil, smooth=False)
cyl('pencil_lead', 0.0002, 0.004, (0, 0, -0.093), GRAPHITE, 8, r2=0.0012, bevel=0, parent=pencil)
cyl('pencil_ferrule', 0.0048, 0.01, (0, 0, 0.08), METAL, 16, parent=pencil)
cyl('pencil_eraser', 0.0046, 0.008, (0, 0, 0.089), PINK, 16, parent=pencil)

# ---------------------------------------------------------------- phone -> Engagement Deck
ph = empty('pick_deck', (0.62, -0.02, DESK_Z + 0.005))
ph.rotation_euler = (0, 0, math.radians(-28))
box('phone_body', (0.075, 0.155, 0.008), (0, 0, 0), BLACK, 0.006, 4, parent=ph)
plane('tex_phone', 0.068, 0.145, (0, 0, 0.0042), mat('phone_screen', '#0b0b12', 0.1), rot=(0, 0, 0), parent=ph)

# ---------------------------------------------------------------- controller -> game servers
hh = empty('pick_games', (-0.64, 0.0, DESK_Z))
hh.rotation_euler = (0, 0, math.radians(14))
hh.scale = (1.15, 1.15, 1.15)
PAD = mat('pad_white', '#e9e6e1', 0.5)
PAD2 = mat('pad_grip', '#2a2830', 0.7)
def catmull(pts, n=6):
    out = []
    L = len(pts)
    for i in range(L):
        p0, p1, p2, p3 = (Vector(pts[(i + j - 1) % L]) for j in range(4))
        for t in range(n):
            t /= n; t2 = t * t; t3 = t2 * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    return out
half = [(0.0, 0.050), (0.040, 0.048), (0.066, 0.038), (0.078, 0.016), (0.079, -0.010), (0.074, -0.036), (0.064, -0.056), (0.050, -0.064), (0.038, -0.058), (0.028, -0.040), (0.014, -0.030), (0.0, -0.028)]
outline = half + [(-x, y) for x, y in reversed(half[1:-1])]
ring = catmull(outline, 5)
bmX = bmesh.new()
vs = [bmX.verts.new((p.x, p.y, 0.0)) for p in ring]
f = bmX.faces.new(vs)
ext = bmesh.ops.extrude_face_region(bmX, geom=[f])
top = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]
for v in top:
    # domed top: higher in the middle, lower on the grips
    v.co.z = 0.026 + 0.008 * max(0, 1 - (v.co.x ** 2 / 0.006 + (v.co.y - 0.01) ** 2 / 0.004))
bmesh.ops.recalc_face_normals(bmX, faces=bmX.faces)
body = mesh_obj('xb_body', bmX); finish(body, PAD, 0.010, 5, parent=hh)
body.location = (0, 0, 0.004)
TOPZ = 0.032
def on_top(name, geo_fn, x, y, dz=0.0):
    o = geo_fn(name, x, y, TOPZ + dz); o.parent = hh; return o
# thumbsticks
for nm, (x, y) in (('xb_stick_l', (-0.040, 0.014)), ('xb_stick_r', (0.020, -0.012))):
    cyl(nm + '_base', 0.011, 0.006, (x, y, TOPZ), PAD2, 32, parent=hh)
    cyl(nm + '_post', 0.004, 0.008, (x, y, TOPZ + 0.006), PAD2, 16, parent=hh)
    cyl(nm + '_cap', 0.0095, 0.004, (x, y, TOPZ + 0.011), mat('stick_rubber', '#232227', 0.9), 32, bevel=0.0015, parent=hh)
# d-pad
box('xb_dpad_h', (0.019, 0.0065, 0.004), (-0.020, -0.014, TOPZ + 0.001), PAD2, 0.0015, parent=hh)
box('xb_dpad_v', (0.0065, 0.019, 0.004), (-0.020, -0.014, TOPZ + 0.001), PAD2, 0.0015, parent=hh)
# face buttons: A green (south), B red (east), X blue (west), Y yellow (north)
FACE = {'A': ('#3fbf4a', (0.0, -0.011)), 'B': ('#e0383e', (0.011, 0.0)), 'X': ('#2f7fe0', (-0.011, 0.0)), 'Y': ('#f0c22a', (0.0, 0.011))}
for k, (c, (dx, dy)) in FACE.items():
    cyl(f'xb_btn_{k}', 0.0048, 0.004, (0.046 + dx, 0.014 + dy, TOPZ + 0.0005), mat(f'btn_{k}', c, 0.25, emit=c, strength=0.6), 24, bevel=0.0012, parent=hh)
# guide button + view/menu
cyl('xb_guide', 0.0075, 0.003, (0.0, 0.032, TOPZ + 0.002), mat('guide', '#f3ece8', 0.3, emit='#e8fff0', strength=1.5), 32, bevel=0.001, parent=hh)
cyl('xb_view', 0.0028, 0.002, (-0.012, 0.016, TOPZ + 0.002), PAD2, 16, parent=hh)
cyl('xb_menu', 0.0028, 0.002, (0.012, 0.016, TOPZ + 0.002), PAD2, 16, parent=hh)
# bumpers along the back edge
for s_ in (-1, 1):
    b = box(f'xb_bumper_{s_}', (0.04, 0.012, 0.009), (s_ * 0.048, 0.044, 0.022), PAD2, 0.004, parent=hh)
    b.rotation_euler = (0, 0, s_ * -0.35)
# ---------------------------------------------------------------- mug + dumbbell + plant
mug = empty('mug', (0.48, 0.30, DESK_Z))
cyl('mug_body', 0.038, 0.095, (0, 0, 0.0475), MUG, 40, r2=0.040, bevel=0.003, parent=mug)
cyl('mug_coffee', 0.034, 0.002, (0, 0, 0.085), COFFEE, 32, bevel=0, parent=mug)
bmH = bmesh.new(); bmesh.ops.create_circle(bmH, segments=4, radius=0.006)
hnd = bpy.data.objects.new('mug_handle', bpy.data.meshes.new('mug_handle'))
link(hnd, mug)
bpy.ops.mesh.primitive_torus_add(major_radius=0.024, minor_radius=0.006, major_segments=24, minor_segments=10, location=(0.04, 0, 0.05), rotation=(math.pi / 2, 0, 0))
t = bpy.context.active_object; t.name = 'mug_handle_ring'; t.parent = mug; finish(t, MUG, 0)
bpy.data.objects.remove(hnd)

gym = empty('pick_gym', (0.96, -0.24, DESK_Z + 0.03))
gym.rotation_euler = (0, 0, math.radians(55))
cyl('db_handle', 0.009, 0.17, (0, 0, 0), METAL, 20, rot=(0, math.pi / 2, 0), parent=gym)
for s in (-1, 1):
    cyl(f'db_plate_{s}', 0.032, 0.04, (s * 0.07, 0, 0), RUBBER, 6, rot=(0, math.pi / 2, 0), bevel=0.004, parent=gym, smooth=False)
    cyl(f'db_cap_{s}', 0.012, 0.01, (s * 0.094, 0, 0), METAL, 20, rot=(0, math.pi / 2, 0), parent=gym)

plant = empty('plant', (1.08, 0.30, DESK_Z))
cyl('pot', 0.07, 0.13, (0, 0, 0.065), TERRA, 32, r2=0.085, bevel=0.004, parent=plant)
cyl('pot_rim', 0.088, 0.02, (0, 0, 0.125), TERRA, 32, bevel=0.003, parent=plant)
cyl('soil', 0.08, 0.004, (0, 0, 0.128), SOIL, 32, bevel=0, parent=plant)
import random
random.seed(7)
def blade(name, h, w, lean, twist, mat_):
    """Snake-plant leaf: flat sword blade, folded along the midrib, twisting and curving outward."""
    bm = bmesh.new(); N = 16
    rows = []
    for r in range(N + 1):
        t = r / N
        half = w * (0.55 + 0.45 * math.sin(math.pi * min(1, t * 1.15))) * (1 - t ** 3) * 0.5 + 0.0008
        z = t * h; x_off = lean * t ** 2 * h; ang = twist * t
        row = []
        for k, u in enumerate((-1.0, 0.0, 1.0)):
            lx = u * half; ly = 0.006 * (1 - abs(u)) * (1 - t)       # midrib fold
            x = lx * math.cos(ang) - ly * math.sin(ang); y = lx * math.sin(ang) + ly * math.cos(ang)
            row.append(bm.verts.new((x + x_off, y, z)))
        rows.append(row)
    for r in range(N):
        for k in range(2):
            bm.faces.new((rows[r][k], rows[r][k + 1], rows[r + 1][k + 1], rows[r + 1][k]))
    o = mesh_obj(name, bm); finish(o, mat_, 0, parent=plant)
    sd = o.modifiers.new('thick', 'SOLIDIFY'); sd.thickness = 0.0018; sd.offset = 0
    return o
LEAFV = mat('leaf_var', '#3e7d4a', 0.5)
for i in range(13):
    a = i / 13 * math.tau + random.uniform(-0.25, 0.25)
    inner = i % 3 == 0
    h = random.uniform(0.30, 0.44) if inner else random.uniform(0.20, 0.34)
    lf = blade(f'leaf_{i}', h, random.uniform(0.040, 0.055), random.uniform(0.05, 0.22) * (0.5 if inner else 1), random.uniform(-0.7, 0.7), LEAF2 if i % 4 == 0 else (LEAF if i % 2 else LEAFV))
    lf.location = (math.cos(a) * 0.025, math.sin(a) * 0.025, 0.126)
    lf.rotation_euler = (0, 0, a)

# ---------------------------------------------------------------- wall: shelf, posters, window, neon
shelf = empty('shelf', (0.62, 0.52, 1.52))
box('shelf_plank', (0.9, 0.18, 0.025), (0, 0, 0), WOOD, 0.004, parent=shelf)
for x in (-0.36, 0.36):
    box(f'shelf_bracket_{x}', (0.02, 0.15, 0.08), (x, 0.01, -0.05), BLACK, 0.003, parent=shelf, taper=(1, -1, 1, 0.2))
x = -0.42
for i in range(9):
    h = random.uniform(0.16, 0.24); w = random.uniform(0.022, 0.04)
    lean = 0.0 if i < 7 else -0.25
    b = box(f'book_{i}', (w, 0.13, h), (x + w / 2, 0, 0.0125 + h / 2), BOOKS[i % len(BOOKS)], 0.002, parent=shelf, rot=(0, lean, 0))
    x += w + 0.003 + (0.03 if i == 6 else 0)
box('speaker', (0.13, 0.12, 0.2), (0.34, 0, 0.1125), BLACK, 0.008, parent=shelf)
cyl('speaker_woofer', 0.04, 0.004, (0.34, -0.061, 0.08), SPEAKER, 32, rot=(math.pi / 2, 0, 0), parent=shelf)
cyl('speaker_tweet', 0.015, 0.004, (0.34, -0.061, 0.16), SPEAKER, 24, rot=(math.pi / 2, 0, 0), parent=shelf)
# little figure: a tiny hermes-ish capsule bot
fig = empty('figure', (0.05, 0, 0.0125), shelf)
cyl('fig_body', 0.022, 0.05, (0, 0, 0.03), mat('fig_white', '#f3ece8', 0.4), 24, parent=fig)
sphere('fig_head', 0.024, (0, 0, 0.075), mat('fig_white', '#f3ece8', 0.4), parent=fig)
box('fig_visor', (0.03, 0.008, 0.01), (0, -0.02, 0.078), mat('visor', '#5de8f6', 0.2, emit='#5de8f6', strength=2), 0.003, parent=fig)

# brass diving helmet (Mark V style) -> FATHOM
COPPER = mat('helm_copper', '#c27a4a', 0.28, 1.0)
HBRASS = mat('helm_brass', '#d0a24c', 0.25, 1.0)
HGLASS = mat('helm_glass', '#0b2430', 0.05, 0.0, emit='#3fb6e8', strength=0.35)
helm = empty('pick_fathom', (0.17, -0.005, 0.0125), shelf)
helm.rotation_euler = (0, 0, math.radians(-18))
cyl('helm_breast', 0.074, 0.036, (0, 0, 0.018), COPPER, 48, r2=0.05, bevel=0.003, parent=helm)
cyl('helm_brim', 0.077, 0.006, (0, 0, 0.003), HBRASS, 48, bevel=0.002, parent=helm)
for i in range(12):
    a = i / 12 * math.tau
    sphere(f'helm_bolt_{i}', 0.0045, (math.cos(a) * 0.07, math.sin(a) * 0.07, 0.008), HBRASS, parent=helm)
cyl('helm_neck', 0.052, 0.012, (0, 0, 0.041), HBRASS, 48, bevel=0.002, parent=helm)
bon = sphere('helm_bonnet', 0.056, (0, 0, 0.098), COPPER, parent=helm); bon.scale = (1, 1, 1.07)
def port(nm, r, loc, rot, grille=False):
    cyl(f'helm_{nm}_rim', r + 0.006, 0.012, loc, HBRASS, 40, rot=rot, bevel=0.002, parent=helm)
    cyl(f'helm_{nm}_glass', r, 0.013, loc, HGLASS, 40, rot=rot, bevel=0, parent=helm)
port('front', 0.025, (0, -0.052, 0.1), (math.pi / 2, 0, 0))
for k in (-1, 0, 1):   # the classic grille over the face port
    box(f'helm_grille_{k}', (0.003, 0.004, 0.05), (k * 0.012, -0.0615, 0.1), HBRASS, 0.001, parent=helm)
box('helm_grille_h', (0.05, 0.004, 0.003), (0, -0.0615, 0.1), HBRASS, 0.001, parent=helm)
port('left', 0.018, (-0.052, -0.004, 0.1), (0, math.pi / 2, 0))
port('right', 0.018, (0.052, -0.004, 0.1), (0, math.pi / 2, 0))
port('top', 0.013, (0, -0.03, 0.148), (math.radians(35), 0, 0))
cyl('helm_valve', 0.008, 0.026, (0.034, 0.035, 0.125), HBRASS, 20, rot=(math.radians(-40), math.radians(35), 0), bevel=0.001, parent=helm)
cyl('helm_gooseneck', 0.007, 0.03, (-0.02, 0.048, 0.13), HBRASS, 20, rot=(math.radians(-50), 0, 0), bevel=0.001, parent=helm)

def poster(pid, name, w, h, loc, rotz=0):
    e = empty(pid, loc)
    e.rotation_euler = (0, rotz, 0)
    box(f'{name}_frame', (w + 0.03, 0.02, h + 0.03), (0, 0.005, 0), FRAME, 0.004, parent=e)
    plane(f'tex_{name}', w, h, (0, -0.0055, 0), mat(f'{name}_paper', '#888888', 0.85), parent=e)
    return e
poster('pick_themes', 'poster_rain', 0.40, 0.56, (-0.52, 0.605, 1.62), -0.02)
poster('pick_atlas', 'poster_atlas', 0.30, 0.41, (1.33, 0.605, 1.66), 0.03)
poster('pick_veyra', 'poster_veyra', 0.30, 0.30, (-0.06, 0.605, 1.80), 0.0)

# neon sign over the desk: "dcmj" as a simple tube squiggle (bezier)
neon = empty('neon', (-1.42, 0.55, 1.34))
pts = [(-0.18, 0, 0.0), (-0.12, 0, 0.08), (-0.04, 0, -0.02), (0.04, 0, 0.08), (0.12, 0, -0.02), (0.19, 0, 0.07)]
tube = curve_tube('neon_tube', pts, 0.006, NEON, parent=neon)
box('neon_backplate', (0.46, 0.01, 0.2), (0, 0.006, 0.03), mat('acrylic', '#1a1018', 0.2), 0.01, parent=neon)

# window on the left wall area of the back wall
win = empty('window', (-1.62, 0.605, 1.55))
plane('tex_window', 0.86, 0.86, (0, -0.001, 0), mat('window_view', '#141a3a', 0.2), parent=win)
for (w, h, x, z) in ((0.92, 0.04, 0, 0.45), (0.92, 0.04, 0, -0.45), (0.04, 0.92, -0.45, 0), (0.04, 0.92, 0.45, 0), (0.86, 0.02, 0, 0), (0.02, 0.86, 0, 0)):
    box(f'win_frame_{x}_{z}_{w}', (w, 0.05, h), (x, -0.02, z), FRAME, 0.004, parent=win)
box('win_sill', (1.0, 0.12, 0.03), (0, -0.06, -0.48), WOOD, 0.004, parent=win)

# headphones hanging off desk edge-ish
hp = empty('headphones', (-0.44, 0.22, DESK_Z + 0.02))
bpy.ops.mesh.primitive_torus_add(major_radius=0.08, minor_radius=0.008, major_segments=32, minor_segments=8, location=(0, 0, 0.07), rotation=(math.pi / 2, 0, 0.3))
band = bpy.context.active_object; band.name = 'hp_band'; finish(band, BLACK, 0, parent=hp)
for s in (-1, 1):
    cyl(f'hp_cup_{s}', 0.04, 0.035, (s * 0.075 * math.cos(0.3), s * 0.075 * math.sin(0.3), 0.025), BLACK, 32, rot=(0, math.pi / 2, 0.3), bevel=0.006, parent=hp)

# ---------------------------------------------------------------- wall clock (real time in the browser)
clock = empty('clock', (0.40, 0.60, 1.93))
cyl('clock_rim', 0.115, 0.03, (0, -0.012, 0), mat('clock_rim', '#f3ece8', 0.4), 64, rot=(math.pi / 2, 0, 0), bevel=0.006, parent=clock)
cyl('clock_face', 0.102, 0.004, (0, -0.028, 0), mat('clock_face', '#1b1220', 0.7), 64, rot=(math.pi / 2, 0, 0), bevel=0, parent=clock)
for i in range(12):
    a = i / 12 * math.tau; big = i % 3 == 0
    t = box(f'clock_tick_{i}', (0.006 if big else 0.003, 0.002, 0.022 if big else 0.012), (math.sin(a) * 0.086, -0.031, math.cos(a) * 0.086), STITCH if i == 0 else mat('tick', '#f3ece8', 0.4), 0, parent=clock)
    t.rotation_euler = (0, a, 0)
for nm, L, W, m_ in (('h', 0.05, 0.006, mat('hand', '#f3ece8', 0.4)), ('m', 0.075, 0.0045, mat('hand', '#f3ece8', 0.4)), ('s', 0.082, 0.0016, STITCH)):
    pivot = empty(f'anim_clock_{nm}', (0, -0.034 - (0.002 if nm == 's' else 0.0), 0), clock)
    box(f'clock_hand_{nm}', (W, 0.0015, L), (0, 0, L / 2 - 0.012), m_, 0, parent=pivot)
sphere('clock_hub', 0.006, (0, -0.037, 0), STITCH, parent=clock)

# LED strip under the shelf: soft magenta wash on the wall
box('shelf_led', (0.86, 0.006, 0.006), (0.62, 0.48, 1.50), mat('led_strip', '#fb55b1', 0.3, emit='#fb55b1', strength=14), 0.002)

# ---------------------------------------------------------------- cleanup
for o in list(scene.objects):
    if o.type == 'CURVE':
        bpy.context.view_layer.objects.active = o
        for x in scene.objects: x.select_set(False)
        o.select_set(True)
        bpy.ops.object.convert(target='MESH')
for o in scene.objects: o.select_set(False)

# ---------------------------------------------------------------- lighting bake
# Everything that never moves is baked (Cycles, GPU) into one lightmap atlas;
# the site renders it unlit, like Bruno Simon's portfolio. Moving / swapped
# parts (screen, posters, meter bars, clock hands, d20, LEDs) stay real-time.
import re, time
import numpy as np
DYN = re.compile(r'^(tex_|anim_|d20$|crt_led$|meter_led$|clock_hand|kb_led_|xb_btn_|xb_guide$|lamp_bulb$|lamp_liner$|helm_|lamp_j\d$|lamp_spring|lamp_base_ring$|lamp_shade_rim$|key_\d|shelf_led$|stitch_|neon_tube$|mug_coffee$)')
ROOM = {'floor', 'wall_back', 'wall_left', 'baseboard', 'rug'}

def ancestors(o):
    p = o.parent
    while p:
        yield p; p = p.parent

def is_dynamic(o):
    return bool(DYN.match(o.name)) or any(a.name.startswith('anim_') for a in ancestors(o))

def group_of(o):
    if o.name in ROOM: return 'room'
    for a in ancestors(o):
        if a.name.startswith('pick_'): return a.name
    return 'static'

def setup_bake_lights():
    w = bpy.data.worlds.new('bake_world'); scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes.get('Background'); bg.inputs['Color'].default_value = (0.03, 0.018, 0.035, 1); bg.inputs['Strength'].default_value = 2.5
    def light(name, kind, loc, energy, color, rot=(0, 0, 0), **kw):
        L = bpy.data.lights.new(name, kind); L.energy = energy; L.color = color
        for k, v in kw.items(): setattr(L, k, v)
        o = bpy.data.objects.new(name, L); o.location = loc; o.rotation_euler = rot; scene.collection.objects.link(o); return o
    bulb = bpy.data.objects['lamp_bulb']; bp = bulb.matrix_world.translation.copy()
    sp = light('bake_lamp', 'SPOT', bp, 42, (1.0, 0.72, 0.45), spot_size=math.radians(110), spot_blend=0.7, shadow_soft_size=0.03)
    d = (Vector((-0.2, -0.12, DESK_Z)) - bp).normalized()
    sp.rotation_mode = 'QUATERNION'; sp.rotation_quaternion = Vector((0, 0, -1)).rotation_difference(d)
    light('bake_lamp_glow', 'POINT', bp + Vector((0, 0, 0.05)), 6, (1.0, 0.75, 0.5), shadow_soft_size=0.05)
    light('bake_moon', 'AREA', (-1.62, 0.50, 1.55), 45, (0.55, 0.6, 1.0), rot=(-math.pi / 2, 0, 0), size=0.85)
    light('bake_fill', 'AREA', (0.2, -2.6, 2.2), 45, (0.75, 0.6, 0.95), rot=(math.radians(62), 0, 0), size=2.5)
    light('bake_rim', 'POINT', (1.5, -0.3, 1.7), 25, (0.98, 0.33, 0.69), shadow_soft_size=0.2)
    light('bake_screen', 'AREA', (0, 0.05, 1.08), 9, (0.4, 1.0, 0.6), rot=(-math.pi / 2, 0, 0), size=0.5)

def prepare_groups():
    groups = {}
    for o in list(scene.objects):
        if o.type != 'MESH' or is_dynamic(o): continue
        groups.setdefault(group_of(o), []).append(o)
    baked = []
    for g, objs in groups.items():
        for x in scene.objects: x.select_set(False)
        for o in objs:
            o.select_set(True)
            if o.data.users > 1: o.data = o.data.copy()
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.convert(target='MESH')          # applies modifiers
        bpy.ops.object.join()
        j = bpy.context.view_layer.objects.active
        mw = j.matrix_world.copy(); j.parent = None; j.matrix_world = mw
        j.name = j.data.name = f'bake_{g}'
        if g.startswith('pick_'):
            e = bpy.data.objects[g]; j.parent = e; j.matrix_parent_inverse = e.matrix_world.inverted()
        baked.append(j)
    return baked

def lightmap_uvs(baked):
    for o in baked:
        lm = o.data.uv_layers.get('lightmap') or o.data.uv_layers.new(name='lightmap')
        o.data.uv_layers.active = lm
    for x in scene.objects: x.select_set(False)
    for o in baked: o.select_set(True)
    bpy.context.view_layer.objects.active = baked[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    # the big room surfaces get less texel density than the desk
    for o in baked:
        if o.name == 'bake_room':
            uv = o.data.uv_layers['lightmap'].data
            for d in uv: d.uv *= 0.3
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')

def bake(baked):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = kind; prefs.refresh_devices()
            if any(d.type == kind for d in prefs.devices): break
        except Exception: pass
    for dv in prefs.devices: dv.use = dv.type != 'CPU'
    scene.render.engine = 'CYCLES'; scene.cycles.device = 'GPU'
    scene.cycles.samples = BAKE_SAMPLES; scene.cycles.use_denoising = False
    scene.render.bake.margin = 6
    img = bpy.data.images.new('lightmap_hdr', BAKE_RES, BAKE_RES, float_buffer=True, alpha=False)
    mats = {m for o in baked for m in o.data.materials if m}
    for m in mats:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = 'BAKE_TARGET'
        m.node_tree.nodes.active = n
    # brighten emitters a little for the bake so the screen/neon/LED actually light the room
    scr = bpy.data.materials.get('screen_placeholder')
    if scr: scr.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 4
    for x in scene.objects: x.select_set(False)
    for o in baked: o.select_set(True)
    bpy.context.view_layer.objects.active = baked[0]
    t0 = time.time()
    bpy.ops.object.bake(type='COMBINED', pass_filter={'EMIT', 'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION'}, margin=6, use_clear=True)
    print('BAKE_SECONDS', round(time.time() - t0, 1))
    return img

def finish_lightmap(img, path):
    W = H = BAKE_RES
    a = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(a); a = a.reshape(H, W, 4)[..., :3]
    # light denoise: two passes of a 3x3 box filter (lightmaps are low-frequency)
    for _ in range(2):
        p_ = np.pad(a, ((1, 1), (1, 1), (0, 0)), mode='edge')
        a = sum(p_[1 + dy:1 + dy + H, 1 + dx:1 + dx + W] for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9.0
    x = a * 1.55
    y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)        # ACES fit
    y = np.clip(y, 0, 1)
    y = np.where(y <= 0.0031308, 12.92 * y, 1.055 * np.power(y, 1 / 2.4) - 0.055)   # sRGB
    out = bpy.data.images.new('lightmap', W, H, alpha=False)
    out.colorspace_settings.name = 'sRGB'
    rgba = np.concatenate([y, np.ones((H, W, 1), np.float32)], axis=2).astype(np.float32).ravel()
    out.pixels.foreach_set(rgba)
    out.filepath_raw = path; out.file_format = 'JPEG'
    scene.render.image_settings.quality = 88
    out.save()
    return out

def assign_baked(baked, out_img):
    m = bpy.data.materials.new('baked'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = out_img
    nt.links.new(tx.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 1.0
    for o in baked:
        me = o.data
        for l in [l for l in me.uv_layers if l.name != 'lightmap']: me.uv_layers.remove(l)
        me.uv_layers['lightmap'].name = 'UVMap'
        me.materials.clear(); me.materials.append(m)
        me.polygons.foreach_set('material_index', [0] * len(me.polygons))

if BAKE:
    setup_bake_lights()
    baked = prepare_groups()
    print('BAKED_OBJECTS', [o.name for o in baked])
    lightmap_uvs(baked)
    img = bake(baked)
    import os as _os2
    lm_path = _os2.path.join(_os2.path.dirname(OUT_GLB), 'lightmap.jpg')
    out = finish_lightmap(img, lm_path)
    assign_baked(baked, out)
    for o in list(scene.objects):
        if o.type == 'LIGHT': bpy.data.objects.remove(o)

if OUT_BLEND:
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

for o in scene.objects: o.select_set(o.type in ('MESH', 'EMPTY'))
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_apply=True,
                          export_yup=True, export_lights=False, export_cameras=False, export_extras=False,
                          export_image_format='JPEG')
print('EXPORTED', OUT_GLB, len([o for o in scene.objects if o.select_get()]), 'objects')
