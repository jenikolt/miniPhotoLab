# na_a_wear.py — вешалка лофта: пальто, плащ, куртка, шляпы, шарф, зонт. Вещи висят от крючка: крючок в y = 0, спина к стене z = 0.
def na_ring(rx, rz, y, folds=0, amp=0.0, ph=0.0, n=30, cx=0, cz=0, p=2.6):
    out = []
    for i in range(n):
        t = -2 * PI * i / n
        c, s = math.cos(t), math.sin(t)
        k = 1 + amp * math.cos(folds * t + ph) if folds else 1
        out.append((cx + rx * k * math.copysign(abs(c) ** (2 / p), c), y, cz + rz * (1 + (k - 1) * 2.2) * math.copysign(abs(s) ** (2 / p), s)))
    return out

def na_hang(p, mat, L, w=.2, d=.075, folds=9, amp=.05, ph=0.0, flare=1.15, lean=0.0, sleeve=.62, lining=None, collar=None):
    """Верхняя одежда на крючке: плечи обвисли, полы в складках, рукава висят по бокам."""
    S = [(-.03, .05, .035), (-.05, .085, .05), (-.1, w * .86, d * .8), (-.15, w * .99, d), (-.3, w * .96, d * 1.05), (-.55, w * .97, d * 1.08), (-.8, w * 1.06, d * 1.15), (-L, w * flare, d * 1.2)]
    S = [q for q in S if q[0] > -L] + [S[-1]]
    R = [na_ring(a, b, y, folds, amp * min(1, max(0, (-y - .12) / .5)), ph + y * .8, cx=lean * -y, cz=d * 1.15) for y, a, b in S]
    p.loft(mat, R[::-1], cap0=True, cap1=True)
    z = d * 2.15
    for s in (-1, 1):
        a = s * w
        P = [(a * .62, -.115, d * 1.05), (a * .98, -.15, d * 1.15), (a * 1.14, -.23, d * 1.25), (a * 1.2, -.38, d * 1.35), (a * 1.17 + lean * .4, -.11 - sleeve, d * 1.65)]
        p.tube(mat, spline(P, 5), [.02, .052, .06, .057, .053, .05, .048], 9)
        p.tube(mat, [np.array(P[-1]) + (0, .035, -.003), np.array(P[-1]) + (0, 0, 0)], [.052, .052], 9)
    # борт, лацканы, воротник
    m = collar or mat
    for s in (-1, 1):
        p.prism(m, [(s * .004, -.4), (s * .035, -.36), (s * .118, -.2), (s * .092, -.165), (s * .112, -.135), (s * .062, -.055), (s * .02, -.05)], .022, lean * .15, 0, z - .008, 'z', .004)
    p.tube(m, spline([(-.062, -.075, z - .02), (-.055, -.035, d * .8), (0, -.022, d * .35), (.055, -.035, d * .8), (.062, -.075, z - .02)], 4), [.015, .02, .022, .02, .015], 7)
    p.tube('woolBlack', [(-.016, -.03, d * .5), (0, 0, .03), (.016, -.03, d * .5)], .0035, 4)

@model('ny-decora')
def na_coat(p):
    """Зимнее пальто: длинное, тяжёлое, в кармане газета."""
    na_hang(p, 'woolNavy', 1.08, .2, .08, 7, .055, .4)
    for i in range(3): p.cyl('bakelite', .013, .008, .03, -.4 - i * .14, .172, seg=10, axis='z')
    for s in (-1, 1): p.box('woolNavy', .11, .035, .012, s * .115, -.64, .168, .004, rz=s * -4)
    with p.at(.125, -.66, .155, rz=-10): p.cyl('paperOld', .024, .19, 0, 0, 0, seg=10)

# @model('ny-decora')  плащ в сцену не вошёл: места на вешалке нет
def na_raincoat(p):
    """Плащ с поясом: пояс висит до пола."""
    na_hang(p, 'gabardine', 1.02, .205, .07, 9, .06, 1.3, 1.22, .015)
    p.loft('gabardine', [na_ring(.203, .08, y, 9, .03, 1.0, cz=.08, cx=.008) for y in (-.6, -.555)])
    p.box('bakelite', .05, .056, .012, .02, -.606, .164, .004)
    p.prism('gabardine', [(-.02, 0), (.02, 0), (.032, -.4), (.012, -.43), (-.006, -.4)], .005, .03, -.58, .176, 'z', .001)
    for s in (-1, 1): p.box('gabardine', .045, .012, .1, s * .16, -.13, .08, .005, rz=s * -30)

@model('ny-decora')
def na_jacket(p):
    """Клетчатая куртка рабочего."""
    na_hang(p, 'flannel', .72, .19, .075, 6, .045, 2.1, 1.04, -.01, .56)
    p.loft('woolBlack', [na_ring(.2, .092, y, 6, .04, 1.5, cz=.086, cx=-.007) for y in (-.74, -.69)])
    for i in range(3): p.cyl('steel', .011, .006, .0, -.4 - i * .11, .17, seg=9, axis='z')
    for s in (-1, 1): p.box('flannel', .1, .11, .012, s * .11, -.32, .152, .004); p.box('flannel', .104, .035, .016, s * .11, -.235, .152, .004)

@model('ny-decora')
def na_scarf(p):
    """Вязаный шарф с кистями: два конца разной длины."""
    for s, L in ((-1, .82), (1, .62)):
        n = 7
        R = []
        for i in range(n + 1):
            t = i / n
            x, y, z = s * (.018 + .055 * min(1, t * 3)), -.0 - L * t, .1 - .05 * abs(t - .5) + .012 * math.sin(t * 9 + s)
            a = .02 + .045 * min(1, t * 2.5)
            R.append([(x - a, y, z - .008), (x + a, y, z - .008 + .01 * math.sin(i)), (x + a, y, z + .01 + .01 * math.sin(i)), (x, y, z + .02), (x - a, y, z + .01)])
        for i in range(n):
            p.loft('knitMustard' if i != 5 else 'woolNavy', R[i:i + 2][::-1], i == n - 1, i == 0)
        for k in range(6):
            x = s * .073 - .055 + k * .022
            p.rod('knitMustard', (x, -L + .005, .09), (x + .004 * math.sin(k * 2), -L - .055, .09), .005, .003, 4)
    p.tube('knitMustard', spline([(-.02, -.02, .1), (-.012, .014, .06), (.012, .014, .06), (.02, -.02, .1)], 3), .024, 7, .7)

def na_brim(p, mat, r, y=0, sx=1.0, sz=1.16, snap=.0, curl=.012, r0=.084, seg=30):
    """Поля шляпы: сзади подняты, спереди опущены."""
    a = -np.arange(seg) * 2 * PI / seg
    def q(r1, h):
        k = (r1 - r0) / (r - r0)
        return [(r1 * math.cos(t) * sx, y + h + k * k * (curl * abs(math.cos(t)) - snap * math.sin(t)), r1 * math.sin(t) * sz) for t in a]
    m = (r + r0) / 2
    p.loft(mat, [q(r0, .004), q(m, .005), q(r, .004), q(r + .002, .001), q(r, -.002), q(m, 0), q(r0, -.002)][::-1], False, False)

def na_fedora_(p, mat, band):
    na_brim(p, mat, .142, .004, 1, 1.14, .014, .016)
    R = []
    for y, r, dent in ((0, .085, 0), (.03, .0845, 0), (.07, .079, .0), (.1, .072, .06), (.115, .06, .2), (.112, .036, .4), (.1, .012, .5)):
        R.append([(r * math.cos(t) * (1 - dent * .5 * max(0, -math.sin(t) * -1)), y - dent * .03 * (1 - abs(math.cos(t))) * (1 if r < .05 else .3), r * math.sin(t) * 1.17) for t in -np.arange(24) * 2 * PI / 24])
    p.loft(mat, R, False, True)
    p.lathe(band, [(.0862, .006), (.0862, .032)], seg=24, sz=1.17, cap=False)
    p.box(band, .006, .03, .036, .087, .005, 0, .002)

@model('ny-decora')
def na_fedora(p): na_fedora_(p, 'woolGrey', 'woolBlack')

@model('ny-decora')
def na_flatcap(p):
    p.hull('tweed', [(-.1, 0, .03, .15, .04), (-.075, 0, .042, .2, .075), (0, 0, .05, .225, .09), (.07, 0, .042, .2, .07), (.105, 0, .03, .14, .035)], 'z', 18, 2.4)
    p.hull('tweed', [(.07, 0, .016, .16, .012), (.11, 0, .012, .165, .012), (.145, 0, .004, .1, .008)], 'z', 14, 2.4)
    p.ball('tweed', .009, 0, .098, 0, 1, .6, 1, 8, 4)

@model('ny-decora')
def na_beret(p):
    p.lathe('silkRed', [(.07, 0), (.082, .012), (.118, .03), (.12, .045), (.09, .06), (.04, .066), (.004, .066), (.003, .082), (0, .082)], seg=24, cap=False)

@model('ny-decora')
def na_hooks(p):
    """Доска с крючками: криво прибита, пять разных крючков. Ширина 1.0, лицо к +Z, крючки через .2."""
    p.box('maple', 1.0, .11, .024, 0, -.055, .012, .004)
    p.box('maple', 1.0, .02, .13, 0, .055, .066, .004)
    for i in range(5):
        x = -.4 + i * .2
        m = ('brass', 'steelDark', 'castIron')[i * 2 % 3]
        p.cyl(m, .016, .006, x, 0, .024, seg=10, axis='z')
        p.tube(m, bend([(x, .0, .026), (x, -.012, .075), (x, .03, .085)], .02), .0055, 5)
        p.ball(m, .009, x, .032, .085, seg=7, n=5)

@model('ny-decora')
def na_umbrella(p):
    """Зонт висит ручкой на крючке, с утра мокрый."""
    p.tube('woolBlack', [(0, -.16, .06), (0, -.24, .06), (0, -.55, .062), (0, -.72, .064)], [.012, .032, .038, .006], 9)
    p.rod('steelDark', (0, -.72, .064), (0, -.79, .065), .004, seg=5)
    p.pipe('walnut', [(-.05, -.05, .06), (-.05, .01, .06), (0, .01, .06), (0, -.17, .06)], .009, .028, 7, 4)
