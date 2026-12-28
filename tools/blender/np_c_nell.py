# np_c_nell.py — Нелл, ученица: рыжий узел, проткнутый карандашом, веснушки, горчичный свитер с белым воротничком, подвёрнутые джинсы, двухцветные ботинки.
@n_person('nell')
def nell(p):
    m = n_man(p, 'nell'); a = N_Arm(1.262, .955, .150); L = (.080, .815, .452, .080, -.006, .006, -.018)
    n_bones(m, a, .842, .965, 1.10, (0, 1.328, -.020), L, .93)
    fr = P_Frame((0, 1.488, .016), rx=1, k=.97); K = .97
    # свитер свободный: напуск над резинкой
    c = m.clay((-.24, .80, -.21), (.24, 1.38, .22), .0042); F = ((0, 0, 1), 1.24)
    c.chain([(0, .845, -.004), (0, .885, -.002), (0, .955, .002), (0, 1.05, .002), (0, 1.15, .002), (0, 1.225, -.006)], [.158, .163, .160, .148, .143, .124], .02, 5, flat=F)
    for s in (-1, 1):
        c.cap((s * .045, 1.283, -.018), (s * .148, 1.262, -.012), .040, .040, .045); c.ell((s * .056, 1.125, .062), (.060, .060, .046), .04)
    c.cap((0, 1.28, -.020), (0, 1.345, -.020), .045, .040, .03)
    c.push(lambda X, Y, Z: p_sm(.884, .878, Y) * (-.007 + .0014 * np.sin(p_ang(X, Z) * 74)))
    c.push(lambda X, Y, Z: .0050 * p_sm(.875, .90, Y) * p_sm(1.0, .93, Y) * np.sin(p_ang(X, Z) * 11 + 2 * np.sin(Y * 28)) + .0036 * p_wave((X, Y * .6, Z), 21, 6) + .0034 * np.sin((Y - .6 * np.abs(X)) * 60) * np.exp(-((Y - 1.17) / .07) ** 2) * p_sm(.05, .11, np.abs(X)))
    knit = n_flat(1.0, 'knitMustard')
    m.mesh('m_torso', c, 'knitMustard', 4000, [], knit)
    # белый воротничок рубашки поверх свитера
    U = np.linspace(-PI, PI, 49); ii, oo = [], []
    for q in U:
        f = abs(q) / PI; sx, cz = math.sin(q), math.cos(q)
        ii.append((.047 * sx + (.006 * np.sign(sx) if abs(q) < .35 else 0), 1.334 - .034 * math.exp(-(q / .55) ** 2) + .006 * f, .047 * cz - .016 + .008 * math.exp(-(q / .5) ** 2)))
        oo.append(n_collar(q, .090, 1.302, .078, -.018, .048, .44, .006))
    p_shawl(m, c, P_ID, 'm_torso', 'cottonWhite', ii, oo, .0065, .0035, 3)
    n_legs(m, L, 'denim', (.079, .055, .046, .050), (.138), .90, 1.22, n_flat(.92, 'denim'), 4000, (.062, 'shirtBlue', .0055), fold=1.0, seat=1.05)
    for s in (-1, 1):      # белый носок
        k0 = m.clay((s * .08 - .06, .03, -.09), (s * .08 + .06, .16, .06), .0036); k0.cap((s * .080, .055, -.012), (s * .080, .15, -.016), .036, .037, .01); k0.push(lambda X, Y, Z: .0012 * np.sin(Y * 420)); m.mesh('foot' + 'LR'[s < 0], k0, 'cottonWhite', 400)
    saddle = lambda V: np.minimum(V[:, 2] - .010, .078 - V[:, 2]) - .25 * np.maximum(.05 - V[:, 1], 0)
    n_shoes(m, L, 'porcelain', .95, .92, 7, two=(saddle, 'leatherBrown', .45), laces='porcelain')
    for s in (-1, 1):
        n_sleeve(m, a, s, 'knitMustard', (.047, .046, .043, .039, .036), .62, knit, 1050, 1.25, rib=.035)
        n_cuff(m, a, s, 'cottonWhite', .60, .031, .022, None, .003)
        n_hand(m, a, s, 'skinPale', .93, .92, .86, (.031, .0265, .0215), 2700, (1.0, 1.02, 1.05))
    g, k = p_head(m, fr, tris=N_HEAD, wide=.99, jaw=.90, chin=.88, chin_y=.004, full=.8, cheek=1.05, ex=.0330, eye=.0178, open=.92, iris=(.10, .20, .17), iris_r=.0075, lid=21, tilt=1.2, nose_w=.90, nose_l=-.0035, nose_z=-.0005, bridge=-.0015, tip=1.02, lip=.78, mouth_w=.98, corner=.0022,
        lip_col=(.80, .44, .42), skin='skinPale', pale=(1.0, 1.02, 1.05), brow_mat='hairRed', brow_tone=.55, brow_w=1.35, brow_arch=.8, brow_y=.0006, brow_n=54, flush=1.15, lash=.7, neck_r=.034, neck_y=-.185, ears=.86)
    R = random.Random(12); FR = [(R.gauss(0, .030), R.gauss(-.018, .012), R.uniform(.0009, .0019), R.uniform(.25, .7)) for _ in range(110)]
    def freck(V):
        d = np.zeros(len(V))
        for x, y, r, q in FR: d = np.maximum(d, q * np.exp(-(((V[:, 0] - x) ** 2 + (V[:, 1] - y) ** 2) / r ** 2)) * (V[:, 2] > .045))
        return 1 - d[:, None] * np.array((.22, .42, .55))
    n_spots(m, 'skinPale', freck)
    Kn = (0, .112, -.052)
    p_hair_up(m, fr, 'hairRed', knot=Kn, puff=.011, front=1.0, low=.005, n=22, r=.0108, bun=.040, tris=1400 / m.lean, seed=5, tone=(.55, 1.45), wave=.007, h=.0021, locks=18, lr=.0064, edge=12)
    # растрёпанная чёлка набок и пряди у висков
    for i, x in enumerate(np.linspace(-.044, .040, 10)):
        x += R.uniform(-.003, .003); sw = .022 + R.uniform(-.004, .010); y0 = .084 - 3.4 * x * x; l = R.uniform(.030, .044); Y = np.array((y0, y0 - l * .30, y0 - l * .70, y0 - l)); X = np.array((x - .004, x + sw * .25, x + sw * .70, x + sw * 1.25)); Z = p_on(k, X, np.minimum(Y, .10), far=.14)[0][:, 2] + np.array((.004, .0095, .0075, .0035))
        p_lock(m, fr, 'hairRed', np.stack([X, Y, Z], 1), R.uniform(.0052, .0078), seg=8, sides=4, flat=2.2, out=(x * 6, .2, 1), tone=(.7, 1.5), tip=.10, root=.35, seed=i, at=.45)
    for s in (-1, 1):
        for j in range(3): l = (.066, .050, .038)[j]; p_lock(m, fr, 'hairRed', [(s * (.066 + .003 * j), .030 - .006 * j, .044 - .012 * j), (s * (.0755 + .002 * j), .008, .046 - .013 * j), (s * (.0745 + .004 * j), .010 - l * .5, .046 - .012 * j), (s * (.068 + .006 * j), .010 - l, .040 - .010 * j)], .0058 - .0008 * j, seg=8, sides=4, flat=1.6, tone=(.8, 1.5), tip=.08, seed=j + 9 * s, at=.4)
    for i in range(7):      # торчат из узла
        b = i * .9; o = np.array(Kn) + (math.sin(b) * .026, .022, math.cos(b) * .026); d = np.array((math.sin(b), .7 + .3 * math.sin(i * 2.1), math.cos(b))); p_lock(m, fr, 'hairRed', [o, o + d * .020, o + d * .034 + (0, -.006, 0), o + d * .044 + (0, -.018, 0)], .0040, seg=6, sides=4, tone=(.8, 1.5), tip=.05, seed=i, at=.3)
    # карандаш сквозь узел
    A, B = np.array(Kn) + (-.088, .006, .026), np.array(Kn) + (.078, .048, -.006); d = unit(B - A)
    m.prim('head', lambda t: (t.rod('knitMustard', A, B, .0040, .0040, 6), t.rod('steel', B, B + d * .010, .0042, .0042, 6), t.rod('lips', B + d * .010, B + d * .018, .0040, .0036, 6), t.rod('maple', A, A - d * .012, .0040, .0012, 6), t.rod('eyeDark', A - d * .011, A - d * .016, .0014, .0002, 5)), n_flat(1.5, 'knitMustard'), fr)
    # карандаш в руке
    _, _, H = a.side(-1); d, n = a.hand(-1); F = P_Frame(H); F.R = n_basis(d, n); m.node('tool', (.024, -.026, .100), F, 'handR')
    m.prim('tool', lambda t: (t.rod('enamelRed', (.020, .040, .040), (.026, -.036, .106), .0038, .0038, 6), t.rod('maple', (.026, -.036, .106), (.027, -.047, .1155), .0038, .0004, 6)), None, F)
    m.finish()
