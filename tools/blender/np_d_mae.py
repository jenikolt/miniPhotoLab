# np_d_mae.py — Мэй, дежурная: тёмная кожа, волосы валиком и низким узлом, зелёный кардиган на кремовой блузке, синяя юбка, очки на цепочке.
@n_person('mae')
def mae(p):
    m = n_man(p, 'mae'); a = N_Arm(1.312, 1.0, .156); L = (.074, .865, .472, .092, -.006, .004, -.022)
    n_bones(m, a, .880, 1.01, 1.145, (0, 1.382, -.022), L, .97)
    fr = P_Frame((0, 1.548, .012), rx=0)
    c = m.clay((-.24, .82, -.21), (.24, 1.44, .22), .0040)
    p_torso_w(c, waist=.122, chest=.140, bust=1.08, hip=.186, y0=.835, ysh=1.345, sh=.148, d=1.25, neck=.038)
    c.push(lambda X, Y, Z: .0042 * p_sm(.86, .90, Y) * p_sm(1.06, .98, Y) * np.sin(p_ang(X, Z) * 13 + 2 * np.sin(Y * 30)) + .0028 * p_wave((X, Y * .5, Z), 24, 8) + .0030 * np.sin((Y - .5 * np.abs(X)) * 58) * np.exp(-((Y - 1.20) / .08) ** 2) * p_sm(.06, .12, np.abs(X)))
    gap = lambda Y: np.interp(Y, [.83, .90, 1.02, 1.16, 1.28, 1.36, 1.5], [.075, .058, .046, .052, .062, .066, .05])
    op = [lambda V: gap(V[:, 1]) - np.abs(V[:, 0]), lambda V: V[:, 2]]      # кардиган распахнут
    c.push(lambda X, Y, Z: (-.0055 + .0016 * np.sin(X * 300) * (Y < 1.22)) * np.clip((gap(Y) - np.abs(X)) / .004, 0, 1) * (Z > 0))
    neckl = [lambda V: V[:, 1] - 1.333 - .075 * p_sm(.05, -.03, V[:, 2]) - .10 * np.abs(V[:, 0]) - (V[:, 2] < 0) * .06]
    c.floor(.868, .006)
    m.mesh('m_torso', c, 'knitGreen', 4000, [(op, 'silkCream')], n_flat(1.18, 'knitGreen'))
    for s in (-1, 1):      # край кардигана: планка с пуговицами
        Y = np.linspace(.874, 1.375, 26); X = s * (gap(Y) + .001); Z = p_on(c, X, Y)[0]; Q = Z; nn = c.normals(Q); keep = Y < 1.36
        p_ribbon(m, 'm_torso', P_ID, (Q + nn * .0015)[keep], nn[keep], .017, 'knitGreen', th=.0035, up=(s, 0, 0), n=2, tone=n_flat(.82, 'knitGreen'))
    p_buttons(m, c, P_ID, 'm_torso', 'ivory', [(.012 + float(gap(y)), y) for y in (.90, .98, 1.06, 1.14, 1.22)], .0062, holes=False)
    # блузка: мягкий бант-воротник
    P, N = p_ring(m, [(c, P_ID)], lambda q: 1.366 - .034 * math.exp(-(q / .6) ** 2), 60, .003, (0, -.016), P_ID, .12); p_ribbon(m, 'm_torso', P_ID, P, unit(N * (1, .2, 1)), .010 + .016 * p_sm(1.9, .8, np.abs(np.linspace(-PI, PI, 60))), 'silkCream', .0012, 9, .002, None, (0, 1, 0), 3, .004)
    P_, N_ = n_front(c, [(0, 1.322)], .008); b0 = P_[0]
    m.prim('m_torso', lambda t: (t.ball('silkCream', .012, *b0, 1.1, 1, .8, 12, 8), [t.tube('silkCream', spline([b0, b0 + (s * .022, .010, .008), b0 + (s * .044, .000, .002), b0 + (s * .030, -.016, .004), b0 + (s * .006, -.004, .004)], 5), [.004, .009, .010, .008, .004][0] * 2, 7, .45) for s in (-1, 1)], [t.tube('silkCream', spline([b0, b0 + (s * .012, -.035, .004), b0 + (s * .018, -.078, .004)], 4), .009, 7, .35) for s in (-1, 1)]), n_flat(1.0, 'silkCream'))
    # юбка: прямая, со складками от колен
    s_ = m.clay((-.27, .33, -.24), (.27, .99, .24), .0056); F = ((0, 0, 1), 1.22)
    s_.chain([(0, .955, -.004), (0, .89, -.008), (0, .80, -.014), (0, .62, -.004), (0, .36, .0)], [.118, .144, .176, .186, .212], .02, 5, flat=F)
    for q in (-1, 1): s_.ell((q * .060, .81, -.060), (.074, .072, .058), .05)
    s_.push(lambda X, Y, Z: p_sm(.86, .45, Y) * (.0135 * np.sin(p_ang(X, Z) * 12 + .5 * np.sin(Y * 8)) + .004 * np.sin(p_ang(X, Z) * 24 + 1)) + .003 * p_wave((X, Y * .5, Z), 16, 4)); s_.floor(.365, .003)
    m.mesh('m_skirt', s_, 'woolNavy', 3800, [], n_flat(1.0, 'woolNavy'))
    P, N = p_ring(m, [(s_, P_ID), (c, P_ID)], lambda q: .870, 60, .002, (0, 0), P_ID, .3); p_ribbon(m, 'm_torso', P_ID, P, N, .030, 'knitGreen', .0008, 40, .004, n_flat(.85, 'knitGreen'), (0, 1, 0), 2)
    # ноги в чулках
    l = m.clay((-.13, .06, -.10), (.13, .50, .10), .0040)
    for q in (-1, 1): l.chain([(q * L[0], .49, .004), (q * L[0], .44, .004), (q * L[0], .33, -.012), (q * L[0], .20, -.018), (q * L[0], .085, -.014)], [.052, .046, .050, .036, .027], .006, 4)
    l.cut(lambda X, Y, Z: np.abs(X) - .004 + 0 * Y + 0 * Z, (-.01, .05, -.1), (.01, .5, .1), .006); m.mesh('m_legs', l, 'skinBrown', 1600, [], {'skinBrown': lambda V: np.full((len(V), 3), (1.05, .95, .90))})
    n_shoes(m, L, 'leatherBrown', .93, .42, 6)
    for s in (-1, 1): m.prim('foot' + 'LR'[s < 0], lambda t: t.box('leatherBrown', .040, .034, .038, s * L[0], .016, -.056, r=.004), n_flat(.35, 'leatherBrown'))
    for s in (-1, 1):
        n_sleeve(m, a, s, 'knitGreen', (.046, .048, .043, .038, .033), .93, n_flat(1.18, 'knitGreen'), 1050, .95, rib=.035)
        n_hand(m, a, s, 'skinBrown', .96, .94, None, (.024, .0235, .0222), 2200, (1.10, 1.12, 1.16))
    q = a.side(1)[2] - unit(a.H - a.E) * .012; n_cuff(m, a, 1, 'brass', .985, .027, .004, None, .002)
    # лицо
    g, k = p_head(m, fr, tris=N_HEAD, wide=1.0, jaw=.95, chin=1.02, chin_y=.001, full=.75, age=.32, cheek=1.12, ex=.0328, eye=.0178, open=.96, lid=27, iris=(.055, .032, .020), iris_r=.0074, tilt=1.4, crease=1.05, nose_w=1.24, nose_l=-.0010, nose_z=-.0030, bridge=-.0025, tip=1.14, lip=1.12, mouth_w=1.06, mouth_y=-.0005, corner=.0006,
        lip_col=(1.25, .42, .50), skin='skinBrown', pale=(1.10, 1.12, 1.16), brow_mat='hairBlack', brow_tone=1.2, brow_w=1.25, brow_arch=1.35, brow_y=.0010, brow_n=60, flush=.55, lash=1.0, neck_r=.036, neck_y=-.19)
    # волосы: валик надо лбом, гладкие бока, низкий узел
    def roll(c):
        c.chain([(-.056, .070, .044), (-.040, .094, .055), (0, .104, .062), (.040, .094, .055), (.056, .070, .044)], [.012, .019, .022, .019, .012], .004, 5)
        for s in (-1, 1): c.chain([(s * .060, .062, .040), (s * .076, .030, .022), (s * .080, .0, -.008), (s * .070, -.030, -.045), (s * .040, -.046, -.080)], [.010, .014, .015, .016, .015], .004, 5)
    p_hair_up(m, fr, 'hairBlack', knot=(0, .034, -.100), puff=.012, front=1.1, low=.004, n=20, r=.0125, part=None, bun=.036, tris=1950 / m.lean, seed=8, tone=(.9, 2.3), extra=roll, wave=.003, h=.0021, locks=10, lr=.0058, edge=12, soft=1)
    m.prim('head', lambda t: [t.ball('ivory', .0062, s * .0795, -.0415, -.0005, 1, 1, .7, 8, 5) for s in (-1, 1)], None, fr)
    # очки на цепочке: лежат на груди
    P, N = n_front(c, [(0, 1.150)], .016); q = P_Frame(P[0]); q.R = np.array(rot(rx=-18).to_3x3())
    m.prim('chest', lambda t: n_frames(t, 'bakelite', (0, 0, 0), .0205, .0080, 1.12, .0024), n_flat(1.8, 'bakelite'), q)
    for s in (-1, 1):
        A = [(s * .056, 1.160), (s * .062, 1.20), (s * .064, 1.25), (s * .061, 1.30), (s * .054, 1.345)]; Q, _ = n_front(c, A, .0065); Q = np.vstack([Q, c.snap(np.array([(s * .050, 1.385, -.020), (s * .030, 1.390, -.056), (0, 1.388, -.064)]), 8) + (0, .004, -.003)]); m.prim('m_torso', lambda t: n_wire(t, 'brass', spline(Q, 4), .0016), n_flat(1.2, 'brass'))
    # карандаш в руке
    _, _, H = a.side(-1); d, n = a.hand(-1); F = P_Frame(H); F.R = n_basis(d, n); m.node('tool', (.024, -.026, .100), F, 'handR')
    m.prim('tool', lambda t: (t.rod('enamelGreen', (.020, .045, .035), (.026, -.036, .106), .0038, .0038, 6), t.rod('maple', (.026, -.036, .106), (.027, -.047, .1155), .0038, .0004, 6)), None, F)
    m.finish()
