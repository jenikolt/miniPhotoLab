# da_b_room.py — житьё у печки и на стенах: часы, ведро с углём, кофейник, лежанка, растения, течь в крыше.
@model('decora', .34, .78, .15)
def da_clock(p):
    """Настенные часы с маятником: стрелки и маятник двигает игра. Циферблат рисует бумага."""
    p.box('walnut', .26, .44, .12, 0, .16, 0, .008)
    p.box('walnutDark', .3, .03, .14, 0, .6, 0, .008); p.box('walnutDark', .29, .025, .135, 0, .14, 0, .006)
    p.prism('walnut', [(-.13, 0), (.13, 0), (.1, .05), (.045, .075), (0, .12), (-.045, .075), (-.1, .05)], .05, 0, .63, .02, 'z', .005)
    p.ball('brass', .016, 0, .762, .02, seg=9, n=6)
    p.prism('walnut', [(-.11, 0), (.11, 0), (.05, -.07), (0, -.1), (-.05, -.07)], .05, 0, .14, .01, 'z', .005)
    p.ball('walnutDark', .018, 0, .035, .01, seg=9, n=6)
    for s in (-1, 1):
        p.lathe('walnutDark', [(.014, .17), (.016, .19), (.01, .21), (.013, .38), (.01, .55), (.016, .575), (.014, .595)], s * .118, 0, .066, 9)
        p.ball('brass', .011, s * .118, .632, .055, seg=8, n=5)
    p.tube('brass', [(.098 * math.cos(t), .485 + .098 * math.sin(t), .064) for t in np.linspace(0, 2 * PI, 29)[:-1]], .007, 6, wrap=True)
    p.box('woolBlack', .15, .17, .002, 0, .19, .0605, 0)
    p.pipe('brassOld', [(-.078, .185, .062), (.078, .185, .062), (.078, .365, .062), (-.078, .365, .062)], .004, .01, 4, 2, True)
    q = p.node('pend', 0, .39, .066)
    q.rod('brassOld', (0, .39, .066), (0, .235, .066), .0025, seg=4); q.lathe('brass', [(.026, 0), (.024, .005), (0, .007)], 0, .23, .064, 16, 'z')
    h = p.node('hour', 0, .485, .067); h.prism('iron', [(-.005, -.012), (.005, -.012), (.006, .035), (0, .055), (-.006, .035)], .0014, 0, .485, .067, 'z', 0)
    m = p.node('minute', 0, .485, .07); m.prism('iron', [(-.0035, -.015), (.0035, -.015), (.003, .06), (0, .08), (-.003, .06)], .0014, 0, .485, .07, 'z', 0)
    p.cyl('brass', .006, .012, 0, .485, .062, axis='z', seg=8)

@model('decora')
def da_coal(p):
    """Ведро с углём и совок."""
    p.lathe('castIron', [(.09, 0), (.095, .01), (.125, .2), (.13, .21), (.12, .21), (.092, .02), (0, .02)], seg=18, sx=1.15)
    p.hose('iron', [(-.14, .2, 0), (-.13, .3, .03), (0, .34, .05), (.13, .3, .03), (.14, .2, 0)], .005, 5, 5)
    R = random.Random(4)
    for i in range(20):
        a, r = R.uniform(0, 2 * PI), .1 * math.sqrt(R.random())
        p.rock('woolBlack', *(R.uniform(.045, .07) for _ in 'xyz'), 1.1 * r * math.cos(a), .15 + .05 * (1 - r / .1) + R.uniform(0, .02), r * math.sin(a), i, 1, .4)
    with p.at(.06, .2, .02, rx=-25, rz=-35): p.rod('brassOld', (0, 0, 0), (0, .2, 0), .007, seg=6); p.ball('brassOld', .013, 0, .21, 0, seg=8, n=5)
    for i, (x, z) in enumerate(((.2, .08), (.17, .15), (-.18, .1))): p.rock('woolBlack', .04, .03, .035, x, 0, z, 30 + i, 1, .4)

@model('decora')
def da_firetools(p):
    p.lathe('castIron', [(.09, 0), (.085, .015), (.02, .03), (.009, .06)], seg=14); p.rod('castIron', (0, .04, 0), (0, .56, 0), .008, seg=7); p.ball('brass', .018, 0, .575, 0, seg=9, n=6)
    p.rod('castIron', (-.08, .5, 0), (.08, .5, 0), .006, seg=6)
    p.rod('iron', (-.07, .5, .012), (-.075, .08, .012), .0045, seg=5); p.hose('iron', [(-.075, .08, .012), (-.075, .05, .012), (-.05, .045, .012)], .0045, 5, 3); p.ball('brass', .011, -.07, .51, .012, seg=7, n=5)
    p.rod('iron', (.07, .5, .012), (.075, .16, .012), .0045, seg=5); p.box('iron', .075, .1, .006, .075, .06, .012, .003); p.ball('brass', .011, .07, .51, .012, seg=7, n=5)

@model('decora')
def da_coffeepot(p):
    """Эмалированный кофейник мадам Перрен: скол с того дня, когда приходил фининспектор."""
    p.lathe('curtainBlue', [(.062, 0), (.066, .008), (.052, .1), (.042, .15), (.044, .156)], seg=20)
    p.lathe('curtainBlue', [(.045, .156), (.03, .176), (.008, .182), (0, .183)], seg=18, cap=False); p.ball('walnutDark', .01, 0, .192, 0, seg=8, n=5)
    p.hose('curtainBlue', [(.05, .05, 0), (.08, .08, 0), (.095, .14, 0), (.112, .152, 0)], [.018, .013, .009, .008], 8, 4)
    p.hose('walnutDark', [(-.044, .14, 0), (-.09, .13, 0), (-.095, .07, 0), (-.058, .045, 0)], .007, 6, 4)
    p.ball('enamelChip', .011, .03, .03, .054, 1, .8, .4, 7, 4)

@model('decora')
def da_catbed(p):
    """Лежанка кота: старая накидка в корзине. Середина продавлена."""
    p.tube('straw', [(.2 * math.cos(t), .045, .16 * math.sin(t)) for t in np.linspace(0, 2 * PI, 25)[:-1]], .036, 8, wrap=True)
    p.tube('straw', [(.215 * math.cos(t), .085, .172 * math.sin(t)) for t in np.linspace(0, 2 * PI, 25)[:-1]], .024, 7, wrap=True)
    p.lathe('velvetRose', [(.2, .07), (.15, .075), (.07, .045), (0, .04)], seg=20, sz=.8, cap=False)
    for i in range(7): p.hose('velvetRose', [(.17 * math.cos(i * .9), .075, .13 * math.sin(i * .9)), (.1 * math.cos(i * .9 + .4), .07, .08 * math.sin(i * .9 + .4)), (.04 * math.cos(i * .9 + .7), .05, .03 * math.sin(i * .9))], [.012, .017, .005], 6, 3)

def da_leaf(p, mat, base, ang, el, L, w, droop=.3, fold=.2, n=4):
    """Лист-лодочка от точки base: азимут, подъём, длина, ширина; видна с двух сторон."""
    a, e = ang * D2R, el * D2R
    d = np.array((math.cos(a) * math.cos(e), math.sin(e), -math.sin(a) * math.cos(e)))
    s = np.array((math.sin(a), 0, math.cos(a)))
    R = []
    for i in range(n + 1):
        t = i / n
        c = np.array(base) + d * L * t + np.array((0, -droop * L * t * t, 0))
        q = w * math.sin(PI * min(.97, t * .93 + .05)) ** .8 / 2
        R.append([c - s * q + (0, fold * q, 0), c, c + s * q + (0, fold * q, 0)])
    p.loft(mat, R, False, False, closed=False)
    p.loft(mat, [r[::-1] for r in R], False, False, closed=False)
def da_pot(p, mat, r, h, dish=None):
    if dish: p.lathe(dish, [(r * .9, 0), (r * 1.15, .012), (r * 1.08, .014), (r * .85, .006), (0, .006)], seg=16, cap=.5)
    p.lathe(mat, [(r * .76, .006), (r * .95, h * .78), (r * 1.07, h * .78), (r * 1.07, h), (r * .94, h), (r * .9, h * .86)], seg=16, cap=.5)
    p.lathe('soil', [(r * .92, h * .86), (r * .5, h * .91), (0, h * .92)], seg=12, cap=False)

@model('decora')
def da_palm(p):
    """Та самая пальма, над которой смеются в журналах: у каждого фотографа такая."""
    da_pot(p, 'brassOld', .13, .22)
    R = random.Random(6)
    for i in range(4): p.tube('walnut', spline([(0, .18, 0), (.03 * math.cos(i * 1.6), .35, .03 * math.sin(i * 1.6)), (.05 * math.cos(i * 1.6), .5 + .07 * i, .05 * math.sin(i * 1.6))], 3), [.013, .009], 6)
    for i in range(13):
        a = i * 2.4
        b = np.array((.05 * math.cos(a), .48 + .02 * (i % 4), .05 * math.sin(a)))
        L, e = R.uniform(.34, .5), R.uniform(35, 78) * D2R
        d = np.array((math.cos(a), 0, math.sin(a)))
        P = spline([b, b + d * L * .5 * math.cos(e) + (0, L * .62 * math.sin(e), 0), b + d * L * 1.02 + (0, L * (.7 * math.sin(e) - .25), 0)], 5)
        p.tube('leaf', P, [.004, .0015], 4)
        T = unit(np.gradient(P, axis=0))
        for k in range(2, len(P)):
            for s in (-1, 1):
                q = unit(np.cross(T[k], (0, 1, 0))) * s
                l = .16 * math.sin(PI * (k / len(P) * .8 + .15))
                m = P[k] + q * l * .55 + T[k] * l * .5 + (0, .008, 0)
                t = P[k] + q * l + T[k] * l * .8 - (0, l * .4, 0)
                w = T[k] * .008
                V = [P[k] - w * .4, P[k] + w * .4, m + w, t, m - w]
                p.add(V, [[0, 1, 2, 3, 4]], 'leaf'); p.add(V, [[4, 3, 2, 1, 0]], 'leaf')

@model('decora')
def da_aspidistra(p):
    """Аспидистра: живёт без света, без воды и без сочувствия."""
    da_pot(p, 'brick', .07, .12, 'brick')
    R = random.Random(12)
    for i in range(15): da_leaf(p, 'leaf', (.02 * math.cos(i * 2.4), .1, .02 * math.sin(i * 2.4)), i * 137.5, R.uniform(48, 82), R.uniform(.26, .38), R.uniform(.05, .07), R.uniform(.25, .6), .3, 5)

@model('decora')
def da_bucket(p):
    """Цинковое ведро под течью в стеклянной крыше: рябь двигает игра (узел water)."""
    p.lathe('zinc', [(.095, 0), (.1, .008), (.13, .21), (.136, .216), (.128, .216), (.098, .015), (0, .015)], seg=22)
    for y in (.06, .15): p.lathe('zinc', [(.0995 + y * .142, y - .004), (.105 + y * .142, y), (.1 + y * .142, y + .004)], seg=22, cap=False)
    p.hose('iron', [(-.13, .2, 0), (-.15, .12, .07), (0, .08, .135), (.15, .12, .07), (.13, .2, 0)], .004, 5, 5)

@model('decora')
def da_ladder(p):
    """Стремянка: до верхней шторы палкой не всегда дотянешься."""
    for s in (-1, 1):
        with p.at(s * .19, 0, .16, rx=-13): p.box('oak', .045, 1.12, .022, 0, 0, 0, .004)
        with p.at(s * .17, 0, -.2, rx=9): p.box('oak', .03, 1.08, .02, 0, 0, 0, .004)
    for i in range(4): y = .24 + i * .25; p.box('oak', .36, .02, .1, 0, y, .16 - y * math.tan(13 * D2R), .004)
    p.box('walnut', .42, .025, .16, 0, 1.08, -.07, .005)
    for s in (-1, 1): p.hose('linen', [(s * .17, .5, .04), (s * .17, .44, -.03), (s * .165, .5, -.12)], .003, 4, 4)

@model('decora')
def da_rolls(p):
    """Свёрнутые задники: лес, салон и «буря на море»."""
    for i, (x, z, h, m, a) in enumerate(((0, 0, 2.0, 'canvasBackdrop', -3), (.1, .03, 1.75, 'linen', 2), (-.09, .05, 1.85, 'curtainBlue', -5))):
        with p.at(x, 0, z, rz=a, rx=-3):
            p.cyl(m, .048, h, 0, .03, 0, seg=14); p.cyl('oak', .016, h + .07, 0, 0, 0, seg=8)
            S = [((.012 + .0045 * k) * math.cos(k), (.012 + .0045 * k) * math.sin(k)) for k in np.linspace(0, 7.5, 22)]
            p.tube('paperOld', [(u, h + .032, v) for u, v in S], .002, 3)
            for y in (.5, h - .4): p.tube('oak' if i else 'silkRed', [(.05 * math.cos(t), y, .05 * math.sin(t)) for t in np.linspace(0, 2 * PI, 15)[:-1]], .005, 4, wrap=True)

@model('decora')
def da_stockings(p):
    """Верёвочка над печкой: чёрный чулок и полосатый, хозяйские, парой не стали."""
    p.hose('linen', [(-.3, 0, 0), (0, -.035, 0), (.3, 0, 0)], .0025, 4, 6)
    for x, m, y in ((-.12, 'woolBlack', -.022), (.06, 'woolGrey', -.028)):
        p.hull(m, [(y, x, 0, .075, .016), (y - .14, x, 0, .07, .022), (y - .24, x, .004, .05, .024), (y - .3, x, .012, .056, .04)], 'y', 10)
        p.hull(m, [(-.02, x, y - .3, .05, .045), (.03, x, y - .315, .05, .036), (.075, x, y - .32, .04, .026)], n=9)
        for s in (-1, 1): p.box('oak', .007, .05, .012, x + s * .022, y - .018, 0, .002)
    for k in range(4): p.lathe('silkRed', [(.0365, 0), (.0372, .012)], .06, -.075 - k * .045, 0, 10, sz=.33, cap=False)
