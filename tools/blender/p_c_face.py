# p_c_face.py — голова. Местные оси: y = 0 — линия глаз, x = 0 — середина, z = 0 — плоскость ушей, лицо к +Z; метры (высота головы около .23).
# Веко — скорлупа на оси глаза под кожей: край выреза над ним даёт складку. Рот, щёки, брови двигает игра весами вокруг узлов mL, ckL, browL, jaw.
# Губы, румянец и подложка бровей — краска по вершинам кожи: край мягкий. Рот вылеплен чуть открытым и сомкнут сдвигом вершин: внутри полость и зубы.
P_FACE = dict(
    tris=15000,     wide=1.0, jaw=1.0, chin=1.0, chin_y=0.0, cheek=1.0, age=0.0, male=0.0, child=0.0, full=0.0,
    ex=.0322, eye=.0176, open=1.0, lid=22.0, iris=(.30, .27, .16), iris_r=.0072, tilt=1.0, crease=1.0,
    nose_w=1.0, nose_l=0.0, nose_z=0.0, bridge=0.0, tip=1.0, hump=0.0,
    mouth_w=1.0, lip=1.0, mouth_y=0.0, corner=0.0, stubble=0.0,
    brow_y=0.0, brow_w=1.0, brow_arch=1.0, brow_tone=1.0, brow_mat='hairBrown', brow_n=40, skin='skinPale', neck_r=.037, neck_y=-.2, lip_col=(.62, .27, .27), pale=(1.0, 1.09, 1.17), ears=1.0, flush=1.0, lash=1.0)

def p_head(man, fr, **o):
    """Лепит голову в рамке fr. Возвращает параметры и лепку черепа (для волос, усов, шляп)."""
    k = {**P_FACE, **o}; g = type('K', (), k)
    W, J, A, CH = g.wide, g.jaw, g.age, g.child
    cy = -.099 + g.chin_y              # середина подбородка
    my = -.0655 + g.mouth_y            # линия рта
    ny = -.037 - g.nose_l              # кончик носа
    ez = .0665
    man.node('head', (0, -.045, -.002), fr, 'neck')
    c = man.clay((-.112, g.neck_y - .01, -.125), (.112, .135, .15), .00115, fr)
    c.ell((0, .036, -.01), (.0745 * W, .083, .0945))
    c.ell((0, .046, .031), (.0605 * W, .054, .057), .03)
    c.ell((0, -.034, .031), (.0560 * W, .067, .0565), .03)
    for s in (-1, 1):
        # челюсть мягкой дугой, скула от носа к уху, яблоко щеки
        c.chain([(s * .049 * J, -.040, .006), (s * .041 * J, -.066, .028), (s * .0255 * J, -.085, .052), (s * .010 * J * g.chin, cy + .002, .071)], [.0150, .0150, .0145, .0135], .030, 5)
        c.chain([(s * .026 * W, -.0275, .0735), (s * .041 * W, -.0205, .0635), (s * .055 * W, -.010, .0430), (s * .066 * W, -.004, .018)], [.0105 * g.cheek, .0125 * g.cheek, .0105 * g.cheek, .0075], .024, 5)
        c.ell((s * .0315 * W, -.0350, .0690), (.0165, .0155, .0140 + .0030 * CH), .022)
        if g.full: c.ell((s * .038 * W, -.050, .056), (.022, .024, .02 + g.full * .01), .026)
        c.ell((s * .0455 * W, .0165, .062), (.021, .012, .016), .02)
        c.ell((s * .0495 * W, .014, .040), (.0155, .034, .030), .022)               # висок
        c.ell((s * .0195, -.030, .0790), (.0100, .0150, .0100), .014)               # щека у носа: без ямы
    c.ell((0, cy, .0765 + .003 * g.male), (.0165 * g.chin, .0130, .0130), .022)
    if g.male: [c.ell((s * .0075, cy - .001, .0855), (.0075, .0085, .0055), .010) for s in (-1, 1)]
    c.ell((0, my - .002, .0745), (.0270, .024, .0172), .024)                    # валик вокруг рта
    # надбровье, глазницы
    c.chain([(-.046, .0175, .0655), (-.024, .0215, .0780), (0, .0185, .0805), (.024, .0215, .0780), (.046, .0175, .0655)], [.007, .009, .008, .009, .007], .016, 4)
    if g.male: c.chain([(-.04, .021, .07), (-.02, .021, .084), (0, .017, .083), (.02, .021, .084), (.04, .021, .07)], .0085, .012, 4)
    for s in (-1, 1):
        c.ell((s * (g.ex + .0005), -.0005, .098), (.0205, .0145, .0185), .0165, op='-')
        c.ell((s * .0165, .0040, .0945), (.0065, .0085, .0080), .010, op='-')       # внутренний угол глазницы: переносица тоньше
    c.smooth(5)      # крупные массы без граней на стыках
    # нос: спинка, округлый кончик, крылья с бороздой, перегородка, ноздри
    nz = g.nose_z; nw = g.nose_w; tz = .1020 + nz
    c.chain([(0, .012, .0795 + g.bridge), (0, -.006, .0868 + g.bridge + nz * .4 + g.hump), (0, ny + .013, .0935 + nz * .7 + g.bridge * .5 + g.hump), (0, ny + .004, tz - .0035)], [.0052 * nw, .0050 * nw, .0056 * nw, .0068 * nw], .0115, 5)
    for s in (-1, 1): c.ell((s * .0056 * nw, ny + .013, .0845 + nz * .5), (.0052, .0160, .0085), .012)
    c.ell((0, ny, tz), (.0084 * nw * g.tip, .0076 * g.tip, .0078 * g.tip), .008)
    for s in (-1, 1):
        c.ell((s * .0036 * nw * g.tip, ny - .0008, tz + .0026), (.0052 * nw, .0054, .0052), .006)
        c.ell((s * .0104 * nw, ny - .0036, .0930 + nz * .6), (.0054 * nw, .0054, .0084), .0055)
        c.chain([(s * .0150 * nw, ny + .0026, .0930 + nz * .4), (s * .0164 * nw, ny - .0008, .0905 + nz * .4), (s * .0166 * nw, ny - .0050, .0885 + nz * .3)], [.0002, .0005, .0003], .0050, 5, op='-')
    c.ell((0, ny - .0075, .0982 + nz * .85), (.0036, .0034, .0082), .005)
    for s in (-1, 1): c.ell((s * .0066 * nw, ny - .0100, .0972 + nz * .75), (.0027 * nw, .0026, .0050), .0020, rz=s * 24, op='-')
    # губы
    w, L = .0232 * g.mouth_w, g.lip
    ly = lambda x: my + g.corner * (x / w) ** 2 - .0005 * np.cos(x / w * 5)
    lz = .0966
    c.ell((0, my + .0130, .0990), (.0026, .0065, .0034), .0035, op='-')          # желобок под носом и его валики
    for s in (-1, 1): c.chain([(s * .0036, ny - .0125, .0935), (s * .0044, my + .0070 * L + .0010, .0955)], [.0016, .0018], .005, 1)
    for s in (-1, 1):
        c.chain([(s * w, ly(w) + .0002, lz - .0130), (s * w * .62, my + .0036 * L, lz - .0050), (s * w * .22, my + .0058 * L, lz - .0004), (0, my + .0044 * L, lz - .0010)], [.0012, .0036 * L, .0047 * L, .0042 * L], .0030, 6)
        c.chain([(s * w * .95, ly(w) - .0008, lz - .0130), (s * w * .52, my - .0056 * L, lz - .0046), (0, my - .0066 * L, lz - .0016)], [.0012, .0045 * L, .0062 * L], .0030, 6)
        if not g.male: c.ell((s * w * 1.10, ly(w) - .0002, .0822), (.0016, .0024, .0035), .006, op='-')      # уголок рта
    c.ell((0, my - .0175 * (.6 + .4 * L), .0975), (.0150, .0040, .0055), .012, op='-')   # ямка под губой
    # возраст: складки от носа, мешки под глазами, морщины; у пожилых — ещё лапки, складки у рта, дряблые щёки
    if A:
        for s in (-1, 1):
            o = .0035 - .0021 * A; c.chain([(s * .0190 * nw, ny + .001, .0915 + o), (s * .0262, ny - .013, .0905 + o), (s * .0302, my + .004, .0845 + o)], [.0004, .0018, .0004], .009, 5, op='-')
            c.chain([(s * (g.ex - .013), -.0115, .087), (s * g.ex, -.0158, .0865), (s * (g.ex + .014), -.0125, .078)], [.0006, .0014 * A, .0006], .005, 5, op='-')
        for y, q in ((.048, 1.0), (.057, 1.0), (.066, .8)): c.chain([(-.036, y - .003, .0825), (-.022, y + .0004, .0885), (-.008, y - .0006, .0912), (.006, y + .0008, .0912), (.021, y - .0004, .0888), (.035, y - .0022, .0828)], np.array([.0003, .9, 1.1, 1.0, .9, .0003]) * .0013 * A * q, .0036, 5, op='-')
        for s in (-1, 1): c.chain([(s * .0046, .010, .0850), (s * .0052, .020, .0885)], [.0008 * A, .0004], .003, 2, op='-')
    if A > .6:
        for s in (-1, 1):
            c.chain([(s * .0272, my - .003, .0840), (s * .0300, my - .013, .0800), (s * .0285, my - .024, .0765)], [.0003, .0009 * A, .0003], .008, 5, op='-')
            c.ell((s * .041, my - .010, .053), (.014, .015, .016), .014)
            for a, l in ((14, .015), (-6, .017), (-24, .015)):
                q = np.array((s * (g.ex + .0195), -.001 + a * .00016, .0705)); d = np.array((s * math.cos(a * D2R), math.sin(a * D2R), -.95)); c.chain([q, q + d * l * .4, q + d * l * .8], [.0006, .0013 * A, .0003], .0022, 3, op='-')
            for i, y in enumerate((.0, -.006)): c.chain([(s * (g.ex - .010), -.0195 + y, .0875), (s * (g.ex + .004), -.0215 + y, .0850), (s * (g.ex + .016), -.0175 + y, .0745)], [.0002, .0011 * A, .0002], .0022, 4, op='-')
        for x in (-.012, -.007, .007, .012): c.chain([(x, my + .0125, .0975 - abs(x) * .3), (x * .92, my + .0075, .0985 - abs(x) * .3)], [.0002, .0006], .0016, 1, op='-')
    # уши: завиток, противозавиток, раковина, козелок, мочка
    if g.ears:
        for s in (-1, 1):
            q = g.ears; n_ = unit(np.array((s * .90, 0, .42))); f_ = unit(np.array((-s * .42, 0, .90)))      # наружу и вперёд
            O = np.array((s * (.0735 * W), -.012, -.010))
            E = lambda a, b, e: O + f_ * a * q + np.array((0, b * q, 0)) + n_ * e      # вперёд, вверх, наружу
            c.chain([E(.002, -.018, .001), E(.000, .0, .002), E(-.002, .018, .003)], [.009, .0135, .0135], .008, 3, flat=(n_, 1.7)); c.cap(E(-.004, -.004, -.006), E(-.004, .018, -.006), .010, .011, .008)
            c.chain([E(.0095, -.001, .0055), E(.0120, .010, .0070), E(.0090, .0225, .0085), E(-.0010, .0295, .0100), E(-.0115, .0245, .0110), E(-.0145, .0100, .0105), E(-.0115, -.0060, .0085), E(-.0050, -.0165, .0070)], [.0016, .0022, .0026, .0028, .0028, .0025, .0022, .0020], .0028, 5)
            c.ell(E(-.0005, -.0225, .0060), (.0050, .0068, .0055), .005)
            c.chain([E(.0010, .0170, .0070), E(-.0060, .0110, .0082), E(-.0070, .0000, .0075), E(-.0030, -.0090, .0065)], [.0014, .0022, .0022, .0018], .0030, 4)
            c.ell(E(.0010, .0010, .0085), (.0058, .0085, .0062), .0030, op='-')
            c.chain([E(-.0100, .0150, .0125), E(-.0112, .0040, .0122)], [.0012, .0010], .002, 2, op='-')
            c.ell(E(.0080, -.0035, .0060), (.0028, .0042, .0030), .0025)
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
    # ----- рот, раскраска, сетка -----
    c.smooth(2)
    gap = .0018        # половина щели при лепке; потом губы смыкаются
    def slot(X, Y, Zz):
        q = np.maximum(np.abs(Y - ly(np.clip(X, -w, w))) - gap * np.clip(1.02 - (X / w) ** 2, .02, 1) ** .25, np.abs(X) - w * .94); return np.maximum(q, lz - .017 - Zz)
    c.cut(slot, (-w, my - .006, lz - .02), (w, my + .006, .115), .0006)
    c.ell((0, my - .0005, lz - .0200), (w * .95, .0085, .0125), .002, op='-')
    top_ = p_line([(-w * 1.03, ly(w)), (-w * .62, my + .0068 * L), (-w * .2, my + .0108 * L), (0, my + .0086 * L), (w * .2, my + .0108 * L), (w * .62, my + .0068 * L), (w * 1.03, ly(w))])
    bot_ = p_line([(-w * 1.03, ly(w)), (-w * .55, my - .0100 * L), (0, my - .0130 * L), (w * .55, my - .0100 * L), (w * 1.03, ly(w))])
    lipm = lambda V: np.where((V[:, 2] > .06) & (np.abs(V[:, 0]) < w * 1.04), np.minimum(top_(V[:, 0]) - V[:, 1], V[:, 1] - bot_(V[:, 0])), -1.0)
    by, ba, bw = .0245 + g.brow_y, .0042 * g.brow_arch, g.brow_w
    bp = [(.0135, by - .0012), (.025, by + .0012 + ba * .4), (.039, by + ba), (.0545, by - .0052)]; bh = [.0014 * bw, .0022 * bw, .0018 * bw, .0004]
    br = [p_near([(s * x, y) for x, y in bp], bh) for s in (-1, 1)]
    brow = lambda V: np.where(V[:, 2] > .02, np.maximum(br[0](V), br[1](V)), -1.0)
    if bw: c.push(lambda X, Y, Zz: .0007 * np.clip(p_flat(brow, X, Y, Zz) / .003 + .6, 0, 1), (-.06, .0, .03), (.06, .05, .11))
    def near_eye(V):
        q = np.stack([np.linalg.norm((V - (s * g.ex, 0, Z + .012)) / (1.25, 1, 1), axis=1) for s in (-1, 1)]).min(0); return 1 - p_sm(.016, .027, q)
    def keep(V):
        m = np.linalg.norm((V - (0, my, .095)) / (1.5, 1, 1), axis=1); n = np.linalg.norm(V - (0, ny - .004, .098), axis=1)
        q = np.maximum.reduce([near_eye(V), 1 - p_sm(.012, .026, m), 1 - p_sm(.013, .026, n), .60 * (V[:, 2] > .0), .85 * (np.abs(V[:, 0]) > .066 * W) * (V[:, 1] > -.05) * (V[:, 1] < .03) * (V[:, 2] < .02)])
        return np.where(V[:, 1] < -.12, .1, q)
    HB = np.array(P_LIN(g.brow_mat)) / np.array(P_LIN(g.skin)) * g.brow_tone
    def skin(V):
        X, Y, Zz = np.abs(V[:, 0]), V[:, 1], V[:, 2]
        T = np.ones((len(V), 3)) * g.pale; T *= 1 + .035 * p_wave(V, 55, 3)[:, None] * (.4, 1, 1.1) + .025 * p_wave(V, 160, 8)[:, None] * (.4, 1, 1)
        P_ = np.array(g.pale)
        def mix(m, col): m = np.clip(m, 0, 1); T[:] = T * (1 - m[:, None]) + T * m[:, None] * np.array(col)
        q = lambda x, y, z, r, d=.03: np.exp(-(((X - x) / r[0]) ** 2 + ((Y - y) / r[1]) ** 2 + ((Zz - z) / d) ** 2))
        F_ = g.flush
        mix(.80 * F_ * q(.040, -.029, .07, (.017, .014)), (1.02, .76, .74))
        mix(.60 * F_ * q(0, ny - .001, .103, (.012, .010)), (1.02, .78, .76))
        mix(.45 * F_ * q(.016 * nw, ny - .003, .092, (.004, .006)), (1.0, .74, .72))
        mix(.45 * q(0, cy, .09, (.016, .01)), (1.02, .86, .85))
        mix(.40 * q(0, .055, .09, (.04, .018)), (1.01, .95, .93))
        mix(.75 * p_sm(.066 * W, .076 * W, X) * (Zz < .012) * (np.abs(Y + .012) < .036), (1.03, .74, .72))            # уши теплее
        mix(.50 * (1 - p_sm(.0018, .0042, np.sqrt((X - .0066 * nw) ** 2 + (Y - ny + .0105) ** 2))) * (Zz > .088) * (Y < ny - .005), (.52, .30, .28))     # ноздри
        mix(.30 * np.exp(-((lipm(V) + .003) / .004) ** 2), (.98, .90, .90))
        if g.stubble: mix(g.stubble * p_sm(ny - .004, my, Y) * 0 + g.stubble * p_sm(-.034, -.052, Y + .25 * np.clip(.05 - X, -.02, .05)) * p_sm(-.135, -.112, Y) * (Zz > -.005), (.72, .80, .90))
        if A > .6:      # возрастные пятна и сеточка
            for x, y, r in ((.047, .036, .004), (-.052, .020, .003), (.044, -.040, .003), (-.040, .052, .0035), (.030, .060, .0025)): mix(.35 * np.exp(-(((V[:, 0] - x) / r) ** 2 + ((Y - y) / r) ** 2)) * (Zz > .02), (.80, .66, .58))
        tp, bt, u = almond(X, Y, 1); fr_ = (Zz > .05) & (np.abs(u) < 1.35)
        mix(.50 * fr_ * np.exp(-((Y - tp - .002) / .0055) ** 2) * (Y > 0), (.90, .76, .73))       # тень века
        mix((.34 + .4 * A) * fr_ * np.exp(-((Y - bt + .0050) / .0045) ** 2) * (Y < 0), (.90, .80, .82))
        rim = np.stack([np.linalg.norm(V - (s * g.ex, 0, Z), axis=1) for s in (-1, 1)]).min(0)
        mix(.9 * (1 - p_sm(R + .0020, R + .0040, rim)), (.93, .66, .62))      # срез века и слизистая
        mix(.55 * g.lash * fr_ * (np.abs(u) < 1.1) * np.exp(-((Y - bt + .0006) / .0008) ** 2), (.62, .48, .45))      # нижние ресницы
        def lay(m, col): m = np.clip(m, 0, 1)[:, None]; T[:] = T * (1 - m) + np.array(col) * m
        lay(.72 * p_sm(-.0016, .0018, brow(V)), HB * .7 + .3 * P_)
        l = lipm(V); C_ = np.array(g.lip_col) * P_
        lay(.94 * p_sm(-.0011, .0013, l), C_)
        mix(.9 * p_sm(0, .001, l) * np.exp(-((Y - ly(np.clip(V[:, 0], -w, w))) / .0016) ** 2), (.60, .42, .42))
        mix(.35 * p_sm(0, .002, l) * np.exp(-((Y - my + .0068 * L) / .0022) ** 2) * np.exp(-(X / .012) ** 2), (1.18, 1.28, 1.26))
        ins = (np.abs(Y - my) < .010) & (X < w) & (Zz > .06) & (Zz < lz - .0065 - .55 * np.clip(X - .010, 0, 1))
        near = (np.abs(Y - my) < .012) & (X < w); xs = np.linspace(0, w, 9); fz = np.array([Zz[near & (np.abs(X - x) < .003)].max(initial=.06) for x in xs])      # стенки щели темнее губ: открытый рот читается полумесяцем
        wall = near & (np.abs(Y - ly(np.clip(V[:, 0], -w, w))) < gap + .0004) & (Zz < np.interp(X, xs, fz) - .0026); T[wall] = np.array((.42, .14, .14)); T[ins] = np.array((.30, .10, .10))
        return T
    V, N, Fc = c.mesh(g.tris, keep); T = skin(V)
    # смыкание губ: верхняя вниз, нижняя вверх
    yy = V[:, 1] - ly(np.clip(V[:, 0], -w, w)); m = np.exp(-(np.abs(yy) / .0075) ** 2) * (V[:, 2] > lz - .030) * np.clip(1.02 - (V[:, 0] / w) ** 2, 0, 1) ** .25 * p_sm(w * .99, w * .90, np.abs(V[:, 0]))
    V = V + np.stack([0 * m, -np.sign(yy) * m * (gap - .00025), 0 * m], 1)
    man.raw('m_head', V, N, Fc, [g.skin] * len(Fc), {g.skin: lambda _, T=T: T}, fr); man.node('lip', (0, my - .0005, lz), fr, 'head')
    def teeth(t):
        G = [[(x, y, lz - .0085 - .95 * abs(x) ** 1.0 * abs(x) / w - z) for x in np.linspace(-w * .74, w * .74, 17)] for y, z in ((my + .0050, .0010), (my + .0016, .0), (my - .0024, .0006), (my - .0026, .0022))]
        n = 17; Q = [p for r in G for p in r]; f = [q for j in range(3) for i in range(n - 1) for q in ((j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1), (j * n + i, (j + 1) * n + i + 1, j * n + i + 1))]
        return np.array(Q), f
    Q, f = teeth(None); NN = unit(np.stack([Q[:, 0] * .6 / w * .02 * 60, 0 * Q[:, 0], 0 * Q[:, 0] + 1], 1))
    man.raw('head', Q, NN, f, ['porcelain'] * len(f), {'porcelain': lambda V: (.78 - .30 * p_sm(.5, 1, np.abs(np.sin(V[:, 0] / .0068 * PI + PI / 2))) - .25 * p_sm(.008, .018, np.abs(V[:, 0])))[:, None] * np.array((1, .95, .86))}, fr)
    # брови волосками поверх тёплой подложки
    if bw:
        R_ = random.Random(int(abs(by) * 1e6) + g.brow_n); B_ = spline(np.c_[np.array(bp), bh], 8); BV, BN, BF = [], [], []
        for s in (-1, 1):
            for i in range(g.brow_n):
                t = (i + R_.random()) / g.brow_n; j = min(int(t * (len(B_) - 1)), len(B_) - 2); p_ = lerp(B_[j], B_[j + 1], t * (len(B_) - 1) - j); d = unit(B_[min(j + 1, len(B_) - 1)][:2] - B_[max(j - 1, 0)][:2])
                e = R_.uniform(-.95, .95); up_ = np.array((-d[1], d[0])); q0 = p_[:2] + up_ * e * p_[2]; a = lerp(1.25, .10, min(1, t * 3.2)) - e * .45 * min(1, t * 2.5) + R_.uniform(-.12, .12)
                d2 = d * math.cos(a) + up_ * math.sin(a); l = lerp(.0060, .0078, min(1, t * 3)) * (1 - .35 * t) * min(1.25, .70 + .20 * bw); wd = .00034 * min(1.35, .7 + .3 * bw)
                X_ = np.array([q0 - d2 * l * .3, q0 + d2 * l * .3, q0 + d2 * l * .7 - up_ * e * .0006]); PQ, NQ = p_on(c, X_[:, 0] * s, X_[:, 1], far=.13)
                PQ = PQ + NQ * np.array((.0001, .0008, .0004))[:, None]; sd = np.array((-d2[1] * s, d2[0], 0)); k0 = len(BV)
                BV += [PQ[0] - sd * wd * .5, PQ[0] + sd * wd * .5, PQ[1] - sd * wd, PQ[1] + sd * wd, PQ[2]]; BN += [NQ[0], NQ[0], NQ[1], NQ[1], NQ[2]]
                f = [(k0, k0 + 1, k0 + 3), (k0, k0 + 3, k0 + 2), (k0 + 2, k0 + 3, k0 + 4)]; BF += [x[::-1] for x in f] if s > 0 else f
        BV, BN, BF = np.array(BV), np.array(BN), np.array(BF); a_, b_, c_ = BV[BF[:, 0]], BV[BF[:, 1]], BV[BF[:, 2]]; fl = (np.cross(b_ - a_, c_ - a_) * BN[BF[:, 0]]).sum(1) < 0; BF[fl] = BF[fl][:, ::-1]
        man.raw('m_head', BV, BN, BF, [g.brow_mat] * len(BF), {g.brow_mat: lambda V: np.full(len(V), g.brow_tone)}, fr)
    # ----- глаза и веки -----
    S = 28
    for s, n in ((1, 'L'), (-1, 'R')):
        E = np.array((s * g.ex, 0, Z)); F = P_Frame(fr.P(E)); F.R = fr.R.copy(); F.k = fr.k
        man.node('eye' + n, (0, 0, 0), F, 'head'); man.node('lid' + n, (0, 0, 0), F, 'head')
        ir = math.asin(g.iris_r / .0162); q = np.array(g.iris)
        ang = [0, ir * .38, ir * .43, ir * .60, ir * .82, ir * .95, ir * 1.04, ir * 1.35, 1.05, 1.5, 2.1]
        col = [(.012,) * 3, (.012,) * 3, q * .55, q * 1.35, q * 1.0, q * .22, (.62, .58, .54), (.84, .81, .76), (.80, .75, .70), (.74, .56, .52), (.6, .4, .35)]
        V, T, Fc = [(0, 0, R)], [np.array(col[0])], []
        for i, t in enumerate(ang[1:]):
            for j in range(S):
                b = 2 * PI * j / S; V.append((R * math.sin(t) * math.cos(b), R * math.sin(t) * math.sin(b), R * math.cos(t)))
                m = 1 + (.55 * max(0, -math.sin(b)) + .16 * math.sin(b * 9 + 1) + .10 * math.sin(b * 5)) * (2 <= i <= 3); T.append(np.array(col[i + 1]) * m)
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
                T.append(np.array((.12, .08, .07) if i < 3 and g.lash > .5 else (.62, .46, .42) if i < 3 else (.97, .82, .79)) * g.pale * (1 + .28 * (A > .6)))
        n_ = len(X)
        for i in range(len(phi) - 1):
            for j in range(n_ - 1): q0 = i * n_ + j; Fc += [(q0, q0 + 1, q0 + n_ + 1), (q0, q0 + n_ + 1, q0 + n_)]
        V, T = np.array(V), np.array(T)
        man.raw('lid' + n, V, unit(V), Fc, [g.skin] * len(Fc), {g.skin: lambda _, T=T: T}, F)
        # ресницы: отдельные, длиннее к виску
        if g.lash > .5:
            V, Fc = [], []; f = math.radians(th + .5)
            for i, x in enumerate(np.radians(np.linspace(-56, 66, 21) * s)):
                u = x * s; l = (.0018 + .0034 * p_sm(-.9, 1.05, u)) * g.lash * (1 if i % 2 else .8); d = np.array((math.sin(x), math.cos(x) * math.sin(f), math.cos(x) * math.cos(f))); e = np.array((math.cos(x), 0, -math.sin(x))) * .00038
                a0 = d * RL; a1 = a0 + np.array((s * .35 * l * p_sm(-.2, 1, u), l * .10, l * .60)); a2 = a0 + np.array((s * .75 * l * p_sm(-.2, 1, u), l * .52, l * .95)); k0 = len(V)
                V += [a0 - e, a0 + e, a1 - e * .7, a1 + e * .7, a2]; t = [(0, 1, 3), (0, 3, 2), (2, 3, 4)]; Fc += [tuple(k0 + q_ for q_ in t_) for t_ in t] + [tuple(k0 + q_ for q_ in t_[::-1]) for t_ in t]
            man.raw('lid' + n, V, unit(np.array(V)), Fc, ['hairDark'] * len(Fc), {'hairDark': lambda V: np.full(len(V), .7)}, F)
        man.node('m' + n, (s * w, ly(w), lz - .01), fr, 'head'); man.node('ck' + n, (s * .042, -.036, .07), fr, 'head'); man.node('brow' + n, (s * .034, by, .078), fr, 'head')
    man.node('jaw', (0, -.022, .0), fr, 'head')
    g.my, g.w, g.lz, g.ny, g.cy, g.by = my, w, lz, ny, cy, by
    return g, c

def p_flat(f, X, Y, Z):
    X, Y, Z = np.broadcast_arrays(X, Y, Z)
    return f(np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)).reshape(X.shape)
