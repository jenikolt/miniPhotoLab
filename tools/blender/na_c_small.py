# na_c_small.py — мелочи на столах: кофе, пепельница, камеры, коробки, банка с монетами, книги, пончики, герань, голубь.
@model('ny-decora')
def na_papercup(p):
    """Бумажный стаканчик с кофе."""
    p.lathe('paper', [(.028, 0), (.038, .092), (.0405, .094), (.0405, .098), (.036, .096), (.034, .078)], seg=18, cap=.5)
    p.lathe('enamelGreen', [(.0325, .034), (.0352, .06)], seg=18, cap=False)
    disc(p, 'bakelite', .0345, 0, .08, 0, 16, rx=-90)

@model('ny-decora')
def na_mug(p):
    """Толстая кружка из закусочной."""
    p.lathe('porcelain', [(.034, 0), (.04, .006), (.041, .02), (.036, .045), (.042, .088), (.04, .092), (.035, .088), (.03, .06)], seg=18, cap=.5)
    disc(p, 'bakelite', .033, 0, .07, 0, 16, rx=-90)
    p.lathe('enamelGreen', [(.0416, .078), (.0424, .084)], seg=18, cap=False)
    p.hose('porcelain', [(.036, .074, 0), (.062, .07, 0), (.066, .045, 0), (.05, .025, 0), (.036, .03, 0)], .0065, 7, 4)

@model('ny-decora')
def na_ashtray(p):
    """Стеклянная пепельница: окурки, спичка, одна сигарета ещё целая."""
    p.lathe('glassGreen', [(.05, 0), (.066, .006), (.07, .03), (.06, .032), (.052, .012), (0, .01)], seg=16, cap=.5)
    disc(p, 'woolGrey', .046, 0, .0125, 0, 14, rx=-90)
    R = random.Random(4)
    for i in range(6):
        a = R.uniform(0, 6.2)
        q = np.array((.03 * math.cos(a), .017 + .003 * i, .03 * math.sin(a)))
        u = np.array((math.cos(a * 2.3), .18, math.sin(a * 2.3)))
        p.rod('paper', q, q + u * .02, .0038, seg=6)
        p.rod('straw', q + u * .02, q + u * .028, .0039, seg=6)
    p.rod('paper', (.04, .034, .02), (.1, .036, .04), .004, seg=7)
    p.rod('woolGrey', (.031, .034, .017), (.04, .034, .02), .0038, seg=6)

@model('ny-decora')
def na_percolator(p):
    """Кофейник на электроплитке; узел lid подпрыгивает."""
    p.cyl('enamelBlack', .1, .05, 0, .012, 0, seg=20, b=.01)
    for i in range(3): p.cyl('rubberBlack', .01, .014, .075 * math.cos(i * 2.1), 0, .075 * math.sin(i * 2.1), seg=7)
    p.tube('steelDark', [(.012 + t * .0065) * np.array((math.cos(t), 0, math.sin(t))) + (0, .066, 0) for t in np.linspace(0, 12, 40)], .004, 4)
    p.cyl('bakelite', .012, .015, 0, .034, .098, seg=9, axis='z')
    p.lathe('aluminium', [(.068, .07), (.074, .078), (.07, .16), (.058, .235), (.06, .24)], seg=22, cap=.5)
    p.tube('aluminium', spline([(.064, .14, 0), (.09, .17, 0), (.105, .225, 0), (.118, .235, 0)], 4), [.018, .014, .01, .008], 8)
    p.pipe('bakelite', [(-.062, .22, 0), (-.115, .22, 0), (-.112, .11, 0), (-.09, .1, 0)], .0095, .03, 7)
    L = p.node('lid', 0, .24, 0)
    L.lathe('aluminium', [(.062, .24), (.06, .247), (.03, .262), (.012, .266)], seg=22)
    L.lathe('glassAmber', [(.012, .266), (.018, .278), (.014, .292), (0, .296)], seg=12, cap=False)

@model('ny-decora')
def na_jar(p):
    """Банка с четвертаками: общая касса на бумагу."""
    p.lathe('glass', [(.05, 0), (.056, .008), (.056, .11), (.044, .13), (.046, .15)], seg=20, cap=.5)
    R = random.Random(9)
    for i in range(60):
        a, r = R.uniform(0, 6.28), .038 * R.uniform(0, 1) ** .5
        with p.at(r * math.cos(a), .005 + i * .00135, r * math.sin(a), rx=R.uniform(-13, 13), rz=R.uniform(-13, 13)): p.lathe('chrome' if i % 5 else 'copper', [(.0121, 0), (.0121, .0018), (0, .0018)], seg=9, cap=False)
    p.box('paper', .07, .05, .001, 0, .04, .0565, .0003)

@model('ny-decora')
def na_doughnuts(p):
    """Коробка пончиков: было шесть."""
    w, d, h = .24, .17, .055
    p.box('card', w, .003, d, 0, 0, 0, .0005)
    for s in (-1, 1): p.box('card', w, h, .0025, 0, 0, s * d / 2, .0005); p.box('card', .0025, h, d, s * w / 2, 0, 0, .0005)
    with p.at(0, h, -d / 2, rx=-108): p.box('card', w, .0025, d, 0, 0, d / 2, .0005)
    for i, (x, z, m) in enumerate(((-.07, -.038, 'bread'), (.005, -.036, 'leatherBrown'), (.078, .04, 'bread'), (-.066, .04, 'silkCream'))):
        p.tube('bread', [(x + .022 * math.cos(t), .02, z + .022 * math.sin(t)) for t in np.linspace(0, 2 * PI, 13)[:-1]], .0145, 7, wrap=True)
        if m != 'bread': p.tube(m, [(x + .022 * math.cos(t), .0245, z + .022 * math.sin(t)) for t in np.linspace(0, 2 * PI, 13)[:-1]], .0125, 7, wrap=True)

def na_strap(p, pts): p.tube('leatherBrown', spline(pts, 5), .004, 4, .5)

@model('ny-decora')
def na_cam35(p):
    """Дальномерка на ремне: лежит объективом к +Z."""
    p.box('leatherBellows' if 0 else 'crinkle', .13, .052, .03, 0, .006, 0, .012)
    p.box('chrome', .13, .008, .031, 0, 0, 0, .003)
    p.box('chrome', .128, .013, .03, 0, .056, 0, .005)
    p.box('chrome', .06, .016, .026, -.008, .067, 0, .005)
    for x, r in ((-.048, .011), (.045, .01), (.028, .006)): p.cyl('chrome', r, .01, x, .068, 0, seg=12)
    p.lathe('chrome', [(.024, 0), (.024, .008), (.019, .01), (.019, .024), (.017, .026), (.014, .02)], 0, .031, .014, 18, 'z', cap=False)
    disc(p, 'glassBlue', .0145, 0, .031, .035, 14)
    for x in (-.03, .016): p.box('eyeDark', .008, .006, .002, x, .072, .0135, .0005)
    na_strap(p, [(-.066, .058, 0), (-.1, .03, .02), (-.11, .004, .07), (-.03, .003, .1), (.06, .003, .085), (.115, .006, .04), (.066, .058, 0)])

@model('ny-decora')
def na_camtlr(p):
    """Зеркалка с двумя объективами; шахта открыта."""
    p.box('crinkle', .072, .1, .075, 0, 0, 0, .008)
    p.box('chrome', .074, .004, .077, 0, .098, 0, .002)
    p.box('steelDark', .056, .09, .012, 0, .005, .04, .006)
    for y, r in ((.075, .0165), (.033, .0185)):
        p.lathe('chrome', [(r + .003, 0), (r + .003, .01), (r, .014), (r - .003, .01)], 0, y, .045, 16, 'z', cap=False)
        disc(p, 'glassBlue', r - .002, 0, y, .055, 14)
    for s in (-1, 1): p.box('crinkle', .0015, .045, .05, s * .032, .1, 0, .0004)
    p.box('crinkle', .064, .045, .0015, 0, .1, -.034, .0004); p.box('crinkle', .064, .035, .0015, 0, .1, .034, .0004)
    p.cyl('chrome', .014, .012, .036, .05, 0, seg=14, axis='x')
    na_strap(p, [(-.037, .09, 0), (-.075, .05, .02), (-.09, .004, .07), (-.02, .003, .13), (.07, .003, .1), (.075, .05, .02), (.037, .09, 0)])

@model('ny-decora')
def na_campress(p):
    """Репортёрская камера с большой вспышкой: чаша, батарейная трубка. .3 шириной."""
    p.box('crinkle', .16, .17, .085, 0, 0, 0, .008)
    p.box('crinkle', .15, .012, .13, 0, .004, .095, .004)
    for i in range(5): k = 1 - i * .11; p.box('leatherBrown', .12 * k, .12 * k, .012, 0, .085 - .06 * k, .05 + i * .02, .004)
    p.box('chrome', .076, .085, .006, 0, .042, .15, .003)
    p.lathe('chrome', [(.03, 0), (.03, .012), (.024, .02), (.02, .014)], 0, .085, .152, 16, 'z', cap=False)
    disc(p, 'glassBlue', .02, 0, .085, .167, 14)
    p.box('chrome', .05, .018, .06, .02, .172, 0, .004)
    p.pipe('chrome', [(-.03, .17, .04), (-.03, .24, .04), (.05, .24, .04), (.05, .17, .04)], .0016, .004, 4)
    p.cyl('chrome', .018, .23, -.107, -.0, .0, seg=14)
    p.box('chrome', .03, .018, .02, -.09, .1, 0, .003)
    p.lathe('chrome', [(.012, 0), (.02, .012), (.055, .03), (.082, .06), (.084, .062), (.08, .061), (.05, .033), (.01, .02)], -.107, .27, .0, 20, 'z', cap=False)
    p.lathe('chrome', [(.018, .22), (.02, .27), (.014, .285)], -.107, 0, 0, 12)
    p.ball('glassFrost', .02, -.107, .27, .045, 1, 1, 1.3, 10, 7)
    p.tube('leatherBrown', bend([(.082, .15, 0), (.1, .15, 0), (.1, .04, 0), (.082, .04, 0)], .012), .008, 4, .4)

@model('ny-decora')
def na_printbox(p):
    """Плоская коробка из-под бумаги 8×10: теперь в ней отпечатки. Крышка снизу, y 0…​.045."""
    p.box('cardboard', .27, .03, .215, 0, 0, 0, .002)
    p.box('enamelRed', .276, .034, .221, 0, .011, 0, .003)

@model('ny-decora')
def na_folder(p):
    """Большая папка на завязках, .52×.4, лежит."""
    p.box('cardboard', .52, .004, .4, 0, 0, 0, .001)
    for i in range(5): p.box('paper', .47, .0014, .35, (i % 3 - 1) * .006, .0045 + i * .0022, .006 + (i % 2) * .008, 0, ry=(i * 7 % 5 - 2) * .8)
    p.box('cardboard', .52, .004, .4, 0, .016, 0, .001, rx=-1)
    p.box('leatherBrown', .52, .021, .03, 0, 0, -.186, .003)
    for s in (-1, 1): p.tube('cottonWhite', spline([(s * .1, .018, .2), (s * .1 + .01, .008, .225), (s * .1 + .03, .003, .25), (s * .1 + .02, .002, .285)], 3), .0032, 4, .4)

@model('ny-decora')
def na_books(p):
    """Ряд книг корешками к +Z, .34 длиной; последняя завалилась."""
    R = random.Random(12)
    x = -.17
    for i, m in enumerate(('woolNavy', 'flannel', 'enamelGreen', 'straw', 'gabardine', 'enamelBlack', 'curtainBlue', 'enamelRed')):
        t, h, d = R.uniform(.022, .042), R.uniform(.19, .255), R.uniform(.13, .16)
        rz = -13 if i == 7 else 0
        with p.at(x + t / 2 + (.026 if rz else 0), 0, 0, rz=-rz):
            p.box(m, t, h, d, 0, 0, 0, .003)
            p.box('paper', t * .8, h - .012, d, 0, .006, -.003, 0)
            for y in (.16, .84): p.box('brass' if i % 2 else 'silkCream', t + .0008, .004, .003, 0, h * y, d / 2 - .0008, 0)
        x += t + .001

@model('ny-decora')
def na_bookstack(p):
    """Стопка книг и журналов лежа, .16 высотой."""
    R = random.Random(5)
    y = 0
    for m, w, h, d in (('woolNavy', .23, .035, .17), ('flannel', .24, .028, .175), ('paperOld', .21, .008, .28), ('straw', .19, .03, .14), ('paperOld', .21, .006, .27), ('enamelGreen', .17, .024, .12)):
        with p.at(R.uniform(-.012, .012), y, R.uniform(-.012, .012), ry=R.uniform(-14, 14)):
            if h > .01: p.box('paper', w - .008, h - .006, d - .008, 0, .003, .002, 0); p.box(m, w, .003, d, 0, 0, 0, 0); p.box(m, w, .003, d, 0, h - .003, 0, 0); p.box(m, .004, h, d, -w / 2 + .002, 0, 0, .001)
            else: p.box(m, w, h, d, 0, 0, 0, .001)
        y += h

@model('ny-decora')
def na_geranium(p):
    """Герань в жестяной банке из-под кофе."""
    p.lathe('enamelRed', [(.052, 0), (.054, .004), (.054, .125), (.056, .13), (.05, .13), (.049, .115)], seg=18, cap=.5)
    p.lathe('silkCream', [(.0546, .035), (.0546, .09)], seg=18, cap=False)
    disc(p, 'soil', .05, 0, .116, 0, 14, rx=-90)
    R = random.Random(21)
    for i in range(17):
        a, L = i * 2.4, R.uniform(.06, .2)
        r = .02 + .085 * R.random()
        q = np.array((r * math.cos(a), .12 + L, r * math.sin(a)))
        p.tube('leaf', spline([(.012 * math.cos(a), .115, .012 * math.sin(a)), (r * .5 * math.cos(a), .12 + L * .7, r * .5 * math.sin(a)), q], 2), .002, 3)
        s = R.uniform(.026, .04)
        V = [q] + [q + np.array((s * (1 + .12 * (k % 2)) * math.cos(k * PI / 5), .006 * (1 + k % 2) + .3 * s * math.cos(k * PI / 5 - a), s * math.sin(k * PI / 5))) for k in range(10)]
        p.add(V, [[0, 1 + (k + 1) % 10, 1 + k] for k in range(10)], 'leaf', None)
    for x, z, h in ((.02, .03, .29), (-.045, .0, .25)):
        p.rod('leaf', (0, .12, 0), (x, h, z), .0022, seg=4)
        for k in range(9): p.ball('enamelRed', .011, x + .017 * math.cos(k * 2.4), h + .008 * (k % 3), z + .017 * math.sin(k * 2.4), 1, .7, 1, 6, 4)

@model('ny-decora')
def na_crate(p):
    """Ящик от апельсинов, .46×.3×.3."""
    for s in (-1, 1):
        p.box('plywood', .018, .3, .3, s * .22, 0, 0, .002)
        for i in range(3): p.box('maple', .46, .085, .009, 0, .008 + i * .1, s * .152, .002)
    for i in range(3): p.box('maple', .46, .009, .09, 0, 0, -.1 + i * .1, .002)

@model('ny-decora')
def na_toolbox(p):
    """Ящик с инструментом: стены строили сами."""
    p.box('enamelGrey', .36, .13, .17, 0, 0, 0, .004)
    p.box('eyeDark', .34, .003, .15, 0, .129, 0, 0)
    for s in (-1, 1): p.box('enamelGrey', .012, .2, .06, s * .17, .06, 0, .003)
    p.rod('maple', (-.17, .24, 0), (.17, .24, 0), .012, seg=8)
    p.rod('maple', (-.12, .14, .04), (.1, .165, .03), .011, .013, 8); p.box('steelDark', .03, .028, .09, .11, .15, .03, .006)
    p.rod('enamelRed', (-.13, .14, -.03), (-.02, .16, -.035), .012, seg=8, bev=.003); p.rod('steel', (-.02, .16, -.035), (.12, .18, -.04), .0035, seg=5)
    p.box('steel', .26, .05, .0016, .03, .13, -.06, 0, rz=8); p.box('maple', .1, .07, .018, -.13, .125, -.06, .006)
    p.tube('rubberBlack', [(.06 + .045 * math.cos(t), .145 + .002 * t, .0 + .045 * math.sin(t)) for t in np.linspace(0, 12, 26)], .0035, 4)

@model('ny-decora')
def na_paintcan(p):
    """Банка краски, кисть поперёк: перегородку докрасили в четверг."""
    p.lathe('galvan', [(.08, 0), (.083, .004), (.083, .17), (.086, .176), (.078, .176), (.076, .15)], seg=20, cap=.5)
    disc(p, 'brickPaint', .076, 0, .152, 0, 18, rx=-90)
    p.lathe('brickPaint', [(.0838, .115), (.0842, .172)], seg=20, cap=False)
    for a, L in ((.4, .1), (1.2, .05), (2.1, .13)): p.rod('brickPaint', (.084 * math.cos(a), .17, .084 * math.sin(a)), (.084 * math.cos(a), .17 - L, .084 * math.sin(a)), .006, .003, 5)
    p.pipe('steelDark', [(-.084, .15, 0), (-.1, .1, .09), (.1, .1, .09), (.084, .15, 0)], .002, .04, 4)
    with p.at(0, .18, .0, ry=35): p.box('maple', .14, .01, .022, -.06, 0, 0, .004); p.box('chrome', .03, .014, .05, .02, -.002, 0, .003); p.box('brickPaint', .055, .012, .05, .06, -.001, 0, .003)

@model('ny-decora')
def na_glove(p):
    """Бейсбольная перчатка с мячом."""
    p.hull('leatherBrown', [(0, 0, .01, .09, .04), (.025, 0, 0, .15, .085), (.045, 0, -.01, .15, .09), (.06, 0, -.015, .1, .06)], 'y', 14)
    for i in range(4):
        a = (-24 + i * 17) * D2R
        P = [(-.055 + i * .034, .035, -.03), (-.055 + i * .034 + .05 * math.sin(a), .055, -.08), (-.055 + i * .034 + .085 * math.sin(a), .05, -.125)]
        p.tube('leatherBrown', spline(P, 3), [.024, .024, .016], 8)
    p.tube('leatherBrown', spline([(.07, .035, .01), (.105, .055, -.03), (.1, .06, -.075)], 3), [.026, .024, .016], 8)
    p.tube('straw', [(.06, .065, -.06), (.085, .072, -.075)], .003, 4)
    p.ball('paper', .037, .005, .075, -.035, seg=14, n=9)
    p.tube('silkRed', [(.005 + .0373 * math.cos(t), .075 + .02 * math.sin(2 * t) , -.035 + .0373 * math.sin(t)) for t in np.linspace(0, 2 * PI, 25)[:-1]], .0014, 3, wrap=True)

@model('ny-decora')
def na_clock(p):
    """Школьные часы Ø .34 лицом к +Z: узлы hour и minute, ось z. Циферблат рисует игра."""
    p.lathe('walnut', [(.17, 0), (.172, .02), (.16, .045), (.148, .05), (.146, .032)], 0, 0, 0, 32, 'z', cap=.5)
    p.lathe('brass', [(.147, .045), (.143, .05), (.14, .04)], 0, 0, 0, 32, 'z', cap=False)
    h = p.node('hour', 0, 0, .04); h.box('eyeDark', .009, .085, .002, 0, -.015, .04, 0)
    m = p.node('minute', 0, 0, .043); m.box('eyeDark', .006, .128, .002, 0, -.02, .043, 0); m.cyl('eyeDark', .008, .005, 0, 0, .042, seg=10, axis='z')

@model('ny-decora')
def na_pigeon(p):
    """Голубь на карнизе, клюв к +X; узел head кивает, wings раскрываются. Лапы на y 0."""
    p.hull('woolGrey', [(-.15, 0, .075, .012, .008), (-.1, 0, .078, .045, .02), (-.05, 0, .085, .08, .065), (.01, 0, .09, .09, .09), (.05, 0, .1, .075, .085), (.075, 0, .115, .04, .05)], 'x', 12, 2.1)
    for s in (-1, 1): p.rod('silkRed', (-.0, .055, s * .016), (.0, 0, s * .018), .003, seg=4); p.box('silkRed', .03, .003, .012, .006, 0, s * .018, 0)
    h = p.node('head', .055, .12, 0)
    h.tube('enamelGreen', spline([(.055, .11, 0), (.07, .14, 0), (.076, .165, 0)], 3), [.032, .024, .02], 9)
    h.ball('woolGrey', .021, .08, .178, 0, 1.15, 1, .95, 10, 7)
    h.rod('eyeDark', (.098, .176, 0), (.118, .17, 0), .005, .0015, 5)
    for s in (-1, 1): h.ball('silkRed', .0038, .088, .182, s * .018, seg=5, n=3)
    w = p.node('wings', 0, .12, 0)
    for s in (-1, 1):
        w.hull('woolGrey', [(-.13, s * .012, .1, .01, .02), (-.07, s * .036, .1, .016, .05), (0, s * .044, .1, .016, .06), (.045, s * .036, .108, .012, .035)], 'x', 8, 2.1)
        for x in (-.06, -.035): w.box('woolBlack', .008, .045, .004, x, .078, s * .0465, .001, rz=20)

@model('ny-decora')
def na_sandwich(p):
    """Бутерброд в вощёной бумаге: обед Нелл, он же ужин."""
    p.box('paperOld', .2, .0015, .16, 0, 0, 0, 0, ry=12)
    for x, a in ((-.03, 8), (.045, -14)):
        with p.at(x, .002, 0, ry=a):
            T = [(-.045, -.04), (.045, -.04), (-.045, .045)]
            for y, t, m, k in ((0, .014, 'bread', 1), (.014, .005, 'silkCream', 1.04), (.019, .004, 'flannel', 1.02), (.023, .003, 'leaf', 1.06), (.026, .014, 'bread', 1)): p.prism(m, [(u * k, v * k) for u, v in T], t, 0, y + t / 2, 0, 'y', .003)

@model('ny-decora')
def na_pencils(p):
    """Банка с карандашами, ножницы, линейка."""
    p.lathe('galvan', [(.036, 0), (.037, .1), (.039, .102), (.034, .1), (.033, .02)], seg=16, cap=.5)
    for i, m in enumerate(('straw', 'enamelRed', 'straw', 'enamelBlack', 'enamelGreen', 'enamelRed')):
        a = i * 1.1
        b, t = np.array((.012 * math.cos(a), .02, .012 * math.sin(a))), np.array((.045 * math.cos(a), .165 + .012 * (i % 3), .045 * math.sin(a)))
        u = unit(t - b)
        p.rod(m, b, t, .0037, seg=6); p.rod('maple', t, t + u * .012, .0036, .001, 6)
    p.box('maple', .026, .2, .003, -.012, .02, -.02, 0, rz=8)
    for s in (-1, 1): p.tube('steelDark', [(.03 + s * .012 + .013 * math.cos(t), .135 + .017 * math.sin(t), .015) for t in np.linspace(0, 2 * PI, 11)[:-1]], .0028, 4, wrap=True)
