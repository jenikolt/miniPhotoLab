# np_a_base.py — люди Нью-Йорка, основа: лепка, лицо, ткань и волосы берутся из парижских p_a…p_d, здесь — рост стоя, ноги-кости, пальцы, кэш.
# Узлы: hips → body → chest → neck → head; thigh/shin/foot L,R; hand → idx (указательный), fng (остальные), tool. m_legs, m_skirt — мягкие ноги и юбка.
# Веса костей считает src/ny/entities/people-build.ts, поэтому имена узлов и оси менять вместе с ним.
for _f in ('p_a_clay', 'p_b_core', 'p_c_face', 'p_d_dress', 'p_d_hair'):
    exec(compile(open(f'{HERE}/{_f}.py', encoding='utf-8').read().replace('    S = 28\n', '    S = 18\n').replace('if not g.male: c.ell((s * w * 1.10', 'if 0: c.ell((s * w * 1.10'), _f + '.py', 'exec'), globals())

N_NAMES = ('mae', 'sol', 'nell', 'guest')
P_SEAT.update({n: ((0, 0), 0) for n in N_NAMES})
LEAN.update({n: .40 for n in N_NAMES})
N_HEAD = 5900      # треугольников на голову

def p_nails(man, name, fr, tips, mat, tone=(1.02, .92, .92)):
    for P, v, u, r in tips:
        q = P_Frame(fr.P(P + u * r * .78)); z = unit(fr.D(u)); y = unit(fr.D(v)); q.R = np.stack([np.cross(y, z), y, z], 1)
        man.prim(name, lambda t: t.ball(mat, r * .74, 0, 0, 0, 1, 1.30, .32, 7, 4, a0=0), {mat: lambda V: np.full((len(V), 3), tone)}, q)

def p_buttons(man, c, fr, name, mat, pts, r=.007, far=.3, holes=True):
    for x, y in pts:
        P, N = p_on(c, x, y, far=far); q = P_Frame(fr.P(P + N * .001)); z = unit(fr.D(N)); u = unit(np.cross((0, 1, 0), z)); q.R = np.stack([u, np.cross(z, u), z], 1)
        man.prim(name, lambda t: t.lathe(mat, [(r, 0), (r, r * .30), (r * .82, r * .42), (r * .70, r * .28), (0, r * .26)], seg=10, axis='z'), None, q)

def n_collar(q, x, y, z, zc, drop, tip, w):
    """Внешний край отложного воротника: острые уголки спереди. q — угол, 0 спереди; tip — угол, где уголок; w — отлёт."""
    a = abs(q); s = 1 if q >= 0 else -1; k = math.exp(-((a - tip) / .22) ** 2); f = p_sm(0, tip, a)
    return (s * (.008 + (x * max(math.sin(a), .34) + w * k - .008) * f), y - drop * k - drop * .45 * (1 - f), z * math.cos(q) + zc)

def n_man(p, name):
    m = P_Man(p, name, 1.5)
    # свет: лампы сверху и чуть спереди; второй канал — открытость к зрителю
    m.roof, m.side = unit(np.array((.10, 1, .22))), unit(np.array((0, .25, 1)))
    return m

def n_person(name, w=None, h=None, d=None):
    """@model('ny-people') с кэшем: NP_ONLY=sol sh run.sh ny-people — остальные из qa/tmp/ny-people."""
    def deco(f):
        def g(p):
            only = os.environ.get('NP_ONLY'); path = f'{ROOT}/qa/tmp/ny-people/{name}.pkl'
            if only and name not in only.split(',') and os.path.exists(path): p_unpack(p, pickle.load(open(path, 'rb'))); return
            t = _time.time(); f(p); print(f'  {name}: {_time.time() - t:.0f} с')
            os.makedirs(os.path.dirname(path), exist_ok=True); pickle.dump(p_pack(p), open(path, 'wb'))
        g.__name__ = name
        return model('ny-people', w, h, d)(g)
    return deco

def n_union(a, parts, cut):
    """Поле «оболочка»: раздутые лепки в той же рамке, обрезанные cut."""
    G = np.stack(np.meshgrid(*[a.ax[i] for i in range(3)], indexing='ij'), -1).reshape(-1, 3).astype(float); d = np.full(len(G), .5)
    for c, off in parts:
        hi = c.lo + (c.n - 1) * c.h; Q = np.clip(G, c.lo, hi); d = p_smin(d, c.at(Q) + np.linalg.norm(G - Q, axis=1) - off, .02)
    if cut: d = np.maximum(d, cut(G[:, 0], G[:, 1], G[:, 2]))
    a.d = d.reshape(a.d.shape).astype(np.float32); return a

def n_flat(v, mat): return {mat: lambda V: np.full(len(V), v)}

def n_basis(d, n):
    """Оси кисти: z — вдоль пальцев, y — тыльная сторона."""
    z = unit(np.array(d, float)); y = np.array(n, float); y = unit(y - z * y.dot(z)); return np.stack([np.cross(y, z), y, z], 1)

class N_Arm:
    """Покой руки: локоть согнут, предплечье вперёд; кисть продолжает предплечье."""
    def __init__(s, sh, k=1.0, x=.165, z=-.012):
        s.k = k; s.A = np.array((x, sh, z)); s.E = s.A + np.array((.068, -.262, -.012)) * k; s.H = s.E + np.array((-.022, -.135, .200)) * k
    def side(s, q): f = np.array((q, 1, 1)); return s.A * f, s.E * f, s.H * f
    def hand(s, q):
        d = unit((s.H - s.E) * (q, 1, 1)); return d, np.array((.5 * q, .85, 0))

def n_bones(m, arm, hips, body, chest, neck, legs=None, size=1.0, sizes=None):
    """Кости. legs = (x, y бедра, y колена, y лодыжки, z бедра, z колена, z лодыжки)."""
    m.node('hips', (0, hips, -.01)); m.node('body', (0, body, 0), up='hips'); m.node('chest', (0, chest, 0), up='body'); m.node('neck', neck, up='chest')
    for s, n in ((1, 'L'), (-1, 'R')):
        A, E, H = arm.side(s); m.node('arm' + n, A, up='chest'); m.node('fore' + n, E, up='arm' + n)
        d, nn = arm.hand(s); F = P_Frame(H); F.R = n_basis(d, nn); m.node('hand' + n, (0, 0, 0), F, 'fore' + n)
        t = np.cross(F.R[:, 2], F.R[:, 1]) * s
        for q, a, e in (('idx', .0788, .0275), ('fng', .0835, -.008)):
            K = P_Frame(H + size * (a * F.R[:, 2] + .003 * F.R[:, 1] + e * t)); K.R = F.R.copy(); m.node(q + n, (0, 0, 0), K, 'hand' + n)
        if legs:
            x, yt, yk, ya, zt, zk, za = legs
            m.node('thigh' + n, (s * x, yt, zt), up='hips'); m.node('shin' + n, (s * x, yk, zk), up='thigh' + n); m.node('foot' + n, (s * x, ya, za), up='shin' + n)

def n_sleeve(m, arm, s, mat, r=(.050, .053, .047, .040, .034), end=.95, tone=None, tris=2600, fold=1.0, paint=(), seed=5, rib=0):
    """Рукав: r — плечо, середина плеча, локоть, середина предплечья, край; end — докуда по предплечью. rib — резинка у края, метры."""
    A, E, H = arm.side(s); W = lerp(E, H, end); lo = np.minimum(np.minimum(A, E), H) - .10; hi = np.maximum(np.maximum(A, E), H) + .10
    c = m.clay(lo, hi, .0044); d, x = unit(E - A), unit(H - E); inn = unit(unit(A - E) + unit(H - E)); L = np.linalg.norm(E - A); L2 = np.linalg.norm(H - E)
    c.chain([A + (-s * .024, -.006, 0), lerp(A, E, .45), E - inn * .006, lerp(E, W, .5), W], r, .012, 5)
    u = unit(np.cross(d, (0, 0, 1))); v = np.cross(d, u); sd = seed + s
    def g(X, Y, Z):
        q = np.stack(np.broadcast_arrays(X - A[0], Y - A[1], Z - A[2]), -1); t = (q @ d) / L; b = np.arctan2(q @ u, q @ v); f = p_sm(1.05, .8, t)
        e = np.stack(np.broadcast_arrays(X - E[0], Y - E[1], Z - E[2]), -1); a2 = e @ x; k2 = p_sm(.02, .07, a2); n_ = np.sqrt((e ** 2).sum(-1))
        spiral = np.sin(t * 13 + b * 1.0 + 1.1 * np.sin(b * 2 + sd)); el = 1 - 2 * np.abs(np.sin((e @ unit(d + x)) / .0085 + .9 * np.sin(b * 2 + sd))) ** .7
        low = np.sin(a2 / .0088 + 1.8 * np.sin(b * 2 + sd))
        return fold * (.0036 * spiral * f * p_sm(-.05, .25, t) + .0052 * el * np.exp(-(n_ / .062) ** 2) * (.35 + .65 * p_sm(-.03, .03, e @ inn)) + .0026 * low * k2 * p_sm(L2 * end, L2 * end - .03, a2) + .0030 * p_wave((X, Y * .8, Z), 28, sd))
    c.push(g)
    if rib:
        y_ = unit(np.cross(x, (0, 1, 0))); z_ = np.cross(x, y_)
        c.push(lambda X, Y, Z: p_sm(-.003, .003, (X - W[0]) * x[0] + (Y - W[1]) * x[1] + (Z - W[2]) * x[2] + rib) * (-.0045 + .0011 * np.sin(np.arctan2((X - E[0]) * y_[0] + (Y - E[1]) * y_[1] + (Z - E[2]) * y_[2], (X - E[0]) * z_[0] + (Y - E[1]) * z_[1] + (Z - E[2]) * z_[2]) * 30)))
    m.mesh('m_arm' + 'LR'[s < 0], c, mat, tris / m.lean, list(paint), tone); return c

def n_cuff(m, arm, s, mat, at, r, w, tone=None, th=.004, waves=0):
    """Манжета или закатанный валик на предплечье: at — доля предплечья."""
    _, E, H = arm.side(s); d = unit(H - E); u = unit(np.cross(d, (0, 0, 1))); v = np.cross(d, u); o = lerp(E, H, at)
    C = [(u * math.cos(t) + v * math.sin(t)) for t in np.linspace(0, 2 * PI, 21)]
    p_ribbon(m, 'm_arm' + 'LR'[s < 0], P_ID, [o + x * r for x in C], C, w, mat, th=th, up=d, n=2, tone=tone, wave=waves and .002, waves=waves)

def n_hand(m, arm, s, skin, size=1.0, th=1.0, start=None, r=(.028, .027, .0255), tris=2100, tone=(1, 1, 1), curl=.40):
    """Кисть (и голое предплечье, если start — доля от локтя, <0 — выше локтя)."""
    A, E, H = arm.A, arm.E, arm.H; d, n = arm.hand(s); f = lerp(E, H, .74) if start is None else E
    return p_arm(m, s, P_ID, f, H, skin, dict(d=d, n=n, curl=curl, size=size, th=th), r, None if start is None else lerp(A, E, start), tris, None, .0022, skin_tone=tone)

def n_legs(m, legs, mat, r=(.088, .062, .052, .056), hip=.150, top=.98, d=1.25, tone=None, tris=4200, cuff=None, z=0, fold=1.0, seat=1.0):
    """Штаны стоя: таз, бёдра, голени, залом на ботинке. cuff = (высота, материал, прибавка) — отворот."""
    x, yt, yk, ya, zt, zk, za = legs; c = m.clay((-.24, .02, -.2), (.24, top + .03, .2), .0052)
    c.chain([(0, yt + .0, -.012), (0, yt + .07, -.008), (0, top, 0)], [hip * .97, hip, hip * .92], .03, 4, flat=((0, 0, 1), d))
    for s in (-1, 1):
        c.ell((s * .062, yt + .015, -.065), (.075 * seat, .085, .062), .05)
        c.chain([(s * x * .95, yt + .01, zt), (s * x, lerp(yt, yk, .5), .004), (s * x, yk, zk + .006), (s * x, lerp(yk, ya, .5), za + .002), (s * x, ya - .012, za + .012)], [r[0], lerp(r[0], r[1], .45), r[1], r[2], r[3]], .012, 4)
    c.cut(lambda X, Y, Z: np.abs(X) - .004 * p_sm(yt - .10, yt - .2, Y) + p_sm(yt - .2, yt - .08, Y) * .2, (-.02, .03, -.2), (.02, yt - .06, .2), .012)
    c.push(lambda X, Y, Z: fold * (.0042 * np.sin(Y * 92 + 2.2 * np.sin(np.abs(X) * 45)) * np.exp(-((Y - ya - .05) / .06) ** 2) + .0040 * (1 - 2 * np.abs(np.sin(Y * 46 + 14 * np.abs(X))) ** .7) * np.exp(-((Y - yk - .01) / .07) ** 2) * (Z < .03)
        + .0032 * (1 - 2 * np.abs(np.sin((Y - .35 * np.abs(X)) * 52)) ** .7) * np.exp(-((Y - yt + .05) / .055) ** 2) + .0025 * p_wave((X, Y * .5, Z), 20, 3)))
    paint = []
    if cuff:
        yc = ya - .012 + cuff[0]; c.push(lambda X, Y, Z: cuff[2] * p_sm(yc + .001, yc - .004, Y)); paint = [(lambda V: yc - V[:, 1], cuff[1])]
    c.floor(ya - .03, .004); m.mesh('m_legs', c, mat, tris, paint, tone); return c

def n_shoes(m, legs, mat, k=1.0, tone=None, ry=0, tris=420, two=None, laces=None):
    """Ботинки на костях стоп: носок к +Z. two = (функция(V), материал, тон) — вторая кожа."""
    x, *_, za = legs
    for s in (-1, 1):
        c = m.clay((s * x - .075, -.01, -.13), (s * x + .075, .16, .22), .0036); p_shoe(c, s * x, za + .012, s, s * ry, k)
        c.push(lambda X, Y, Z: .003 * p_sm(.014, .010, Y)); c.floor(.002, .003)
        t = {**n_flat(1 if tone is None else tone, mat), **(n_flat(two[2], two[1]) if two else {})}
        m.mesh('foot' + 'LR'[s < 0], c, mat, tris / .4, [(two[0], two[1])] if two else [], t)
        if laces:
            Y = np.linspace(.052, .092, 4); Z = [p_on(c, s * x, y)[0] for y in Y]
            m.prim('foot' + 'LR'[s < 0], lambda q: [q.tube(laces, [z + (-.013, .002, -.003), z + (0, .001, .002), z + (.013, .002, -.003)], .0016, 4) for z in Z])

def n_frames(t, mat, P, r=.021, g=.0095, w=1.10, th=.0019, arms=None, brow=None):
    """Оправа очков в плоскости XY: P — середина переносицы."""
    with t.at(*P):
        for s in (-1, 1):
            t.tube(mat, [(s * (g + r) + r * w * math.cos(q), r * .92 * math.sin(q), -.003 * abs(math.cos(q))) for q in np.arange(20) * PI / 10], th, 5, wrap=True)
            if arms: t.tube(mat, spline([(s * (g + r * 2.05), r * .35, -.002), (s * arms[0], arms[1], arms[2] * .45), (s * arms[0] * 1.02, arms[1], arms[2])], 4), th * .8, 5)
        t.tube(mat, [(-g * 1.05, r * .15, 0), (0, r * .38, .002), (g * 1.05, r * .15, 0)], th, 5)

def n_wire(t, mat, P, r, seg=4): t.tube(mat, np.asarray(P, float), r, seg)

def n_spots(m, skin, f):
    """Дописать рисунок на коже лица: f(V в осях головы) → множитель (n, 3)."""
    for i, it in enumerate(m.items):
        if it[0].name == 'm_head' and skin in it[5] and len(it[1]) > 3000:
            old = it[5][skin]; V0 = it[1]; T = np.asarray(old(V0)) * f(V0); m.items[i] = (*it[:5], {skin: lambda _, T=T: T}, *it[6:])

def n_salt(m, mat, f):
    """Седина: яркость волос по месту на голове."""
    for i, it in enumerate(m.items):
        if it[0].name == 'm_hair' and mat in it[5]:
            q = dict(it[5]); T = np.asarray(q[mat](it[1])) * f(it[1]); q[mat] = lambda _, T=T: T; m.items[i] = (*it[:5], q, *it[6:])

def n_front(c, pts, lift=.002):
    """Точки (x, y) на передней поверхности лепки, приподнятые."""
    P, N = p_on(c, [q[0] for q in pts], [q[1] for q in pts]); return P + N * lift, N
