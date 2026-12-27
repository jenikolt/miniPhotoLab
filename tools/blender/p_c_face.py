# p_c_face.py — голова. Местные оси: y = 0 — линия глаз, x = 0 — середина, z = 0 — плоскость ушей, лицо к +Z; метры (высота головы около .23).
# Веко — скорлупа на оси глаза под кожей: край выреза над ним даёт складку. Рот, щёки, брови двигает игра весами вокруг узлов mL, ckL, browL, jaw.
P_FACE = dict(
    tris=12500,     wide=1.0, jaw=1.0, chin=1.0, chin_y=0.0, cheek=1.0, age=0.0, male=0.0, child=0.0, full=0.0,
    ex=.0322, eye=.0176, open=1.0, lid=22.0, iris=(.30, .27, .16), iris_r=.0072, tilt=1.0, crease=1.0,
    nose_w=1.0, nose_l=0.0, nose_z=0.0, bridge=0.0, tip=1.0,
    mouth_w=1.0, lip=1.0, mouth_y=0.0, corner=0.0,
    brow_y=0.0, brow_w=1.0, brow_arch=1.0, brow_tone=1.0, brow_mat='hairBrown', skin='skinPale', neck_r=.037, neck_y=-.2, lips='lips', lips_tone=1.0, ears=1.0, flush=1.0, lash=1.0)

def p_head(man, fr, **o):
    """Лепит голову в рамке fr. Возвращает параметры и лепку черепа (для волос, усов, шляп)."""
    k = {**P_FACE, **o}; g = type('K', (), k)
    W, J, A, CH = g.wide, g.jaw, g.age, g.child
    cy = -.099 + g.chin_y              # середина подбородка
    my = -.0655 + g.mouth_y            # линия рта
    ny = -.037 - g.nose_l              # кончик носа
    ez = .0665
    man.node('head', (0, -.045, -.002), fr, 'neck')
    c = man.clay((-.112, g.neck_y - .01, -.125), (.112, .135, .15), .00135, fr)
    c.ell((0, .036, -.01), (.0745 * W, .083, .0945))
    c.ell((0, .046, .031), (.0605 * W, .054, .057), .03)
    c.ell((0, -.034, .031), (.0565 * W, .067, .057), .03)
    for s in (-1, 1):
        # челюсть и скулы
        c.chain([(s * .046 * J, -.046, .012), (s * .034 * J, -.077, .043), (s * .011 * J * g.chin, cy + .002, .0715)], [.0155, .0145, .0135], .026, 5)
        c.ell((s * .041 * W, -.024, .0565), (.0215, .0165 * (1 + .1 * CH), .0185 * g.cheek), .03)
        if g.full: c.ell((s * .036 * W, -.05, .058), (.022, .023, .02 + g.full * .01), .022)
        c.ell((s * .0455 * W, .0165, .062), (.021, .012, .016), .02)
        c.ell((s * .0495 * W, .014, .040), (.0155, .034, .030), .022)               # висок
    c.ell((0, cy, .0775 + .003 * g.male), (.0155 * g.chin, .0125, .0125), .016)
    c.ell((0, my - .002, .0745), (.0285, .024, .019), .018)                     # валик вокруг рта
    # надбровье, глазницы
    c.chain([(-.046, .0175, .0655), (-.024, .0215, .0785), (0, .0185, .0815), (.024, .0215, .0785), (.046, .0175, .0655)], [.007, .009, .008, .009, .007], .014, 4)
    if g.male: c.chain([(-.04, .021, .07), (-.02, .021, .084), (0, .017, .083), (.02, .021, .084), (.04, .021, .07)], .0085, .012, 4)
    for s in (-1, 1): c.ell((s * (g.ex + .0005), -.0005, .098), (.0205, .0145, .0185), .0145, op='-')
    # нос: спинка, кончик, крылья
    nz = g.nose_z; nw = g.nose_w
    c.chain([(0, .012, .0795 + g.bridge), (0, -.008, .0885 + g.bridge + nz * .4), (0, ny + .004, .1015 + nz)], [.0062 * nw, .0058 * nw, .0072 * nw], .0125, 5)
    c.ell((0, ny - .0005, .1025 + nz), (.0088 * nw * g.tip, .0078 * g.tip, .0085), .006)
    for s in (-1, 1):
        c.ell((s * .0116 * nw, ny - .0045, .0925 + nz * .6), (.0066 * nw, .0064, .0094), .006)
        c.ell((s * .0155 * nw, ny - .001, .0935 + nz * .4), (.0022, .0045, .004), .004, op='-')
    c.ell((0, ny - .0085, .0985 + nz * .8), (.0042, .003, .0085), .005)          # перегородка
    for s in (-1, 1): c.ell((s * .0066 * nw, ny - .0105, .0965 + nz * .7), (.0034 * nw, .003, .0052), .0018, rz=s * 18, op='-')
    # губы
    w, L = .0232 * g.mouth_w, g.lip
    ly = lambda x: my + g.corner * (x / w) ** 2
    lz = .0985
    c.ell((0, my + .0125, .0995), (.0028, .0065, .0035), .004, op='-')           # желобок под носом
    for s in (-1, 1):
        c.chain([(s * w, ly(w) + .0002, lz - .0125), (s * w * .62, my + .0032 * L, lz - .0052), (s * w * .2, my + .0052 * L, lz - .0008), (0, my + .0040 * L, lz - .0012)], [.0014, .0034 * L, .0042 * L, .0038 * L], .0028, 5)
        c.chain([(s * w * .95, ly(w) - .0008, lz - .0125), (s * w * .52, my - .0052 * L, lz - .0052), (0, my - .0062 * L, lz - .0022)], [.0014, .0042 * L, .0056 * L], .0028, 5)
    c.ell((0, my - .0165 * (.6 + .4 * L), .0965), (.0165, .0048, .0068), .007, op='-')   # ямка под губой
    P = [(s, ly(s) - .0004 * math.cos(s / w * 5), lz + .003 - .0125 * abs(s / w) ** 1.7) for s in np.linspace(-w * 1.03, w * 1.03, 13)]
    c.chain(P, [.0009] + [.0015] * 11 + [.0009], .0014, 2, op='-')
    c.chain([np.array(p) - (0, 0, .003) for p in P], .0010, .001, 1, op='-')
    # возраст: носогубные складки, мешки, щёки ниже
    if A:
        for s in (-1, 1):
            c.chain([(s * .0185 * nw, ny + .001, .0905), (s * .0265, ny - .013, .0895), (s * .0305, my + .002, .083)], [.0016, .0024 * A + .0008, .0012], .007, 4, op='-')
            c.chain([(s * .030, my - .006, .0815), (s * .0285, my - .019, .078)], [.0016 * A + .0006, .001], .006, 2, op='-')
            c.chain([(s * (g.ex - .013), -.0115, .087), (s * g.ex, -.0155, .086), (s * (g.ex + .014), -.0125, .078)], [.0008, .0015 * A, .0008], .004, 4, op='-')
            c.ell((s * .041, my - .008, .053), (.014, .014, .016), .014)
        for y in (.05, .061): c.chain([(-.028, y - .001, .0868), (0, y + .001, .091), (.028, y - .001, .0868)], .0010 * A, .003, 4, op='-')
    # уши
    if g.ears:
        for s in (-1, 1):
            E = lambda x, y, z: (s * (.0725 * W + x), y - .012, z - .008)
            c.ell(E(.002, 0, 0), (.0058, .0275 * g.ears, .0165), .006, ry=s * 22, rx=-8)
            c.chain([E(.0065, -.004, .010), E(.0085, .016, .0085), E(.0115, .0255, -.004), E(.0115, .013, -.0155), E(.0085, -.008, -.012), E(.005, -.024, -.001)], [.0022, .0027, .0029, .0029, .0026, .0046], .004, 5)
            c.ell(E(.0085, .003, .001), (.0045, .0125, .0072), .005, ry=s * 22, op='-')
    # шея
    c.chain([(0, -.05, -.022), (0, -.115, -.020), (0, g.neck_y + .01, -.024), (0, g.neck_y - .03, -.026)], [g.neck_r * 1.05, g.neck_r, g.neck_r * 1.03, g.neck_r * 1.12], .022, 4)
    if g.male: c.ell((0, -.142, .0165), (.008, .011, .01), .012)
    else:
        for s in (-1, 1): c.chain([(s * .040, -.07, -.022), (s * .023, -.135, .003), (s * .009, g.neck_y, .011)], [.008, .0065, .005], .016, 4)
    # глаза: скорлупа кожи, полость, разрез
    R = g.eye; Z = ez - (R - .0162) * .6
    a = .0136 * R / .0162
    def almond(X, Y, s):
        u = (X * s - g.ex) / a; t = np.clip(1 - u * u, 0, 1)
        y0 = (.0002 + .0014 * u) * g.tilt
        top = y0 + (.0098 * g.crease * R / .0162) * t ** .62 * (1 - .10 * u); bot = y0 - .0056 * R / .0162 * t ** .72 * (1 + .12 * u)
        return top, bot, u
    for s in (-1, 1):
        E = (s * g.ex, 0, Z)
        c.ell(E, R + .0041, .0062)
        def hole(X, Y, Zz, s=s):
            top, bot, u = almond(X, Y, s)
            q = np.maximum(np.maximum(Y - top, bot - Y) * .75, (np.abs(u) - 1) * a)
            return np.maximum(q, Z * .7 - Zz)
        e = np.array(E)
        c.cut(hole, e - (.022, .016, .02), e + (.022, .018, .045), .0012)
        c.ell(E, R + .0014, .0006, op='-')
    # ----- раскраска -----
    c.smooth(1)
    up = p_line([(-w * 1.04, ly(w)), (-w * .62, my + .0062 * L), (-w * .2, my + .0098 * L), (0, my + .0078 * L), (w * .2, my + .0098 * L), (w * .62, my + .0062 * L), (w * 1.04, ly(w))])
    dn = p_line([(-w * 1.04, ly(w)), (-w * .55, my - .0092 * L), (0, my - .0122 * L), (w * .55, my - .0092 * L), (w * 1.04, ly(w))])
    lipm = lambda V: np.where(V[:, 2] > .06, np.minimum(up(V[:, 0]) - V[:, 1], V[:, 1] - dn(V[:, 0])), -1.0)
    by, ba, bw = .0245 + g.brow_y, .0042 * g.brow_arch, g.brow_w
    br = [p_near([(s * .0135, by - .0012), (s * .025, by + .0012 + ba * .4), (s * .039, by + ba), (s * .0545, by - .0052)], [.0014 * bw, .0022 * bw, .0018 * bw, .0003]) for s in (-1, 1)]
    brow = lambda V: np.where(V[:, 2] > .02, np.maximum(br[0](V), br[1](V)), -1.0)
    if bw: c.push(lambda X, Y, Zz: .0009 * np.clip(p_flat(brow, X, Y, Zz) / .0012 + .5, 0, 1) * (1 + .5 * np.sin(X * 2600 + np.abs(X) * 900 - Y * 1500)), (-.06, .0, .03), (.06, .05, .11))
    def near_eye(V):
        q = np.stack([np.linalg.norm((V - (s * g.ex, 0, Z + .012)) / (1.25, 1, 1), axis=1) for s in (-1, 1)]).min(0); return 1 - p_sm(.016, .027, q)
    def keep(V):
        m = np.linalg.norm((V - (0, my, .095)) / (1.5, 1, 1), axis=1); n = np.linalg.norm(V - (0, ny - .004, .098), axis=1)
        q = np.maximum.reduce([near_eye(V), 1 - p_sm(.012, .026, m), .8 * (1 - p_sm(.012, .026, n)), .55 * (V[:, 2] > .0), .75 * (np.abs(V[:, 0]) > .070 * W) * (V[:, 1] > -.06), 1 - p_sm(.003, .008, -brow(V))])
        return np.where(V[:, 1] < -.12, .1, q)
    def skin(V):
        X, Y, Zz = np.abs(V[:, 0]), V[:, 1], V[:, 2]
        T = np.ones((len(V), 3))
        def mix(m, col): T[:] = T * (1 - m[:, None]) + T * m[:, None] * np.array(col)
        q = lambda x, y, z, r: np.exp(-(((X - x) / r[0]) ** 2 + ((Y - y) / r[1]) ** 2 + ((Zz - z) / .03) ** 2))
        mix(.75 * g.flush * q(.043, -.03, .07, (.019, .016)), (1.02, .80, .78))
        mix(.6 * g.flush * q(0, ny, .103, (.011, .01)), (1.02, .84, .82))
        mix(.5 * q(0, cy, .09, (.016, .01)), (1.02, .9, .88))
        mix(.45 * np.exp(-((X - .078) / .012) ** 2) * (np.abs(Zz + .008) < .03), (1.02, .8, .78))
        top, bot, u = almond(X, Y, 1)
        fr_ = (Zz > .05) & (np.abs(u) < 1.35)
        mix(.55 * fr_ * np.exp(-((Y - top - .002) / .0055) ** 2) * (Y > 0), (.86, .74, .70))       # тень века
        mix((.42 + .4 * A) * fr_ * np.exp(-((Y - bot + .0045) / .0045) ** 2) * (Y < 0), (.90, .80, .79))
        rim = np.stack([np.linalg.norm(V - (s * g.ex, 0, Z), axis=1) for s in (-1, 1)]).min(0)
        mix(.9 * (1 - p_sm(R + .0022, R + .0040, rim)), (.62, .46, .42))      # срез века и слизистая
        mix(.75 * g.lash * fr_ * (np.abs(u) < 1.12) * np.exp(-((Y - bot) / .0009) ** 2), (.55, .40, .36))      # нижние ресницы
        return T
    def lips(V):
        t = np.clip((np.abs(V[:, 1] - my - .0004)) / .003, 0, 1)
        return (np.array(g.lips_tone, float) * np.ones(3))[None] * ((.55 + .45 * t) * (1 - .18 * np.exp(-((np.abs(V[:, 0]) - w) / .004) ** 2)))[:, None]
    man.mesh('m_head', c, g.skin, g.tris, [(lipm, g.lips), (brow, g.brow_mat)] if bw else [(lipm, g.lips)],
        {g.skin: skin, g.lips: lips, g.brow_mat: lambda V: np.full(len(V), g.brow_tone)}, fr, 0, keep, 1)
    # ----- глаза и веки -----
    S = 26
    for s, n in ((1, 'L'), (-1, 'R')):
        E = np.array((s * g.ex, 0, Z)); F = P_Frame(fr.P(E)); F.R = fr.R.copy(); F.k = fr.k
        man.node('eye' + n, (0, 0, 0), F, 'head'); man.node('lid' + n, (0, 0, 0), F, 'head')
        ir = math.asin(g.iris_r / .0162); q = np.array(g.iris)
        ang = [0, ir * .40, ir * .44, ir * .62, ir * .84, ir * .96, ir * 1.05, ir * 1.35, 1.05, 1.5, 2.1]
        col = [(.012,) * 3, (.012,) * 3, q * .7, q * 1.05, q * .95, q * .30, (.50, .46, .40), (.74, .70, .60), (.72, .67, .57), (.66, .52, .45), (.6, .4, .35)]
        V, T, Fc = [(0, 0, R)], [np.array(col[0])], []
        for i, t in enumerate(ang[1:]):
            for j in range(S):
                b = 2 * PI * j / S; V.append((R * math.sin(t) * math.cos(b), R * math.sin(t) * math.sin(b), R * math.cos(t)))
                m = 1 + .45 * max(0, -math.sin(b)) * (2 <= i <= 3); T.append(np.array(col[i + 1]) * m)
        for j in range(S): Fc.append((0, 1 + j, 1 + (j + 1) % S))
        for i in range(len(ang) - 2):
            for j in range(S):
                p0, p1, p2, p3 = 1 + i * S + j, 1 + i * S + (j + 1) % S, 1 + (i + 1) * S + (j + 1) % S, 1 + (i + 1) * S + j; Fc += [(p0, p3, p2), (p0, p2, p1)]
        V, T = np.array(V), np.array(T)
        man.raw('eye' + n, V, unit(V), Fc, ['eyeWhite'] * len(Fc), {'eyeWhite': lambda _, T=T: T}, F)
        # блик окна: стоит на месте, пока глаз поворачивается
        d = unit(np.array((.30, .33, .93))); u1 = unit(np.cross((0, 1, 0), d)); u2 = np.cross(d, u1)
        B = [E + d * (R + .00045)] + [E + unit(d * R + (u1 * math.cos(b) * .85 + u2 * math.sin(b) * 1.15) * .0020 * R / .0162) * (R + .00035) for b in np.arange(10) * PI / 5]
        man.raw('head', B, [d] * 11, [(0, 1 + j, 1 + (j + 1) % 10) for j in range(10)], ['eyeWhite'] * 10, {'eyeWhite': lambda _: np.full(11, 1.95)}, fr, lit=1)
        # верхнее веко: скорлупа от края назад
        th = g.lid * g.open; RL = R + .0010
        phi = np.radians([th - 1, th, th + 5, th + 7, th + 18, th + 34, th + 55, th + 80]); rr = [R + .0002, RL, RL, RL, RL, RL, RL, RL]
        X = np.radians(np.linspace(-72, 72, 21)); V, T, Fc = [], [], []
        for i, (f, r) in enumerate(zip(phi, rr)):
            for x in X:
                V.append((r * math.sin(x), r * math.cos(x) * math.sin(f), r * math.cos(x) * math.cos(f)))
                T.append((.10, .07, .06) if i < 3 and g.lash > .5 else (.62, .48, .44) if i < 3 else (.93, .84, .81))
        n_ = len(X)
        for i in range(len(phi) - 1):
            for j in range(n_ - 1): q0 = i * n_ + j; Fc += [(q0, q0 + 1, q0 + n_ + 1), (q0, q0 + n_ + 1, q0 + n_)]
        V, T = np.array(V), np.array(T)
        man.raw('lid' + n, V, unit(V), Fc, [g.skin] * len(Fc), {g.skin: lambda _, T=T: T}, F)
        # ресницы: лента вдоль края века, длиннее к виску
        if g.lash > .5:
            V, Fc = [], []; f = math.radians(th + .5)
            for x in np.radians(np.linspace(-58, 66, 17) * s):
                u = x * s; l = (.0012 + .0030 * p_sm(-.9, 1.05, u)) * g.lash; d = np.array((math.sin(x), math.cos(x) * math.sin(f), math.cos(x) * math.cos(f)))
                V += [d * (RL - .0003), d * (RL + .0005) + (0, .0004, 0), d * RL + np.array((s * .55 * l * p_sm(-.2, 1, u), l * .35, l * .95))]
            for j in range(16):
                for a_, b_ in ((0, 2), (1, 2)):
                    q0 = j * 3; t = [(q0 + a_, q0 + b_, q0 + 3 + b_), (q0 + a_, q0 + 3 + b_, q0 + 3 + a_)]; Fc += t if (a_ == 1) == (s > 0) else [z[::-1] for z in t]
            man.raw('lid' + n, V, unit(np.array(V)), Fc, ['hairDark'] * len(Fc), {'hairDark': lambda V: np.full(len(V), .7)}, F)
        man.node('m' + n, (s * w, ly(w), lz - .01), fr, 'head'); man.node('ck' + n, (s * .042, -.036, .07), fr, 'head'); man.node('brow' + n, (s * .034, by, .078), fr, 'head')
    man.node('jaw', (0, -.022, .0), fr, 'head')
    g.my, g.w, g.lz, g.ny, g.cy, g.by = my, w, lz, ny, cy, by
    return g, c

def p_flat(f, X, Y, Z):
    X, Y, Z = np.broadcast_arrays(X, Y, Z)
    return f(np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)).reshape(X.shape)
