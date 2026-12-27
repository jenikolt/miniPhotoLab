# l_h_stand.py — балкон: наклонная подставка для печатных рамок и навес.

@model('lab', 1.55, None, .45)
def print_stand(p):
    """Верх наклонён к +Z на 28°, в середине y = .876. Пустышки sun (x −.37) и shade (x +.37) — низ рамки, оси уже наклонены; рамка упирается в планку."""
    a, yc = 28, .876
    W = 1.55
    s, c = math.sin(a * D2R), math.cos(a * D2R)
    with p.at(0, yc, 0, rx=a):
        # пять досок вдоль, сверху выцветшие; ближняя часть короче
        zs = np.linspace(-.3, .2, 6)
        for i in range(5):
            d = zs[1] - zs[0]
            p.box('oak', W - .02 * (i % 2), .018, d - .003, .003 * (i % 3 - 1), -.0185, zs[i] + d / 2, r=.0035)
        p.box('walnutDark', W - .04, .002, .48, 0, -.0212, -.05, r=0)  # подложка: в щелях темно
        # упор и чуть выше — стопоры по бокам мест
        p.box('oak', W, .016, .016, 0, -.0005, .1295, r=.003)
        for x in (-.6, -.12, .12, .6): p.bolts('brassOld', [(x, .0155, .1295)], .0045, .0022, 'y', 8)
        for x in (-.7, 0, .7): p.box('walnut', .045, .03, .4, x, -.0514, -.05, r=.003)
        # латунная линейка слева: отмечают, где тень
        p.box('brassOld', .34, .0014, .012, -.37, -.0004, .152, r=.0003)
        for i in range(17): p.panel('castIron', .0008, .008 if i % 4 == 0 else .005, -.53 + i * .02, .0016, .152, rx=-90)
    # козлы: две боковины
    f = lambda z: yc - z * s / c
    for x in (-.7, .7):
        zf, zb = .135, -.205
        for z in (zf, zb): p.box('walnut', .042, f(z) - .055, .042, x, 0, z, r=.004)
        p.box('walnut', .03, .05, .34, x, .16, -.035, r=.004)
        p.rod('walnut', (x, .19, zf - .02), (x, f(zb) - .16, zb + .02), .011, seg=8)
        for z in (zf, zb): p.bolts('iron', [(x + math.copysign(.021, x), .185, z)], .008, .005, 'x' , 6) if x > 0 else p.bolts('iron', [(x - .026, .185, z)], .008, .005, 'x', 6)
    p.box('walnut', 1.4, .045, .024, 0, .163, -.205, r=.004)
    p.box('walnut', 1.4, .05, .024, 0, f(.135) - .108, .135, r=.004)
    p.box('walnut', 1.4, .05, .024, 0, f(-.205) - .108, -.205, r=.004)
    p.rod('iron', (-.69, .2, -.19), (.0, f(-.205) - .1, -.19), .005, seg=6)
    p.rod('iron', (.69, .2, -.182), (.0, f(-.205) - .1, -.182), .005, seg=6)
    # полочка снизу
    for i in range(3): p.box('oak', 1.36, .012, .098, 0, .2105, -.14 + i * .102, r=.003)
    for n, x in (('sun', -.37), ('shade', .37)):
        p.node(n, x, yc + .0004 * c, .0004 * s, a)

@model('lab', 1.0, .5, .6)
def awning(p):
    """Полотняный навес на железных дугах; стена z = −.3, верх y = .5, фестоны впереди до y = 0."""
    zb, zf, yb, yf = -.285, .285, .485, .16
    n = 10
    w = 1.0 / n
    f = lambda t: (lerp(yb, yf, t) - .028 * math.sin(PI * t), lerp(zb, zf, t))
    prof = [f(t) for t in np.linspace(0, 1, 9)]
    for i in range(n):
        m = 'linen' if i % 2 else 'curtainBlue'
        x0, x1 = -.5 + i * w, -.5 + (i + 1) * w
        for dy, out in ((0, True), (-.003, False)):
            R = [[(x, y + dy, z) for x in (x0, x1)] for j, (y, z) in enumerate(prof)]
            surf(p, m, R, (0, -9, 0), out)
        # фестон: полукруглый край, чуть отдут ветром
        hem = [(x0 + (x1 - x0) * q, yf - .07 - .055 * math.sin(PI * q) - .0, zf + .004 + .012 * math.sin(i * 1.3 + q * 2)) for q in np.linspace(0, 1, 9)]
        for dz, out in ((0, True), (-.003, False)): surf(p, m, [[(a[0], yf + .002, zf + .002 + dz) for a in hem], [(a[0], a[1], a[2] + dz) for a in hem]], (0, 0, -9), out)
        l_iron(p, 'cottonWhite', [(a[0], a[1], a[2] - .0012) for a in hem], .003)
    for s in (-1, 1):
        x = s * .5
        for dx in (0, -s * .003):
            V = [(x + dx, y - .0015, z) for y, z in prof]
            q = [[(x + dx, y - .0015, z) for y, z in prof], [(x + dx, y - .075, z) for y, z in prof]]
            surf(p, 'linen', q, (0, 0, 0), dx == 0)
    # каркас
    p.tube('iron', [(-.505, yb, zb), (.505, yb, zb)], .009, 8)
    p.tube('iron', [(-.505, yf - .004, zf - .008), (.505, yf - .004, zf - .008)], .008, 8)
    for x in (-.47, .47):
        p.rod('iron', (x, yf - .004, zf - .01), (x, .06, zb + .004), .006, seg=8)
        p.tube('iron', spline([(x, .11, zb + .02), (x, .17, zb + .13), (x, .26, zb + .17), (x, .33, zb + .11), (x, .3, zb + .05), (x, .25, zb + .08)], 4), .0042, 5)
        p.box('iron', .03, .48, .008, x, .015, -.296, r=.002)
        p.bolts('iron', [(x, y, -.292) for y in (.035, .25, .455)], .007, .005, 'z', 6)
