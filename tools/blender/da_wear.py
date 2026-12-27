# da_wear.py — одежда, уборы и мелочи для настенных портретов (см. da_face.py). В игру не попадает.
def da_turn(prof, col, x=0, y=0, z=0, M=None, seg=64, rough=.6, sx=1, sz=1, wob=None):
    """Тело вращения; wob(угол, радиус) — волна по высоте."""
    a = np.arange(seg) * 2 * PI / seg
    P = np.array([(r * math.cos(t) * sx, h + (wob(t, r) if wob else 0), r * math.sin(t) * sz) for r, h in prof for t in a])
    if M is not None: P = P @ np.array(M.to_3x3()).T + np.array(M.translation)
    da_body(P + (x, y, z), [[i * seg + j, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg, i * seg + (j + 1) % seg] for i in range(len(prof) - 1) for j in range(seg)], col, rough)
def da_ball(r, col, x, y, z=None, sx=1, sy=1, sz=1, rough=.3):
    """Шарик; z=None — на самой передней точке уже вылепленного."""
    if z is None: z = max((V[(np.abs(V[:, 0] - x) < .012) & (np.abs(V[:, 1] - y) < .012), 2].max(initial=-1) for V, *_ in DA_OBJ), default=0)
    da_turn([(max(1e-4, r * math.cos(t)), r * math.sin(t) * sy) for t in np.linspace(-90, 90, 9) * D2R], col, x, y, z, seg=16, rough=rough, sx=sx, sz=sz)
def da_rope(pts, r, col, rough=.4, n=10, seg=10):
    P = spline(pts, n)
    T = unit(np.gradient(P, axis=0))
    R = np.broadcast_to(r, (len(P),)) if np.ndim(r) == 0 else np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r)
    u = unit(np.cross(T, (.13, .97, .2)))
    b = np.cross(T, u)
    a = np.arange(seg) * 2 * PI / seg
    V = np.concatenate([p + q * (np.cos(a)[:, None] * i + np.sin(a)[:, None] * j) for p, q, i, j in zip(P, R, u, b)])
    da_body(V, [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(len(P) - 1) for j in range(seg)], col, rough)

def da_wear(kind, tone=.05, build=1.0, child=0.0):
    """Бюст: man, tails, waist, uniform, fur, lady, puff, bride, shawl, sailor, apron, stripe, bare, dots, plaid, nun."""
    k = build * (1 - .24 * child)
    y = -.2 + .022 * child
    c = DaClay((-.36, -.72, -.2), (.36, -.1, .24), .0036)
    c.chain([(-.165 * k, y - .075, -.035), (-.07 * k, y - .015, -.035), (.07 * k, y - .015, -.035), (.165 * k, y - .075, -.035)], [.058 * k, .05, .05, .058 * k], .04)
    c.ell((0, y - .2, -.01), (.165 * k, .19, .115 * k), .05)
    c.ell((0, y - .42, 0), (.15 * k, .22, .12 * k), .06)
    if kind in ('lady', 'puff', 'shawl', 'bride'): c.ell((0, y - .2, .055), (.115 * k, .075, .062), .05)
    puff = kind in ('puff', 'bride')
    for s in (-1, 1):
        c.chain([(s * .185 * k, y - .09, -.03), (s * .215 * k, y - .25, -.02), (s * .2 * k, y - .42, .04)], [.055 * k, .05 * k, .045 * k], .02)
        if puff: c.ell((s * .215 * k, y - .115, -.025), (.085, .098, .085), .02)
    if puff: c.push(lambda X, Yy, Z: .005 * np.sin(np.arctan2(Yy - y + .115, np.abs(X) - .2) * 16) * np.clip((np.abs(X) - .15 * k) / .04, 0, 1))
    if kind == 'shawl': c.push(lambda X, Yy, Z: .006 * np.sin(np.abs(X) * 110 - Yy * 60 + 2 * np.sin(Yy * 30)) + .009)
    else: c.push(lambda X, Yy, Z: .002 * da_wave((X, Yy, Z), 34, 3))
    if kind == 'fur':
        c.ell((0, y - .02, 0), (.2 * k, .075, .13), .03)
        c.push(lambda X, Yy, Z: .005 * da_wave((X, Yy, Z), 210, 3) * (Yy > y - .13) * (np.abs(X) < .24))
    def col(V, N):
        X, Yy, Z = V.T
        d = y + .01 - Yy
        a = np.full(len(V), tone) * (1 + .1 * da_wave(V, 160, 1))
        if kind in ('man', 'tails', 'waist'):
            w = .064 - d * (.28 if kind != 'tails' else .1)
            op = (np.abs(X) < w) & (Z > 0) & (d < .3)
            edge = w + .036 - np.abs(d - .1) * .12
            a = np.where((np.abs(X) < edge) & (Z > 0) & (d < .22) & ~op, tone * 1.8 + .012, a)
            a = np.where((np.abs(np.abs(X) - edge) < .003) & (Z > 0) & (d < .22), .012, a)
            a = np.where(op, .8 if kind != 'waist' else .16, a)
            a = np.where(op & (d > .13) & (kind == 'man'), tone * 1.4 + .01, a)
        if kind == 'uniform': a = np.where((np.abs(np.abs(X) - .012) < .0014) & (Z > 0), .01, a)
        if kind == 'sailor':
            v = np.abs(X) + d * .55
            a = np.where((d < .15) & (v > .062) & (np.abs(X) < .165), .1, .74)
            for e in (.012, .02): a = np.where((d < .15 - e) & (d > 0) & (np.abs(v - .062 - e) < .0022), .85, a)
        if kind == 'apron': a = np.full(len(V), .78)
        if kind == 'stripe': a = np.where(np.sin(Yy * 230) > 0, .75, .07)
        if kind == 'bare': a = np.where(d < .13 + .4 * np.maximum(0, .1 - np.abs(X)), .45, np.where(np.abs(X * 60 % 2 - 1) > .55, .1, .14))
        if kind == 'dots': a = np.where((np.sin(X * 210) * np.sin(Yy * 210)) > .62, .7, tone)
        if kind == 'plaid': a = tone * (1 + 1.6 * (np.sin(X * 150) > .55) + 1.6 * (np.sin(Yy * 150) > .55))
        return a
    da_mesh(c, col, .8)
    n = .054 - .008 * child
    if kind in ('man', 'tails', 'waist'): da_turn([(n + .002, y - .012), (n + .0015, y + .034), (n - .003, y + .034)], .85, z=-.028, sz=1.05)
    if kind in ('lady', 'puff', 'bride'):
        q = tone if kind != 'bride' else .8
        da_turn([(n + .012, y - .02), (n + .002, y + .015), (n + .001, y + .045), (n - .002, y + .045)], q * 1.15, z=-.028, wob=lambda t, r: .0014 * math.sin(t * 40))
        da_turn([(n + .001, y + .04), (n + .008, y + .056)], .82, z=-.028, seg=96, wob=lambda t, r: .003 * math.sin(t * 24))
    if kind in ('uniform', 'fur'):
        da_turn([(n + .008, y - .015), (n + .005, y + .034), (n, y + .034)], tone * (1.6 if kind == 'uniform' else 1), z=-.026)
        for i in range(7): da_ball(.007, .5, .0 if kind == 'uniform' else .04, y - .04 - i * .043, rough=.2)
        if kind == 'uniform':
            for s in (-1, 1): da_turn([(.0, .012), (.05, .006), (.055, -.004)], .55, M=move(s * .17 * k, y - .028, -.03) @ rot(rz=-s * 24), sx=1.1, sz=.8, rough=.35)
    if kind == 'nun': da_turn([(n + .004, y + .03), (.11, y - .03), (.155, y - .1), (.16, y - .105)], .85, z=-.01, sz=.85)

def da_tie(kind, y=-.2, tone=.05):
    z = .042
    if kind == 'bow':
        for s in (-1, 1): da_body([(s * .004, y + .004, z), (s * .042, y + .02, z - .006), (s * .045, y - .014, z - .006), (s * .004, y - .006, z), (s * .02, y + .002, z + .008)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], tone, .4)
        da_ball(.008, tone, 0, y, z + .002)
    if kind == 'long':
        da_rope([(0, y + .008, z + .004), (0, y - .03, z + .02), (0, y - .1, .09)], [.009, .014, .022], tone)
        da_ball(.0045, .6, 0, y - .035, z + .035, rough=.1)
    if kind == 'lavaliere':
        for s in (-1, 1): da_rope([(0, y, z + .006), (s * .035, y + .016, z + .01), (s * .05, y - .012, z + .012), (s * .012, y - .006, z + .012), (s * .03, y - .05, z + .035)], [.006, .013, .013, .007, .012], tone)
    if kind == 'brooch':
        da_ball(.011, .72, 0, y + .012, .034, sz=.5, rough=.15)
        da_ball(.0065, .15, 0, y + .012, .039, sz=.6, rough=.1)
def da_specs(r=.019, col=.03, monocle=False):
    for s in ((1,) if monocle else (-1, 1)):
        da_rope([(s * .0315 + r * math.cos(t), .002 + r * .9 * math.sin(t), .0885) for t in np.linspace(0, 2 * PI, 25)], .0011, col, .2, 1, 6)
        if not monocle: da_rope([(s * (.0315 + r), .004, .087), (s * .076, .006, .05), (s * .084, .006, -.005)], .001, col, .2, 4, 6)
    if monocle: da_rope([(.0315 + r, 0, .0885), (.07, -.09, .07), (.06, -.2, .09), (.03, -.29, .12)], .0009, col, .3)
    else: da_rope([(-.0315 + r, .004, .0885), (0, .009, .097), (.0315 - r, .004, .0885)], .001, col, .2, 4, 6)

def da_hat(kind, tone=.05, y=.075, tilt=-6, rz=0):
    """Уборы: top, bowler, boater, kepi, sailor, toque, fez, captain, big, flowers, cap (чепец), veil, nun."""
    M = move(0, y, -.014) @ rot(rx=tilt, rz=rz)
    L = lambda pr, t=tone, **k: da_turn(pr, t, M=M, **{'sz': 1.17, 'rough': .55, **k})
    T = lambda *v: np.array(M @ Vector(v))
    def visor(r, y0, q, e1=1.35, A=1, col=.03):
        P = [T(r * math.sin(a) * e, y0 - (e - 1) * .08, r * 1.18 * math.cos(a) * e + (e - 1) * q) for e in (1, e1) for a in np.linspace(-A, A, 13)]
        da_body(P, [[i, i + 1, i + 14, i + 13] for i in range(12)], col, .13)
    if kind == 'top':
        L([(.13, .012), (.132, .006), (.09, .0), (.088, .02), (.084, .08), (.09, .165), (.086, .17), (0, .172)], rough=.28)
        L([(.0895, .004), (.087, .03)], tone * .4)
    if kind == 'bowler':
        L([(.125, .02), (.127, .014), (.09, .0), (.09, .03), (.086, .07), (.065, .1), (.03, .112), (0, .114)])
        L([(.0915, .003), (.0915, .024)], tone * .4, rough=.3)
    if kind == 'boater':
        L([(.142, .0), (.142, -.006), (.088, -.002), (.087, .06), (.083, .064), (0, .064)], .66, rough=.8)
        L([(.0895, .002), (.0888, .035)], .06, rough=.4)
    if kind == 'kepi':
        L([(.089, -.02), (.09, .02), (.084, .07), (.08, .073), (0, .073)])
        L([(.0905, -.018), (.0905, .006)], .3)
        visor(.086, -.014, .1)
    if kind == 'sailor':
        L([(.086, -.012), (.088, .02), (.115, .045), (.11, .062), (0, .07)], .8)
        L([(.0885, -.012), (.0895, .018)], .06)
    if kind == 'toque': L([(.087, -.01), (.088, .05), (.115, .1), (.12, .15), (.08, .19), (0, .195)], .85, wob=lambda t, r: .008 * math.sin(t * 11) * (r > .1))
    if kind == 'fez': L([(.085, -.005), (.07, .1), (0, .1)])
    if kind == 'captain':
        L([(.09, -.015), (.092, .02), (.12, .05), (.112, .062), (0, .068)], .75)
        L([(.0935, -.015), (.0935, .02)], .04)
        visor(.088, -.012, 0, A=.9)
    if kind in ('big', 'flowers'):
        L([(.2, .03), (.202, .024), (.16, .0), (.088, .0), (.086, .06), (.075, .075), (0, .078)], wob=lambda t, r: (.02 * math.sin(2 * t + .6) + .008 * math.sin(5 * t)) * (r > .12), rough=.7)
        R = random.Random(9)
        for j in range(4 if kind == 'big' else 0):  # страусовые перья
            P = spline([T(.06, .02, .06), T(.02 + j * .03, .13 + j * .012, .07 - j * .03), T(-.06 + j * .04, .17 + j * .01, .02 - j * .05), T(-.13 + j * .06, .12, -.02 - j * .05)], 14)
            for i, p in enumerate(P):
                for s in (-1, 1):
                    e = .03 * math.sin(PI * min(1, i / len(P) + .12))
                    da_rope([p, p + (s * e * .6, e * .5 - .004, s * .3 * e), p + (s * e, -.006, s * .5 * e)], [.0016, .0013, .0005], .72 - .4 * (j % 2), .8, 3, 4)
        for i in range(34 if kind == 'flowers' else 0):
            a, t = R.uniform(0, 2 * PI), R.choice((.8, .6, .35, .15))
            p = T(.105 * math.cos(a), R.uniform(.012, .05), .12 * math.sin(a))
            for q in range(6): da_ball(R.uniform(.008, .012), t, *(p + (R.uniform(-.012, .012), R.uniform(-.008, .01), R.uniform(-.012, .012))), sy=.6, rough=.8)
    if kind == 'cap':
        L([(.092, -.03), (.096, .0), (.094, .05), (.07, .085), (0, .1)], .8, wob=lambda t, r: .002 * math.sin(t * 30))
        for j in range(2): L([(.092, -.03 + j * .02), (.12 - j * .012, -.02 + j * .03)], .84, seg=160, wob=lambda t, r: .008 * math.sin(t * 26) * (r > .095))
    if kind in ('veil', 'nun'):
        A = np.linspace(-2.45, 2.45, 61)
        S = [(.0, .135, 0), (.05, .13, .0), (.093, .085, .0), (.108, .0, .0), (.118, -.1, -.02), (.16, -.22, -.03), (.2, -.36, -.03)]
        V = [(r * math.sin(a) * (1 + .03 * math.sin(a * 13) * (h < 0)), h + .012, -.02 + z - r * 1.12 * math.cos(a)) for r, h, z in S for a in A]
        n = len(A)
        da_body(V, [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(len(S) - 1) for j in range(n - 1)], .82 if kind == 'veil' else .035, .7)
        if kind == 'nun': da_turn([(.083, .0), (.0805, .045)], .84, M=move(0, .03, -.012) @ rot(rx=-8), sz=1.2)
        R = random.Random(2)
        for i in range(26 if kind == 'veil' else 0):  # флёрдоранж
            a = -1.35 + 2.7 * i / 25
            for q in range(5): da_ball(.0085, .86, *(np.array((.098 * math.sin(a), .1 + .03 * math.cos(a), -.01 + .085 * math.cos(a))) + [R.uniform(-.009, .009) for _ in 'xyz']), sy=.6, rough=.8)
