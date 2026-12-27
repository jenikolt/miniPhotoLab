# p_f_cat.py — кот ателье: полосатый, белая манишка и носочки. Сидит на стопке нот (y = .62), хвост свисает сбоку.
def p_fur(man, name, c, fr, V, N, where, mat, n, l, r, down, seed=1, tone=(.8, 1.25), lift=.35, tint=None):
    """Пучки шерсти на лепке: where(V) → вес места, down(P) → куда лежит шерсть. Кончики отходят от тела."""
    w = np.clip(np.asarray(where(V), float), 0, 1); R = np.random.default_rng(seed); w = w / w.sum()
    for i, j in enumerate(R.choice(len(V), n, p=w)):
        P, q = V[j], N[j]; d = np.asarray(down(P), float); d = unit(d - q * (d @ q) + R.normal(0, .10, 3)); k = l * R.uniform(.7, 1.3); t = 1.0 if tint is None else float(tint(P[None])[0])
        p_lock(man, fr, mat, [P - q * .0015, P + d * k * .45 + q * k * lift * .45, P + d * k + q * k * lift * .75], r * R.uniform(.7, 1.3), name=name, seg=3, sides=3, flat=1.8, out=q, tone=(tone[0] * t, tone[1] * t), tip=.04, root=.75, seed=i * 1.3 + seed, at=.3, soft=.72, dark=.94)

def p_cat_head(m, fr, nap=False):
    """Голова кота в рамке fr; nap — спящий: веки сомкнуты, сетка легче."""
    man = m; man.node('head', (0, -.022, -.012), fr, 'neck'); h = m.clay((-.075, -.075, -.075), (.075, .10, .085), .00125, fr)
    h.ell((0, .006, .0), (.0570, .0475, .0500)); h.ell((0, -.040, -.030), (.040, .040, .036), .03)
    for s in (-1, 1):
        h.ell((s * .032, -.010, .016), (.0265, .0235, .028), .02); h.ell((s * .0105, -.0170, .0465), (.0135, .0105, .0130), .008)
        h.ell((s * .0235, .0095, .0555), (.0145, .0110, .0120), .008, op='-')
    h.ell((0, -.0285, .040), (.011, .0085, .013), .008); h.chain([(0, .012, .044), (0, -.006, .0535)], [.0085, .0065], .012, 2)
    h.ell((0, -.0070, .0575), (.0056, .0040, .0045), .002)
    h.chain([(0, -.011, .062), (0, -.0185, .0615)], .0009, .001, 1, op='-')
    for s in (-1, 1): h.chain([(0, -.0185, .0615), (s * .006, -.0225, .0595), (s * .011, -.0218, .0565)], [.0006, .0005, .0001], .0008, 3, op='-')
    R = .0128; ez = .0365
    for s in (-1, 1):
        E = np.array((s * .0235, .0085, ez)); h.ell(E, R + .0026, .004)
        def hole(X, Y_, Z, s=s):
            u = (X * s - .0235) / .0118; t = np.clip(1 - u * u, 0, 1); y0 = .0085 + .0022 * u
            return np.maximum(np.maximum(np.maximum(Y_ - y0 - .0083 * t ** .6, y0 - .0070 * t ** .65 - Y_) * .8, (np.abs(u) - 1) * .0118), .03 - Z)
        h.cut(hole, E - (.016, .014, .01), E + (.016, .014, .04), .001); h.ell(E, R + .0009, .0004, op='-')
    h.push(lambda X, Y_, Z: .0011 * np.sin(np.arctan2(X, Y_ + .02) * 34 + 2 * np.sin(Z * 130)) * p_sm(.052, .034, Z), None, None)
    near = lambda V: np.stack([np.linalg.norm(V - (s * .0235, .0085, .049), axis=1) for s in (-1, 1)]).min(0)
    keep = lambda V: np.maximum.reduce([1 - p_sm(.012, .021, near(V)), .9 * (1 - p_sm(.012, .024, np.linalg.norm(V - (0, -.014, .058), axis=1))), .35 * (V[:, 2] > 0)])
    muz = lambda V: np.where(V[:, 2] > .012, .0235 - np.sqrt((V[:, 0] * .92) ** 2 + (V[:, 1] + .0245) ** 2) + .0008 * np.sin(np.arctan2(V[:, 0], V[:, 1] + .024) * 12), -1.0)
    nose = lambda V: np.where(V[:, 2] > .054, .0053 - np.sqrt((V[:, 0] * .85) ** 2 + ((V[:, 1] + .0060) * 1.35) ** 2), -1.0)
    def mark(V):
        X, Y_, Z = V.T; a = np.abs(X); T = np.ones(len(V)) * 1.02
        f = np.sin(X * 560) * p_sm(.018, .030, Y_) * (a < .021); T -= .55 * p_sm(.0, .7, f)                  # «М» на лбу
        T -= .55 * p_sm(.2, .8, np.sin(Y_ * 300 + a * 130)) * p_sm(.034, .044, a) * p_sm(.03, .0, Y_)            # щёки
        T -= .55 * p_sm(.2, .8, np.sin(Z * 210)) * p_sm(-.004, -.02, Z)
        r = near(V); T = T * (1 - .55 * np.exp(-((r - .0150) / .0030) ** 2) * (Z > .02))
        return T
    HV, HN, _ = m.mesh('m_head', h, 'furTabby', 1650 if nap else 6600, [(muz, 'furWhite'), (nose, 'lips')], {'furTabby': mark, 'lips': lambda V: np.full((len(V), 3), (1.05, 1.5, 1.4)), '_s': lambda V: np.arctan2(V[:, 0], V[:, 1] + .01) * .05, '_p': 2 * PI * .05}, fr, 0, keep, 1)
    out_ = lambda P: (np.sign(P[0]) * 1.0, -.75, -.55)
    p_fur(m, 'm_head', h, fr, HV, HN, lambda V: (np.abs(V[:, 0]) > .038) * (V[:, 1] < .004) * (V[:, 1] > -.045) * (V[:, 2] > -.02), 'furTabby', 22 if nap else 46, .019, .0042, out_, 4, (.95, 1.12), .22, mark)
    p_fur(m, 'm_head', h, fr, HV, HN, lambda V: (np.abs(V[:, 0]) < .036) * (V[:, 1] < -.034) * (V[:, 2] > .0), 'furWhite', 10 if nap else 34, .016, .0042, lambda P: (P[0] * 8, -1, .15), 5, (.95, 1.05), .18)
    p_fur(m, 'm_head', h, fr, HV, HN, lambda V: (V[:, 1] > .028) * (V[:, 2] < .035) * 1.0, 'furTabby', 12 if nap else 26, .013, .0034, lambda P: (P[0] * 6, .3, -1), 6, (.95, 1.1), .12, mark)
    for s, n in ((1, 'L'), (-1, 'R')):
        E = np.array((s * .0235, .0085, ez)); F = P_Frame(fr.P(E)); F.R = fr.R.copy()
        m.node('eye' + n, (0, 0, 0), F, 'head'); m.node('lid' + n, (0, 0, 0), F, 'head')
        S = 14 if nap else 30; A = np.concatenate([[0], np.linspace(.08, .95, 5 if nap else 11), [1.2, 1.6, 2.1]]); V, Fc = [(0, 0, R)], []
        for t in A[1:]:
            for j in range(S): b = 2 * PI * j / S; V.append((R * math.sin(t) * math.cos(b), R * math.sin(t) * math.sin(b), R * math.cos(t)))
        for j in range(S): Fc.append((0, 1 + j, 1 + (j + 1) % S))
        for i in range(len(A) - 2):
            for j in range(S): a, b, c_, d = 1 + i * S + j, 1 + i * S + (j + 1) % S, 1 + (i + 1) * S + (j + 1) % S, 1 + (i + 1) * S + j; Fc += [(a, d, c_), (a, c_, b)]
        V = np.array(V); g = np.where(V[:, 2] > 0, .0036 * np.sqrt(np.clip(1 - (V[:, 1] / .0086) ** 2, 0, 1)) - np.abs(V[:, 0]) - .0002, -1.0)
        V, N, Fc, side, _ = p_cut_mesh(V, unit(V), np.array(Fc), g); r = np.linalg.norm(V[:, :2], axis=1)
        T = np.array((.62, .66, .34))[None] * (1.0 + .35 * np.clip(-V[:, 1:2] / R, -.4, 1)) * np.where((r > .0098) | (V[:, 2] < 0), .25, 1)[:, None]
        m.raw('eye' + n, V, unit(V), Fc, np.where(side > 0, 'eyeDark', 'eyeWhite'), {'eyeWhite': lambda _, T=T: T, 'eyeDark': lambda V: np.full(len(V), .7)}, F)
        d = unit(np.array((.34, .36, .9))); u1 = unit(np.cross((0, 1, 0), d)); u2 = np.cross(d, u1)
        if not nap: B = [E + d * (R + .0004)] + [E + unit(d * R + (u1 * math.cos(b) + u2 * math.sin(b)) * .0021) * (R + .0003) for b in np.arange(10) * PI / 5]
        if not nap: m.raw('head', B, [d] * 11, [(0, 1 + j, 1 + (j + 1) % 10) for j in range(10)], ['eyeWhite'] * 10, {'eyeWhite': lambda _: np.full(11, 1.95)}, fr, lit=1)
        RL = R + .0006; phi = np.radians([31, 32, 36, 46, 58, 72] if not nap else [-37, -35, -28, -10, 12, 35, 60]); X = np.radians(np.linspace(-50, 50, 15)); V, Fc = [], []      # у спящего веки сомкнуты
        for i, f in enumerate(phi):
            for x in X: q = RL if i else R + .0001; V.append((q * math.sin(x), q * math.cos(x) * math.sin(f), q * math.cos(x) * math.cos(f)))
        for i in range(len(phi) - 1):
            for j in range(14): q = i * 15 + j; Fc += [(q, q + 1, q + 16), (q, q + 16, q + 15)]
        V = np.array(V); m.raw('lid' + n, V, unit(V), Fc, ['furTabby'] * len(Fc), {'furTabby': (lambda V: np.where(np.arange(len(V)) < 30, .12, .92)) if nap else (lambda V: np.full(len(V), .55))}, F)
        # ухо
        q = P_Frame(fr.P((s * .033, .036, -.002))); q.R = fr.R @ np.array(rot(rx=-6, ry=s * 24, rz=-s * 16).to_3x3()); m.node('ear' + n, (0, 0, 0), q, 'head')
        e = m.clay((-.032, -.022, -.02), (.032, .052, .02), .0014, q)
        e.chain([(0, -.008, 0), (0, .012, 0), (s * .002, .040, .0)], [.0215, .0150, .0020], .004, 1, flat=((0, 0, 1), 2.6)); e.chain([(0, -.004, .0085), (0, .012, .0065), (s * .002, .033, .0025)], [.0150, .0100, .0010], .003, 1, op='-', flat=((0, 0, 1), 2.2))
        ins = lambda V: np.where(V[:, 2] > -.004, .0150 - .0150 * np.clip(V[:, 1] + .004, 0, 1) / .037 - np.abs(V[:, 0]), -1.0)
        m.mesh('ear' + n, e, 'furTabby', 190 if nap else 700, [([ins, lambda V: V[:, 2] + .003], 'skinPale')], {'furTabby': lambda V: np.full(len(V), .72), 'skinPale': lambda V: np.full((len(V), 3), (.85, .70, .66))}, q, 0)
        for i in range(2, 4) if nap else range(6): a = (i - 2.5) * .0034; p_lock(m, q, 'furWhite', [(a, -.004 + .001 * (i % 3), .0040), (a * 1.25 - s * .001, .010, .0085), (a * .7 - s * .003 * (i % 2), .017 + .0025 * (i % 3), .0062)], .0021, name='ear' + n, seg=3, sides=4, flat=1.6, out=(0, 0, 1), tone=(.86, .98), tip=.05, root=.8, seed=i, soft=.8, dark=.95)
        for i in range(3): p_lock(m, q, 'furTabby', [(s * .002 + (i - 1) * .0012, .036, .0), (s * .002 + (i - 1) * .002, .042, .0), (s * .003 + (i - 1) * .0035, .049, -.001)], .0016, name='ear' + n, seg=3, sides=4, out=(0, 0, 1), tone=(.5, .6), tip=.05, root=.9, seed=i)
        def wh(t):
            for i, (a, l) in enumerate(((10, .050), (0, .056), (-11, .050), (-22, .040))): d = np.array((s * math.cos(a * D2R), math.sin(a * D2R) - .05, -.18)); o = np.array((s * .0145, -.014 - .0028 * i, .0545)); t.tube('eyeWhite', [o, o + d * l * .5 + (0, .002, 0), o + d * l], [.00055, .0004, .0001], 3)
        m.prim('head', wh, None, fr, lit=1)
    return h

@p_person('cat')
def cat(p):
    m = P_Man(p, 'cat', .95); Y = .62; fr = P_Frame((.004, .958, .072), rx=3, ry=3, rz=-4)
    m.node('body', (0, .66, -.05)); m.node('chest', (0, .78, .0), up='body'); m.node('neck', (0, .875, .035), up='chest')
    c = m.clay((-.15, .60, -.18), (.15, .97, .17), .0033)
    c.ell((0, .71, -.045), (.086, .090, .105)); c.chain([(0, .70, -.02), (0, .79, .015), (0, .865, .040), (0, .92, .055)], [.080, .069, .053, .043], .03, 4)
    for s in (-1, 1):
        c.ell((s * .060, .685, -.005), (.042, .062, .066), .02); c.ell((s * .066, .633, .050), (.020, .0135, .040), .012)
        c.chain([(s * .030, .80, .058), (s * .031, .72, .080), (s * .031, .645, .088)], [.026, .0185, .0155], .014, 4); c.ell((s * .031, .633, .100), (.0185, .0135, .0235), .008)
        for t in (-1, 0, 1): c.chain([(s * .031 + t * .0062, .640, .118), (s * .031 + t * .0062, .627, .122)], .0012, .002, 1, op='-')
    fur = lambda X, Y_, Z: .0022 * np.sin(p_ang(X, Z) * 46 + 2.5 * np.sin(Y_ * 70)) * (.4 + .6 * np.sin(Y_ * 160 + p_ang(X, Z) * 5) ** 2)
    c.push(fur); c.floor(Y, .004)
    bib = lambda V: np.where(V[:, 2] > .02, .040 * np.sqrt(np.clip(1 - ((V[:, 1] - .845) / .085) ** 2, 0, 1)) - .004 - np.abs(V[:, 0]) + .0022 * np.sin(V[:, 1] * 300 + 1), -1.0)
    sock = lambda V: np.where(V[:, 2] > .035, .662 - V[:, 1] + .0015 * np.sin(V[:, 0] * 400), -1.0)
    def stripe(V):
        X, Y_, Z = V.T; q = np.sin(Y_ * 105 + 2.2 * np.abs(np.sin(p_ang(X, Z) * 1.5)) + 1.2 * np.sin(np.abs(X) * 60)); d = .34 + .90 * p_sm(-.2, .45, q)
        return d[:, None] * np.array((1.0, .98, .95))
    TV, TN, _ = m.mesh('m_torso', c, 'furTabby', 5200, [(bib, 'furWhite'), (sock, 'furWhite')], {'furTabby': stripe, '_s': lambda V: p_ang(V[:, 0], V[:, 2]) * .08, '_p': 2 * PI * .08}, P_ID, 0, None, 1)
    st = lambda V: stripe(V)[:, 0]; dn = lambda P: (P[0] * 1.5, -1, .25)
    ch = lambda V: 1 - np.sqrt((V[:, 0] / .050) ** 2 + ((V[:, 1] - .835) / .085) ** 2)
    p_fur(m, 'm_torso', c, P_ID, TV, TN, lambda V: (ch(V) > .06) * (V[:, 2] > .02) * 1.0, 'furWhite', 130, .026, .0040, dn, 1, (.95, 1.05), .20)
    p_fur(m, 'm_torso', c, P_ID, TV, TN, lambda V: (ch(V) < -.05) * (ch(V) > -.55) * (V[:, 2] > -.01) * (V[:, 1] > .72), 'furTabby', 50, .023, .0048, dn, 2, (.95, 1.12), .22, st)
    p_fur(m, 'm_torso', c, P_ID, TV, TN, lambda V: (V[:, 1] > .66) * (V[:, 2] < .05) * 1.0, 'furTabby', 100, .022, .0050, lambda P: (P[0] * 2, -1, -.3), 3, (.95, 1.12), .22, st)
    # голова
    h = p_cat_head(m, fr)
    # хвост
    P = [(.045, .650, -.120), (.115, .640, -.085), (.158, .622, -.020), (.176, .560, .030), (.178, .480, .050), (.186, .405, .075), (.212, .355, .100)]
    up = 'body'
    for i in range(6): m.node(f'tail{i}', P[i], up=up); up = f'tail{i}'
    t = m.clay((-.02, .32, -.17), (.25, .70, .14), .0036); t.chain(P, [.021, .021, .0205, .020, .019, .0175, .010], .004, 6)
    S = spline(P, 12); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=1))]
    def ring(V): i = ((V[:, None] - S[None]) ** 2).sum(2).argmin(1); return np.where(L[i] > L[-1] - .035, .32, .42 + .75 * p_sm(-.2, .5, np.sin(L[i] * 150)))
    LV, LN, _ = m.mesh('m_tail', t, 'furTabby', 1500, [], {'furTabby': ring}, P_ID)
    def along(P): i = min(((P - S) ** 2).sum(1).argmin(), len(S) - 2); return S[i + 1] - S[i]
    p_fur(m, 'm_tail', t, P_ID, LV, LN, lambda V: np.ones(len(V)), 'furTabby', 90, .025, .0050, along, 7, (.95, 1.12), .20, ring)
    m.finish()

@p_person('cat_nap')
def cat_nap(p):
    """Тот же кот, свернувшийся клубком: начало координат — под серединой, y = 0 — опора. Лоб к +Z и +X, помещается в овал .36×.29."""
    m = P_Man(p, 'cat_nap', .55); A, B = .108, .080; fr = P_Frame((-.040, .070, .078), rx=4, ry=20, rz=12)
    m.node('body', (0, .03, 0)); m.node('chest', (.0, .015, -.03), up='body'); m.node('neck', (-.095, .055, .02), up='body')
    at = lambda q, y, k=1.0: (A * k * math.cos(q * D2R), y, -B * k * math.sin(q * D2R) - .008)
    c = m.clay((-.20, -.02, -.17), (.20, .16, .16), .0032)
    c.chain([at(-12, .050), at(35, .062), at(80, .065), at(125, .064), at(165, .060), at(205, .056), at(232, .052, .95)], [.050, .063, .064, .062, .059, .052, .044], .02, 5)
    c.ell((0, .042, -.01), (.085, .040, .060), .03)
    c.ell((.088, .058, .020), (.056, .052, .058), .012, ry=20); c.ell((.052, .022, .070), (.040, .017, .019), .010, ry=18)      # бедро и задняя лапа
    c.ell((-.112, .050, .006), (.040, .044, .046), .012)                                                                        # плечо
    c.chain([(-.105, .030, .055), (-.060, .021, .098), (-.012, .019, .108)], [.024, .018, .0165], .010, 4)                       # передняя лапа под щекой
    for t in (-1, 0, 1): c.chain([(-.002, .024 + t * .0065, .112 - abs(t) * .002), (.008, .022 + t * .0065, .107 - abs(t) * .002)], .0011, .002, 1, op='-')
    c.push(lambda X, Y_, Z: .0016 * np.sin(np.hypot(X, Z) * 420 - Y_ * 400 + 2.5 * np.sin(p_ang(X, Z) * 9)) * (.4 + .6 * np.sin(p_ang(X, Z) * 23) ** 2)); c.floor(0, .004)
    sock = lambda V: np.where(V[:, 2] > .05, np.maximum(.034 - np.linalg.norm((V - (-.006, .020, .108)) * (1, .8, .8), axis=1), .030 - np.linalg.norm((V - (.034, .018, .078)) * (1, .8, .9), axis=1)), -1.0)
    def stripe(V):
        X, Y_, Z = V.T; a = np.arctan2(-(Z + .008) / B, X / A); q = np.sin(a * 13 + 1.3 * np.sin(Y_ * 60) + .7 * np.sin(a * 5)); w = p_sm(.03, .075, np.hypot(X / A, Z / B) * .09)
        return (.34 + .90 * p_sm(-.2, .45, q * w + .5 * (1 - w)))[:, None] * np.array((1.0, .98, .95))
    TV, TN, _ = m.mesh('m_torso', c, 'furTabby', 1650, [(sock, 'furWhite')], {'furTabby': stripe, '_s': lambda V: np.hypot(V[:, 0], V[:, 2]) - V[:, 1]}, P_ID, 0)
    st = lambda V: stripe(V)[:, 0]; lie = lambda P: (A * -(P[2] + .008) / B, -.25, B * P[0] / A)      # шерсть лежит от головы к хвосту
    flat = lambda V, N, f: np.array([abs(unit(np.asarray(f(q), float)) @ n) < .45 for q, n in zip(V, N)])      # где шерсть легла бы поперёк поверхности, пучков нет: торчат иглой
    p_fur(m, 'm_torso', c, P_ID, TV, TN, lambda V: flat(V, TN, lie) * (V[:, 1] > .018) * (V[:, 2] < .012) * (sock(V) < -.006) * (.3 + (np.hypot(V[:, 0] / A, V[:, 2] / B) > 1.1)), 'furTabby', 50, .024, .0052, lie, 3, (.95, 1.12), .09, st)
    h = p_cat_head(m, fr, True)
    P = [(.128, .034, -.012), (.148, .027, .034), (.128, .023, .082), (.078, .021, .112), (.022, .020, .127), (-.040, .020, .131), (-.098, .021, .108)]
    up = 'body'
    for i in range(6): m.node(f'tail{i}', P[i], up=up); up = f'tail{i}'
    t = m.clay((-.13, -.005, -.05), (.18, .06, .16), .0034); t.chain(P, [.022, .021, .0205, .020, .019, .018, .011], .004, 6)
    S = spline(P, 12); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=1))]
    def ring(V): i = ((V[:, None] - S[None]) ** 2).sum(2).argmin(1); return np.where(L[i] > L[-1] - .035, .32, .42 + .75 * p_sm(-.2, .5, np.sin(L[i] * 150)))
    m.mesh('m_tail', t, 'furTabby', 560, [], {'furTabby': ring}, P_ID)
    m.finish()
