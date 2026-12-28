# np_b_sol.py — Сол, печатник: лысая макушка с седыми кудрями, очки на лбу, голубая рубашка с закатанными рукавами, фартук, подтяжки.
@n_person('sol')
def sol(p):
    m = n_man(p, 'sol'); a = N_Arm(1.337, 1.03, .176); L = (.092, .865, .475, .085, -.008, .004, -.022)
    n_bones(m, a, .895, 1.03, 1.17, (0, 1.408, -.018), L, 1.07)
    fr = P_Frame((0, 1.572, .030), rx=4, k=1.05)
    # рубашка: сутуловатая спина, живот
    c = m.clay((-.26, .80, -.24), (.26, 1.47, .25), .0044)
    c.chain([(0, .85, -.008), (0, .96, .004), (0, 1.06, .020), (0, 1.17, .014), (0, 1.27, -.002), (0, 1.335, -.016)], [.140, .152, .166, .168, .162, .134], .03, 5, flat=((0, 0, 1), 1.28))
    for s in (-1, 1):
        c.cap((s * .05, 1.362, -.020), (s * .172, 1.334, -.012), .052, .050, .05); c.ell((s * .070, 1.215, .070), (.075, .07, .05), .05); c.ell((s * .075, 1.24, -.075), (.075, .10, .055), .05)
    c.cap((0, 1.36, -.022), (0, 1.415, -.014), .054, .047, .03)
    c.push(lambda X, Y, Z: .0052 * p_sm(1.02, .92, Y) * np.sin(p_ang(X, Z) * 17 + 2 * np.sin(Y * 30)) + .0030 * p_wave((X, Y * .5, Z), 24, 3) - .0042 * np.abs(np.sin((Y - .5 * np.abs(X)) * 55 + 4 * X)) ** .6 * np.exp(-((Y - 1.22) / .10) ** 2) * p_sm(.05, .13, np.abs(X)))
    v = lambda V: np.where(V[:, 2] > 0, .42 * (V[:, 1] - 1.335) - np.abs(V[:, 0]), -1)      # расстёгнутый ворот
    c.push(lambda X, Y, Z: -.0035 * np.clip(p_flat(v, X, Y, Z) / .003, 0, 1))
    blue = n_flat(1.12, 'shirtBlue')
    m.mesh('m_torso', c, 'shirtBlue', 3800, [(v, 'cottonWhite')], blue)
    # отложной воротник
    U = np.linspace(-PI, PI, 41); ii, oo = [], []
    for q in U:
        f = abs(q) / PI; sx, cz = math.sin(q), math.cos(q)
        ii.append((.056 * sx + (.010 * np.sign(sx) if abs(q) < .35 else 0), 1.417 - .050 * math.exp(-(q / .55) ** 2) + .010 * f, .054 * cz - .014 + .012 * math.exp(-(q / .5) ** 2)))
        oo.append(n_collar(q, .098, 1.380, .084, -.018, .064, .42, .014))
    p_shawl(m, c, P_ID, 'm_torso', 'shirtBlue', ii, oo, .0075, .004, 3, None, n_flat(1.3, 'shirtBlue'))
    P, _ = n_front(c, [(0, y) for y in np.linspace(1.33, .98, 9)], .0016); m.prim('m_torso', lambda t: n_wire(t, 'shirtBlue', P, .0022), n_flat(.75, 'shirtBlue'))
    # штаны, ботинки
    lg = n_legs(m, L, 'woolGrey', (.092, .066, .056, .060), .168, 1.0, 1.22, n_flat(.62, 'woolGrey'), 4000, (.030, 'woolGrey', .004))
    n_shoes(m, L, 'leatherBrown', 1.10, .55, 8, laces='eyeDark')
    # фартук: полотно поверх рубашки и штанов, нагрудник на лямках
    ap = m.clay((-.24, .42, -.03), (.24, 1.29, .28), .0054); F_ = ((0, 0, 1), 1.28)
    G = np.meshgrid(*ap.ax, indexing='ij', sparse=True); Q = np.stack(np.broadcast_arrays(*G), -1).reshape(-1, 3).astype(float); hi = c.lo + (c.n - 1) * c.h
    ap.d = (c.at(np.clip(Q, c.lo, hi)) + np.linalg.norm(Q - np.clip(Q, c.lo, hi), axis=1) - .008).reshape(ap.d.shape).astype(np.float32)
    ap.chain([(0, .40, .020), (0, .62, .020), (0, .86, .014), (0, .98, .010), (0, 1.04, .010)], [.212, .206, .190, .180, .174], .03, 5, flat=F_)
    lim = lambda Y: np.where(Y > 1.03, .092 + .10 * np.clip((1.10 - Y) / .07, 0, 1) ** 1.5, .186)
    ap.d = np.maximum(ap.d, np.broadcast_to(np.maximum.reduce(np.broadcast_arrays(np.abs(G[0]) - lim(G[1]), G[1] - 1.265, .030 - G[2], .46 - G[1])), ap.d.shape)).astype(np.float32)
    ap.push(lambda X, Y, Z: (.010 * np.sin(X * 34 + 1.2 * np.sin(Y * 9)) + .006 * np.sin(X * 63 + 2)) * p_sm(.95, .55, Y) + .003 * p_wave((X, Y, Z), 22, 5))
    spot = lambda V: (1.45 - .5 * np.clip(p_blob((.05, .80, .16), (.05, .06, .2), .4, 40, 2)(V), 0, .6) - .5 * np.clip(p_blob((-.09, .68, .16), (.04, .09, .2), .4, 40, 5)(V), 0, .6) + .25 * p_wave(V, 18, 4))[:, None] * np.array((1.05, 1, .92))
    m.mesh('m_torso', ap, 'apron', 3000, [], {'apron': spot})
    P, N = p_ring(m, [(c, P_ID), (lg, P_ID)], lambda q: 1.018 - .012 * math.cos(q), 64, .010, (0, 0), P_ID, .3); p_ribbon(m, 'm_torso', P_ID, P, N, .022, 'apron', th=.002, up=(0, 1, 0), n=1, tone=n_flat(1.15, 'apron'))
    for s in (-1, 1):      # лямка от нагрудника за шею, крест подтяжек виден на спине
        A = [(s * .082, 1.255), (s * .078, 1.30), (s * .070, 1.345)]; Q, _ = n_front(c, A, .011); Q = np.vstack([Q, c.snap(np.array([(s * .068, 1.385, -.01), (s * .066, 1.385, -.040)]), 8) + (0, .002, 0)])
        Q = spline(Q, 5); p_ribbon(m, 'm_torso', P_ID, Q, unit(Q - (0, 1.25, -.01)), .018, 'apron', th=.002, n=1, tone=n_flat(1.1, 'apron'))
        B = np.array([(s * .100, 1.02, -.13), (s * .085, 1.12, -.15), (s * .070, 1.24, -.15), (s * .085, 1.34, -.09), (s * .095, 1.375, -.03)]); B = spline(B, 5); B = c.snap(B, 12); nn = c.normals(B)
        p_ribbon(m, 'm_torso', P_ID, B + nn * .002, nn, .026, 'leatherBrown', th=.002, up=(1, 0, 0), n=1, tone=n_flat(.8, 'leatherBrown'))
    P, _ = n_front(ap, [(x, .885 - .02 * math.cos(x * 18)) for x in np.linspace(-.105, .105, 9)], .002); m.prim('m_torso', lambda t: n_wire(t, 'apron', P, .0028), n_flat(.8, 'apron'))      # край кармана
    # закатанные рукава, голые предплечья
    for s in (-1, 1):
        n_sleeve(m, a, s, 'shirtBlue', (.052, .056, .051, .049, .047), .18, blue, 1000)
        for j in range(2): n_cuff(m, a, s, 'shirtBlue', .11 + .06 * j, .0500 - .0015 * j, .030, n_flat(1.25 - .2 * j, 'shirtBlue'), .006)
        n_hand(m, a, s, 'skinOlive', 1.08, 1.12, .8, (.040, .034, .0275), 3000, (1.08, 1.12, 1.18))
    # голова
    g, k = p_head(m, fr, tris=N_HEAD, male=1.0, age=.85, skin='skinOlive', pale=(1.10, 1.14, 1.20), wide=1.05, jaw=1.10, chin=1.15, full=.75, cheek=1.02, hump=.0032, nose_w=1.26, nose_l=.0075, nose_z=.0060, bridge=.003, tip=1.12, lip=.62, mouth_w=1.04, corner=-.0006,
        lip_col=(.86, .60, .58), stubble=.6, iris=(.10, .07, .045), iris_r=.0068, eye=.0168, lid=18, lash=.3, brow_mat='hairGrey', brow_tone=.62, brow_w=2.3, brow_arch=.55, brow_y=-.002, brow_n=80, neck_r=.047, neck_y=-.19, ears=1.18, flush=.8)
    # седые кудри вокруг лысины
    edge = lambda X, Y, Z: np.maximum.reduce([Y - .052 - .35 * np.clip(-Z - .02, 0, .1) * 0 - .010 * np.sin(Z * 70), -.066 - Y - .30 * np.clip(Z + .05, 0, .2), Z - .022 - .25 * np.clip(Y, -.03, .05), .058 - np.sqrt(X * X + np.clip(-Z, 0, 1) ** 2) + 0 * Y, -(np.abs(X) - .078) * 0 - 1 + 0 * Y])
    h = m.clay((-.115, -.10, -.135), (.115, .075, .05), .0021, fr); n_union(h, [(k, .0080)], edge); h.push(lambda X, Y, Z: .0058 * p_wave((X, Y, Z), 95, 4)); m.mesh('m_hair', h, 'hairGrey', 1800, [], {'hairGrey': lambda V: .92 + .25 * p_wave(V, 120, 2), '_s': lambda V: V[:, 1] * 2}, fr, 0)
    R = random.Random(4)
    for i in range(88):
        t = R.uniform(-1, 1); q = PI - abs(t) ** .85 * 1.86; s = 1 if t > 0 else -1; y = R.uniform(-.056, .050) if q > 1.7 else R.uniform(-.012, .046)
        d = np.array((s * math.sin(q), 0, math.cos(q))); o = np.array((0, y, -.012)); T = np.linspace(.13, .04, 90); r = T[(k.at(o + d * T[:, None]) < 0).argmax()]; S = o + d * (r + .007); u = unit(np.cross((0, 1, 0), d)); w = R.uniform(.0085, .0135); a0 = R.uniform(0, 6)
        P = [S + (u * math.cos(b) + np.array((0, 1, 0)) * math.sin(b)) * w * (1 - .5 * j / 7) + d * (.0015 + .0012 * j) for j, b in enumerate(np.linspace(a0, a0 + R.choice((-1, 1)) * 4.6, 8))]
        p_lock(m, fr, 'hairGrey', P, R.uniform(.0056, .0085), seg=5, sides=4, flat=1.4, out=d, tone=(.72, 1.18), tip=.45, root=.55, seed=i * .7, at=.4)
    # очки на лбу
    z = p_on(k, 0, .060)[0][2]; q = P_Frame(fr.P((0, .064, z + .010)), rx=-34); q.R = fr.R @ np.array(rot(rx=-34).to_3x3()); q.k = fr.k
    m.prim('head', lambda t: n_frames(t, 'bakelite', (0, 0, 0), .0215, .0085, 1.06, .0023), n_flat(1.3, 'bakelite'), q)
    m.prim('head', lambda t: [t.tube('bakelite', spline([(s * .054, .066, z + .000), (s * .074, .046, .040), (s * .081, .020, -.004)], 5), .0019, 5) for s in (-1, 1)], n_flat(1.3, 'bakelite'), fr)
    # в правой руке кружок на проволоке: виден, только когда печатает
    _, _, H = a.side(-1); d, n = a.hand(-1); F = P_Frame(H); F.R = n_basis(d, n); m.node('tool', (.022, -.030, .085), F, 'handR')
    m.prim('tool', lambda t: (t.tube('steel', [(.02, -.028, .06), (.022, -.030, .10), (.024, -.022, .20), (.022, -.018, .30)], .0014, 5), t.cyl('enamelBlack', .021, .0016, .022, -.0188, .318, seg=18, b=0)), None, F)
    m.finish()
