# nl_d_tools.py — руки и инструменты в луче, щипцы, прищепка, магнит.

def nl_hand(c, W, d, n, s, fing, thumb, size=1.0, gap=1.0, th=1.0, k=.0022):
    """Кисть лепкой: W — запястье, d — вдоль пальцев, n — тыльная сторона, s = −1 правая. fing — углы (пясть, середина, конец) указательного…мизинца,
    рад, к ладони; thumb — три точки (вдоль, к тылу, к большому пальцу). Возвращает кончики для ногтей."""
    d = unit(np.array(d, float)); n = np.array(n, float); n = unit(n - d * n.dot(d)); t = np.cross(d, n) * s; W = np.array(W, float)
    q = lambda a, b, e: W + size * (a * d + b * n + e * t)
    m = size * th
    tips = []
    c.chain([W - d * .03 * size, q(.0, 0, 0), q(.018, .0005, 0), q(.040, .001, .002)], [.0225 * m, .0218 * m, .0215 * m, .0195 * m], .012, 3, flat=(n, 1.38))
    ci = np.array((.0275, .0095, -.0085, -.0255)) * (1 + .12 * (gap - 1))
    ln = (.075, .084, .078, .060)
    for i, (e, l) in enumerate(zip(ci, ln)):
        kx = .086 - .006 * abs(i - 1.2)
        c.chain([q(.018, 0, e * .55), q(kx * .6, .0025, e * .87), q(kx, .002, e)], [.0125 * m, .0124 * m, .0106 * m], .007, 2)
        c.ell(q(kx - .001, .0082 * th, e), (.0064 * m, .0066 * m, .0056 * m), .005)
        if i:
            o = (e + ci[i - 1]) / 2
            c.chain([q(kx + .010, .0125 * th, o), q(kx - .012, .0150 * th, o * .97), q(.048, .0155 * th, o * .8)], [.0042 * m, .0040 * m, .0022 * m], .006, 3, '-')   # ложбинки между пястными костями
        c.chain([q(kx - .012, .0108 * th, e * .97), q(.034, .0112 * th, e * .55)], .0010 * m, .007, 1)
        g = (i - 1.35) * -.055 * gap
        p, P, a = q(kx, .002, e), [q(kx, .002, e)], 0
        for f, b in zip((.45, .30, .25), fing[i]):
            a += b
            v = unit(d * math.cos(a) - n * math.sin(a) + t * g * math.cos(a))
            p = p + v * l * f * size
            P.append(p)
        w = (.94, .97, .94, .85)[i] * m
        c.chain(P, [.0098 * w, .0086 * w, .0078 * w, .0064 * w], k, 3)
        for j, r in ((1, .0094), (2, .0085)):
            v = unit(P[j + 1] - P[j - 1])
            u = unit(n - v * n.dot(v))
            c.ell(P[j] + u * .0008, (r * w,) * 3, .003)
            for o in (-.0022, .0006, .0032):       # складочки на суставах
                c.cap(P[j] + v * o + u * (r * w + .0006) - t * .005 * m, P[j] + v * o + u * (r * w + .0006) + t * .005 * m, .0008, .0008, .0012, '-')
        # подушечка
        v = unit(P[3] - P[2])
        u = unit(n - v * n.dot(v))
        c.ell(P[3] - v * .004 - u * .0018, (.0060 * w,) * 3, .004)
        tips.append((P[3] - v * .0040 * size, v, u, .0064 * w))
    # перепонки у оснований пальцев
    for i in range(3): c.ell(q(.084, -.001, (ci[i] + ci[i + 1]) / 2), (.007 * m, .0055 * m, .006 * m), .005)
    T = [q(*v) for v in thumb]
    c.chain([q(.014, -.005, .012), *T], [.0150 * m, .0136 * m, .0106 * m, .0074 * m], k * 2, 3)
    c.ell(T[1], (.0112 * m,) * 3, .004)
    c.ell(lerp(q(.05, -.004, .024), T[0], .5), (.013 * m, .0085 * m, .013 * m), .012)     # мякоть между большим и указательным
    v = unit(T[2] - T[1])
    u = unit(t * .72 + n * .6)
    u = unit(u - v * u.dot(v))
    c.ell(T[2] - v * .005 - u * .002, (.0080 * m,) * 3, .004)
    tips.append((T[2] - v * .0045 * size, v, u, .0076 * m))
    c.ell(q(-.012, .0125 * th, -.0165), (.0070 * m,) * 3, .009)   # косточка запястья
    if os.environ.get('NL_CROP'): print('кончики', [[round(float(x), 4) for x in a[0]] for a in tips])
    return tips

def nl_nails(p, tips, mat='skinPale'):
    """Ногти: выпуклые пластинки, чуть утоплены."""
    for P, v, u, r in tips:
        z, y = unit(u), unit(v)
        R = np.stack([np.cross(y, z), y, z], 1)
        M = Matrix.Translation(Vector(P + u * r * .90)) @ Matrix(R.tolist()).to_4x4()
        p.lathe(mat, [(r * .80 * math.cos(a), r * .34 * math.sin(a)) for a in np.linspace(0, PI / 2, 5)], seg=14, M=M @ rot(rx=90), cap=False, sz=1.28)

def nl_sleeve(p, A, B, r0, r1, seed=1, tris=2600, mat='shirtBlue', bandw=.034):
    """Закатанный рукав от манжеты A к локтю B: два отворота и мятая ткань."""
    A, B = np.array(A, float), np.array(B, float)
    d = unit(B - A)
    L = np.linalg.norm(B - A)
    c = P_Clay(np.minimum(A, B) - r1 * 1.5, np.maximum(A, B) + r1 * 1.5, .0022)
    c.cap(A + d * .010, B, r0 * .97, r1, .004)
    c.cap(A + d * .004, A + d * bandw, r0 * 1.05, r0 * 1.10, .002)
    c.cap(A + d * .001, A + d * bandw * .72, r0 * 1.13, r0 * 1.16, .0015)
    # плоский передний край отворота
    h = lambda X, Y, Z: ((X - A[0]) * d[0] + (Y - A[1]) * d[1] + (Z - A[2]) * d[2])
    c.put(lambda X, Y, Z: h(X, Y, Z) - .0005, A - .09, A + .09, .003, '-')
    u = unit(np.cross(d, (0, 1, 0)))
    v = np.cross(d, u)
    def folds(X, Y, Z):
        a = h(X, Y, Z)
        x, y = (X - A[0]) * u[0] + (Y - A[1]) * u[1] + (Z - A[2]) * u[2], (X - A[0]) * v[0] + (Y - A[1]) * v[1] + (Z - A[2]) * v[2]
        t = np.arctan2(y, x)
        k = np.clip((a - bandw) / .03, 0, 1)
        w = np.sin(a / .0085 + 2.4 * np.sin(t * 2 + seed) + 1.1 * np.sin(t * 3 - seed)) * (.55 + .45 * np.sin(t * 2 + a * 40 + seed))
        return k * .0030 * w + (1 - k) * .0010 * np.sin(t * 7 + a * 60) + .0012 * p_wave((X, Y, Z), 42, seed)
    c.push(folds)
    V, N, F = nl_mesh(p, c, mat, tris, 1)
    # тёмный зазор между рукой и отворотом
    M = Matrix.Translation(Vector(A + d * .0012)) @ Vector((0, 1, 0)).rotation_difference(Vector(-d)).to_matrix().to_4x4()
    p.lathe('woolBlack', [(r0 * 1.03, 0), (0, .0002)], seg=20, M=M, cap=False)

def nl_arm(p, W, d, n, elbow, fing, thumb, tris=5200, gap=1.0, sleeve=.52, seed=1, r=(.0232, .030, .041, .043)):
    """Кисть с предплечьем и закатанным рукавом. sleeve — доля пути к локтю, где начинается отворот."""
    W, E = np.array(W, float), np.array(elbow, float)
    P = np.vstack([W, E, W + unit(np.array(d, float)) * .2])
    c = P_Clay(P.min(0) - .062, P.max(0) + .062, .0014)
    e = unit(E - W)
    side = unit(np.cross(e, (0, 1, 0)))
    c.chain([W, lerp(W, E, .28), lerp(W, E, .62), E], list(r), .012, 4, flat=((0, 1, 0), 1.12))
    c.ell(lerp(W, E, .62) + (0, .004, 0), (.040, .036, .050), .03)
    tips = nl_hand(c, W, d, n, -1, fing, thumb, gap=gap)
    # жилы на запястье
    for o in (-.007, .004): c.cap(W + side * o + (0, .0150, 0), lerp(W, E, .22) + side * o * 1.3 + (0, .017, 0), .0016, .001, .010)
    c.floor(-9)
    H = lerp(W, E, sleeve + .05)
    c.put(lambda X, Y, Z: -((X - H[0]) * e[0] + (Y - H[1]) * e[1] + (Z - H[2]) * e[2]) , P.min(0) - .06, P.max(0) + .06, .002, '-')
    D = unit(np.array(d, float))
    nl_mesh(p, c, 'skin', tris, 1, lambda V: np.where((V - W) @ D > -.02, .85, .2))
    nl_nails(p, tips)
    nl_sleeve(p, lerp(W, E, sleeve), E + e * .03, .0435, .056, seed)

@model('ny-lab')
def hand_shade(p):
    """Правая ладонь-козырёк: пальцы к −Z, вместе, чуть согнуты; начало — центр тени (середина ладони с пальцами), рука уходит к +Z."""
    f = lambda k: [(k, .16, .13), (k - .03, .15, .12), (k + .01, .16, .13), (k + .05, .20, .16)]
    nl_arm(p, (.004, .006, .088), (-.02, .0, -1), (0, 1, .02), (.060, -.012, .345), f(.07), [(.044, -.007, .040), (.070, -.009, .0445), (.098, -.012, .0420)], gap=.85, tris=6200, seed=2)

@model('ny-lab')
def hand_hold(p):
    """Правая рука держит проволоку или край картона щепотью: начало — точка между большим и указательным, рука уходит к +Z."""
    f = [(.62, .95, .42), (.74, 1.0, .5), (.92, 1.15, .6), (1.05, 1.2, .65)]
    nl_arm(p, (.051, .058, .079), (-.12, -.22, -1), (.30, .94, -.10), (.085, .045, .350), f, [(.044, -.020, .036), (.070, -.038, .036), (.094, -.052, .022)], tris=4800, seed=5)

@model('ny-lab', .04, .01, .32)
def wand(p):
    """Кружок на проволоке: начало — центр кружка, лежит в XZ, проволока к +Z до .3, на конце петля."""
    p.lathe('cardboard', [(.0193, -.0006), (.02, -.0003), (.02, .0003), (.0193, .0006)], seg=32)
    p.box('linen', .011, .0004, .013, .0005, .0007, .0125, r=0, ry=12)
    p.box('linen', .011, .0004, .013, .0005, -.0011, .0125, r=0, ry=12)
    P = [(0, .0011, .006), (0, .0011, .02), (.0006, .0012, .06), (-.0008, .0010, .12), (.0008, .0012, .19), (0, .0011, .255)]
    P = list(spline(P, 3)) + [(.0065 * math.sin(a), .0011 + .0010 * a / 6, .262 + .0065 * (1 - math.cos(a))) for a in np.linspace(.5, 2 * PI, 10)] + [(0, .0024, .252), (.0012, .0014, .244)]
    nl_wire(p, 'steel', P, .00085, 6)
    p.lathe('rubberBlack', [(.0016, 0), (.0022, .002), (.0022, .030), (.0016, .032)], seg=8, M=move(0, .0012, .212) @ rot(rx=90), cap=False)

def nl_warp(x, z, a): return a * (x * x * 6 - .3 * z * z * 9 + .02 * math.sin(x * 23 + z * 17))

@model('ny-lab', .26, .01, .2)
def card_hole(p):
    """Картон с дыркой Ø .04 в начале координат, лежит в XZ; чуть покороблен, края потёрты."""
    n = 28
    out = []
    for i in range(n):          # внешний край по лучам от дырки
        a = (i + .5) * 2 * PI / n
        c, s = math.cos(a), math.sin(a)
        k = min(.13 / max(abs(c), 1e-6), .1 / max(abs(s), 1e-6))
        out.append((c * k, s * k))
    for cx, cz in ((.13, .1), (-.13, .1), (-.13, -.1), (.13, -.1)):   # углы
        i = min(range(n), key=lambda i: math.dist(out[i], (cx, cz)))
        out[i] = (cx * .994, cz * .994)
    top, bot = [], []
    for t in (0, .35, 1):
        R = []
        for i, (x, z) in enumerate(out):
            a = (i + .5) * 2 * PI / n
            q = (.02 * math.cos(a), .02 * math.sin(a))
            X, Z = lerp(q[0], x, t), lerp(q[1], z, t)
            R.append((X, nl_warp(X, Z, .035), Z))
        top.append([(x, y + .0007, z) for x, y, z in R])
        bot.append([(x, y - .0007, z) for x, y, z in R])
    surf(p, 'cardboard', top, (0, -1, 0), closed=True)
    surf(p, 'enamelBlack', bot, (0, 1, 0), closed=True)
    surf(p, 'card', [top[-1], bot[-1]], closed=True)
    surf(p, 'card', [top[0], bot[0]], out=False, closed=True)

@model('ny-lab', .26, .01, .2)
def card_edge(p):
    """Картон: рабочий край вдоль x в начале координат, лист к −Z."""
    for s, m in ((1, 'cardboard'), (-1, 'enamelBlack')):
        nl_grid(p, m, lambda u, v: ((u - .5) * .26, nl_warp((u - .5) * .26, (v - .5) * .2, .03) + s * .0007, -v * .2), 8, 4, (0, -s, -.1))
    E = [(x, z) for x in np.linspace(-.13, .13, 9) for z in (0,)] + [(.13, -z) for z in np.linspace(.05, .2, 4)] + [(-x, -.2) for x in np.linspace(-.0975, .13, 8)] + [(-.13, -z) for z in np.linspace(.15, .05, 3)]
    R = [[(x, nl_warp(x, z + .1, .03) + s * .0007, z) for x, z in E] for s in (-1, 1)]
    surf(p, 'card', R, (0, 0, -.1), closed=True)

@model('ny-lab', .03, .03, .2)
def tongs(p):
    """Бамбуковые щипцы лежат вдоль z: начало — между кончиками, концы сходятся у z .195. a — верхняя, b — нижняя; ось у z .185: закрыть a.rotation.x +2.2°, b −2.2°."""
    for name, s in (('a', 1), ('b', -1)):
        n = p.node(name, 0, .0004 * s, .185)
        R = []
        for z, w, y, t in ((-.004, .0075, .0062, .0009), (.004, .0125, .0070, .0016), (.022, .0145, .0088, .0020), (.06, .0125, .0086, .0021), (.12, .0125, .0058, .0021), (.165, .0135, .0024, .0020), (.190, .0135, .0012, .0018), (.196, .0115, .0010, .0013)):
            R.append([(x, s * (y + b), z) for x, b in ((-w / 2, 0), (w / 2, 0), (w / 2 - .0006, t), (w / 4, t * 1.18), (-w / 4, t * 1.18), (-w / 2 + .0006, t))])
        n.loft('plywood', R)
        # резиновый наконечник
        R = []
        for z, w, y, t in ((-.0068, .0090, .0052, .0022), (-.004, .0120, .0050, .0042), (.014, .0158, .0068, .0046), (.0225, .0162, .0078, .0043), (.0235, .0150, .0082, .0030)):
            R.append([(x, s * (y + b), z) for x, b in rrect(w, t, t * .42, 1, 0, t / 2)])
        n.loft('rubber', R)
        for i in range(4): n.box('rubber', .0125, .0009, .0012, 0, s * (.0052 + i * .00055) - (.0009 if s > 0 else 0), -.0015 + i * .0045, r=0)
    for i in range(3): nl_wire(p, 'brassOld', [(.0072 * math.cos(a), .0034 * math.sin(a) * 1.0, .178 + i * .0021) for a in np.linspace(0, 2 * PI, 13)[:-1]], .0010, 5, wrap=True)

@model('ny-lab', .014, .07, .02)
def peg(p):
    """Прищепка висит губками вниз, лист между ними у y 0–.012; a — передняя, b — задняя, ось пружины y .034: открыть a.rotation.x −9°, b +9°. Крючок сверху садится на проволоку y .065."""
    for name, s in (('a', 1), ('b', -1)):
        n = p.node(name, 0, .034, 0)
        Q = [(.0008, 0), (.0040, .0025), (.0062, .012), (.0068, .030), (.0064, .058), (.0052, .0605), (.0034, .0600), (.0024, .044), (.0012, .0370), (.0032, .0340), (.0010, .0310), (.0008, .0200), (.0022, .0170), (.0008, .0140)]
        n.prism('maple', [(s * z, y) for z, y in Q], .0105, 0, 0, 0, 'x', b=.0007)
    # пружина
    for i in range(3): nl_wire(p, 'steel', [(-.0022 + i * .0022, .034 + .0026 * math.sin(a), .0026 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9)[:-1]], .0009, 5, wrap=True)
    for s in (-1, 1): nl_wire(p, 'steel', [(s * .0030, .0360, -s * .001), (s * .0061, .0385, s * .003), (s * .0061, .0300, s * .0068), (-s * .001, .0290, s * .0078)], .0009, 5, .0015)
    nl_wire(p, 'steel', [(0, .036, 0), (0, .058, 0), *[(0, .0655 + .0045 * math.sin(a), .0045 * math.cos(a)) for a in np.linspace(-1.2, 3.6, 9)]], .0008, 5)

@model('ny-lab', .024, .012, .024)
def magnet(p):
    """Магнит-таблетка лицом к +Y: на доске повернуть rotation.x 90°."""
    p.lathe('enamelRed', [(.0105, 0), (.0118, .001), (.0118, .0062), (.0100, .0084), (.0060, .0090), (.0050, .0082), (0, .0080)], seg=20, cap=.5)
