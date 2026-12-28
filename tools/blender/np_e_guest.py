# np_e_guest.py — гость, под шестьдесят: хорошее пальто, бордовый шарф, седина на висках, вихор на макушке, мягкая шляпа в левой руке. Ребёнок с парижских снимков 1890-х: глаза и вихор от Эмиля (p_e_men.py). Вылеплен сидя, стул .46.
@n_person('guest')
def guest(p):
    m = n_man(p, 'guest'); a = N_Arm(.978, 1.02, .168)
    n_bones(m, a, .555, .66, .80, (0, 1.050, -.020), None, 1.03)
    fr = P_Frame((0, 1.236, .020), rx=0, k=1.03)
    F = ((0, 0, 1), 1.28)
    # пальто: спина прямая, полы лежат на коленях и свисают со стула
    c = m.clay((-.36, .16, -.27), (.36, 1.11, .56), .0056)
    c.chain([(0, .50, -.045), (0, .60, -.040), (0, .72, -.024), (0, .84, -.012), (0, .930, -.012), (0, .998, -.014)], [.180, .178, .168, .170, .166, .134], .03, 5, flat=F)
    for s in (-1, 1):
        c.cap((s * .05, 1.016, -.016), (s * .168, .982, -.012), .050, .054, .05); c.ell((s * .07, .88, -.075), (.08, .10, .055), .05); c.ell((s * .07, .855, .072), (.07, .08, .045), .05)
        c.chain([(s * .085, .545, -.02), (s * .108, .555, .20), (s * .122, .545, .385)], [.098, .092, .080], .03, 4)
        c.chain([(s * .135, .53, .395), (s * .142, .42, .43), (s * .150, .27, .425)], [.074, .068, .080], .03, 4)
        c.chain([(s * .20, .50, .05), (s * .215, .36, .08), (s * .225, .24, .09)], [.055, .065, .075], .08, 3); c.chain([(s * .16, .48, .25), (s * .185, .36, .27), (s * .195, .24, .28)], [.055, .06, .07], .07, 3)
    c.chain([(0, .50, -.12), (0, .36, -.16), (0, .25, -.17)], [.10, .11, .12], .1, 3, flat=((0, 0, 1), 1.6))
    c.cap((0, .998, -.016), (0, 1.060, -.014), .056, .050, .03)
    # полы распахнуты ниже пояса: между ними видны брюки
    c.cut(lambda X, Y, Z: np.maximum(np.abs(X) - .020 - .34 * np.clip(Z - .10, 0, .3), np.maximum(.17 - Z, Y - .70)), (-.16, .15, .14), (.16, .70, .56), .02)
    c.floor(.235, .006)
    v = lambda V: np.where(V[:, 2] > 0, .012 + .36 * np.clip(V[:, 1] - .78, 0, 1) - np.abs(V[:, 0]), -1); vest = [v, lambda V: V[:, 1] - .78]
    c.push(lambda X, Y, Z: -.008 * np.clip(p_flat(v, X, Y, Z) / .004, 0, 1) * p_sm(.775, .79, Y))
    c.push(lambda X, Y, Z: .0034 * p_wave((X, Y * .6, Z), 17, 3) - .0050 * np.abs(np.sin((Y - .78 - .5 * np.abs(X)) * 58 + 5 * X)) ** .6 * np.exp(-((Y - .74) / .07) ** 2) * (Z < .14) + .0060 * p_sm(.50, .30, Y) * np.sin(p_ang(X, Z - .1) * 15 + 2 * np.sin(Y * 12)) - .0055 * (1 - 2 * np.abs(np.sin(Z * 44 + X * 8)) ** .7) * np.exp(-((Y - .60) / .06) ** 2) * p_sm(.05, .12, Z) * p_sm(.36, .26, Z))
    grey = n_flat(1.45, 'woolBlack')
    m.mesh('m_torso', c, 'woolBlack', 5400, [(vest, 'woolGrey')], {**grey, **n_flat(.8, 'woolGrey')})
    for s in (-1, 1):
        Y = np.linspace(.785, 1.035, 16); X = s * (.012 + .36 * (Y - .78)); P, N = p_on(c, X, Y); w = np.interp(Y, [.785, .90, .955, .965, 1.035], [.008, .044, .056, .042, .036])
        p_ribbon(m, 'm_torso', P_ID, P + N * .004, N, w, 'woolBlack', th=.005, up=(s, .10, 0), tone=n_flat(1.9, 'woolBlack'), n=3)
    p_buttons(m, c, P_ID, 'm_torso', 'eyeDark', [(s * .042, y) for s in (-1, 1) for y in (.755, .70)], .0115)
    # бархатный воротник сзади
    P, N = p_ring(m, [(c, P_ID)], lambda q: 1.030 - .03 * math.cos(q), 50, .006, (0, 0), P_ID, .15); w = .034 * p_sm(.8, 1.6, np.abs(np.linspace(-PI, PI, 50))); p_ribbon(m, 'm_torso', P_ID, P, unit(N * (1, .1, 1)), w, 'velvetBlack', th=.005, up=(0, 1, 0), n=2, flare=.006, tone=n_flat(1.6, 'velvetBlack'))
    # шарф
    sc = m.clay((-.12, .80, -.12), (.12, 1.12, .16), .0036)
    q = np.linspace(-PI, PI, 25); sc.chain([(.066 * math.sin(b), 1.064 - .024 * math.cos(b), -.006 + .068 * math.cos(b)) for b in q], .0235, .004, 1, flat=((0, 1, 0), .72))
    sc.chain([(-.030, 1.034, .078), (-.004, .995, .100), (.022, .93, .112), (.026, .84, .120)], [.018, .024, .026, .026], .006, 4, flat=((0, 0, 1), 2.2)); sc.chain([(.034, 1.032, .076), (.004, .995, .096), (-.022, .94, .102), (-.030, .86, .112)], [.018, .022, .024, .024], .003, 4, flat=((0, 0, 1), 2.2))
    sc.push(lambda X, Y, Z: .0024 * np.sin((Y + .35 * np.abs(X)) * 260 + 2 * np.sin(X * 60)) * p_sm(.98, 1.02, Y) + .002 * np.sin(X * 230) * p_sm(1.0, .95, Y))
    m.mesh('m_torso', sc, 'flannel', 2000, [], n_flat(.62, 'flannel'))
    # брюки, ботинки
    l = m.clay((-.24, .02, -.02), (.24, .62, .54), .0056)
    for s in (-1, 1): l.chain([(s * .08, .545, .05), (s * .104, .545, .37), (s * .110, .50, .418), (s * .112, .28, .418), (s * .114, .075, .400)], [.080, .066, .064, .055, .058], .012, 4)
    l.push(lambda X, Y, Z: .004 * np.sin(Y * 80 + 2 * np.sin(X * 40)) * np.exp(-((Y - .11) / .06) ** 2) + .003 * p_wave((X, Y * .5, Z), 18, 2)); l.floor(.05, .004); m.mesh('base', l, 'woolGrey', 1800, [], n_flat(.62, 'woolGrey'))
    for s in (-1, 1):
        h = m.clay((s * .114 - .09, -.01, .25), (s * .114 + .09, .16, .62), .0038); p_shoe(h, s * .114, .412, s, s * 10, 1.08); h.floor(.002, .003); m.mesh('base', h, 'leatherBrown', 900, [], n_flat(.30, 'leatherBrown'))
    for s in (-1, 1):
        n_sleeve(m, a, s, 'woolBlack', (.056, .062, .056, .049, .045), .90, grey, 1050, 1.15); n_cuff(m, a, s, 'cottonWhite', .90, .034, .026, None, .003)
        n_hand(m, a, s, 'skin', 1.05, 1.08, None, (.027, .0265, .0255), 2300, (1.0, 1.0, 1.0))
    # лицо: узкое, впалые щёки, большой нос, светлые глаза
    g, k = p_head(m, fr, tris=N_HEAD, male=1.0, age=.50, skin='skin', pale=(1.0, 1.03, 1.05), wide=1.02, jaw=1.03, chin=1.08, full=.75, cheek=1.0, hump=.0014, nose_w=1.08, nose_l=.0040, nose_z=.0035, bridge=.0020, tip=1.02, lip=.64, mouth_w=.95, corner=.0010, stubble=.22,
        lip_col=(.86, .60, .58), iris=(.17, .12, .07), iris_r=.0071, eye=.0178, lid=21, lash=.3, brow_mat='hairBrown', brow_tone=1.0, brow_w=1.9, brow_arch=.75, brow_y=.0004, brow_n=80, neck_r=.044, neck_y=-.17, ears=1.14, flush=.9)
    ends = [(0, .086, .0725), (.022, .085, .069), (.043, .077, .056), (.057, .052, .046), (.066, .022, .037), (.0705, -.012, .026), (.0715, -.018, .008), (.0725, .010, -.012), (.069, -.028, -.034), (.056, -.058, -.060), (.031, -.074, -.072), (0, -.078, -.076)]
    p_hair_down(m, fr, 'hairGrey', ends, crown=(.028, .117, -.004), n=26, r=.0100, W=1.02, puff=.0070, tris=1500 / m.lean, seed=6, tone=(.75, 1.30), wave=.003, h=.0021, groove=.0010, locks=20, lr=.0066, long=.98, reach=.005, skull=k)
    for b, l in ((-.5, .026), (.1, .034), (.6, .024)): p_lock(m, fr, 'hairGrey', [(.008, .118, -.036), (.008 + .25 * l * b, .122 + l * .5, -.038), (.010 + .9 * l * b, .121 + l * .85, -.040 - .3 * l)], .0044, seg=6, sides=5, flat=1.6, out=(0, .2, 1), tone=(.8, 1.5), tip=.05, root=.8, seed=b * 9, at=.2)      # вихор
    # соль с перцем: макушка тёмная, виски и низ седые
    def salt(V):
        side = p_sm(.052, .074, np.abs(V[:, 0]) + .012 * p_wave(V, 90, 2)) * p_sm(.085, .045, V[:, 1]); low = p_sm(-.01, -.05, V[:, 1])
        return .11 + .72 * np.clip(.85 * side + .5 * low + .16 * np.clip(p_wave(V * (1, .3, .3), 240, 5), 0, 1), 0, 1)
    n_salt(m, 'hairGrey', salt)
    p_moustache(m, fr, g, k, 'hairBrown', .021, .0080, -.005, .004, 1000, (.85, 1.45))
    # шляпа: тулья с заломом, лента, поля — в левой руке за край
    A, E, H = a.side(1); d, n = a.hand(1); q = P_Frame(H); q.R = n_basis(d, n) @ np.array(rot(rx=62, rz=0).to_3x3()); q.o = np.array(H) + n_basis(d, n) @ np.array((-.01, -.045, .175))
    def hat(t):
        S = 24
        def ring(y, r, dent=0, l=0): return [(r * .86 * math.sin(b), y - dent * math.exp(-(math.sin(b) / .45) ** 2) * (1 if abs(math.cos(b)) < 2 else 0) + l * math.sin(b) ** 2, r * math.cos(b)) for b in np.arange(S) * 2 * PI / S]
        t.loft('gabardine', [ring(0, .100), ring(.04, .098), ring(.085, .090), ring(.108, .078, .004), ring(.112, .060, .012), ring(.108, .034, .020), ring(.100, .004, .012)], False, True)
        t.loft('velvetBlack', [ring(.004, .1015), ring(.004, .1035), ring(.034, .1020), ring(.034, .0995)], False, False)
        t.loft('gabardine', [ring(0, .098), ring(-.002, .130, 0, .010), ring(.000, .154, 0, .022), ring(.004, .156, 0, .024), ring(.004, .150, 0, .020), ring(.004, .102)], False, False)
        t.loft('silkCream', [ring(.104, .004), ring(.09, .072), ring(.03, .092), ring(-.001, .097)], False, False)
    m.prim('handL', hat, {'gabardine': lambda V: np.full((len(V), 3), (.52, .50, .52)), 'silkCream': lambda V: np.full(len(V), .55)}, q)
    m.finish()
