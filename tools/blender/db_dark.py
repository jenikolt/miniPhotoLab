# db_dark.py — декоратор Б: мелочи тёмной комнаты. Главное здесь силуэт и блик: свет один, рубиновый.

def db_sheet(p, mat, f, nu=14, nv=10, t=.0014, back=True):
    """Мягкий лист: f(u, v) → точка; вторая сторона на расстоянии t вниз по нормали."""
    G = np.array([[f(u, v) for u in np.linspace(0, 1, nu + 1)] for v in np.linspace(0, 1, nv + 1)], float)
    du = np.gradient(G, axis=1); dv = np.gradient(G, axis=0); N = unit(np.cross(dv, du))
    if N[..., 1].sum() < 0: N = -N
    V = [G.reshape(-1, 3)] + ([(G - N * t).reshape(-1, 3)] if back else []); w = nu + 1; F = []; k = w * (nv + 1)
    c = np.cross(G[1, 0] - G[0, 0], G[0, 1] - G[0, 0]); flip = c.dot(N[0, 0]) < 0
    for j in range(nv):
        for i in range(nu):
            q = [j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1, j * w + i + 1]; q = q[::-1] if flip else q
            F.append(q)
            if back: F.append([a + k for a in q[::-1]])
    if back:
        E = [i for i in range(w)] + [j * w + nu for j in range(1, nv + 1)] + [nv * w + i for i in range(nu - 1, -1, -1)] + [j * w for j in range(nv - 1, 0, -1)]
        for a, b in zip(E, E[1:] + E[:1]): F.append([a, b, b + k, a + k] if not flip else [b, a, a + k, b + k])
    return p.add(np.vstack(V), F, mat)

def db_noise(x, y, s=1.0): return noise.noise(Vector((x * s, y * s, 3.7)))

@model('decorb', .15, .03, .12)
def db_cloth(p):
    """Полотенце, сложенное вчетверо: угол отвернулся, край провис."""
    for i, (w, d, y) in enumerate(((.142, .108, .004), (.138, .106, .0105), (.136, .1, .017), (.13, .098, .0235))):
        def f(u, v, i=i, w=w, d=d, y=y):
            x, z = (u - .5) * w, (v - .5) * d; e = max(abs(u - .5), abs(v - .5)) * 2
            q = max(0, u + v - 1.72) / .28 if i == 3 else 0
            return x + .004 * db_noise(v * 3 + i, i) - q * .016, y + .0032 * db_noise(x, z, 30 + i * 6) - .004 * e ** 6 + q * .012, z + .003 * db_noise(u * 3, i + 5) - q * .012
        db_sheet(p, 'linen', f, 16 if i == 3 else 10, 12 if i == 3 else 8, .005)

@model('decorb', .11, .05, .08)
def db_sponge(p):
    """Губка: ещё не решила, сохнет она или мокнет."""
    R = random.Random(3); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    C = [(Vector((R.gauss(0, 1), abs(R.gauss(0, 1)) * 1.2 - .15, R.gauss(0, 1))).normalized(), R.uniform(.06, .17)) for _ in range(120)]; pit = {}
    for v in bm.verts:
        n = v.co.normalized(); q = max(1 - n.angle(c) / r if n.angle(c) < r else 0 for c, r in C); pit[v.index] = q
        c = n * (1 + .13 * noise.fractal(n * 1.6, 1, 2, 3) - .16 * min(1, q * 1.6)); e = lambda a: math.copysign(abs(a) ** .8, a); v.co = Vector((e(c.x) * .052, max(0, .021 + e(c.y) * .024), e(c.z) * .037))
    p.add([v.co[:] for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], ['leatherBrown' if min(pit[v.index] for v in f.verts) > .3 else 'straw' for f in bm.faces]); bm.free()

@model('decorb', .08, .11, .07)
def db_watch(p):
    """Карманные часы мсье Перрена на подставке: циферблат кладёт игра, радиус .0235, центр (0, .062, .0075), наклон -14."""
    slab(p, 'walnutDark', .078, .058, 0, .012, .012, b=.003); p.tube('brassOld', [(0, .01, -.018), (0, .05, -.02), (0, .092, -.012), (0, .101, 0), (0, .097, .006)], .0024, 7)
    p.box('walnutDark', .05, .01, .012, 0, .012, .018, r=.003)
    with p.at(0, .062, 0, rx=-14):
        p.lathe('brass', [(.02, -.0065), (.0262, -.004), (.0275, 0), (.0262, .005), (.0238, .0066), (.0236, .0052), (0, .0052)], seg=30, axis='z')
        p.cyl('brass', .0035, .008, 0, .0265, 0, seg=10, axis='y'); p.lathe('brass', [(.0045, .034), (.0052, .036), (.0052, .040), (.004, .0415)], seg=12)
        p.tube('brass', [(.0062 * math.cos(a), .042 + .0062 * math.sin(a), 0) for a in np.linspace(0, 2 * PI, 15)[:-1]], .0011, 5, wrap=True)
    C = spline([(.004, .05 + .062 - .01, -.004), (.02, .085, -.018), (.03, .03, -.012), (.032, .014, .01), (.02, .0135, .026), (.034, .0035, .034)], 9)
    for i in range(0, len(C) - 1): p.box('brass', .0042, .0016, .0024, *C[i], r=0, ry=i * 47, rz=i * 63)

@model('decorb', .1, .13, .1)
def db_hypo(p):
    """Глиняная банка с кристаллами гипосульфита и деревянный совок. Ровное место под ярлык: радиус .0485, y .02–.07."""
    p.lathe('porcelain', [(.04, 0), (.047, .004), (.048, .012), (.048, .078), (.044, .086), (.046, .09), (.046, .096), (.041, .096), (.04, .086), (.04, .07), (0, .07)], seg=26, cap=.5); R = random.Random(8)
    for i in range(34):
        a, r = i * 2.4, .037 * math.sqrt((i + .5) / 34); s = R.uniform(.007, .012); p.box('cottonWhite', s, s * .6, s * .7, r * math.cos(a), .069 + .012 * (1 - r / .037) + R.uniform(0, .004), r * math.sin(a), r=.0012, rx=R.uniform(-50, 50), ry=i * 51, rz=R.uniform(-40, 40))
    with p.at(.012, .083, -.004, rz=-38, ry=24): p.rod('oak', (0, 0, 0), (0, .075, 0), .0042, .0032, 8, .001); p.ball('oak', .0135, 0, -.006, 0, sy=1.2, sz=.5, seg=10, n=6)

@model('decorb', .1, .04, .07)
def db_goldcase(p):
    """Футляр с ампулами хлорного золота: пять гнёзд, занято четыре. Крышка откинута назад."""
    slab(p, 'leatherBrown', .09, .052, 0, .017, .006, b=.002); p.box('velvetRose', .08, .002, .042, 0, .0162, 0, r=0)
    with p.at(0, .017, -.026, rx=-72): slab(p, 'leatherBrown', .09, .052, 0, .008, .006, 0, .026, b=.002); p.box('velvetRose', .08, .0015, .042, 0, .0075, .026, r=0)
    for i in range(5):
        x = -.03 + i * .015; p.box('eyeDark', .0095, .0012, .036, x, .0174, 0, r=0)
        if i == 3: continue
        p.lathe('liquidGold' if i < 3 else 'gold', [(.0005, -.0155), (.0036, -.013), (.0036, .008)], x, .0205, 0, 10, 'z'); p.lathe('glass', [(.0042, -.016), (.0042, .008), (.0018, .012), (.0016, .017)], x, .0205, 0, 10, 'z')
    p.box('brass', .01, .008, .002, 0, .006, .0265, r=.0008)

@model('decorb', .12, .012, .02)
def db_dropper(p):
    """Пипетка с резиновой грушей, лежит."""
    p.lathe('glass', [(.0008, -.045), (.0032, -.03), (.0034, .03)], 0, .0055, 0, 10, 'x'); p.lathe('rubber', [(.0045, .024), (.0055, .03), (.0072, .042), (.006, .054), (.0035, .057), (.0002, .058)], 0, .0068, 0, 12, 'x')

@model('decorb', .1, .09, .1)
def db_mortar(p):
    """Ступка: мел для золотой ванны."""
    p.lathe('porcelain', [(.026, 0), (.028, .004), (.022, .01), (.034, .022), (.042, .05), (.044, .054), (.039, .054), (.032, .03), (0, .018)], seg=26, cap=.5)
    p.lathe('cottonWhite', [(.0325, .031), (.018, .035), (0, .037)], seg=18, cap=False)
    with p.at(-.004, .03, 0, rz=-34, rx=12): p.lathe('porcelain', [(.0002, 0), (.0105, .004), (.011, .012), (.0062, .024), (.0062, .07), (.0078, .08), (.005, .084), (.0002, .085)], seg=14)

@model('decorb', .3, .1, .36)
def db_trays(p):
    """Запасные ванночки стопкой, верхняя сбита набок."""
    for i, (m, ry, k) in enumerate((('enamelWhite', 0, 1), ('zinc', 3, .97), ('enamelWhite', -7, .92))):
        with p.at(0, i * .026, 0, ry=ry, k=k): rrings(p, m, [(0, .23, .3, .02), (.045, .27, .34, .026), (.049, .286, .356, .03), (.045, .262, .332, .024), (.006, .224, .294, .018)], 4)

@model('decorb', .3, .46, .3)
def db_carboy(p):
    """Бутыль дистиллированной воды в ивовой корзине."""
    p.lathe('glassGreen', [(.1, .02), (.132, .06), (.138, .16), (.12, .25), (.06, .32), (.026, .35), (.024, .4), (.03, .405), (.03, .418), (.02, .418)], seg=24, cap=.5)
    p.lathe('cork', [(.02, .4), (.024, .436), (.02, .442)], seg=12)
    for j in range(8):
        y, r = .012 + j * .025, .122 + .024 * math.sin(min(1, j / 5) * 1.6); n = 28
        p.tube('straw', [((r + .0035 * (-1) ** (i + j)) * math.cos(i * 2 * PI / n), y, (r + .0035 * (-1) ** (i + j)) * math.sin(i * 2 * PI / n)) for i in range(n)], .0125, 5, wrap=True)
    for s in (-1, 1): p.tube('straw', spline([(s * .13, .17, -.05), (s * .165, .24, -.02), (s * .165, .24, .02), (s * .13, .17, .05)], 4), .009, 6)

@model('decorb', .4, .24, .28)
def db_crate(p):
    """Ящик со стеклом: солома торчит. Надпись на торце +Z кладёт игра."""
    for y in (0, .072, .144):
        for s in (-1, 1): p.box('oak', .38, .066, .012, 0, y, s * .124, r=.002); p.box('oak', .012, .066, .24, s * .184, y, 0, r=.002)
    for a in (-1, 1):
        for b in (-1, 1): p.box('oak', .02, .214, .02, a * .168, 0, b * .108, r=.002)
    p.box('oak', .36, .01, .24, 0, .001, 0, r=0); p.box('straw', .35, .14, .23, 0, .01, 0, r=.02); R = random.Random(2)
    for i in range(70):
        x, z, a = R.uniform(-.165, .165), R.uniform(-.105, .105), R.uniform(0, 360); L = R.uniform(.03, .07)
        p.tube('straw', [(x, .145, z), (x + L * .5 * math.cos(a), .165 + R.uniform(0, .03), z + L * .5 * math.sin(a)), (x + L * math.cos(a), .15 + R.uniform(0, .02), z + L * math.sin(a))], .0016, 3)

@model('decorb', .27, .3, .27)
def db_bucket(p):
    """Ведро под ополоски, тряпка через край."""
    p.lathe('zinc', [(.085, 0), (.088, .004), (.12, .225), (.125, .228), (.125, .234), (.117, .234), (.084, .01), (0, .01)], seg=28, cap=.5); p.lathe('zinc', [(.097, .07), (.1005, .073), (.099, .079)], seg=28, cap=False)
    p.lathe('liquidDev', [(.104, .13), (0, .131)], seg=20, cap=False)
    p.tube('iron', spline([(-.122, .215, 0), (-.128, .19, .05), (-.09, .165, .115), (0, .15, .142), (.09, .165, .115), (.128, .19, .05), (.122, .215, 0)], 5), .003, 6); p.rod('oak', (-.04, .151, .142), (.04, .151, .142), .008, seg=10, bev=.002)
    db_sheet(p, 'linen', lambda u, v: (-.05 + .11 * (u - .5) + .006 * math.sin(v * 9 + u * 7), .24 - (abs(v - .35) * .24) + .004 * math.sin(u * 17), .06 + (v - .35) * .1 * (1 if v > .35 else .7) + (.022 if v > .35 else 0) + .007 * math.sin(u * 13)), 14, 12, .003)

@model('decorb', .42, .78, .1)
def db_apron(p):
    """Фартук прежнего помощника на гвозде: низ висит складками. Верх петли y .78, стена z = -.05."""
    def f(u, v):
        w = lerp(.16, .4, min(1, max(0, (v - .22) / .2)) ** .7); k = .3 + v; x = (u - .5) * w
        return x, .66 - v * .64 + .012 * math.sin(u * 9) * v, -.022 + .02 * k * math.sin(u * 19 + 1.2 * math.sin(v * 3)) + .01 * v * math.sin(u * 7 + 2)
    db_sheet(p, 'linen', f, 40, 20, .002)
    p.tube('linen', spline([(-.075, .655, -.01), (-.04, .73, -.02), (0, .775, -.03), (.04, .73, -.02), (.075, .655, -.01)], 5), .005, 5, .4)
    for s in (-1, 1): p.tube('linen', spline([(s * .19, .43, -.01), (s * .2, .3, .0), (s * .185, .2, .012), (s * .195, .12, .0)], 5), .005, 5, .4)
    p.lathe('iron', [(.004, 0), (.003, .035), (.006, .037)], 0, .772, -.05, 8, 'z')
    db_sheet(p, 'linen', lambda u, v: (-.06 + u * .14, .33 - v * .13 - .008 * math.sin(u * PI), .012 + .012 * math.sin(u * PI)), 8, 5, .002)

@model('decorb', .09, .07, .09)
def db_candle(p):
    """Огарок на блюдце и спички россыпью: на случай, если фонарь заупрямится."""
    p.lathe('enamelWhite', [(.026, 0), (.04, .006), (.043, .012), (.04, .012), (.025, .004), (0, .004)], seg=22, cap=.5); p.lathe('cottonWhite', [(.02, .004), (.015, .007), (.0115, .012), (.0115, .04), (.0095, .042), (0, .039)], seg=14, cap=False)
    p.tube('cottonWhite', [(.0112, .038, .002), (.013, .025, .003), (.0135, .013, .003)], [.002, .0026, .0035], 6); p.rod('eyeDark', (0, .038, 0), (.0015, .048, 0), .0009, seg=4)
    p.tube('enamelWhite', spline([(-.04, .01, 0), (-.058, .012, 0), (-.06, .004, 0), (-.045, .003, 0)], 4), .003, 6, .5)

@model('decorb', .055, .02, .038)
def db_matches(p):
    """Коробок: выдвинут, три спички снаружи. Этикетка сверху .046×.03 на y .0145."""
    p.box('cardboard', .05, .014, .034, 0, 0, 0, r=.0006); p.box('paperOld', .02, .0105, .0305, .032, .0015, 0, r=.0006)
    for i, (x, z, a) in enumerate(((.035, .032, 12), (.012, .036, -22), (.05, .03, 64))):
        with p.at(x, .0012, z, ry=a): p.box('oak', .04, .0018, .0018, 0, 0, 0, r=0); p.ball('wax', .0017, .02, .001, 0, sx=1.5, seg=6, n=4)

@model('decorb', .12, .22, .06)
def db_brushes(p):
    """Плоская кисть для пыли и щётка на гвоздях. Стена z = -.03."""
    for x, h, w, m in ((-.028, .13, .036, 'hairDark'), (.034, .1, .026, 'cottonWhite')):
        p.box('oak', .012, h, .008, x, .2 - h, -.02, r=.003); p.box('brassOld', w, .018, .011, x, .186 - h, -.02, r=.001); p.box(m, w * .94, .036, .009, x, .151 - h, -.02, r=.003, top=(1.12, .6)); p.tube('straw', [(x, .197, -.02), (x - .004, .21, -.022), (x, .218, -.026), (x + .004, .21, -.022), (x, .197, -.02)], .001, 4); p.cyl('iron', .0022, .014, x, .216, -.03, seg=6, axis='z')
