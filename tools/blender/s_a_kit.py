# s_a_kit.py — общие узлы набора studio: дерево вдоль волокна, рамы на ус, гнутые ножки, ткань, винты, колёсики.
import os
S_WOOD = ('walnut', 'walnutDark', 'oak', 'parquet', 'mahogany')
S_NOW, S_RND = [False], random.Random(5)

def s_map(t): return dict(q.split('>') for q in t.split())
S_MAP = {}  # «модель» или «модель.узел» → замены материалов

def s_sweep(p, mat, P, W, T, side, r=.004, seg=1, n=6):
    """Гнутый брусок: путь P, ширина W вдоль постоянного вектора side, толщина T поперёк; W и T — число или список."""
    Q = spline(P, n)
    t = unit(np.gradient(Q, axis=0))
    side = unit(np.array(side, float))
    k = np.linspace(0, 1, len(Q))
    f = lambda a: np.interp(k, np.linspace(0, 1, len(a)), a) if np.ndim(a) else np.full(len(Q), float(a))
    R = []
    for q, d, w, h in zip(Q, t, f(W), f(T)):
        nrm = unit(np.cross(d, side))
        R.append([q + a * side + b * nrm for a, b in rrect(w, h, min(r, w * .4, h * .4), seg)])
    return p.loft(mat, R)

def s_frame(p, mat, w, h, bw, t, x=0, y=0, z=0, b=.002):
    """Рама из четырёх брусков, стык на ус; лицо к +Z на z + t/2. bw — ширина бруска или (бок, верх и низ)."""
    a, c = bw if np.ndim(bw) else (bw, bw)
    A, B, C, D = w / 2, h / 2, w / 2 - a, h / 2 - c
    for P in ([(-A, -B), (A, -B), (C, -D), (-C, -D)], [(A, B), (-A, B), (-C, D), (C, D)], [(A, -B), (A, B), (C, D), (C, -D)], [(-A, B), (-A, -B), (-C, -D), (-C, D)]):
        p.prism(mat, P, t, x, y, z, 'z', b)
    return p

def s_sheet(p, mat, fn, nu, nv, t=.004, up=(0, 1, 0), us=None):
    """Ткань с толщиной: fn(u, v) → точка, u и v 0..1; up — куда смотрит лицо в среднем."""
    U = np.linspace(0, 1, nu) if us is None else np.array(us)
    nu = len(U)
    P = np.array([[fn(u, v) for u in U] for v in np.linspace(0, 1, nv)], float)
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    flip = (N @ np.array(up, float)).sum() < 0
    if flip: N = -N
    V = np.vstack([P.reshape(-1, 3), (P - N * t).reshape(-1, 3)])
    m, F = nu * nv, []
    for j in range(nv - 1):
        for i in range(nu - 1):
            a = j * nu + i
            F += [[a, a + 1, a + nu + 1, a + nu], [m + a + nu, m + a + nu + 1, m + a + 1, m + a]]
    E = [i for i in range(nu)] + [j * nu + nu - 1 for j in range(1, nv)] + [(nv - 1) * nu + i for i in range(nu - 2, -1, -1)] + [j * nu for j in range(nv - 2, 0, -1)]
    F += [[b, a, m + a, m + b] for a, b in zip(E, E[1:] + E[:1])]
    return p.add(V, [f[::-1] for f in F] if flip else F, mat)

def s_screw(p, x, y, z, r=.0035, a=30, mat='brass'):
    """Винт со шлицем лицом к +Z."""
    p.lathe(mat, [(r, 0), (r * .8, r * .4), (0, r * .52)], x, y, z, 8, 'z', cap=False)
    p.panel('castIron', r * 1.5, r * .3, x, y, z + r * .56, rz=a)
    return p

def s_castor(p, x, z, h=.05, r=.017, ry=0):
    """Латунное колёсико; h — высота гнезда над полом."""
    with p.at(x, 0, z, ry=ry):
        p.cyl('brassOld', .012, .012, 0, h - .008, 0, seg=10, b=.002)
        p.cyl('brassOld', .006, .012, 0, h - .018, 0, seg=8, b=0)
        for s in (-1, 1): p.prism('brassOld', [(-.008, h - .012), (.008, h - .012), (.016, r - .003), (.008, r - .006)], .003, s * .0105, 0, 0, 'x', .0008)
        p.cyl('castIron', r, .015, -.0075, r, .012, seg=14, b=.003, axis='x')
        p.cyl('brassOld', .004, .026, -.013, r, .012, seg=6, b=0, axis='x')
    return p

def s_turned(p, mat, x, z, y0, y1, r, S, seg=14):
    """Точёный столбик: S — [(доля высоты, доля радиуса)…]."""
    return p.lathe(mat, [(r * q, y0 + (y1 - y0) * k) for k, q in S], x, 0, z, seg)

def s_knob(p, mat, x, y, z, r=.012, out=.024, axis='z', seg=14):
    """Точёная ручка-грибок."""
    return p.lathe(mat, [(r * .75, 0), (r * .75, out * .1), (r * .36, out * .2), (r * .36, out * .42), (r * .9, out * .6), (r, out * .78), (r * .8, out * .94), (0, out)], x, y, z, seg, axis, cap=False)

def s_grip(p, mat, r, L, x, y, z, seg=20):
    """Накатанный барашек вдоль X (винт наводки): рифлёный обод и гладкий торец."""
    flutes(p, mat, [(r * .97, 0), (r, L * .15), (r, L * .85), (r * .97, L)], seg, .1, x, y, z, 'x')
    return p

def s_plank(p, mat, w, h, d, x, y, z, n, r=.002, axis='x'):
    """Щит из n досок вдоль X, стыки читаются фаской."""
    for i in range(n): p.box(mat, w, h, d / n - .0006, x, y, z - d / 2 + d / n * (i + .5), r=r)
    return p

def s_grain(V, F):
    """Развёртка: волокно (U) вдоль самой длинной стороны, у каждой доски свой сдвиг."""
    g = int(np.argmax(np.ptp(V, axis=0))); du, dv = S_RND.random() * 3, S_RND.random() * 3; out = []
    for f in F:
        P = V[list(f)]; n = np.zeros(3)
        for i in range(1, len(P) - 1): n += np.cross(P[i] - P[0], P[i + 1] - P[0])
        i = int((np.abs(n) * np.where(np.arange(3) == g, .5, 1)).argmax())
        a, b = ((1, 2), (2, 0), (0, 1))[i] if i == g else (g, 3 - i - g)
        out.append([(q[a] + du, q[b] + dv) for q in P])
    return out
_s_build, _s_add, _s_bake, _s_mat = build, Part.add, bake_part, material
def build(name):
    S_NOW[0] = name if name in PACK.get('studio', []) else False; S_RND.seed(name)
    try: o = _s_build(name)
    finally: S_NOW[0] = False
    # поза для проверки: S_POSE=drawer:tz.2,lever:x50 (сдвиг в метрах или поворот в градусах)
    for q in filter(None, os.environ.get('S_POSE', '').split(',')):
        n, a = q.split(':')
        for k in o.children_recursive:
            if k.name.split('.')[-1] != n: continue
            t = a[0] == 't'; c = a[t]; v = float(a[1 + t:]) * (1 if t else D2R) * (-1 if c == 'z' else 1)
            (k.location if t else k.rotation_euler)['xzy'.index(c)] += v
    return o
def _s_add2(s, V, F, mat, UV=None, M=None, N=None):
    if S_NOW[0] and isinstance(mat, str) and mat in S_WOOD:
        if UV is not None and S_LOFT[0]:  # гнутое и точёное: волокно вдоль пути
            a, b = S_RND.random() * 3, S_RND.random() * 3; UV = [[(q[1] + a, q[0] + b) for q in u] for u in UV]
        else: UV = s_grain(np.asarray(V, float), F)
    return _s_add(s, V, F, mat, UV, M, N)
Part.add = _s_add2
S_LOFT, _s_loft = [False], Part.loft
def _s_loft2(s, *a, **k):
    S_LOFT[0] = True
    try: return _s_loft(s, *a, **k)
    finally: S_LOFT[0] = False
Part.loft = _s_loft2
def bake_part(p):
    if S_NOW[0]:  # вызовы отрисовки дороже треугольников: мелочь сводится к основным материалам узла
        k = {**S_MAP.get(S_NOW[0], {}), **S_MAP.get(S_NOW[0] + '.' + p.name, {})}; p.m = [k.get(m, m) for m in p.m]
    n = _s_bake(p)
    if S_NOW[0] and p.tri: p.tri[2][np.repeat(~np.isin(p.tri[3], S_WOOD), 3)] = 0  # развёртка нужна только дереву
    return n
def material(n):
    """На листах стекло полупрозрачное."""
    m = _s_mat(n)
    if n.startswith('glass') and n != 'glassFrame': m.diffuse_color = (*m.diffuse_color[:3], .3)
    return m
