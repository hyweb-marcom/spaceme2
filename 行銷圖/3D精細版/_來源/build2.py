"""Open-plan office cutaway scene for Blender (tested with bpy 5.3, Cycles).
Run:  blender -b -P build_office.py -- --pct 100 --samples 128
 or:  python3 build_office.py --pct 100 --samples 128   (with the bpy module)
Units: metres. Floor is 19 x 16 m, origin at the front corner, camera looks toward +X +Y.
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
def arg(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default
PCT, SAMPLES = arg("--pct", 100), arg("--samples", 128)
OUT = arg("--out", "/home/claude/out")
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(7)
VENUE = arg("--venue", "office")
W, D, H = 19.0, 16.0, 3.2
EL, AZ = math.radians(30), math.radians(47)   # camera elevation / azimuth
ASSETS = arg("--assets", "/home/claude/assets")
EXPO = arg("--exposure", -0.9)
WARM = (1.0, 0.74, 0.50)   # ~2700K practicals

# ---------------------------------------------------------------- collections
COL = {}
cur = [None]
def use(name):
    if name not in COL:
        c = bpy.data.collections.new(name)
        scene.collection.children.link(c)
        COL[name] = c
    cur[0] = COL[name]

# ---------------------------------------------------------------- materials
def new_mat(name):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    return m, m.node_tree.nodes, m.node_tree.links

def pbr(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0):
    m, n, l = new_mat(name)
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = emit_strength
    return m

def noise_mat(name, c1, c2, rough, scale, stretch=(1, 1, 1), bump=0.0, detail=6.0):
    m, n, l = new_mat(name)
    b = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = detail
    cr = n.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.3
    cr.color_ramp.elements[0].color = (*c1, 1)
    cr.color_ramp.elements[1].position = 0.7
    cr.color_ramp.elements[1].color = (*c2, 1)
    l.new(tc.outputs["Object"], mp.inputs["Vector"])
    l.new(mp.outputs["Vector"], nz.inputs["Vector"])
    l.new(nz.outputs["Fac"], cr.inputs["Fac"])
    l.new(cr.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    if bump:
        bp = n.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        l.new(nz.outputs["Fac"], bp.inputs["Height"])
        l.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

def glass_mat(name, tint=(0.86, 0.93, 0.93)):
    # architectural glass: clear transparency + fresnel reflection, lets light through
    m, n, l = new_mat(name)
    n.remove(n["Principled BSDF"])
    out = n["Material Output"]
    tr = n.new("ShaderNodeBsdfTransparent"); tr.inputs["Color"].default_value = (*tint, 1)
    gl = n.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = 0.03
    mx = n.new("ShaderNodeMixShader")
    mx.inputs["Fac"].default_value = 0.07   # fixed reflectance: stable on thin double-sided panes
    l.new(tr.outputs["BSDF"], mx.inputs[1]); l.new(gl.outputs["BSDF"], mx.inputs[2])
    l.new(mx.outputs["Shader"], out.inputs["Surface"])
    return m

def surf(name, c1, c2, rough, scale=4.0, stretch=(1, 1, 1), fine=200.0, relief=0.0005, rvar=0.08,
         sheen=0.0, coat=0.0, metal=0.0, detail=8.0, emit=None, emit_strength=0.0):
    """Procedural PBR surface: large-scale colour and roughness variation + fine bump relief (metres)."""
    m, n, l = new_mat(name)
    b = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    l.new(tc.outputs["Object"], mp.inputs["Vector"])
    big = n.new("ShaderNodeTexNoise")
    big.inputs["Scale"].default_value = scale; big.inputs["Detail"].default_value = detail
    big.inputs["Roughness"].default_value = 0.6
    l.new(mp.outputs["Vector"], big.inputs["Vector"])
    cr = n.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.28; cr.color_ramp.elements[0].color = (*c1, 1)
    cr.color_ramp.elements[1].position = 0.72; cr.color_ramp.elements[1].color = (*c2, 1)
    l.new(big.outputs["Fac"], cr.inputs["Fac"]); l.new(cr.outputs["Color"], b.inputs["Base Color"])
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.3; mr.inputs["From Max"].default_value = 0.7
    mr.inputs["To Min"].default_value = max(rough - rvar, 0.02); mr.inputs["To Max"].default_value = min(rough + rvar, 1.0)
    l.new(big.outputs["Fac"], mr.inputs["Value"]); l.new(mr.outputs["Result"], b.inputs["Roughness"])
    small = n.new("ShaderNodeTexNoise")
    small.inputs["Scale"].default_value = fine; small.inputs["Detail"].default_value = 2.0
    l.new(mp.outputs["Vector"], small.inputs["Vector"])
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 1.0; bp.inputs["Distance"].default_value = relief
    l.new(small.outputs["Fac"], bp.inputs["Height"]); l.new(bp.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Metallic"].default_value = metal
    b.inputs["Sheen Weight"].default_value = sheen; b.inputs["Sheen Roughness"].default_value = 0.5
    b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.08
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = emit_strength
    return m

def concrete_mat():
    """Polished concrete: mottled colour, uneven polish, 3 m saw-cut control joints."""
    m = surf("Concrete_Polished", (0.50, 0.50, 0.49), (0.67, 0.66, 0.64), 0.20, scale=0.9, fine=45, relief=0.0004, rvar=0.12, coat=0.15)
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    bk = n.new("ShaderNodeTexBrick"); bk.offset = 0.0
    bk.inputs["Color1"].default_value = bk.inputs["Color2"].default_value = (1, 1, 1, 1)
    bk.inputs["Mortar"].default_value = (0.5, 0.5, 0.5, 1)
    bk.inputs["Scale"].default_value = 1.0; bk.inputs["Mortar Size"].default_value = 0.006
    bk.inputs["Brick Width"].default_value = 3.0; bk.inputs["Row Height"].default_value = 3.0
    tc = n.new("ShaderNodeTexCoord"); l.new(tc.outputs["Object"], bk.inputs["Vector"])
    mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1.0
    src = b.inputs["Base Color"].links[0].from_socket
    l.new(src, mx.inputs[6]); l.new(bk.outputs["Color"], mx.inputs[7]); l.new(mx.outputs[2], b.inputs["Base Color"])
    return m

def fabric(name, c, **kw):
    lo = tuple(v * 0.86 for v in c); hi = tuple(min(v * 1.10, 1) for v in c)
    return surf(name, lo, hi, 0.9, scale=90, fine=70, relief=0.0018, rvar=0.05, sheen=0.6, **kw)

OAK = dict(c1=(0.26, 0.16, 0.085), c2=(0.50, 0.34, 0.19), rough=0.34, scale=6.0, fine=45, relief=0.00025, rvar=0.08, coat=0.25, detail=10)
M = dict(
    concrete=concrete_mat(),
    oak=surf("Oak_Veneer", stretch=(0.5, 12, 12), **OAK),
    oak_y=surf("Oak_Veneer_Y", stretch=(12, 0.5, 12), **OAK),
    oak_z=surf("Oak_Veneer_Z", stretch=(12, 12, 0.5), **OAK),
    brass=surf("Brass_Brushed", (0.70, 0.50, 0.22), (0.86, 0.66, 0.32), 0.24, scale=8, stretch=(1, 40, 40), fine=120, relief=0.0001, metal=1.0),
    opal=pbr("Opal_Glass_Lit", (1, 1, 1), 0.3, emit=WARM, emit_strength=7),
    wall=surf("Wall_Painted", (0.80, 0.77, 0.72), (0.86, 0.83, 0.78), 0.78, scale=2.0, fine=140, relief=0.0004),
    dark=surf("Shell_Charcoal", (0.028, 0.028, 0.032), (0.05, 0.05, 0.055), 0.5, scale=3.0, fine=220, relief=0.0003, rvar=0.1),
    frame=surf("Frame_PowderCoat", (0.018, 0.018, 0.02), (0.03, 0.03, 0.033), 0.35, scale=8, fine=500, relief=0.0001, coat=0.1),
    glass=glass_mat("Glass_Clear"),
    white=surf("Laminate_White", (0.85, 0.85, 0.84), (0.90, 0.90, 0.89), 0.28, scale=3, fine=300, relief=0.0001, rvar=0.06, coat=0.3),
    gloss=pbr("Whiteboard", (0.93, 0.94, 0.95), 0.08),
    alu=surf("Aluminium_Brushed", (0.70, 0.71, 0.73), (0.80, 0.81, 0.83), 0.28, scale=8, stretch=(1, 40, 40), fine=120, relief=0.0001, metal=1.0),
    duct=surf("Duct_Galvanized", (0.48, 0.50, 0.52), (0.74, 0.76, 0.78), 0.30, scale=28, fine=90, relief=0.0002, rvar=0.12, metal=1.0, detail=2),
    plastic=surf("Plastic_Black", (0.022, 0.022, 0.026), (0.04, 0.04, 0.045), 0.42, scale=6, fine=400, relief=0.0001, rvar=0.1),
    screen=pbr("Screen", (0.01, 0.012, 0.02), 0.06, emit=(0.30, 0.44, 0.70), emit_strength=0.5),
    chair=surf("Mesh_ChairGrey", (0.12, 0.13, 0.15), (0.20, 0.21, 0.23), 0.85, scale=40, fine=180, relief=0.0008, sheen=0.4),
    tan=surf("Leather_Cognac", (0.33, 0.16, 0.07), (0.50, 0.27, 0.13), 0.42, scale=6, fine=90, relief=0.0006, rvar=0.1, coat=0.1),
    rug=surf("Rug_Grey", (0.17, 0.17, 0.18), (0.30, 0.30, 0.31), 1.0, scale=25, fine=110, relief=0.003, sheen=0.5),
    rug_pink=surf("Rug_Wool_Taupe", (0.46, 0.41, 0.34), (0.62, 0.56, 0.48), 1.0, scale=25, fine=110, relief=0.003, sheen=0.5),
    felt=surf("Felt_Grey", (0.37, 0.39, 0.41), (0.47, 0.49, 0.51), 0.95, scale=60, fine=250, relief=0.0008, sheen=0.6),
    felt_dark=surf("Felt_Booth", (0.08, 0.09, 0.10), (0.13, 0.14, 0.15), 0.9, scale=60, fine=250, relief=0.0008, sheen=0.5),
    pink=surf("Velvet_Navy", (0.035, 0.06, 0.14), (0.08, 0.13, 0.27), 0.7, scale=30, fine=200, relief=0.0006, sheen=1.0),
    mustard=surf("Velvet_Cognac", (0.42, 0.17, 0.06), (0.62, 0.29, 0.11), 0.7, scale=30, fine=200, relief=0.0006, sheen=1.0),
    teal=fabric("Boucle_Greige", (0.66, 0.61, 0.53)),
    grey=fabric("Boucle_Ivory", (0.74, 0.70, 0.63)),
    leaf=surf("Leaf", (0.07, 0.25, 0.07), (0.20, 0.45, 0.14), 0.5, scale=9),
    pot=pbr("Pot_White", (0.85, 0.84, 0.82), 0.5),
    soil=pbr("Soil", (0.08, 0.06, 0.04), 1.0),
    led=pbr("LED_Warm", (1, 1, 1), 0.5, emit=(1.0, 0.82, 0.62), emit_strength=12),
    led_cool=pbr("LED_Neutral", (1, 1, 1), 0.5, emit=(1.0, 0.95, 0.88), emit_strength=8),

    text=pbr("Text_Graphite", (0.08, 0.08, 0.09), 0.5),
)

def backdrop_mat(rgb=(207, 197, 179)):
    """Flat studio backdrop: the camera sees exactly this sRGB colour (so the image edge matches the web page);
    other rays see a neutral diffuse floor."""
    lin = [((c / 255 + 0.055) / 1.055) ** 2.4 / 2 ** EXPO for c in rgb]
    m, n, l = new_mat("Backdrop"); n.remove(n["Principled BSDF"]); out = n["Material Output"]
    lp = n.new("ShaderNodeLightPath"); df = n.new("ShaderNodeBsdfDiffuse"); df.inputs["Color"].default_value = (0.6, 0.57, 0.52, 1)
    em = n.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*lin, 1); mx = n.new("ShaderNodeMixShader")
    l.new(lp.outputs["Is Camera Ray"], mx.inputs["Fac"]); l.new(df.outputs["BSDF"], mx.inputs[1]); l.new(em.outputs["Emission"], mx.inputs[2])
    l.new(mx.outputs["Shader"], out.inputs["Surface"])
    return m
M["ground"] = backdrop_mat()

# ---------------------------------------------------------------- geometry helpers
def _finish(name, bm, loc, mat, parent, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
        try: me.set_sharp_from_angle(angle=math.radians(40))
        except Exception: pass
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    ob.data.materials.append(mat)
    cur[0].objects.link(ob)
    if parent: ob.parent = parent
    return ob

def box(name, c, s, mat, bevel=0.0, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co.x *= s[0]; v.co.y *= s[1]; v.co.z *= s[2]
    ob = _finish(name, bm, c, mat, parent)
    if bevel:
        md = ob.modifiers.new("Bevel", "BEVEL")
        md.width = bevel; md.segments = 3
        for p in ob.data.polygons: p.use_smooth = True
        try: ob.data.set_sharp_from_angle(angle=math.radians(40))
        except Exception: pass
    return ob

def cyl(name, c, r, h, mat, axis="Z", parent=None, segs=24, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h)
    ob = _finish(name, bm, c, mat, parent, smooth=True)
    if axis == "X": ob.rotation_euler = (0, math.pi / 2, 0)
    if axis == "Y": ob.rotation_euler = (math.pi / 2, 0, 0)
    return ob

def ball(name, c, r, mat, scale=(1, 1, 1), parent=None, sub=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    ob = _finish(name, bm, c, mat, parent, smooth=True)
    ob.scale = scale
    return ob

def group(name, loc, rz=0.0):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.3
    e.location = loc; e.rotation_euler = (0, 0, rz)
    cur[0].objects.link(e)
    return e

# ---------------------------------------------------------------- furniture
def chair(parent, x, y, rz=0.0, seat=None, name="Chair"):
    """Task chair; faces local +Y."""
    seat = seat or M["chair"]
    g = group(name, (x, y, 0), rz); g.parent = parent
    cyl("base", (0, 0, 0.04), 0.27, 0.04, M["plastic"], parent=g, segs=5)
    cyl("post", (0, 0, 0.25), 0.03, 0.40, M["alu"], parent=g, segs=10)
    box("seat", (0, 0, 0.47), (0.46, 0.46, 0.07), seat, 0.025, g)
    box("back", (0, -0.23, 0.78), (0.44, 0.06, 0.46), seat, 0.025, g)
    return g

def monitor(parent, x, y, rz=0.0, z=0.74):
    g = group("Monitor", (x, y, z), rz); g.parent = parent
    box("foot", (0, 0, 0.01), (0.22, 0.16, 0.02), M["plastic"], parent=g)
    box("neck", (0, -0.02, 0.12), (0.04, 0.03, 0.22), M["plastic"], parent=g)
    box("panel", (0, 0, 0.33), (0.58, 0.03, 0.34), M["plastic"], 0.005, g)
    box("screen", (0, 0.017, 0.33), (0.55, 0.004, 0.31), M["screen"], parent=g)
    return g

def desk(parent, x, y, top=None, w=1.45, d=0.75):
    top = top or M["white"]
    box("DeskTop", (x, y, 0.725), (w, d, 0.03), top, 0.004, parent)
    for sx in (-1, 1):
        box("DeskLeg", (x + sx * (w / 2 - 0.05), y, 0.355), (0.04, d - 0.1, 0.71), M["frame"], parent=parent)

def desk_cluster(name, loc, n, rz=0.0, top=None, rug=True):
    """n back-to-back desk pairs in a row along local X."""
    g = group(name, loc, rz)
    L = n * 1.5
    if rug:
        rh = 0.014 + (loc[0] * 0.37 + loc[1] * 0.11) % 1 * 0.008   # unique height: overlapping rugs never z-fight
        box("Rug", (0, 0, rh / 2), (L + 1.4, 4.0, rh), M["rug"], parent=g)
    box("Divider", (0, 0, 0.93), (L - 0.1, 0.03, 0.42), M["felt"], 0.01, g)
    for i in range(n):
        x = (i - (n - 1) / 2) * 1.5
        for s in (-1, 1):
            desk(g, x, s * 0.4, top)
            monitor(g, x + random.uniform(-0.1, 0.1), s * 0.2, 0 if s < 0 else math.pi)
            box("Keyboard", (x, s * 0.55, 0.748), (0.4, 0.13, 0.015), M["plastic"], parent=g)
            chair(g, x + random.uniform(-0.15, 0.15), s * 1.1, (0 if s < 0 else math.pi) + random.uniform(-0.5, 0.5))
    return g

def table_set(name, loc, length, width, per_side, rz=0.0, top=None, seat=None, rug=None, ends=False):
    g = group(name, loc, rz)
    if rug:
        box("Rug", (0, 0, 0.013), (length + 1.6, width + 2.6, 0.026), rug, parent=g)
    box("Top", (0, 0, 0.73), (length, width, 0.05), top or M["oak"], 0.012, g)
    for sx in (-1, 1):
        box("Leg", (sx * (length / 2 - 0.35), 0, 0.355), (0.08, width - 0.3, 0.71), M["frame"], parent=g)
    for i in range(per_side):
        x = (i - (per_side - 1) / 2) * (length - 0.5) / max(per_side - 1, 1) if per_side > 1 else 0
        for s in (-1, 1):
            chair(g, x, s * (width / 2 + 0.35), (0 if s < 0 else math.pi) + random.uniform(-0.25, 0.25), seat)
    if ends:
        chair(g, -length / 2 - 0.4, 0, -math.pi / 2, seat)
        chair(g, length / 2 + 0.4, 0, math.pi / 2, seat)
    return g

PLANT_TEX = []
def _plant_textures():
    """PNG cut-outs (alpha) rendered from the scene camera angle; packed into the .blend."""
    for i in range(3):
        img = bpy.data.images.load(os.path.join(ASSETS, f"fig_{i}.png")); img.pack()
        m, n, l = new_mat(f"FiddleLeafFig_Cutout_{i}")
        b = n["Principled BSDF"]; t = n.new("ShaderNodeTexImage"); t.image = img; t.extension = "CLIP"
        l.new(t.outputs["Color"], b.inputs["Base Color"]); l.new(t.outputs["Alpha"], b.inputs["Alpha"])
        b.inputs["Roughness"].default_value = 0.55
        PLANT_TEX.append((img, m))

def plant(loc, h=1.5, name="Plant"):
    """Upright image plane facing the camera azimuth. Height is stretched by 1/cos(elevation)
    so the cut-out keeps its proportions when seen from the 30-degree camera."""
    if not PLANT_TEX: _plant_textures()
    img, mat = random.choice(PLANT_TEX)
    hp = h * 1.2
    wp = img.size[0] / img.size[1] * hp * math.cos(EL)
    right = Vector((math.sin(AZ), -math.cos(AZ), 0)); fwd = Vector((math.cos(AZ), math.sin(AZ), 0))
    base = Vector(loc) - fwd * 0.12; up = Vector((0, 0, hp))
    me = bpy.data.meshes.new(name)
    me.from_pydata([base - right * wp / 2, base + right * wp / 2, base + right * wp / 2 + up, base - right * wp / 2 + up], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
    ob = bpy.data.objects.new(name, me); ob.data.materials.append(mat); cur[0].objects.link(ob)
    return ob

def small_plant(parent, x, y, z):
    cyl("pot_s", (x, y, z + 0.07), 0.07, 0.14, M["pot"], parent=parent, segs=12)
    for i in range(5):
        a = i * 1.26
        ball("leaf_s", (x + 0.06 * math.cos(a), y + 0.06 * math.sin(a), z + 0.24 + 0.03 * i), 0.09, M["leaf"],
             (1, 0.7, 0.6), parent, sub=1)

def sofa(name, loc, length, mats, rz=0.0, arms=True):
    """Modular sofa, faces local +Y; one material per seat module."""
    g = group(name, loc, rz)
    n = len(mats); w = length / n
    for i, m in enumerate(mats):
        x = (i - (n - 1) / 2) * w
        box("seat", (x, 0.05, 0.27), (w - 0.02, 0.85, 0.34), m, 0.06, g)
        box("backrest", (x, -0.36, 0.60), (w - 0.02, 0.24, 0.50), m, 0.07, g)
    if arms:
        for s in (-1, 1):
            box("arm", (s * (length / 2 + 0.08), 0, 0.36), (0.18, 0.95, 0.52), mats[0 if s < 0 else -1], 0.06, g)
    box("plinth", (0, 0, 0.05), (length - 0.1, 0.8, 0.1), M["frame"], parent=g)
    return g

def whiteboard_panel(name, loc, length, rz=0.0, h=2.0, board=True, tv=False):
    """Free-standing partition along local X; board/TV on the local -Y face."""
    g = group(name, loc, rz)
    box("panel", (0, 0, h / 2), (length, 0.10, h), M["oak_z"] if tv else M["wall"], parent=g)
    if board:
        box("board_frame", (0, -0.06, 1.35), (length * 0.78, 0.02, 1.02), M["alu"], parent=g)
        box("board", (0, -0.072, 1.35), (length * 0.78 - 0.05, 0.01, 0.97), M["gloss"], parent=g)
    if tv:
        box("tv", (0, -0.08, 1.4), (1.45, 0.06, 0.84), M["plastic"], 0.01, g)
        box("tv_screen", (0, -0.112, 1.4), (1.40, 0.004, 0.79), M["screen"], parent=g)
    return g

def phone_booth(name, loc, rz=0.0):
    """1.0 x 1.0 x 2.2 m acoustic pod; glass door on local -Y."""
    g = group(name, loc, rz)
    s, h, t = 1.0, 2.2, 0.06
    box("back", (0, s / 2 - t / 2, h / 2), (s, t, h), M["dark"], 0.01, g)
    for sx in (-1, 1):
        box("side", (sx * (s / 2 - t / 2), 0, h / 2), (t, s, h), M["dark"], 0.01, g)
    box("roof", (0, 0, h - t / 2), (s, s, t), M["dark"], 0.01, g)
    box("floor", (0, 0, 0.03), (s, s, 0.06), M["dark"], parent=g)
    box("lining", (0, s / 2 - t - 0.01, 1.2), (s - 2 * t, 0.02, 1.9), M["felt"], parent=g)
    box("door_glass", (0, -s / 2 + 0.02, 1.1), (s - 2 * t, 0.012, 2.0), M["glass"], parent=g)
    box("handle", (0.33, -s / 2 - 0.01, 1.05), (0.02, 0.03, 0.35), M["brass"], parent=g)
    box("shelf", (0, 0.25, 1.0), (s - 2 * t, 0.3, 0.03), M["oak"], parent=g)
    cyl("stool", (0, -0.05, 0.3), 0.17, 0.5, M["felt"], parent=g)
    box("downlight", (0, 0, h - t - 0.005), (0.5, 0.5, 0.01), M["led"], parent=g)
    box("glow_strip", (0, s / 2 - t - 0.025, 1.9), (s - 2 * t - 0.1, 0.01, 0.02), M["led"], parent=g)
    return g

# ================================================================ ARCHITECTURE
use("Architecture")
T = 0.28
_g = box("Ground_Backdrop", (W / 2, D / 2, -0.47), (400, 400, 0.02), M["ground"])
for _o in bpy.data.objects:
    if _o.name.startswith("Ground_Backdrop"): _o.is_shadow_catcher = True; _o.data.materials.clear(); _o.data.materials.append(pbr("Ground_Catcher", (0.8, 0.8, 0.8), 0.9))
box("Base_Slab", (W / 2, D / 2, -0.26), (W + 2 * T + 0.3, D + 2 * T + 0.3, 0.40), M["dark"], 0.02)
box("Floor", (W / 2, D / 2, -0.03), (W, D, 0.06), M["concrete"])

# back-right wall (solid) and back-left wall (window band, x 0.6..11.4, then solid)
box("Wall_BackRight", (W + T / 2, D / 2, H / 2 - 0.03), (T, D + 2 * T, H + 0.06), M["wall"])
box("Wall_BackLeft_Solid", ((11.6 + W) / 2, D + T / 2, H / 2), (W - 11.6, T, H), M["wall"])
box("Wall_BackLeft_Sill", (5.8, D + T / 2, 0.25), (11.6, T, 0.5), M["wall"])
box("Wall_BackLeft_Header", (5.8, D + T / 2, 2.95), (11.6, T, 0.5), M["wall"])
for i in range(6):
    x0 = i * 2.2
    box("Wall_BackLeft_Pier", (x0 + 0.2 - (0.2 if i == 0 else 0) - T / 2 * (i == 0), D + T / 2, 1.6), (0.4 + T * (i == 0), T, 2.2), M["wall"])
    if i < 5:
        xc = x0 + 0.4 + 0.9
        box("Window_Glass", (xc, D + T / 2, 1.6), (1.8, 0.02, 2.2), M["glass"])
        box("Window_Mullion", (xc, D + T / 2, 1.6), (0.05, 0.06, 2.2), M["frame"])
        box("Window_Transom", (xc, D + T / 2, 2.2), (1.8, 0.06, 0.05), M["frame"])

# front-left storefront (cut at 1.5 m): black frame + glass, door at y 5.2..7.0
SH = 1.5
box("Store_Base", (-T / 2, D / 2, 0.06), (T, D + 2 * T, 0.18), M["dark"])
box("Store_TopRail", (-T / 2, D / 2, SH), (0.10, D + 2 * T, 0.08), M["frame"])
ys = [0.0, 1.7, 3.4, 5.2, 6.1, 7.0, 8.8, 10.6, 12.4, 14.2, D]
for i, y in enumerate(ys):
    box("Store_Post", (-T / 2, y, SH / 2), (0.10 if 0 < i < len(ys) - 1 else T, 0.10 if 0 < i < len(ys) - 1 else T, SH), M["frame"] if 0 < i < len(ys) - 1 else M["dark"])
    if i < len(ys) - 1:
        box("Store_Glass", (-T / 2, (y + ys[i + 1]) / 2, SH / 2 + 0.08), (0.02, ys[i + 1] - y, SH - 0.16), M["glass"])
for y in (5.95, 6.25):
    box("Door_Handle", (-T / 2 - 0.05, y, 1.05), (0.03, 0.03, 0.5), M["alu"])

# front-right wall, cut low so the interior reads
box("Wall_FrontRight_Cut", (W / 2, -T / 2, 0.45), (W + 2 * T, T, 0.96), M["dark"])

if VENUE == "office":
    # conference room: glass wall on x=10.5, partitions on y=12.2 and x=16.3, open to the front
    CH = 2.5
    box("Conf_Wall_Back", (13.4, 12.2, CH / 2), (5.92, 0.12, CH), M["wall"])
    box("Conf_Wall_End", (16.3, 10.2, CH / 2), (0.12, 4.0, CH), M["oak_z"])
    box("Conf_Glass", (10.5, 10.2, CH / 2), (0.02, 3.9, CH - 0.1), M["glass"])
    for z in (0.03, CH - 0.03):
        box("Conf_Glass_Rail", (10.5, 10.2, z), (0.07, 4.0, 0.06), M["frame"])
    for y in (8.2, 9.55, 10.85, 12.2):
        box("Conf_Glass_Post", (10.5, y, CH / 2), (0.07, 0.06, CH), M["frame"])
    box("Conf_TV", (16.22, 10.2, 1.45), (0.06, 1.7, 0.95), M["plastic"], 0.01)
    box("Conf_TV_Screen", (16.188, 10.2, 1.45), (0.004, 1.64, 0.89), M["screen"])
    box("Conf_Whiteboard", (13.0, 12.13, 1.4), (2.6, 0.02, 1.1), M["gloss"])

    cu = bpy.data.curves.new("Conf_Sign", "FONT")
    cu.body = "CONFERENCE"; cu.size = 0.16; cu.extrude = 0.004; cu.align_x = "CENTER"
    txt = bpy.data.objects.new("Conf_Sign", cu); cur[0].objects.link(txt)
    txt.data.materials.append(M["text"])
    txt.matrix_world = Matrix(((0, 0, -1, 10.48), (-1, 0, 0, 10.2), (0, 1, 0, 1.35), (0, 0, 0, 1)))

# exposed services along the back walls
cyl("Duct_Main", (W - 0.55, 11.6, 2.78), 0.28, 8.2, M["duct"], "Y")
cyl("Duct_Branch", (14.0, D - 0.5, 2.78), 0.22, 8.6, M["duct"], "X")
for y in (8.2, 10.4, 12.6, 14.8):
    cyl("Duct_Collar", (W - 0.55, y, 2.78), 0.30, 0.06, M["alu"], "Y")
    box("Duct_Diffuser", (W - 0.95, y + 0.5, 2.70), (0.25, 0.5, 0.12), M["duct"])
for dz, dy in ((2.95, 0.12), (3.02, 0.24)):
    cyl("Pipe", (9.5, D - dy, dz), 0.04, 18.6, M["alu"], "X", segs=10)
    cyl("Pipe", (W - dy, 8.0, dz), 0.04, 16.0, M["alu"], "Y", segs=10)

for ob in COL["Architecture"].objects:
    if ob.type == "MESH" and ob.data.materials and ob.data.materials[0] in (M["wall"], M["dark"]) and not ob.modifiers and min(ob.dimensions) > 0.05:
        md = ob.modifiers.new("Bevel", "BEVEL"); md.width = 0.012; md.segments = 2

# ================================================================ FURNITURE
use("Furniture")
if VENUE == "office":
    # reception by the storefront, back-left
    rg = group("Reception", (4.4, 13.6, 0))
    box("counter_front", (0, 0, 0.55), (0.6, 2.4, 1.1), M["oak_y"], 0.03, rg)
    box("counter_return", (0.75, 1.05, 0.55), (1.5, 0.6, 1.1), M["oak"], 0.03, rg)
    box("counter_top", (0.35, 0, 0.74), (0.9, 2.2, 0.03), M["white"], parent=rg)
    monitor(rg, 0.5, -0.3, math.pi / 2)
    chair(rg, 1.2, -0.2, math.pi / 2)
    sofa("Lounge_Chair", (2.0, 14.6, 0), 0.8, [M["grey"]], rz=-math.pi / 2 - 0.4)
    cyl("Side_Table", (2.3, 13.4, 0.25), 0.25, 0.5, M["oak"])

    # work areas
    desk_cluster("Desks_A", (7.6, 14.0, 0), 2)
    desk_cluster("Desks_B", (6.6, 9.6, 0), 3, rz=math.pi / 2)
    desk_cluster("Desks_C", (3.4, 2.9, 0), 3, rz=math.pi / 2)
    bg = table_set("Bench_Oak", (8.6, 6.0, 0), 3.2, 0.9, 3, rz=0.0, seat=M["chair"])
    monitor(bg, -0.9, 0.1); monitor(bg, 0.7, -0.1, math.pi); small_plant(bg, 0.0, 0.0, 0.755)
    table_set("Meeting_Table", (7.2, 2.6, 0), 3.0, 1.1, 4, rz=0.0, top=M["oak"], seat=M["tan"], rug=M["rug"])
    whiteboard_panel("Panel_Meeting", (9.45, 2.6, 0), 2.4, rz=-math.pi / 2)
    whiteboard_panel("Panel_DesksA", (10.0, 14.6, 0), 2.2, rz=-math.pi / 2)
    whiteboard_panel("Panel_DesksC", (3.4, 5.6, 0), 2.6, rz=0.0, h=1.7)

    # back wall workstation + corner desk
    wg = group("Wall_Workstations", (14.2, 15.2, 0))
    for x in (-0.8, 0.8):
        desk(wg, x, 0, M["oak"]); monitor(wg, x, 0.2, math.pi); chair(wg, x, -0.75, random.uniform(-0.4, 0.4))
    cg = group("Corner_Desk", (17.6, 13.4, 0), -math.pi / 2)
    desk(cg, 0, 0, M["oak"]); monitor(cg, 0, 0.2, math.pi); chair(cg, 0, -0.75, 0.3)

    # conference
    table_set("Conference_Table", (13.5, 10.2, 0), 4.2, 1.3, 5, top=M["oak"], seat=M["tan"], ends=False)

    # phone booths, doors facing -X
    for i in range(3):
        phone_booth(f"Phone_Booth_{i+1}", (12.3, 7.45 - i * 1.08, 0), rz=-math.pi / 2)
    sofa("Booth_Armchair", (13.6, 6.3, 0), 0.75, [M["pink"]], rz=math.pi)
    cyl("Booth_SideTable", (13.6, 7.3, 0.22), 0.22, 0.44, M["oak"])

    # lounge
    box("Lounge_Rug", (12.7, 2.7, 0.008), (5.0, 3.6, 0.016), M["rug_pink"])
    box("Coffee_Table", (12.7, 2.7, 0.36), (1.9, 0.9, 0.06), M["oak"], 0.015)
    for sx in (-1, 1):
        box("Coffee_Table_Leg", (12.7 + sx * 0.8, 2.7, 0.165), (0.06, 0.8, 0.33), M["brass"])
    sofa("Sofa_Pink", (10.5, 2.6, 0), 2.0, [M["pink"], M["pink"]], rz=-math.pi / 2)
    sofa("Sofa_Modular", (13.2, 0.95, 0), 3.0, [M["mustard"], M["teal"], M["mustard"]], rz=0.0, arms=False)
    sofa("Sofa_Grey", (11.6, 4.25, 0), 1.6, [M["grey"], M["grey"]], rz=math.pi)
    cyl("Pouf_Mustard", (13.4, 4.2, 0.2), 0.32, 0.4, M["mustard"])
    cyl("Pouf_Navy", (14.1, 3.7, 0.2), 0.30, 0.4, M["pink"])
    whiteboard_panel("Panel_TV", (15.5, 3.2, 0), 2.6, rz=-math.pi / 2, board=False, tv=True)

    # cafe + kitchen on the back-right wall
    for y in (2.0, 4.6):
        table_set("Cafe_Table", (17.0, y, 0), 1.3, 0.8, 2, rz=math.pi / 2, top=M["oak"], seat=M["tan"])
    kg = group("Kitchen", (W, 8.3, 0))
    box("base_cabinets", (-0.32, 0, 0.44), (0.62, 4.6, 0.88), M["dark"], 0.005, kg)
    box("worktop", (-0.33, 0, 0.90), (0.66, 4.64, 0.04), M["oak_y"], parent=kg)
    box("splashback", (-0.015, 0, 1.25), (0.02, 4.6, 0.66), M["oak_y"], parent=kg)
    for z in (1.62, 2.02):
        box("shelf", (-0.17, 0, z), (0.32, 4.6, 0.04), M["oak_y"], parent=kg)
    box("shelf_led", (-0.17, 0, 1.595), (0.04, 4.4, 0.01), M["led"], parent=kg)
    box("fridge", (-0.35, 2.75, 1.05), (0.7, 0.8, 2.1), M["dark"], 0.01, kg)
    box("coffee_machine", (-0.35, -1.5, 1.12), (0.4, 0.5, 0.42), M["plastic"], 0.02, kg)
    box("sink", (-0.33, 0.9, 0.925), (0.42, 0.7, 0.012), M["alu"], parent=kg)
    for i in range(14):
        y = -2.1 + i * 0.32
        z = (1.64, 2.04)[i % 2]
        if i % 3 == 0: small_plant(kg, -0.17, y, z)
        else: cyl("jar", (-0.17, y, z + 0.09), 0.055, 0.18, (M["white"], M["tan"], M["pot"])[i % 3], parent=kg, segs=12)
else:
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "venues.py"), encoding="utf-8").read())

# ================================================================ PLANTS
use("Plants")
if VENUE == "office":
    for p, h in (((5.6, 15.3, 0), 1.7), ((10.6, 15.4, 0), 1.9), ((18.2, 15.2, 0), 1.6), ((0.9, 0.9, 0), 1.5),
                 ((9.6, 8.6, 0), 1.6), ((5.4, 6.4, 0), 1.3), ((16.9, 7.5, 0), 1.7), ((1.0, 9.6, 0), 1.6),
                 ((3.2, 12.2, 0), 1.4), ((15.4, 5.2, 0), 1.3), ((10.0, 0.8, 0), 1.4)):
        plant(p, h)
else:
    for p, h in PLANTS: plant(p, h)

# ================================================================ LIGHTING
use("Lighting")
world = bpy.data.worlds.new("Studio_Sky"); scene.world = world
try: world.use_nodes = True
except Exception: pass
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.78, 0.87, 1.0, 1)   # cool dusk sky fill, contrasts the warm lights
bg.inputs["Strength"].default_value = 0.42

def light(name, kind, loc, energy, color=(1, 0.9, 0.78), **kw):
    ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = color
    for k, v in kw.items(): setattr(ld, k, v)
    ob = bpy.data.objects.new(name, ld); ob.location = loc
    cur[0].objects.link(ob)
    return ob

# key: soft late-morning sun from the front-left, matching the reference shadow direction
sun = light("Sun_GoldenHour", "SUN", (0, 0, 12), 3.4, (1.0, 0.80, 0.56), angle=math.radians(5))
_se, _sa = math.radians(31), math.radians(-14)   # low sun travelling +X: long shadows, lit -X faces, shaded -Y faces
sun.rotation_euler = Vector((math.cos(_se) * math.cos(_sa), math.cos(_se) * math.sin(_sa), -math.sin(_se))).to_track_quat("-Z", "Y").to_euler()

# practicals: black track with warm 3000K spots (back half), plain spots elsewhere
tracks = [((7.6, 14.0), 5.0, "X"), ((6.6, 9.6), 5.0, "Y"), ((13.5, 10.2), 5.0, "X"), ((14.2, 14.6), 5.0, "X")]
if VENUE != "office": tracks = TRACKS
for (x, y), L, ax in tracks:
    box("Track", (x, y, 2.95), (L, 0.05, 0.05) if ax == "X" else (0.05, L, 0.05), M["frame"])
    for k in (-0.38, 0, 0.38):
        px, py = (x + k * L, y) if ax == "X" else (x, y + k * L)
        cyl("Track_Head", (px, py, 2.85), 0.05, 0.16, M["plastic"], segs=12)
        cyl("Track_Head_Lens", (px, py, 2.765), 0.04, 0.01, M["led"], segs=12)
        light("Spot_Track", "SPOT", (px, py, 2.75), 300, WARM, spot_size=math.radians(75), spot_blend=0.6, shadow_soft_size=0.05)
for x, y in (((3.4, 2.9), (7.2, 2.6), (8.6, 6.0), (12.7, 2.7), (17.0, 3.3), (4.6, 13.4)) if VENUE == "office" else AMBIENT):
    light("Spot_Ambient", "SPOT", (x, y, 3.0), 380, WARM, spot_size=math.radians(85), spot_blend=0.7, shadow_soft_size=0.15)
if VENUE == "office":
    # reception pendant, conference linear pendant, window-side fill
    ball("Pendant_Reception", (4.6, 13.6, 2.05), 0.16, M["opal"])
    cyl("Pendant_Cord", (4.6, 13.6, 2.7), 0.006, 1.0, M["plastic"], segs=6)
    light("Pendant_Reception_Light", "POINT", (4.6, 13.6, 2.05), 250, shadow_soft_size=0.16)
    box("Pendant_Conference", (13.5, 10.2, 2.1), (3.0, 0.06, 0.05), M["frame"])
    box("Pendant_Conference_LED", (13.5, 10.2, 2.07), (2.9, 0.04, 0.01), M["led_cool"])
    light("Pendant_Conference_Light", "AREA", (13.5, 10.2, 2.05), 170, WARM, shape="RECTANGLE", size=2.9, size_y=0.1)
fill = light("Window_Fill", "AREA", (5.8, D - 0.3, 1.7), 160, (0.92, 0.96, 1.0), shape="RECTANGLE", size=11, size_y=2.0)
fill.rotation_euler = (math.radians(90), 0, 0)   # cool daylight pushed in through the window band

def linear_pendant(name, x, y, L, ax, z=2.0, watts=130):
    sz = (L, 0.05, 0.05) if ax == "X" else (0.05, L, 0.05)
    box(name, (x, y, z), sz, M["frame"]); box(name + "_LED", (x, y, z - 0.03), tuple(v * 0.9 if v > 1 else 0.035 if i < 2 else 0.01 for i, v in enumerate(sz)), M["led"])
    for k in (-0.4, 0.4):
        cyl(name + "_Cord", ((x + k * L, y) if ax == "X" else (x, y + k * L)) + (z + 0.6,), 0.004, 1.2, M["plastic"], segs=6)
    a = light(name + "_Light", "AREA", (x, y, z - 0.05), watts, WARM, shape="RECTANGLE", size=L * 0.9, size_y=0.08)
    if ax == "Y": a.rotation_euler = (0, 0, math.pi / 2)

def globe(name, x, y, z, r=0.12, watts=90):
    ball(name, (x, y, z), r, M["opal"]); cyl(name + "_Cap", (x, y, z + r + 0.02), 0.035, 0.06, M["brass"], segs=16)
    cyl(name + "_Cord", (x, y, z + r + 0.05 + (3.2 - z - r - 0.05) / 2), 0.004, 3.2 - z - r - 0.05, M["plastic"], segs=6)
    light(name + "_Light", "POINT", (x, y, z), watts, WARM, shadow_soft_size=r)

if VENUE == "office":
    linear_pendant("Pendant_DesksC", 3.4, 2.9, 4.0, "Y")
    linear_pendant("Pendant_Bench", 8.6, 6.0, 2.8, "X")
    linear_pendant("Pendant_Meeting", 7.2, 2.6, 2.6, "X")
    for i, (x, y, z) in enumerate(((12.3, 2.75, 1.95), (12.95, 2.45, 2.2), (13.15, 3.0, 1.75))):
        globe(f"Globe_Lounge_{i+1}", x, y, z)
    for i, y in enumerate((2.0, 4.6)):
        globe(f"Globe_Cafe_{i+1}", 17.0, y, 1.75, 0.13, 110)
    # floor lamp in the lounge, cove strip in the conference room, toe-kick strip under the kitchen, reception under-glow
    cyl("FloorLamp_Pole", (15.0, 1.0, 0.8), 0.012, 1.6, M["brass"], segs=10); cyl("FloorLamp_Base", (15.0, 1.0, 0.015), 0.16, 0.03, M["brass"])
    cyl("FloorLamp_Shade", (15.0, 1.0, 1.68), 0.2, 0.26, M["opal"], r2=0.14); light("FloorLamp_Light", "POINT", (15.0, 1.0, 1.6), 140, WARM, shadow_soft_size=0.15)
    box("Cove_Conference", (13.4, 12.12, 2.44), (5.6, 0.02, 0.03), M["led"])
    light("Cove_Conference_Light", "AREA", (13.4, 12.0, 2.4), 120, WARM, shape="RECTANGLE", size=5.6, size_y=0.1)
    box("Toekick_Kitchen", (W - 0.6, 8.3, 0.03), (0.02, 4.5, 0.02), M["led"])
    box("Underglow_Reception", (4.08, 13.6, 0.04), (0.02, 2.3, 0.02), M["led"])
    light("Underglow_Reception_Light", "AREA", (4.0, 13.6, 0.1), 60, WARM, shape="RECTANGLE", size=0.1, size_y=2.3).rotation_euler = (0, math.radians(-90), 0)

# ---- daylight relight for the marketing set (bright, neutral, soft shadow)
if "--day" in argv:
    _sd = Vector((arg("--sx", 0.3), arg("--sy", -1.0), arg("--sz", -1.5))).normalized()
    for _o in bpy.data.objects:
        if _o.type != "LIGHT": continue
        if _o.data.type == "SUN":
            _o.data.energy = arg("--sun", 3.0); _o.data.color = (1.0, 0.97, 0.92); _o.data.angle = math.radians(arg("--soft", 12.0))
            _o.rotation_euler = _sd.to_track_quat("-Z", "Y").to_euler()
        else:
            _o.data.energy *= arg("--prac", 0.4)
    bg.inputs["Color"].default_value = (0.90, 0.95, 1.0, 1); bg.inputs["Strength"].default_value = arg("--sky", 1.0)
# ================================================================ CAMERA + RENDER
cam_d = bpy.data.cameras.new("Cam_Iso"); cam_d.type = "ORTHO"; cam_d.ortho_scale = arg("--scale", 27.2)
cam_d.clip_end = 300
cam = bpy.data.objects.new("Cam_Iso", cam_d); scene.collection.objects.link(cam); scene.camera = cam
target = Vector((arg("--tx", W / 2 - 0.2), arg("--ty", D / 2), arg("--tz", 0.6)))
el, az = EL, AZ
dirv = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), -math.sin(el)))
cam.location = target - dirv * 60
cam.rotation_euler = dirv.to_track_quat("-Z", "Y").to_euler()

r = scene.render
r.engine = "CYCLES"
r.resolution_x, r.resolution_y, r.resolution_percentage = arg("--rx", 1470), arg("--ry", 1000), PCT
r.film_transparent = True
r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"
c = scene.cycles
c.samples = SAMPLES; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
c.use_denoising = True
try: c.denoiser = "OPENIMAGEDENOISE"
except Exception: pass
c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transparent_max_bounces = 16
c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 8
vs = scene.view_settings
vs.view_transform = arg("--view", "Standard")
try: vs.look = "AgX - Medium High Contrast"
except Exception:
    try: vs.look = "Medium High Contrast"
    except Exception: pass
vs.exposure = EXPO
if "--flat" in argv:
    try: vs.look = "None"
    except Exception as e: print("look", e)

if "--border" in argv:   # re-render one region only: x0 x1 y0 y1 as fractions, y from the bottom
    i = argv.index("--border"); r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, argv[i + 1:i + 5])
else:
    pass
if "--norender" not in argv:
    r.filepath = os.path.join(OUT, arg("--name", "office_render") + ".png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", r.filepath)
