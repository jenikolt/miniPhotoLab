# p_e_clemence.py — Клеманс, певица из кафе-концерта: красный шёлк, буфы, длинные перчатки, бархотка. Полуоборот к окну, лицо в объектив.
@p_person('clemence')
def clemence(p):
    m = P_Man(p, 'clemence', 1.3)
    B = P_Frame(ry=-16); fr = P_Frame((.016, 1.302, .012), rx=1, ry=13, rz=-3)
    A, E, H = (.160, 1.045, -.012), (.245, .83, .03), dict(L=(.085, .672, .205), R=(.045, .655, .235))
    p_bones(m, B, A, E, H, neck=(0, 1.12, -.02))
    # торс: голые плечи, лиф в сборку
    c = m.clay((-.24, .44, -.2), (.24, 1.2, .2), .0034, B)
    p_torso_w(c)
    line = lambda a: .985 + .075 * p_sm(.45, 1.35, abs(a)) - .012 * math.exp(-(a / .22) ** 2)
    LN = np.vectorize(line)
    silk = lambda V: LN(p_ang(V[:, 0], V[:, 2])) - V[:, 1]
    c.push(lambda X, Y, Z: p_flat(silk, X, Y, Z).clip(-.004, .004) * .55 + .0022)
    c.push(lambda X, Y, Z: .0042 * p_sm(1.0, .93, Y) * p_sm(.70, .80, Y) * np.sin(X * (190 - 60 * (Y - .75)) + .8 * np.sin(Y * 30)) * (Z > 0))
    c.push(p_folds(.0016, 40, 3, (1, .5, 1)))
    belt = [lambda V: V[:, 1] - .722 - .05 * np.maximum(-V[:, 2], 0) + .22 * np.maximum(V[:, 2], 0), lambda V: .772 - .22 * np.maximum(V[:, 2], 0) - V[:, 1]]
    def sk(V):
        T = np.ones((len(V), 3)); return T
    m.mesh('m_torso', c, 'skinPale', 7000, [(silk, 'silkRed'), (belt, 'velvetBlack')], {'skinPale': sk}, B, 1, lambda V: p_sm(.9, .98, V[:, 1]) * .5)
    # кружево по вырезу
    P, N = p_ring(m, [(c, B)], line, 130, .002, (0, 0), B)
    p_ribbon(m, 'm_torso', B, P, N + (0, .3, 0), .020 * (1 - .8 * np.exp(-((np.abs(np.linspace(-PI, PI, 130)) - 1.5) / .4) ** 2)), 'lace', .0035, 30, .0010, None, (0, 1, 0), 4, .002)
    p_ribbon(m, 'm_torso', B, P + N * .003, N, -.034 * (1 - .8 * np.exp(-((np.abs(np.linspace(-PI, PI, 130)) - 1.5) / .4) ** 2)), 'lace', .005, 27, .0010, None, (0, 1, 0), 4, .006)
    for s in (-1, 1):
        n = 'LR'[s < 0]
        p_sleeve(m, s, B, A, E, H[n], 'silkRed', (.092, .104, .096), .34, .0075, -.92, 3200, 3 + s, h=.0040)
        # манжета буфа и перчатка
        a, e = np.array(A) * (s, 1, 1), np.array(E) * (s, 1, 1); d = unit(e - a); q = lerp(a, e, .86); u = unit(np.cross(d, (0, 0, 1))); v = np.cross(d, u)
        C = [q + (u * math.cos(t) + v * math.sin(t)) * .046 for t in np.linspace(0, 2 * PI, 41)]
        p_ribbon(m, 'm_arm' + n, B, C, [x - q for x in C], .034, 'lace', .006, 13, .001, None, d, 3, .008)
        hd = dict(L=dict(d=(-.62, -.22, .55), n=(-.2, .95, .1), curl=.34), R=dict(d=(.72, -.30, .36), n=(.15, .92, .35), curl=.30))[n]
        p_arm(m, s, B, E, H[n], 'silkCream', dict(**hd, th=1.02), (.0385, .034, .0255), lerp(np.array(A), np.array(E), .74), 3800, None, .0023, wr=.0008)
    p_skirt_sit(m, B, 'silkRed', .5, .38, 1.0, 6500, 2, .075, [(lambda V: .073 - V[:, 1], 'lace')], {'lace': lambda V: np.full(len(V), .10)})
    # лицо и волосы
    g, k = p_head(m, fr, tris=14500, wide=.97, chin_y=.004, tip=.92, lip=.78, mouth_w=.92, full=.35, jaw=.9, cheek=.95, corner=.0014, iris=(.17, .115, .055), brow_mat='hairBrown', brow_tone=.8, brow_w=1.3, brow_arch=.75, brow_y=-.0015, nose_w=.94)
    def fringe(c):
        R = random.Random(5)
        for row, xs in ((0, np.linspace(-.050, .050, 11)), (1, np.linspace(-.043, .046, 9))):
            for i, x in enumerate(xs):
                x += R.uniform(-.002, .002); y = (.077 if row == 0 else .066) - 5.2 * x * x + R.uniform(-.004, .004); z = p_on(k, x, y, far=.12)[0][2]
                p_curl(c, (x, y, z + .001), R.uniform(.0075, .0105), R.uniform(.0030, .0042), R.uniform(.9, 1.3), 1 if (i + row) % 2 else -1, (x * 7, .3, 1), R.uniform(1.0, 2.6), 0)
        for s in (-1, 1):
            c.chain([(s * .066, .012, .038), (s * .0735, -.012, .034), (s * .0695, -.032, .037), (s * .0745, -.050, .033), (s * .0705, -.064, .036)], [.0042, .0040, .0034, .0028, .0012], .001, 4)
    hr = p_hair_up(m, fr, 'hairBrown', extra=fringe, tris=14000, n=25, r=.0125, puff=.019, front=.8, low=.004, knotr=.036, knot=(0, .118, -.036), h=.0016)
    # бархотка с камеей, серьги, роза в волосах
    P, N = p_ring(m, [(k, fr), (c, B)], lambda a: 1.139 - .003 * math.cos(a), 70, .0034, (0, -.012), P_ID, .1); Q, _ = p_ring(m, [(k, fr), (c, B)], lambda a: 1.158, 70, .0034, (0, -.012), P_ID, .1)
    out = np.linalg.norm(Q[:, [0, 2]] - (0, -.012), axis=1) / np.linalg.norm(P[:, [0, 2]] - (0, -.012), axis=1); P[:, [0, 2]] = (P[:, [0, 2]] - (0, -.012)) * np.maximum(out, 1)[:, None] + (0, -.012)
    N = unit(N * (1, 0, 1))   # у основания шеи нормаль смотрит вверх и клала бы ленту внутрь
    p_ribbon(m, 'neck', P_ID, P, N, .021, 'velvetBlack', th=.003, up=(0, 1, 0), n=1)
    i = np.linalg.norm(P[:, :2] - (.008, 1.139), axis=1) + (P[:, 2] < 0); q = P_Frame(P[i.argmin()] + (0, .009, .003), ry=5, rx=-6)
    m.prim('neck', lambda t: (t.ball('brass', .0098, 0, 0, 0, 1, 1.28, .34, 18, 8), t.ball('porcelain', .0076, 0, 0, .0022, 1, 1.3, .36, 16, 8)), None, q)
    def rings(t):
        for s in (-1, 1): t.ball('gold', .0036, s * .0795, -.0405, -.0015, seg=10, n=6); t.ball('porcelain', .0056, s * .0800, -.0510, -.0015, 1, 1.25, 1, 12, 8)
    m.prim('head', rings, None, fr)
    d = unit(np.array((.60, .52, .42))); o = np.array((0, .036, -.01)); T = np.linspace(.2, .06, 200)
    o = o + d * T[(hr.at(o + d * T[:, None]) < 0).argmax()]
    r = P_Frame(fr.P(o + d * .004)); r.R = fr.R @ np.stack([unit(np.cross((0, 1, 0), d)), np.cross(d, unit(np.cross((0, 1, 0), d))), d], 1)
    c = m.clay((-.05, -.05, -.03), (.05, .05, .045), .0013, r)
    c.ell((0, 0, 0), (.022, .022, .012)); c.ell((0, 0, .010), (.0075, .0075, .012), .001)
    for i in range(14):
        a = i * 2.3; t = i / 13; q = .007 + .0165 * t; R_ = np.array((math.cos(a), math.sin(a), 0)); S = np.array((-math.sin(a), math.cos(a), 0)); w = .007 + .0085 * t
        c.chain([R_ * (q - .003) - S * w + (0, 0, .012 - .012 * t), R_ * (q + .003 + .003 * t) - S * w * .5 + (0, 0, .020 - .011 * t), R_ * (q + .0045 + .004 * t) + (0, 0, .0215 - .012 * t), R_ * (q + .003 + .003 * t) + S * w * .5 + (0, 0, .020 - .011 * t), R_ * (q - .003) + S * w + (0, 0, .012 - .012 * t)], [.0016, .0026, .0030, .0026, .0016], .0004, 2)
        c.chain([R_ * (q - .001) + (0, 0, .002), R_ * (q + .002 + .002 * t) + (0, 0, .018 - .011 * t)], .0036, .004, 1)
    m.mesh('head', c, 'silkCream', 2200, (), {'silkCream': lambda V: .70 + .32 * p_sm(.004, .024, np.linalg.norm(V[:, :2], axis=1))}, r, 0)
    m.finish()
