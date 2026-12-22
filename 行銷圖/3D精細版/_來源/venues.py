# ---- venue layouts for the marketing set: same shell and camera as the office, different furniture.
# exec'd inside build2.py (uses its helpers); fills ANCH with world-space anchor points for the overlays.
import json
ANCH = {"seats": [], "pts": {}}
def _w(g, x, y, z=0.6):
    c, s = math.cos(g.rotation_euler[2]), math.sin(g.rotation_euler[2])
    return [round(g.location[0] + c * x - s * y, 3), round(g.location[1] + s * x + c * y, 3), z]

BOOKC = [pbr("Book_%d" % i, c, 0.7) for i, c in enumerate(((0.55, 0.50, 0.42), (0.16, 0.24, 0.30), (0.50, 0.20, 0.13), (0.70, 0.66, 0.58), (0.22, 0.30, 0.24), (0.62, 0.45, 0.22), (0.30, 0.30, 0.33)))]
def multibox(name, cubes, mat, parent=None, loc=(0, 0, 0)):
    bm = bmesh.new()
    for (cx, cy, cz), (sx, sy, sz) in cubes:
        r = bmesh.ops.create_cube(bm, size=1)
        for v in r["verts"]:
            v.co.x = v.co.x * sx + cx; v.co.y = v.co.y * sy + cy; v.co.z = v.co.z * sz + cz
    return _finish(name, bm, loc, mat, parent)

def bookshelf(name, loc, length, rz=0.0, h=2.05, d=0.62, levels=5):
    """Double-sided stack along local X."""
    g = group(name, loc, rz)
    box("plinth", (0, 0, 0.04), (length, d - 0.06, 0.08), M["frame"], parent=g)
    box("spine", (0, 0, h / 2 + 0.04), (length, 0.02, h - 0.08), M["white"], parent=g)
    box("top", (0, 0, h), (length + 0.04, d + 0.02, 0.04), M["oak"], 0.005, g)
    nb = max(2, round(length / 0.95))
    for i in range(nb + 1):
        box("upright", (-length / 2 + i * length / nb, 0, h / 2 + 0.03), (0.03, d, h - 0.06), M["oak"], parent=g)
    lh = (h - 0.12) / levels
    cubes = [[] for _ in BOOKC]
    for k in range(levels):
        z0 = 0.08 + k * lh
        box("shelf", (0, 0, z0), (length, d, 0.025), M["oak"], parent=g)
        for s in (-1, 1):
            x = -length / 2 + 0.03
            while x < length / 2 - 0.08:
                if random.random() < 0.07: x += random.uniform(0.08, 0.3); continue     # gaps
                w = random.uniform(0.025, 0.06); bh = random.uniform(lh * 0.55, lh * 0.86); bd = random.uniform(0.17, 0.24)
                if abs(((x + w / 2 + length / 2) % (length / nb))) < 0.05 or abs(((x + w / 2 + length / 2) % (length / nb)) - length / nb) < 0.05:
                    x += 0.06; continue                                                  # keep clear of uprights
                cubes[random.randrange(len(BOOKC))].append(((x + w / 2, s * (d / 2 - bd / 2 - 0.02), z0 + 0.0125 + bh / 2), (w * 0.92, bd, bh)))
                x += w
    for m, cs in zip(BOOKC, cubes):
        if cs: multibox("books", cs, m, g)
    return g

def carrels(name, loc, n, rz=0.0, rug=None):
    """n back-to-back study carrels along local X, screens between seats, no monitors."""
    g = group(name, loc, rz); L = n * 1.5
    if rug: box("Rug", (0, 0, 0.012), (L + 1.4, 4.0, 0.024), rug, parent=g)
    box("Divider", (0, 0, 0.98), (L, 0.04, 0.52), M["felt"], 0.01, g)
    for i in range(n + 1):
        box("Screen", ((i - n / 2) * 1.5, 0, 0.98), (0.04, 1.5, 0.52), M["felt"], 0.01, g)
    for i in range(n):
        x = (i - (n - 1) / 2) * 1.5
        for s in (-1, 1):
            desk(g, x, s * 0.4, M["oak"])
            box("TaskLight", (x + 0.45, s * 0.12, 0.90), (0.34, 0.03, 0.02), M["led_cool"], parent=g)
            chair(g, x + random.uniform(-0.1, 0.1), s * 1.1, (0 if s < 0 else math.pi) + random.uniform(-0.35, 0.35))
            ANCH["seats"].append(_w(g, x, s * 1.1))
    return g

def glass_wall(name, p0, p1, h=2.4, door=None):
    """Framed glass partition from p0 to p1 (axis-aligned). door=(a,b) leaves a gap, as fractions of the run."""
    (x0, y0), (x1, y1) = p0, p1
    L = math.hypot(x1 - x0, y1 - y0); ax = "X" if abs(x1 - x0) > abs(y1 - y0) else "Y"
    runs = [(0, 1)] if not door else [(0, door[0]), (door[1], 1)]
    for a, b in runs:
        if b - a < 0.02: continue
        cx, cy = x0 + (x1 - x0) * (a + b) / 2, y0 + (y1 - y0) * (a + b) / 2; l = L * (b - a)
        sz = (l, 0.02, h - 0.1) if ax == "X" else (0.02, l, h - 0.1)
        box(name + "_Glass", (cx, cy, h / 2), sz, M["glass"])
        for z in (0.03, h - 0.03):
            box(name + "_Rail", (cx, cy, z), (l, 0.07, 0.06) if ax == "X" else (0.07, l, 0.06), M["frame"])
        k = max(1, round(l / 1.35))
        for i in range(k + 1):
            f = a + (b - a) * i / k
            box(name + "_Post", (x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, h / 2), (0.07, 0.06, h) if ax == "Y" else (0.06, 0.07, h), M["frame"])

def kiosk(name, loc, rz=0.0):
    g = group(name, loc, rz)
    box("body", (0, 0, 0.62), (0.46, 0.30, 1.24), M["white"], 0.02, g)
    box("head", (0, -0.03, 1.36), (0.52, 0.10, 0.36), M["plastic"], 0.01, g)
    box("screen", (0, -0.082, 1.36), (0.47, 0.004, 0.31), M["screen"], parent=g)
    return g

def counter(name, loc, rz=0.0):
    rg = group(name, loc, rz)
    box("counter_front", (0, 0, 0.55), (0.6, 2.8, 1.1), M["oak_y"], 0.03, rg)
    box("counter_return", (0.75, 1.25, 0.55), (1.5, 0.6, 1.1), M["oak"], 0.03, rg)
    box("counter_top", (0.35, 0, 0.74), (0.9, 2.6, 0.03), M["white"], parent=rg)
    monitor(rg, 0.5, -0.4, math.pi / 2); chair(rg, 1.2, -0.3, math.pi / 2); chair(rg, 1.2, 0.5, math.pi / 2)
    box("underglow", (-0.32, 0, 0.04), (0.02, 2.7, 0.02), M["led"], parent=rg)
    return rg

def tset(name, loc, length, width, per_side, rz=0.0, **kw):
    g = table_set(name, loc, length, width, per_side, rz=rz, **kw)
    out = []
    for i in range(per_side):
        x = (i - (per_side - 1) / 2) * (length - 0.5) / max(per_side - 1, 1) if per_side > 1 else 0
        for s in (-1, 1): out.append(_w(g, x, s * (width / 2 + 0.35)))
    return g, out

TRACKS, AMBIENT, PLANTS = [], [], []
if VENUE == "library":
    # study carrels by the windows
    carrels("Carrels_A", (4.7, 13.5, 0), 5, rug=M["rug_pink"])
    carrels("Carrels_B", (4.7, 9.9, 0), 5, rug=M["rug_pink"])
    # long reading tables
    box("Reading_Rug", (6.0, 4.3, 0.011), (8.6, 6.4, 0.022), M["rug"])
    for nm, y in (("Reading_Table_1", 5.7), ("Reading_Table_2", 2.9)):
        g, pts = tset(nm, (6.0, y, 0), 6.4, 1.2, 5, top=M["oak"], seat=M["tan"])
        ANCH["seats"] += pts
        for k in (-1.6, 1.6): box("Lamp", (k, 0, 0.80), (1.2, 0.05, 0.03), M["led_cool"], parent=g); 
        for k in (-2.2, -1.0, 1.0, 2.2): box("LampPost", (k, 0, 0.775), (0.03, 0.03, 0.05), M["brass"], parent=g)
    # stacks, back-right
    for i, y in enumerate((15.0, 13.35, 11.7, 10.05)):
        bookshelf(f"Stack_{i+1}", (14.9, y, 0), 6.6)
    bookshelf("Stack_Low", (10.4, 13.6, 0), 3.2, rz=math.pi / 2, h=1.25, levels=3)
    ANCH["pts"]["stacks"] = [14.9, 12.5, 2.0]
    counter("Service_Desk", (10.6, 8.2, 0))
    # soft seating beside the stacks
    box("Lounge_Rug", (16.6, 8.3, 0.008), (3.6, 2.6, 0.016), M["rug_pink"])
    sofa("Sofa_A", (16.6, 9.0, 0), 2.2, [M["grey"], M["grey"]], rz=math.pi)
    sofa("Sofa_B", (15.0, 8.0, 0), 1.6, [M["teal"]], rz=-math.pi / 2)
    cyl("Lounge_Table", (16.6, 7.9, 0.2), 0.4, 0.4, M["oak"])
    # two glass discussion rooms on the right
    RH = 2.4
    box("Disc_Wall_Top", (15.95, 7.0, RH / 2), (5.5, 0.12, RH), M["wall"])
    box("Disc_Wall_Mid", (15.95, 4.0, RH / 2), (5.5, 0.10, RH), M["oak_y"])
    glass_wall("Disc_A", (13.2, 4.0), (13.2, 7.0), RH, door=(0.08, 0.38))
    glass_wall("Disc_B", (13.2, 1.0), (13.2, 4.0), RH, door=(0.62, 0.92))
    glass_wall("Disc_Front", (13.2, 1.0), (18.9, 1.0), RH)
    for nm, y in (("A", 5.5), ("B", 2.5)):
        g, pts = tset("Disc_Table_" + nm, (16.2, y, 0), 2.8, 1.1, 3, top=M["oak"], seat=M["tan"])
        ANCH["pts"]["disc" + nm] = [16.2, y, 0.9]
        box("Disc_TV_" + nm, (18.93, y, 1.45), (0.06, 1.5, 0.86), M["plastic"], 0.01); box("Disc_TVs_" + nm, (18.898, y, 1.45), (0.004, 1.44, 0.80), M["screen"])
    kiosk("Kiosk_1", (1.5, 4.5, 0), rz=math.pi / 2); kiosk("Kiosk_2", (1.5, 7.7, 0), rz=math.pi / 2)
    TRACKS = [((4.7, 13.5), 7.0, "X"), ((4.7, 9.9), 7.0, "X"), ((14.9, 14.2), 6.0, "X"), ((14.9, 10.9), 6.0, "X")]
    AMBIENT = [(4.0, 5.7), (8.0, 5.7), (4.0, 2.9), (8.0, 2.9), (16.2, 5.5), (16.2, 2.5), (10.8, 8.2), (16.4, 8.4)]
    PLANTS = (((0.9, 15.2, 0), 1.7), ((9.4, 15.3, 0), 1.9), ((18.3, 15.3, 0), 1.6), ((0.9, 0.9, 0), 1.5), ((11.6, 3.2, 0), 1.6),
              ((1.0, 11.7, 0), 1.6), ((12.4, 1.0, 0), 1.4), ((18.3, 7.7, 0), 1.5), ((10.3, 10.9, 0), 1.3))

if VENUE == "civic":
    RH = 2.4
    # multi-purpose hall, back-right: 5 rows x 8
    box("Hall_Floor", (14.7, 12.75, 0.008), (8.2, 6.1, 0.016), M["rug"])
    glass_wall("Hall_Front", (10.5, 9.7), (18.9, 9.7), RH, door=(0.06, 0.24))
    glass_wall("Hall_Side", (10.5, 9.7), (10.5, 15.9), RH)
    box("Hall_Stage", (14.7, 15.25, 0.11), (6.4, 1.3, 0.22), M["oak"], 0.01)
    box("Hall_Screen", (14.7, 15.95, 1.85), (4.4, 0.03, 1.9), M["gloss"]); box("Hall_Screen_Frame", (14.7, 15.97, 1.85), (4.5, 0.02, 2.0), M["frame"])
    box("Lectern", (12.4, 15.1, 0.75), (0.6, 0.45, 1.05), M["oak_y"], 0.02)
    hg = group("Hall_Chairs", (0, 0, 0))
    for r_ in range(5):
        for c_ in range(8):
            chair(hg, 11.55 + c_ * 0.9, 10.5 + r_ * 0.8, random.uniform(-0.08, 0.08), M["tan"] if r_ % 2 == 0 else M["chair"])
    ANCH["pts"]["hall"] = [14.7, 12.3, 1.0]
    # meeting rooms A and B, window side
    glass_wall("MeetA_Front", (1.0, 7.0), (6.2, 7.0), RH); glass_wall("MeetA_Back", (1.0, 11.0), (6.2, 11.0), RH)
    glass_wall("MeetA_Side", (6.2, 7.0), (6.2, 11.0), RH, door=(0.1, 0.36))
    g, _ = tset("MeetA_Table", (3.5, 9.0, 0), 2.8, 1.1, 3, top=M["oak"], seat=M["tan"], rug=M["rug_pink"]); ANCH["pts"]["meetA"] = [3.5, 9.0, 0.9]
    glass_wall("MeetB_Front", (4.2, 11.9), (9.4, 11.9), RH, door=(0.66, 0.9)); glass_wall("MeetB_Side", (9.4, 11.9), (9.4, 15.9), RH)
    glass_wall("MeetB_Left", (4.2, 11.9), (4.2, 15.9), RH)
    g, _ = tset("MeetB_Table", (6.8, 13.9, 0), 2.8, 1.1, 3, top=M["oak"], seat=M["tan"], rug=M["rug_pink"]); ANCH["pts"]["meetB"] = [6.8, 13.9, 0.9]
    # training classroom, right: 3 rows x 2 double desks = 12 seats, facing the board on the back-right wall
    box("Class_Wall_Top", (15.55, 7.5, RH / 2), (6.9, 0.12, RH), M["wall"])
    glass_wall("Class_Side", (12.1, 1.1), (12.1, 7.5), RH, door=(0.7, 0.9)); glass_wall("Class_Front", (12.1, 1.1), (18.9, 1.1), RH)
    box("Class_Board", (18.94, 4.3, 1.45), (0.03, 3.4, 1.15), M["gloss"]); box("Class_Board_Frame", (18.96, 4.3, 1.45), (0.02, 3.5, 1.25), M["alu"])
    cg = group("Class", (0, 0, 0))
    for x in (13.5, 15.1, 16.7):
        for y in (2.7, 5.7):
            box("ClassDesk", (x, y, 0.725), (0.6, 1.5, 0.03), M["oak"], 0.004, cg)
            for sy in (-1, 1): box("ClassDeskLeg", (x, y + sy * 0.68, 0.355), (0.5, 0.04, 0.71), M["frame"], parent=cg)
            for sy in (-0.38, 0.38): chair(cg, x - 0.62, y + sy, -math.pi / 2 + random.uniform(-0.2, 0.2))
    ANCH["pts"]["class"] = [15.1, 4.2, 0.9]
    # lobby: counter, sofas, small tables
    counter("Info_Desk", (4.6, 3.4, 0))
    box("Lobby_Rug", (9.3, 5.4, 0.008), (4.6, 3.6, 0.016), M["rug_pink"])
    sofa("Lobby_Sofa_1", (9.3, 6.6, 0), 2.6, [M["grey"], M["grey"], M["grey"]], rz=math.pi)
    sofa("Lobby_Sofa_2", (9.3, 4.2, 0), 2.6, [M["teal"], M["teal"], M["teal"]], rz=0.0)
    box("Lobby_Table", (9.3, 5.4, 0.36), (1.7, 0.8, 0.06), M["oak"], 0.015)
    for sx in (-1, 1): box("Lobby_Table_Leg", (9.3 + sx * 0.7, 5.4, 0.165), (0.06, 0.7, 0.33), M["brass"])
    for i, x in enumerate((7.6, 9.9)):
        g, _ = tset(f"Cafe_Table_{i+1}", (x, 1.5, 0), 1.3, 0.8, 1, top=M["oak"], seat=M["tan"])
    ANCH["pts"]["cafe"] = [7.6, 1.5, 0.9]
    kiosk("Kiosk_1", (1.5, 4.4, 0), rz=math.pi / 2); kiosk("Kiosk_2", (1.5, 5.2, 0), rz=math.pi / 2)
    TRACKS = [((14.7, 12.0), 7.0, "X"), ((14.7, 14.0), 7.0, "X"), ((3.5, 9.0), 3.6, "X"), ((6.8, 13.9), 3.6, "X"), ((15.4, 4.3), 5.0, "X")]
    AMBIENT = [(9.3, 5.4), (4.8, 3.4), (7.6, 1.6), (9.9, 1.6), (15.1, 2.7), (15.1, 5.7)]
    PLANTS = (((0.9, 15.2, 0), 1.7), ((10.0, 9.0, 0), 1.7), ((18.3, 8.4, 0), 1.6), ((0.9, 0.9, 0), 1.5), ((11.5, 6.9, 0), 1.6),
              ((11.4, 1.0, 0), 1.4), ((0.9, 6.4, 0), 1.5), ((7.0, 7.6, 0), 1.4), ((3.4, 12.6, 0), 1.5))
json.dump(ANCH, open(os.path.join(OUT, "anch_%s.json" % VENUE), "w"))
