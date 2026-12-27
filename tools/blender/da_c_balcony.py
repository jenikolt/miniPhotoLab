# da_c_balcony.py — балкон: герань, бельё, голуби, миска кота, прищепки.
@model('decora')
def da_geranium(p):
    """Герань на перилах. Соседка снизу считает, что её поливают слишком щедро."""
    da_pot(p, 'brick', .075, .13, 'brick')
    R = random.Random(21)
    for i in range(30):
        a, r = i * 2.4, .1 * math.sqrt((i + 1) / 30)
        y = .15 + .13 * (1 - (r / .12) ** 2) + R.uniform(-.015, .02)
        c = np.array((r * 1.25 * math.cos(a), y, r * 1.25 * math.sin(a)))
        if i % 3 == 0: p.rod('leaf', (0, .11, 0), c, .003, .002, 3)
        q = R.uniform(.024, .036)
        with p.at(*c, rx=R.uniform(-30, 30), rz=R.uniform(-30, 30)):
            V = [(0, -.004, 0)] + [(q * (1 + .12 * (k % 2)) * math.cos(k * PI / 5), .005 * (k % 2), q * (1 + .12 * (k % 2)) * math.sin(k * PI / 5)) for k in range(10)]
            F = [[0, (k + 1) % 10 + 1, k + 1] for k in range(10)]
            p.add(V, F, 'leaf'); p.add(V, [f[::-1] for f in F], 'leaf')
    for i in range(5):
        a = i * 2.2 + .5
        t = np.array((.085 * math.cos(a), .32 + .02 * (i % 3), .085 * math.sin(a)))
        p.rod('leaf', (.03 * math.cos(a), .2, .03 * math.sin(a)), t, .0028, .002, 4)
        for k in range(11):
            y = 1 - 2 * (k + .5) / 11
            r = math.sqrt(1 - y * y)
            p.ball('silkRed', .0125, *(t + (.022 * r * math.cos(k * 2.4), .018 * y, .022 * r * math.sin(k * 2.4))), 1, .8, 1, 5, 3)

def da_drape(p, mat, w, h, y=0, seed=1, n=13, m=6, flare=.0, x=0):
    """Висящая ткань от верёвки y вниз: складки собираются у прищепок."""
    U, W = np.linspace(-.5, .5, n), np.linspace(0, 1, m)
    R = [[(x + u * w * (1 + flare * v), y - h * v - .012 * math.sin(PI * (u + .5)) * (1 - v), (.006 + .02 * v) * math.sin(u * 19 + seed) + .012 * v * math.sin(u * 7 + seed * 2 + v * 2)) for u in U] for v in W]
    surf(p, mat, R, (0, y - h / 2, -5)); surf(p, mat, np.array(R) - (0, 0, .002), (0, y - h / 2, 5))
def da_peg(p, x, y):
    for s in (-1, 1): p.box('oak', .007, .05, .01, x + s * .004, y - .032, s * .004, .002, rz=s * 3)
def da_wash(f, xs):
    """Вещь на верёвке: ось сверху, качает игра."""
    def g(p):
        f(p)
        for x in xs: da_peg(p, x, 0)
    g.__name__ = f.__name__
    return model('decora')(g)
@lambda f: da_wash(f, (-.24, .24))
def da_sheet(p): da_drape(p, 'cottonWhite', .56, .62, 0, 1, 17, 7)
@lambda f: da_wash(f, (-.1, .1))
def da_nightcap(p):
    """Сорочка с длинными рукавами."""
    da_drape(p, 'cottonWhite', .26, .5, 0, 3, 11, 6, .35)
    for s in (-1, 1): p.hull('cottonWhite', [(0, s * .13, 0, .09, .012), (-.16, s * .19, .006, .075, .02), (-.33, s * .215, 0, .05, .018), (-.36, s * .216, 0, .07, .02)][::-1], 'y', 9)
    p.box('lace', .13, .03, .014, 0, -.025, .004, .004)
@lambda f: da_wash(f, (-.06, .06))
def da_hankies(p):
    """Чёрная накидка-тряпица с аппарата: сушится после того, как под ней чихнули."""
    da_drape(p, 'woolBlack', .24, .3, 0, 5, 9, 5)
@lambda f: da_wash(f, (-.03, .03, .1, .16))
def da_socks(p):
    for x, m in ((0, 'silkRed'), (.13, 'woolGrey')):
        p.hull(m, [(0, x, 0, .07, .014), (-.1, x, 0, .062, .02), (-.17, x, .006, .058, .036)][::-1], 'y', 9); p.hull(m, [(-.015, x, -.17, .055, .04), (.035, x, -.18, .052, .032), (.07, x, -.183, .036, .022)], n=9)

@model('decora')
def da_pigeon(p):
    """Голубь: узлы head и tail, стоит на y=0."""
    c = DaClay((-.07, .02, -.15), (.07, .2, .12), .0042)
    c.ell((0, .09, -.005), (.044, .046, .075), rx=-22); c.ell((0, .078, -.07), (.028, .02, .05), .02, rx=-14); c.ell((0, .118, .042), (.03, .036, .034), .02)
    c.build(p, 'woolGrey', 420, [(lambda V: .02 - np.abs(V[:, 1] - .125) - .3 * np.maximum(0, .03 - V[:, 2]), 'paintGreen')])
    for s in (-1, 1):
        with p.at(s * .036, .095, -.02, rx=-20, rz=s * 6):
            p.ball('zinc', .05, 0, 0, -.018, .3, .62, 1.45, 10, 6)
            for k in (0, 1): p.box('woolBlack', .006, .03, .012, s * .0125, -.018 + k * .003, -.035 - k * .024, .003, rx=18)
        p.rod('lips', (s * .015, .05, .0), (s * .016, .003, .008), .0035, seg=5)
        for a in (-24, 0, 24): p.rod('lips', (s * .016, .003, .006), (s * .016 + .024 * math.sin(a * D2R), .002, .006 + .024 * math.cos(a * D2R)), .0025, .0015, 4)
    t = p.node('tail', 0, .075, -.09); t.prism('zinc', [(-.016, 0), (.016, 0), (.026, -.075), (-.026, -.075)], .008, 0, .072, -.088, 'y', .002)
    h = p.node('head', 0, .135, .05)
    h.cap = None
    h.tube('paintGreen', [(0, .125, .045), (0, .15, .055), (0, .165, .058)], [.026, .019, .018], 9)
    h.ball('woolGrey', .0215, 0, .176, .062, 1, .95, 1.1, 10, 7)
    h.lathe('woolBlack', [(.006, 0), (.0045, .012), (.0008, .02)], 0, .172, .082, 6, 'z'); h.ball('cottonWhite', .0045, 0, .1765, .085, seg=6, n=4)
    for s in (-1, 1): h.ball('silkRed', .0045, s * .0195, .18, .068, .6, 1, 1, 6, 4); h.ball('eyeDark', .0025, s * .0222, .18, .069, .6, 1, 1, 5, 3)

@model('decora')
def da_catbowl(p):
    p.lathe('porcelain', [(.055, 0), (.066, .006), (.07, .035), (.074, .038), (.066, .038), (.055, .012), (0, .01)], seg=20)
    p.lathe('curtainBlue', [(.0692, .016), (.0705, .024)], seg=20, cap=False)
    p.cyl('cottonWhite', .058, .002, 0, .02, 0, seg=18, b=0)

@model('decora')
def da_pegbasket(p):
    for i in range(4): p.tube('straw', [((.075 + i * .006 + .003 * (-1) ** (k + i)) * math.cos(k * PI / 9), .01 + i * .019, (.06 + i * .005) * math.sin(k * PI / 9)) for k in range(18)], .011, 4, wrap=True)
    R = random.Random(5)
    for i in range(12): p.box('oak', .008, .06, .012, R.uniform(-.045, .045), .04, R.uniform(-.03, .03), .002, rx=R.uniform(-70, 70), rz=R.uniform(-70, 70))
    p.hose('straw', [(-.09, .07, 0), (-.06, .16, 0), (.06, .16, 0), (.09, .07, 0)], .007, 5, 4)

@model('decora')
def da_ashbox(p):
    """Ящик из-под пластин, теперь огород: лук и петрушка."""
    for s in (-1, 1): p.box('oak', .36, .12, .012, 0, 0, s * .07, .002); p.box('oak', .012, .12, .13, s * .174, 0, 0, .002)
    p.box('soil', .34, .09, .13, 0, .012, 0, .004)
    R = random.Random(9)
    for i in range(34): x = R.uniform(-.15, -.01); z = R.uniform(-.05, .05); p.hose('leaf', [(x, .1, z), (x + R.uniform(-.01, .01), .18, z), (x + R.uniform(-.05, .05), R.uniform(.2, .27), z + R.uniform(-.03, .03))], [.003, .003, .0007], 3, 2)
    for i in range(24): da_leaf(p, 'leaf', (R.uniform(.03, .15), .1, R.uniform(-.045, .045)), i * 137, R.uniform(40, 80), R.uniform(.06, .11), .035, .4, .3, 3)
