# p_e_men.py — отец и Эмиль. Стоят.
@p_person('father')
def father(p):
    """Отец: сюртук, жилет с цепочкой, галстук, нафабренные усы; правая рука на спинке стула, в левой котелок."""
    m = P_Man(p, 'father', 1.6)
    B = P_Frame(ry=-3); fr = P_Frame((.004, 1.622, .008), rx=-2, ry=-2, rz=0, k=1.06)
    A = (.176, 1.375, -.012); E = dict(L=(.245, 1.115, -.04), R=(.262, 1.125, -.005)); H = dict(L=(.235, .905, .085), R=(.300, 1.000, .195))
    p_bones(m, B, A, E, H, hip=.95, chest=1.2, neck=(0, 1.455, -.022))
    c = m.clay((-.26, .46, -.24), (.26, 1.5, .24), .0046, B); F = ((0, 0, 1), 1.34)
    c.chain([(0, .53, -.012), (0, .80, -.012), (0, 1.02, .004), (0, 1.16, .016), (0, 1.28, .014), (0, 1.37, -.004)], [.205, .176, .148, .160, .170, .140], .03, 5, flat=F)
    for s in (-1, 1):
        c.cap((s * .05, 1.405, -.014), (s * .165, 1.372, -.012), .052, .056, .05); c.ell((s * .07, 1.27, .075), (.075, .08, .055), .05)
        c.chain([(0, 1.440, -.026), (s * .06, 1.425, -.022), (s * .12, 1.395, -.016)], [.024, .026, .028], .04, 3)
    c.cap((0, 1.40, -.02), (0, 1.435, -.022), .052, .044, .03); c.cut(lambda X, Y, Z: np.maximum(.51 - Y, -1 + 0 * X), (-.26, .4, -.24), (.26, .51, .24), .006)
    # вырез: сюртук застёгнут ниже 1.14, выше виден жилет, ещё выше рубашка
    v = lambda V: np.where(V[:, 2] > 0, .010 + .40 * np.clip(V[:, 1] - 1.12, 0, 1) - np.abs(V[:, 0]), -1) * 1.0
    vest = [v, lambda V: V[:, 1] - 1.12, lambda V: V[:, 2]]
    shirt = [lambda V: .40 * (V[:, 1] - 1.295) - np.abs(V[:, 0]), lambda V: V[:, 1] - 1.295, lambda V: V[:, 2]]
    c.push(lambda X, Y, Z: -.007 * np.clip(p_flat(v, X, Y, Z) / .004, 0, 1) * p_sm(1.115, 1.13, Y))
    c.push(lambda X, Y, Z: -.004 * np.clip((.40 * (Y - 1.295) - np.abs(X)) / .003, 0, 1) * (Z > 0))
    c.push(lambda X, Y, Z: .010 * p_sm(1.0, .6, Y) * np.sin(p_ang(X, Z) * 7 + 1.0) + .0032 * p_wave((X, Y * .5, Z), 17, 3) - .0048 * np.abs(np.sin((Y - 1.12 - .55 * np.abs(X)) * 62 + 5 * X)) ** .6 * np.exp(-((Y - 1.10) / .07) ** 2) * p_sm(.03, .08, np.abs(X)) - .0022 * np.exp(-((np.abs(X) - .105) / .0028) ** 2) * (Z > 0) * p_sm(1.12, 1.18, Y) - .010 * np.exp(-(X / .006) ** 2) * (Z > 0) * p_sm(1.0, .9, Y))
    m.mesh('m_torso', c, 'woolBlack', 6000, [(vest, 'woolGrey'), (shirt, 'cottonWhite')], {'woolGrey': lambda V: np.full(len(V), 1.25), 'woolBlack': lambda V: np.full(len(V), 1.25)}, B)
    for s in (-1, 1):   # лацканы
        Y = np.linspace(1.125, 1.425, 16); X = s * (.012 + .40 * (Y - 1.12)); P, N = p_on(c, X, Y); w = np.interp(Y, [1.125, 1.26, 1.335, 1.345, 1.425], [.006, .040, .050, .036, .030])
        p_ribbon(m, 'm_torso', B, P + N * .003, N, w, 'woolBlack', th=.004, up=(s, .10, 0), tone={'woolBlack': lambda V: np.full(len(V), 1.9)}, n=3)
    p_buttons(m, c, B, 'm_torso', 'porcelain', [(0, y) for y in (1.175, 1.215, 1.255)], .0045)
    p_buttons(m, c, B, 'm_torso', 'eyeDark', [(s * .045, y) for s in (-1, 1) for y in (1.09, 1.03, .97)], .009)
    ch = spline([(-.068, 1.225, 0), (-.04, 1.198, 0), (-.012, 1.205, 0), (0, 1.215, 0)], 6); P, N = p_on(c, ch[:, 0], ch[:, 1]); m.prim('m_torso', lambda t: t.tube('gold', P + N * .003, .0019, 5), None, B)
    # ноги
    L = m.clay((-.2, -.01, -.16), (.2, .75, .24), .0055, B)
    for s in (-1, 1):
        L.chain([(s * .078, .72, -.01), (s * .082, .47, .0), (s * .088, .25, -.012), (s * .092, .075, -.022)], [.080, .064, .056, .052], .01, 4)
        L.push(lambda X, Y, Z, s=s: .0035 * np.sin(Y * 95 + 2 * np.sin(X * 40)) * np.exp(-((Y - .12) / .07) ** 2) * (X * s > 0))
    m.mesh('base', L, 'woolGrey', 1700, [], {'woolGrey': lambda V: np.full(len(V), .8)}, B)
    S = m.clay((-.2, -.01, -.14), (.2, .14, .26), .0045, B)
    for s in (-1, 1): p_shoe(S, s * .094, .0, s, s * 9, 1.12)
    S.floor(.003, .003); m.mesh('base', S, 'leatherBrown', 1200, [], {'leatherBrown': lambda V: np.full(len(V), .28)}, B)
    hands = dict(L=dict(d=(-.05, -.75, .55), n=(.85, .30, .35), curl=.62), R=dict(d=(-.05, -.22, .9), n=(-.1, .97, .2), curl=.42))
    for s in (-1, 1):
        n = 'LR'[s < 0]; p_sleeve(m, s, B, A, E[n], H[n], 'woolBlack', None, .4, .001, .96, 3600, 5 + s, .050, .037, {'woolBlack': lambda V: np.full(len(V), 1.25)}, fold=.0052, h=.0046)
        S, T = np.array(E[n]) * (s, 1, 1), np.array(H[n]) * (s, 1, 1); d = unit(T - S); u = unit(np.cross(d, (0, 0, 1))); v_ = np.cross(d, u)
        C = [(u * math.cos(t) + v_ * math.sin(t)) for t in np.linspace(0, 2 * PI, 25)]; p_ribbon(m, 'm_arm' + n, B, [T - d * .022 + x * .0315 for x in C], C, .020, 'cottonWhite', th=.003, up=d, n=1)
        e = np.array(E[n]); h = np.array(H[n]); p_arm(m, s, B, h - unit(h - e) * .05, h, 'skin', dict(th=1.12, size=1.08, **hands[n]), (.028, .028, .027), None, 2300, None, .0022, skin_tone=(1.02, 1.14, 1.22))
    # котелок в левой руке
    h = np.array(H['L']); d = unit(np.array((-.05, -.75, .55))); W = h + d * .10; q = P_Frame(B.P(W + (.012, -.075, .035))); q.R = B.R @ np.array(rot(rx=-14, rz=-82).to_3x3())
    def bowler(t):
        S = 36; ring = lambda y, r, l=0: [(r * .90 * math.sin(a), y + l * abs(math.sin(a)) ** 2, r * math.cos(a)) for a in np.arange(S) * 2 * PI / S]
        t.loft('woolBlack', [ring(-.004, .102), ring(.0, .100), ring(.030, .101), ring(.070, .096), ring(.098, .078), ring(.112, .045), ring(.116, .004)], False, True)
        t.loft('velvetBlack', [ring(.004, .1025), ring(.004, .1045), ring(.034, .1045), ring(.034, .1015)], False, False)
        t.loft('woolBlack', [ring(-.004, .090), ring(-.006, .110, .008), ring(-.004, .140, .024), ring(.001, .144, .027), ring(.003, .140, .026), ring(.001, .104, .004)], False, False)
        t.loft('silkCream', [ring(.108, .004), ring(.095, .070), ring(.03, .094), ring(-.004, .096)], False, False)
    m.prim('handL', bowler, {'woolBlack': lambda V: np.full(len(V), 1.15), 'silkCream': lambda V: np.full(len(V), .6)}, q)
    # голова
    g, k = p_head(m, fr, tris=12600, male=1.0, hump=.0022, stubble=.42, lip_col=(.76, .46, .42), pale=(1.02, 1.17, 1.28), brow_n=120, wide=1.03, jaw=1.12, chin=1.25, age=.50, cheek=1.0, skin='skin', lip=.5, mouth_w=.95, iris=(.12, .085, .05), iris_r=.0068, eye=.0168, nose_w=1.14, nose_l=.004, nose_z=.005, bridge=.004, brow_mat='hairDark', brow_tone=1.2, brow_w=2.0, brow_arch=.55, brow_y=-.004,
        neck_r=.045, lash=.4, lid=22, flush=.8, neck_y=-.19, ears=1.08)
    P, N = p_collar_band(m, [(k, fr)], 1.464, .043, 'cottonWhite', o=(0, -.014), lift=.005, th=.004, far=.14)
    f = P[len(P) // 2] + (0, -.004, .004); f[2] = max(f[2], p_on(c, 0, f[1])[0][2] + .006)
    def tie(t):
        for s in (-1, 1): t.hull('silkRed', [(s * .002, -.002, 0, .014, .010), (s * .016, .0, .001, .024, .012), (s * .034, -.003, -.004, .026, .008), (s * .040, -.004, -.007, .018, .004)], 'x', 12, 2.4)
        t.ball('silkRed', .0095, 0, -.001, .003, 1, 1.05, .7, 12, 8); t.hull('silkRed', [(-.012, 0, .001, .018, .010), (-.035, 0, .004, .030, .011), (-.075, 0, .004, .040, .008)], 'y', 12, 2.4)
    m.prim('chest', tie, {'silkRed': lambda V: np.full(len(V), .5)}, P_Frame(f, ry=-3, k=1.35)); m.prim('chest', lambda t: t.ball('gold', .0042, 0, -.038, .012, seg=10, n=6), None, P_Frame(f, ry=-3))
    ends = [(0, .082, .0745), (.022, .080, .071), (.043, .070, .060), (.058, .047, .049), (.066, .020, .038), (.0705, -.012, .026), (.0715, -.018, .008), (.0725, .010, -.012), (.069, -.028, -.034), (.056, -.058, -.060), (.031, -.074, -.072), (0, -.078, -.076)]
    p_hair_down(m, fr, 'hairDark', ends, crown=(.032, .114, .012), n=34, r=.0100, W=1.03, puff=.0045, tris=4600, seed=6, tone=(.7, 1.8), wave=.0015, h=.0019, groove=.0008, locks=46, lr=.0062, long=.99, reach=.004, skull=k)
    p_moustache(m, fr, g, k, 'hairDark', .043, .0088, .013, .004, 1500, (.8, 2.0))
    m.finish()

@p_person('emile')
def emile(p):
    """Эмиль, шесть лет: матроска, короткие штаны, соломенная шляпа в руках. Глаза больше, щёки круглее, вихор."""
    m = P_Man(p, 'emile', 1.0)
    K = .985; B = P_Frame(ry=0); fr = P_Frame((0, .997, .012), rx=0, ry=-3, rz=4, k=K)
    A = (.098, .790, -.008); E = (.143, .640, -.016); H = (.082, .590, .115)
    p_bones(m, B, A, E, H, hip=.50, chest=.66, neck=(0, .845, -.014))
    c = m.clay((-.19, .42, -.16), (.19, .92, .16), .0036, B); F = ((0, 0, 1), 1.24)
    c.chain([(0, .485, -.004), (0, .535, .0), (0, .60, .004), (0, .70, .006), (0, .765, .0)], [.098, .118, .108, .104, .088], .02, 5, flat=F)
    for s in (-1, 1): c.cap((s * .03, .808, -.010), (s * .092, .785, -.008), .032, .036, .035)
    c.cap((0, .80, -.012), (0, .865, -.014), .034, .030, .03)
    c.push(lambda X, Y, Z: .0055 * np.sin(p_ang(X, Z) * 15 + 2 * np.sin(Y * 40)) * np.exp(-((Y - .535) / .035) ** 2) + .0025 * p_wave((X, Y * .6, Z), 32, 6))
    V = lambda V: np.where(V[:, 2] > 0, .56 * (V[:, 1] - .700) - np.abs(V[:, 0]), -1)
    band = lambda y: [V, lambda Q: Q[:, 1] - y, lambda Q: y + .007 - Q[:, 1]]
    c.push(lambda X, Y, Z: -.003 * np.clip(p_flat(V, X, Y, Z) / .003, 0, 1))
    m.mesh('m_torso', c, 'woolNavy', 4200, [(V, 'cottonWhite'), *[(band(y), 'woolNavy') for y in (.735, .752, .769, .786)], ([lambda Q: .497 - Q[:, 1]], 'woolNavy')], None, B)
    # матросский воротник с тесьмой
    U = np.linspace(-PI, PI, 61); inn, out = [], []
    for a in U:
        s, k_ = math.sin(a), math.cos(a); f = abs(a) / PI   # 0 — спереди, 1 — сзади
        inn.append((.036 * s + (.012 * np.sign(s) if abs(a) < .3 else 0), .826 - .118 * math.exp(-(a / .42) ** 2) + .010 * f, .040 * k_ - .004 + .03 * math.exp(-(a / .5) ** 2)))
        b = max(-1, min(1, s * 1.55)); w = .118 * b if f > .45 else .105 * s ** 1 * 1.0
        out.append((w, (.80 - .115 * p_sm(.62, .80, f) * 1.0) if f > .5 else .80 - .125 * math.exp(-(a / .55) ** 2) - .012, (-.105 if f > .74 else .078 * k_ + .012)))
    p_shawl(m, c, B, 'm_torso', 'woolNavy', inn, out, .0055, .004, 6, [(.72, .77, 'cottonWhite'), (.83, .88, 'cottonWhite')], {'woolNavy': lambda V: np.full(len(V), 1.35)})
    P, N = p_on(c, 0, .690); q = P_Frame(B.P(P + N * .008))
    def bow(t):
        t.ball('silkRed', .011, 0, 0, .004, 1, 1, .8, 12, 8)
        for s in (-1, 1): t.hull('silkRed', [(s * .004, 0, .002, .012, .010), (s * .022, .004, .004, .030, .014), (s * .042, .002, .0, .036, .010), (s * .046, .001, -.001, .028, .004)], 'x', 12, 2.6); t.tube('silkRed', [(s * .004, -.004, .004), (s * .014, -.034, .008), (s * .017, -.062, .006)], [.006, .011, .012], 8, .35)
    m.prim('chest', bow, None, q)
    # штаны, чулки, ботинки
    L = m.clay((-.15, -.01, -.12), (.15, .54, .18), .0042, B)
    c2 = L
    for s in (-1, 1):
        L.chain([(s * .047, .50, -.002), (s * .056, .40, .002), (s * .060, .315, .004)], [.066, .064, .061], .012, 4)
        L.push(lambda X, Y, Z, s=s: .003 * np.sin(np.arctan2(X - s * .06, Z) * 8 + 1) * p_sm(.42, .33, Y) * (X * s > 0))
    m.mesh('base', L, 'woolNavy', 1200, [], None, B)
    L = m.clay((-.14, -.01, -.12), (.14, .36, .18), .0038, B)
    for s in (-1, 1): L.chain([(s * .060, .345, .003), (s * .061, .285, .007), (s * .062, .20, -.008), (s * .064, .09, -.012)], [.038, .035, .036, .027], .008, 4)
    m.mesh('base', L, 'woolBlack', 900, [], {'woolBlack': lambda V: np.full(len(V), 1.4)}, B)
    S = m.clay((-.15, -.01, -.1), (.15, .13, .18), .0036, B)
    for s in (-1, 1): p_shoe(S, s * .066, .002, s, s * 12, .74)
    S.floor(.003, .003); m.mesh('base', S, 'leatherBrown', 1100, [], {'leatherBrown': lambda V: np.full(len(V), .5)}, B)
    hands = dict(d=(-.60, -.45, .50), n=(.35, .15, .9), curl=.5)
    for s in (-1, 1):
        n = 'LR'[s < 0]; p_sleeve(m, s, B, A, E, H, 'woolNavy', (.034, .055, .037), .38, .0012, .95, 2400, 4 + s, .031, .0245, None, [([lambda V, s=s: V @ unit((np.array(H) - E) * (s, 1, 1)) - (np.array(H) * (s, 1, 1)) @ unit((np.array(H) - E) * (s, 1, 1)) + .030], 'cottonWhite')], .0036, fold=.0028)
        e, h = np.array(E), np.array(H); p_arm(m, s, B, h - unit(h - e) * .035, h, 'skinPale', dict(th=1.12, size=.70, **{**hands, 'd': (hands['d'][0] * s, *hands['d'][1:]), 'n': (hands['n'][0] * s, *hands['n'][1:])}), (.0185, .0185, .0180), None, 2100, None, .0016)
    # шляпа в руках: поля к животу
    q = P_Frame(B.P((.0, .545, .185)), rx=74)
    def hat(t):
        S = 40; ring = lambda y, r: [(r * math.sin(a), y, r * math.cos(a)) for a in np.arange(S) * 2 * PI / S]
        t.loft('straw', [ring(0, .070), ring(.0, .118), ring(.002, .121), ring(.005, .121), ring(.006, .118), ring(.006, .076), ring(.010, .073), ring(.046, .071), ring(.052, .066), ring(.054, .05), ring(.055, .004)], False, True)
        t.loft('woolNavy', [ring(.009, .0732), ring(.009, .0752), ring(.030, .0745), ring(.030, .0722)], False, False)
    m.prim('body', hat, {'straw': lambda V: 1 + .16 * np.sin(np.linalg.norm(V[:, [0, 2]], axis=1) * 900)}, q)
    g, k = p_head(m, fr, tris=12600, child=1.0, lip_col=(.72, .36, .35), brow_n=50, wide=1.05, jaw=.88, chin=.8, chin_y=.013, full=2.3, cheek=1.02, ex=.0335, eye=.0200, iris=(.17, .13, .08), iris_r=.0078, lid=25, mouth_y=.0065, mouth_w=.80, lip=.68, corner=.0010, nose_w=.92, nose_l=-.006, nose_z=-.003, bridge=-.0025, tip=1.0, brow_mat='hairBrown', brow_tone=1.0, brow_w=1.35, brow_arch=.7, brow_y=.002, neck_r=.031, neck_y=-.165, flush=1.0, ears=1.12, lash=.8)
    ends = [(0, .054, .0865), (.020, .053, .083), (.040, .047, .070), (.056, .035, .053), (.068, .012, .036), (.073, -.004, .022), (.0745, .012, -.004), (.0735, .0, -.022), (.066, -.040, -.044), (.050, -.060, -.066), (.028, -.068, -.076), (0, -.070, -.079)]
    p_hair_down(m, fr, 'hairBrown', ends, crown=(.004, .122, -.034), n=24, r=.012, puff=.0075, tris=5200, seed=9, tone=(.7, 1.6), wave=.006, h=.0019, W=1.03, locks=54, lr=.0064, long=.97, reach=.010, skull=k)
    for a, l, b in ((-.9, .020, -.4), (-.3, .029, .3), (.25, .033, -.2), (.8, .024, .5), (.1, .022, .9)): p_lock(m, fr, 'hairBrown', [(.004, .120, -.034), (.004 + .25 * l * a, .122 + l * .55, -.034 + .1 * l * b), (.004 + .8 * l * a, .122 + l * .95, -.034 + .5 * l * b)], .0042, seg=6, sides=5, flat=1.6, out=(0, .2, 1), tone=(.8, 1.6), tip=.05, root=.8, seed=a * 9, at=.2)
    m.finish()
