# p_e_clemence.py — Клеманс, певица из кафе-концерта: красный шёлк, буфы, длинные перчатки, бархотка. Полуоборот к окну, лицо в объектив.
@p_person('clemence')
def clemence(p):
    m = P_Man(p, 'clemence', 1.3)
    B = P_Frame(ry=-16); fr = P_Frame((0, 1.302, .012), rx=1, ry=13, rz=-3)
    A, E, H = (.160, 1.045, -.012), (.245, .83, .03), dict(L=(.085, .672, .205), R=(.045, .655, .235))
    p_bones(m, B, A, E, H, neck=(0, 1.12, -.02))
    # торс: голые плечи, лиф в сборку
    c = m.clay((-.24, .44, -.2), (.24, 1.2, .2), .0034, B)
    p_torso_w(c)
    line = lambda a: .985 + .075 * p_sm(.45, 1.35, abs(a)) - .012 * math.exp(-(a / .22) ** 2)
    LN = np.vectorize(line)
    silk = lambda V: LN(p_ang(V[:, 0], V[:, 2])) - V[:, 1]
    c.push(lambda X, Y, Z: p_flat(silk, X, Y, Z).clip(-.004, .004) * .55 + .0022)
    c.push(lambda X, Y, Z: .0026 * p_sm(1.0, .93, Y) * p_sm(.70, .80, Y) * np.sin(X * (190 - 60 * (Y - .75)) + .8 * np.sin(Y * 30)) * (Z > 0))
    c.push(p_folds(.0016, 40, 3, (1, .5, 1)))
    belt = [lambda V: V[:, 1] - .722 - .05 * np.maximum(-V[:, 2], 0) + .22 * np.maximum(V[:, 2], 0), lambda V: .772 - .22 * np.maximum(V[:, 2], 0) - V[:, 1]]
    def sk(V):
        T = np.ones((len(V), 3)); return T
    m.mesh('m_torso', c, 'skinPale', 7500, [(silk, 'silkRed'), (belt, 'velvetBlack')], {'skinPale': sk}, B, 1, lambda V: p_sm(.9, .98, V[:, 1]) * .5)
    # кружево по вырезу
    P, N = p_ring(c, line, 150, .002)
    P[:, 1] -= .004
    p_ribbon(m, 'm_torso', B, P, N + (0, .25, 0), .030, 'lace', .0042, 46, .0010, {'lace': lambda V: np.full(len(V), 1.0)}, (0, 1, .12), 4, .004)
    p_ribbon(m, 'm_torso', B, P + N * .003, N, -.040, 'lace', .0055, 40, .0010, None, (0, 1, 0), 4, .008)
    for s in (-1, 1):
        n = 'LR'[s < 0]
        p_sleeve(m, s, B, A, E, H[n], 'silkRed', (.092, .104, .096), .34, .0075, -.92, 4600, 3 + s, h=.0040)
        # манжета буфа и перчатка
        a, e = np.array(A) * (s, 1, 1), np.array(E) * (s, 1, 1); d = unit(e - a); q = lerp(a, e, .86); u = unit(np.cross(d, (0, 0, 1))); v = np.cross(d, u)
        C = [q + (u * math.cos(t) + v * math.sin(t)) * .046 for t in np.linspace(0, 2 * PI, 41)]
        p_ribbon(m, 'm_arm' + n, B, C, [x - q for x in C], .034, 'lace', .006, 13, .001, None, d, 3, .008)
        hd = dict(L=dict(d=(-.62, -.22, .55), n=(-.2, .95, .1), curl=.34), R=dict(d=(.72, -.30, .36), n=(.15, .92, .35), curl=.30))[n]
        p_arm(m, s, B, E, H[n], 'silkCream', dict(**hd, th=1.02), (.0385, .034, .0255), lerp(np.array(A), np.array(E), .74), 5200, None, .0023, wr=.0008)
    p_skirt_sit(m, B, 'silkRed', .5, .38, 1.0, 9000, 2, .075, [(lambda V: .073 - V[:, 1], 'lace')], {'lace': lambda V: np.full(len(V), .10)})
    # лицо и волосы
    g, k = p_head(m, fr, lip=.78, mouth_w=.92, full=.35, jaw=.9, cheek=.95, corner=.0014, iris=(.17, .115, .055), brow_mat='hairDark', brow_tone=1.5)
    def fringe(c):
        R = random.Random(5)
        for i, x in enumerate((-.044, -.031, -.019, -.007, .005, .017, .029, .042)):
            y = .068 - .22 * abs(x) + R.uniform(-.004, .004); z = p_on(k, x, y, far=.12)[0][2]
            p_curl(c, (x, y, z + .0005), .0092, .0036, 1.25, 1 if i % 2 else -1, (x * 7, .25, 1), R.uniform(1.2, 2.2))
        for s in (-1, 1):
            c.chain([(s * .066, .012, .038), (s * .0735, -.012, .034), (s * .0695, -.032, .037), (s * .0745, -.050, .033), (s * .0705, -.064, .036)], [.0042, .0040, .0034, .0028, .0012], .001, 4)
    p_hair_up(m, fr, 'hairBrown', extra=fringe, tris=15000)
    # бархотка с камеей, серьги, роза в волосах
    Q = P_Frame((0, 1.302, .012), rx=1, ry=5)
    def choker(t):
        S = 40; ring = lambda y, r: [(r * math.sin(a), y, -.0225 + r * math.cos(a)) for a in -np.arange(S) * 2 * PI / S]
        t.loft('velvetBlack', [ring(-.158, .0385), ring(-.1575, .0408), ring(-.137, .0402), ring(-.1365, .0375)], False, False)
        t.ball('brass', .0095, 0, -.150, .0185, 1, 1.28, .32, 16, 8); t.ball('porcelain', .0074, 0, -.150, .0205, 1, 1.3, .36, 14, 8)
    m.prim('neck', choker, None, Q)
    def rings(t):
        for s in (-1, 1): t.ball('gold', .0036, s * .0795, -.0405, -.0015, seg=10, n=6); t.ball('porcelain', .0056, s * .0800, -.0510, -.0015, 1, 1.25, 1, 12, 8)
    m.prim('head', rings, None, fr)
    r = P_Frame(fr.P((.062, .112, .022)), ry=48, rx=-24); r.R = fr.R @ r.R
    c = m.clay((-.045, -.045, -.03), (.045, .045, .04), .0014, r)
    c.ell((0, 0, 0), (.012, .012, .014))
    for i in range(16):
        a = i * 2.4; q = .0055 + .0017 * i; o = (q * math.cos(a), q * math.sin(a), .016 - .0014 * i)
        c.ell(o, (.0025, .0115 + .0004 * i, .0125), .0008, rz=math.degrees(a), ry=0)
    m.mesh('head', c, 'silkCream', 2600, (), {'silkCream': lambda V: .74 + .3 * p_sm(.004, .022, np.linalg.norm(V[:, :2], axis=1))}, r, 0)
    m.finish()
