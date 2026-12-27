# da_a_toys.py — реквизит для детей и гостей: лошадка, корзина с игрушками, шляпы, зонтик, перья, фальшивая скала.
def da_brim(p, mat, r, y=0, sx=1.0, sz=1.18, wave=0.0, roll=.0, r0=.082, t=.004, seg=28):
    """Поля шляпы: кольцо от тульи до края с волной и загибом."""
    a = -np.arange(seg) * 2 * PI / seg
    def ring_(q, h): return [(q * math.cos(k) * sx, y + h + (q - r0) / (r - r0) * wave * math.sin(2 * k + .5), q * math.sin(k) * sz) for k in a]
    m = (r + r0) / 2
    p.loft(mat, [ring_(r0, t), ring_(m, t), ring_(r, t + roll), ring_(r + .003, t / 2 + roll), ring_(r, roll), ring_(m, 0), ring_(r0, 0)][::-1], False, False)

@model('decora', .3, .2, .34)
def da_tophat(p):
    da_brim(p, 'woolBlack', .135, .004, 1, 1.15, .012, .012)
    p.lathe('woolBlack', [(.084, .0), (.08, .05), (.082, .15), (.088, .182), (.085, .188), (0, .19)], seg=22, sz=1.12, cap=False)
    p.lathe('silkCream', [(.0855, .008), (.082, .034)], seg=22, sz=1.12, cap=False)

@model('decora')
def da_bowler(p):
    da_brim(p, 'tweed', .125, .004, 1, 1.15, .016, .012)
    p.lathe('tweed', [(.084, 0), (.085, .05), (.076, .09), (.05, .115), (.02, .124), (0, .125)], seg=20, sz=1.15, cap=False)
    p.lathe('woolBlack', [(.0865, .006), (.0868, .03)], seg=20, sz=1.15, cap=False)

@model('decora')
def da_boater(p):
    da_brim(p, 'straw', .15, .002, 1, 1.12, .004)
    p.lathe('straw', [(.084, 0), (.083, .06), (.079, .064), (0, .065)], seg=22, sz=1.12, cap=False)
    p.lathe('silkRed', [(.0855, .005), (.0848, .036)], seg=22, sz=1.12, cap=False)
    with p.at(-.088, .02, 0, ry=-90):
        for s in (-1, 1): p.box('silkRed', .045, .022, .008, s * .026, -.011, .004, .006, rz=s * 12)

def da_plume(p, mat, pts, w, n=9, r=.0022):
    """Страусовое перо: стержень и два мягких опахала."""
    P = spline(pts, n)
    T = unit(np.gradient(P, axis=0))
    S = unit(np.cross(T, (.2, 1, .35)))
    p.tube(mat, P, [r, r * .4], 4)
    k = np.linspace(0, 1, len(P))
    q = w * np.sin(PI * np.clip(k * .82 + .16, 0, 1)) ** .7 * (1 + .16 * (np.arange(len(P)) % 2))
    U = np.cross(S, T)
    for s in (-1, 1):
        A = P + S * (s * q)[:, None] - U * (q * .55)[:, None]
        surf(p, mat, [P, (P + A) / 2 + U * (q * .16)[:, None], A], P.mean(0) - (0, .4, 0))
        surf(p, mat, [P, (P + A) / 2 + U * (q * .16)[:, None], A], P.mean(0) - (0, .4, 0), out=False)

@model('decora')
def da_ladyhat(p):
    """Дамская шляпа 1896 года: плоские поля, банты, перья торчком."""
    da_brim(p, 'velvetRose', .19, .006, 1.05, 1.0, .02)
    p.lathe('velvetRose', [(.085, .0), (.082, .055), (.07, .066), (0, .068)], seg=20, cap=False)
    p.lathe('silkCream', [(.0865, .006), (.085, .03)], seg=20, cap=False)
    for i in range(5):
        a = i * 72 + 20
        with p.at(.02, .03, .07, ry=a): p.hull('silkCream', [(0, 0, 0, .012, .01), (.03, .0, .012, .045, .022), (.06, 0, .02, .03, .012)], n=8)
    da_plume(p, 'woolBlack', [(.05, .05, .03), (.06, .15, .02), (.03, .23, -.03), (-.05, .24, -.1)], .032)
    da_plume(p, 'cottonWhite', [(.03, .05, .04), (.02, .14, .03), (-.04, .19, .0), (-.12, .16, -.05)], .03)

@model('decora')
def da_kepi(p):
    """Матроска Эмиля: белый блин с лентой и помпоном."""
    p.lathe('cottonWhite', [(.08, 0), (.082, .03), (.115, .05), (.11, .066), (.05, .076), (0, .077)], seg=22, cap=False)
    p.lathe('woolNavy', [(.0822, .002), (.0842, .028)], seg=22, cap=False)
    p.ball('silkRed', .018, 0, .085, 0, seg=10, n=6)
    for s in (-1, 1): p.prism('woolNavy', [(-.009, 0), (.009, 0), (.009, -.12), (0, -.112), (-.009, -.12)], .002, s * .012, .02, -.085, 'z', 0)

@model('decora', .8, .82, .3)
def da_horse(p):
    """Лошадка на качалке: краска вытерта там, где держались. Смотрит вправо."""
    for s in (-1, 1):
        a = np.linspace(-62, 62, 13) * D2R
        R = .5
        P = [(R * math.sin(t), R + .012 - R * math.cos(t), s * (.12 + .0 * t)) for t in a]
        p.tube('silkRed', P, .016, 6, 1.2)
        for x, y in ((-.22, .43), (.2, .43)): p.rod('paintWhite', (x * .8, y, s * .055), (x * 1.25, .075, s * .115), .03, .017, 8, .004)
    for x in (-.27, .27): p.box('silkRed', .05, .018, .27, x, .078, 0, .005)
    p.box('walnut', .32, .016, .1, 0, .055, 0, .004)
    p.hull('paintWhite', [(-.27, 0, .5, .1, .1), (-.24, 0, .5, .16, .17), (-.12, 0, .49, .17, .19), (.02, 0, .485, .16, .175), (.16, 0, .5, .17, .19), (.23, 0, .52, .13, .16), (.26, 0, .54, .06, .08)], 'x', 14, 2.2)
    p.tube('paintWhite', spline([(.17, .52, 0), (.25, .63, 0), (.29, .72, 0)], 4), [.085, .062, .05], 10)
    p.hull('paintWhite', [(-.075, 0, 0, .07, .075), (-.03, 0, 0, .088, .1), (.05, 0, -.022, .066, .076), (.105, 0, -.036, .056, .058), (.13, 0, -.04, .03, .03)], 'x', 12, 2.2) if 0 else None
    with p.at(.31, .735, 0, rz=-28):
        p.hull('paintWhite', [(-.07, 0, 0, .06, .07), (-.03, 0, .004, .088, .105), (.05, 0, -.004, .066, .078), (.11, 0, -.01, .056, .06), (.135, 0, -.012, .03, .03)], 'x', 12, 2.2)
        for s in (-1, 1):
            p.lathe('paintWhite', [(.016, 0), (.018, .02), (.002, .055)], -.05, .045, s * .028, 7)
            p.ball('eyeDark', .0095, .012, .016, s * .037, seg=8, n=5)
            p.ball('eyeDark', .006, .115, .0, s * .022, seg=6, n=4)
        p.tube('leatherBrown', [(.062, .04 * math.cos(t), .037 * math.sin(t)) for t in np.linspace(0, 2 * PI, 11)[:-1]], .005, 4, wrap=True)
        p.tube('leatherBrown', [(-.028, .058 * math.cos(t), .048 * math.sin(t)) for t in np.linspace(0, 2 * PI, 11)[:-1]], .005, 4, wrap=True)
        p.box('silkRed', .03, .05, .06, -.055, .045, 0, .012)
    for i in range(9):  # грива и хвост из мочала
        t = i / 8
        q = np.array((lerp(.13, .268, t), lerp(.6, .8, t), 0))
        p.hose('hairDark', [q, q + (-.045, .012, .02 * (-1) ** i), q + (-.07, -.055, .05 * (-1) ** i)], .014, 5, 3)
    p.hose('hairDark', [(-.26, .53, 0), (-.34, .52, .01), (-.36, .4, .02), (-.33, .28, 0)], [.018, .03, .028, .006], 7, 4)
    cushion(p, 'velvetRose', .19, .045, .16, -.01, .565, 0)
    p.tube('brassOld', [(-.01 + .0, .485 + .1 * math.cos(t), .092 * math.sin(t)) for t in np.linspace(0, 2 * PI, 17)[:-1]], .008, 4, wrap=True)
    for s in (-1, 1):
        p.rod('leatherBrown', (0, .5, s * .095), (.0, .35, s * .11), .005, seg=5)
        p.tube('brass', [(.025 * math.cos(t), .325 + .028 * math.sin(t), s * .112) for t in np.linspace(0, 2 * PI, 9)[:-1]], .004, 4, wrap=True)
    p.hose('leatherBrown', [(.37, .7, .03), (.24, .66, .07), (.1, .62, .03), (.1, .62, -.03), (.24, .66, -.07), (.37, .7, -.03)], .005, 4, 4)

@model('decora')
def da_toybasket(p):
    """Корзина «чтобы сидел смирно»: мяч, барабан, труба, кукла, деревянная сабля."""
    prof = [(.13, 0), (.15, .06), (.165, .13), (.175, .2)]
    for i in range(7):
        r = np.interp(i / 6 * .19, [q[1] for q in prof], [q[0] for q in prof])
        p.tube('straw', [((r + .006 * (-1) ** (k + i)) * math.cos(k * PI / 12), .012 + i * .03, (r + .006 * (-1) ** (k + i)) * math.sin(k * PI / 12)) for k in range(24)], .017, 4, wrap=True)
    p.cyl('walnutDark', .13, .02, 0, .0, 0, seg=16)
    p.tube('straw', [(.176 * math.cos(t), .215, .176 * math.sin(t)) for t in np.linspace(0, 2 * PI, 25)[:-1]], .016, 6, wrap=True)
    for s in (-1, 1): p.hose('straw', [(s * .175, .2, -.05), (s * .2, .27, -.03), (s * .2, .27, .03), (s * .175, .2, .05)], .01, 5, 4)
    p.ball('silkRed', .075, -.07, .21, .05, seg=16, n=10)
    p.lathe('cottonWhite', [(.0755, -.012), (.0762, 0), (.0755, .012)], -.07, .21, .05, 16, cap=False)
    with p.at(.075, .19, .04, rx=30, rz=-24):
        p.cyl('curtainBlue', .065, .07, 0, 0, 0, seg=18)
        for y in (0, .066): p.tube('brass', [(.067 * math.cos(t), y, .067 * math.sin(t)) for t in np.linspace(0, 2 * PI, 19)[:-1]], .005, 5, wrap=True)
        p.cyl('paper', .063, .003, 0, .07, 0, seg=18)
    with p.at(-.02, .2, -.08, rz=20, rx=-14):  # кукла смотрит через край
        p.lathe('silkCream', [(.05, 0), (.03, .08), (.026, .1)], seg=10)
        p.ball('porcelain', .036, 0, .135, 0, seg=12, n=8)
        p.ball('hairRed', .04, 0, .145, -.012, seg=10, n=6)
        for s in (-1, 1): p.ball('eyeDark', .0045, s * .013, .138, .034, seg=5, n=3); p.rod('porcelain', (s * .026, .09, 0), (s * .07, .125, .03), .009, .007, 6)
    with p.at(.03, .1, -.06, rz=-28): p.box('oak', .028, .42, .008, 0, 0, 0, .003); p.box('oak', .1, .014, .02, 0, .1, 0, .004)
    with p.at(.12, .22, -.05, rz=-62, ry=-30): p.lathe('brass', [(.006, 0), (.007, .1), (.012, .13), (.04, .17), (.038, .17), (.01, .13)], seg=12, cap=False)

@model('decora')
def da_hoop(p):
    p.tube('oak', [(.33 * math.cos(t), .34 + .33 * math.sin(t), 0) for t in np.linspace(0, 2 * PI, 41)[:-1]], .009, 5, wrap=True)
    p.rod('walnut', (.16, .01, .05), (.24, .5, -.0), .008, seg=6)

@model('decora')
def da_parasol(p):
    """Закрытый кружевной зонтик: стоит ручкой вверх."""
    p.rod('walnut', (0, .02, 0), (0, .92, 0), .008, seg=7)
    p.lathe('brass', [(.003, 0), (.007, .05)], seg=6)
    flutes(p, 'silkCream', [(.012, .05), (.03, .2), (.045, .42), (.05, .58), (.036, .64), (.012, .66)], 8, .32)
    for i in range(16):
        a = i * PI / 8
        p.ball('cottonWhite', .014, .046 * math.cos(a), .6 + .01 * (i % 2), .046 * math.sin(a), 1, .8, 1, 6, 4)
    p.tube('silkRed', [(.042 * math.cos(t), .5, .042 * math.sin(t)) for t in np.linspace(0, 2 * PI, 13)[:-1]], .006, 4, wrap=True)
    p.hose('walnutDark', [(0, .9, 0), (0, .97, 0), (.03, 1.0, 0), (.06, .97, 0), (.055, .93, 0)], .011, 7, 4)

@model('decora')
def da_umbrellas(p):
    """Подставка у входа: два зонта, трости, забытая сабля фехтовальщика."""
    p.lathe('curtainBlue', [(.1, 0), (.115, .01), (.105, .05), (.12, .3), (.135, .45), (.142, .47), (.13, .47), (.108, .3), (.095, .05), (0, .03)], seg=20)
    for y in (.09, .4): p.lathe('gold', [(.107 + y * .05, y), (.111 + y * .05, y + .006), (.108 + y * .05, y + .012)], seg=20, cap=False)
    R = random.Random(3)
    for i, (m, h) in enumerate((('woolBlack', .86), ('woolNavy', .8), (None, .9), (None, .82))):
        a = i * 1.7 + .4
        b, t = np.array((.05 * math.cos(a), .04, .05 * math.sin(a))), np.array((.1 * math.cos(a + .4), h, .1 * math.sin(a + .4)))
        u = unit(t - b)
        p.rod('walnutDark' if i % 2 else 'walnut', b, t, .009, seg=7)
        if m:
            p.tube(m, [b + u * q for q in (.0, .2, .5, .62)], [.012, .03, .036, .012], 8)
            p.hose('walnut', [t, t + u * .05, t + u * .08 + (.03, 0, .0), t + u * .05 + (.055, 0, 0)], .011, 6, 4)
        else: p.ball('brass' if i == 2 else 'cottonWhite', .02, *(t + u * .01), seg=9, n=6)

@model('decora')
def da_vase(p):
    """Высокая ваза с павлиньими перьями: пыль с них бережно не стирают."""
    p.lathe('paintGreen', [(.07, 0), (.08, .015), (.07, .035), (.12, .16), (.125, .26), (.075, .36), (.055, .42), (.085, .48), (.075, .48), (.045, .42), (0, .4)], seg=22)
    for y, r in ((.15, .118), (.27, .1255), (.42, .0575)): p.lathe('gold', [(r, y), (r + .004, y + .005), (r, y + .01)], seg=22, cap=False)
    R = random.Random(8)
    for i in range(9):
        a = i * 2.4
        L = R.uniform(.5, .78)
        d = np.array((math.cos(a), 0, math.sin(a)))
        P = spline([(0, .42, 0), d * .05 + (0, .42 + L * .5, 0), d * R.uniform(.12, .24) + (0, .42 + L, 0)], 5)
        p.tube('straw', P, .0024, 3)
        s = unit(np.cross(P[-1] - P[-3], d + (0, .3, .1)))
        u = unit(P[-1] - P[-3])
        for q, m in ((1, 'leaf'), (.62, 'glassFrame'), (.36, 'woolNavy')):
            C = [P[-1] + u * (.05 * q * math.sin(t)) + s * (.028 * q * math.cos(t)) + d * .0008 * (3 - q * 3) for t in np.linspace(0, 2 * PI, 11)[:-1]]
            for f in (list(range(10)), list(range(10))[::-1]): p.add(np.array(C) + d * .0012 * (1 if f[0] == 0 else -1) * (2 - q), [f], m)
        for k in range(5):
            b = P[-3 - k]
            for z in (-1, 1): p.rod('leaf', b, b + s * z * .035 + u * .03, .0018, .0006, 3)

@model('decora')
def da_rock(p):
    """Скала из папье-маше: с лица гранит, сзади газеты и рейки."""
    p.rock('stone', .62, .4, .34, 0, 0, .02, seed=5, sub=3, rough=.42, facet=.8, freq=1.3)
    p.box('oak', .5, .03, .025, 0, .05, -.17, .003)
    p.box('oak', .03, .3, .025, -.12, .02, -.165, .003, rz=8)
    for i in range(9):
        a = i * .7 - 2.8
        for k in (-1, 0, 1): p.hose('leaf', [(.19 + k * .02, .2, .1), (.19 + k * .04 + .01 * a, .3, .12), (.2 + .05 * a * .5 + k * .05, .3 - abs(a) * .01, .17)], [.003, .005, .001], 3, 3) if i % 3 == 0 else None

@model('decora')
def da_bust(p):
    """Гипсовая голова для пробы света: терпеливее любого клиента."""
    c = DaClay((-.16, -.02, -.14), (.16, .42, .16), .006)
    c.ell((0, .3, -.005), (.068, .085, .082)); c.ell((0, .25, .02), (.05, .065, .055), .03)
    c.ell((0, .262, .078), (.0105, .02, .014), .01); c.ell((0, .224, .066), (.02, .007, .01), .008); c.ell((0, .2, .054), (.017, .013, .016), .015)
    for s in (-1, 1): c.ell((s * .026, .283, .078), (.016, .01, .01), .012, op='-')
    c.cap((0, .22, -.01), (0, .1, -.015), .04, .05, .03)
    c.chain([(-.11, .07, -.01), (0, .1, -.005), (.11, .07, -.01)], [.045, .055, .045], .04)
    c.ell((0, .05, .01), (.1, .06, .065), .03)
    R = random.Random(2)
    for i in range(46):
        a, y = R.uniform(0, 2 * PI), R.uniform(-.2, 1)
        r = math.sqrt(1 - y * y)
        q = np.array((.072 * r * math.cos(a), .305 + .088 * y, -.008 + .086 * r * math.sin(a)))
        if q[2] < .035 or q[1] > .35: c.ell(q, .017, .006)
    c.build(p, 'plaster', 2600)
    p.lathe('plaster', [(.075, 0), (.08, .012), (.055, .03), (.06, .045)], seg=18)

@model('decora')
def da_fan(p):
    """Раскрытый веер."""
    with p.at(0, 0, 0):
        for i in range(13):
            a = lerp(28, 152, i / 12) * D2R
            p.rod('walnutDark', (0, .01, .002 * (i % 2)), (.2 * math.cos(a), .01 + .2 * math.sin(a), .002 * (i % 2)), .003, seg=4)
        A = np.linspace(24, 156, 27) * D2R
        surf(p, 'velvetRose', [[(r * math.cos(t), .01 + r * math.sin(t), .004 * (-1) ** i) for i, t in enumerate(A)] for r in (.1, .21)], (0, .1, -1))
        surf(p, 'velvetRose', [[(r * math.cos(t), .01 + r * math.sin(t), .004 * (-1) ** i - .001) for i, t in enumerate(A)] for r in (.1, .21)], (0, .1, 1))
@model('decora')
def da_gloves(p):
    """Пара перчаток, одна вторую пережила."""
    for s, m in ((-1, 'silkCream'), (1, 'silkCream')):
        with p.at(s * .03, .008, 0, ry=s * 14 + 6):
            p.hull(m, [(-.08, 0, 0, .05, .012), (-.02, 0, 0, .05, .014), (.03, 0, 0, .068, .014), (.05, 0, 0, .066, .012)], n=8)
            for i in range(4): p.rod(m, (-.025 + i * .0165, 0, .045), (-.03 + i * .02, -.002, .115 - .012 * abs(i - 1.5)), .0085, .006, 6, .002)
            p.rod(m, (.03, 0, .0), (.062, 0, .05), .009, .006, 6, .002)
