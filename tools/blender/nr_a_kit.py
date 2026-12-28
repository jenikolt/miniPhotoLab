# nr_a_kit.py — общие узлы набора ny-room: дерево вдоль волокна, доски, скобы, заклёпки, гнутый металл, поза для проверки.
import os
NR_WOOD = ('maple', 'plywood', 'oak', 'walnut', 'walnutDark', 'mahogany', 'floorWorn')
NR_UV = NR_WOOD + ('glowDial',)  # развёртка нужна только дереву и шкале
NR_ON, NR_RND, NR_LOFT = [False], random.Random(5), [False]

def nr_bar(p, mat, x0, x1, y0, y1, z0, z1, r=0):
    """Брусок по границам; r = 0 — без фаски, 12 треугольников."""
    return p.box(mat, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2, r=r)

def nr_sweep(p, mat, P, W, T, side, r=.004, seg=1, n=6):
    """Гнутый брусок: путь P, ширина W вдоль вектора side, толщина T поперёк; W и T — число или список."""
    Q = spline(P, n)
    t = unit(np.gradient(Q, axis=0))
    side = unit(np.array(side, float))
    k = np.linspace(0, 1, len(Q))
    f = lambda a: np.interp(k, np.linspace(0, 1, len(a)), a) if np.ndim(a) else np.full(len(Q), float(a))
    R = []
    for q, d, w, h in zip(Q, t, f(W), f(T)):
        m = unit(np.cross(d, side))
        R.append([q + a * side + b * m for a, b in rrect(w, h, min(r, w * .4, h * .4), seg)])
    return p.loft(mat, R)

def nr_shell(p, out, inn, prof, t=.003, x=0, y=0, z=0, seg=28, M=None):
    """Жестяной абажур: профиль (r, y) снизу вверх, снаружи краска out, внутри inn, кромка закатана."""
    M = (M or Matrix()) @ move(x, y, z)
    a = -np.arange(seg) * 2 * PI / seg
    ring = lambda r, h: [(r * math.cos(q), h, r * math.sin(q)) for q in a]
    p.loft(out, [ring(r, h) for r, h in prof], False, False, M=M)
    p.loft(inn, [ring(max(r - t, 1e-3), h - t * .3) for r, h in prof][::-1], False, False, M=M)
    r0, h0 = prof[0]
    p.tube(out, [tuple(M @ Vector((r0 * math.cos(q), h0, r0 * math.sin(q)))) for q in a], t * 1.3, 5, wrap=True)
    return p

def nr_bulb(p, mat, r, x=0, y=0, z=0, seg=12, M=None):
    """Лампочка цоколем вверх, (x, y, z) — середина колбы."""
    return p.lathe(mat, [(r * math.cos(t), r * math.sin(t)) for t in np.linspace(-90, 38, 7) * D2R] + [(r * .46, r * 1.15), (r * .42, r * 1.5)], x, y, z, seg, M=M, cap=False)

def nr_rivets(p, mat, pts, r=.006, h=.004, axis='z', seg=6):
    """Полукруглые головки."""
    for q in pts: p.lathe(mat, [(r, 0), (r * .75, h * .75), (0, h)], *q, seg, axis, cap=False)
    return p

def nr_knob(p, mat, x, y, z, r=.012, out=.022, axis='z', seg=12):
    return p.lathe(mat, [(r * .7, 0), (r * .5, out * .25), (r * .5, out * .4), (r, out * .62), (r * .95, out * .9), (r * .6, out)], x, y, z, seg, axis)

def nr_castor(p, x, z, h=.075, r=.03, ry=0):
    with p.at(x, 0, z, ry=ry):
        p.cyl('steelDark', .012, .02, 0, h - .02, 0, seg=6, b=0)
        for s in (-1, 1): p.prism('steelDark', [(-.012, h - .016), (.012, h - .016), (.024, r - .004), (.012, r - .008)], .003, s * .013, 0, 0, 'x', 0)
        p.cyl('rubberBlack', r, .018, -.009, r, .016, seg=12, b=0, axis='x')
    return p

def nr_boards(p, mat, w, h, d, x, y, z, n, r=.002, axis='x', gap=.0012):
    """Щит из n досок: axis — куда идут волокна (x или z)."""
    D = d if axis == 'x' else w
    for i in range(n):
        o = -D / 2 + D / n * (i + .5)
        if axis == 'x': p.box(mat, w, h, D / n - gap, x, y, z + o, r=r)
        else: p.box(mat, D / n - gap, h, d, x + o, y, z, r=r)
    return p

def nr_grain(V, F):
    """Волокно (U) вдоль длинной стороны, у каждой доски свой сдвиг."""
    g = int(np.argmax(np.ptp(V, axis=0)))
    du, dv = NR_RND.random() * 3, NR_RND.random() * 3
    out = []
    for f in F:
        P = V[list(f)]
        n = np.zeros(3)
        for i in range(1, len(P) - 1): n += np.cross(P[i] - P[0], P[i + 1] - P[0])
        i = int((np.abs(n) * np.where(np.arange(3) == g, .5, 1)).argmax())
        a, b = ((1, 2), (2, 0), (0, 1))[i] if i == g else (g, 3 - i - g)
        out.append([(q[a] + du, q[b] + dv) for q in P])
    return out

_nr_build, _nr_add, _nr_bake, _nr_mat, _nr_loft = build, Part.add, bake_part, material, Part.loft
def build(name):
    NR_ON[0] = name in PACK.get('ny-room', [])
    if NR_ON[0]: NR_RND.seed(name)
    try: o = _nr_build(name)
    finally: NR_ON[0] = False
    # поза для проверки: NR_POSE=lid:x-60,drawer:tz.2 (поворот в градусах или сдвиг в метрах)
    for q in filter(None, os.environ.get('NR_POSE', '').split(',')):
        n, a = q.split(':')
        for k in o.children_recursive:
            if k.name.split('.')[-1] != n: continue
            t = a[0] == 't'; c = a[t]; v = float(a[1 + t:]) * (1 if t else D2R) * (-1 if c == 'z' else 1)
            (k.location if t else k.rotation_euler)['xzy'.index(c)] += v
    return o
def _nr_add2(s, V, F, mat, UV=None, M=None, N=None):
    if NR_ON[0] and isinstance(mat, str) and mat in NR_WOOD:
        if UV is not None and NR_LOFT[0]:
            a, b = NR_RND.random() * 3, NR_RND.random() * 3
            UV = [[(q[1] + a, q[0] + b) for q in u] for u in UV]
        else: UV = nr_grain(np.asarray(V, float), F)
    return _nr_add(s, V, F, mat, UV, M, N)
Part.add = _nr_add2
def _nr_loft2(s, *a, **k):
    NR_LOFT[0] = True
    try: return _nr_loft(s, *a, **k)
    finally: NR_LOFT[0] = False
Part.loft = _nr_loft2
def bake_part(p):
    n = _nr_bake(p)
    if NR_ON[0] and p.tri: p.tri[2][np.repeat(~np.isin(p.tri[3], NR_UV), 3)] = 0
    return n
def material(n):
    """На листах стекло полупрозрачное."""
    m = _nr_mat(n)
    if n.startswith('glass') and n != 'glassFrame': m.diffuse_color = (*m.diffuse_color[:3], .3)
    return m
