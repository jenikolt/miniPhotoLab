# da_face.py — голова и бюст для настенных портретов: лепка полем расстояний, цвет в вершинах (только серый: это фотография).
# В игру не попадает: снимает da_zprints.py. Начало координат — середина черепа, метры, лицо к +Z. Исполняется из common.py.
DA_OBJ = []  # накопленные тела снимка: вершины, грани, нормали, серое, шероховатость

def da_mesh(c, col, rough=.55):
    """Поле → сетка с серым цветом по вершинам. col — число или функция(V, N) → серое."""
    V, N, F = c.mesh(10 ** 7)
    DA_OBJ.append((V, F, N, np.full(len(V), col, float) if np.isscalar(col) else col(V, N), rough))
def da_body(V, F, col, rough=.55, N=None):
    V = np.asarray(V, float)
    DA_OBJ.append((V, F, N, np.full(len(V), col, float) if np.isscalar(col) else col, rough))
def da_step(x, a, b): return np.clip((x - a) / (b - a), 0, 1)
def da_mix(a, b, k): return a + (b - a) * k

def da_head(jaw=1.0, long=0.0, nose=1.0, cheek=1.0, lips=1.0, brow=1.0, smile=0.0, skin=.46, open=1.0, age=0.0, child=0.0, eye=.0, bow=0.0, gaze=0.0, brows=.12, wide=1.0):
    """Лицо. child 0..1 — детские пропорции, age 0..1 — складки, eye — опущенный внешний угол, gaze — взгляд вбок."""
    c = DaClay((-.115, -.21, -.13), (.115, .14, .125), .0023)
    w = wide * (1 + .04 * child)
    c.ell((0, .035 + .004 * child, -.016), (.077 * w, .086, .096))
    c.ell((0, -.032, .018), (.061 * w * (1 + .06 * child), .082 + long * .4 - .012 * child, .071), .03)
    c.ell((0, -.08 - long * .7 + .012 * child, .026), (.046 * jaw * w, .036, .044), .035)
    c.ell((0, -.106 - long + .02 * child, .056 - .004 * child), (.018 * jaw, .0135, .0155), .022)
    for s in (-1, 1):
        c.ell((s * .04 * w, -.03, .056), (.023, .021, .02 * cheek + .003 * child), .028)
        c.ell((s * (.04 + .03 * (jaw - 1)) * w, -.07 - long * .4, .02), (.019, .03, .032), .035)
        c.ell((s * .028, .024, .0725), (.025, .0075, .0115 * brow), .016)
        c.ell((s * .0315, .003, .09), (.0185, .0125, .013), .014, op='-', rz=-s * eye * 40)
        c.ell((s * .0795 * w, -.006, -.01), (.0085, .03, .018), .006, ry=s * 22, rx=-10)
        c.ell((s * .086 * w, -.004, -.004), (.006, .019, .01), .004, ry=s * 22, rx=-10, op='-')
        if age: c.chain([(s * .017, -.03, .088), (s * .029, -.046, .08), (s * .032, -.062, .072)], [.002, .003 * age, .0015], .006, op='-')
        if age > .4: c.ell((s * .031, -.013, .082), (.013, .004, .006), .008)
    n = nose * (1 - .22 * child)
    y = -.026 - .006 * (nose - 1)
    c.chain([(0, .014, .077), (0, -.004 + bow, .086 + .004 * n + bow), (0, y, .0915 + .008 * n)], [.0062, .0068 * n, .0092 * n], .013)
    for s in (-1, 1):
        c.ell((s * .0092 * n, y - .0035, .087), (.0062 * n, .0058 * n, .0085), .006)
        c.ell((s * .0052 * n, y - .0095, .093), (.0028, .002, .0042), .002, op='-')
    # рот: губы и линия между ними
    Y = -.0605 + .006 * child - long * .25
    W = .0245 * (1 - .15 * child)
    q = smile * .008
    zf = .0795 - long * .1
    c.ell((0, Y, zf - .012), (.027, .019, .014), .02)
    c.chain([(-W, Y + q, zf - .011), (-W * .4, Y + .0033, zf - .0005), (0, Y + .0024, zf + .001), (W * .4, Y + .0033, zf - .0005), (W, Y + q, zf - .011)], [.0012, .0036 * lips, .0034 * lips, .0036 * lips, .0012], .004)
    c.chain([(-W * .85, Y - .002 + q, zf - .009), (0, Y - .0052, zf - .0004), (W * .85, Y - .002 + q, zf - .009)], [.0012, .0046 * lips, .0012], .004)
    c.chain([(-W * 1.06, Y + q * 1.3, zf - .0055), (0, Y - .0006, zf + .0055), (W * 1.06, Y + q * 1.3, zf - .0055)], [.0009, .0013, .0009], .0018, op='-')
    # веки и разрез глаз
    for s in (-1, 1):
        o = np.array((s * .0315, .0032, .0665))
        c.ell(o, (.0152, .0148, .0148), .004)
        c.ell(o + (0, -.0012, .0135), (.0122 * (1 + .1 * child), .0043 * open * (1 + .35 * child), .0135), .0016, rz=-s * (4 + eye * 30), op='-')
        c.chain([o + (-.014, .0045, .012), o + (0, .0105, .0135), o + (.0145, .0045, .011)], [.0008, .0013, .0008], .003, op='-')
    c.cap((0, -.075, -.024), (0, -.21, -.034), .042 * (.6 + .4 * jaw) - .007 * child, .05 - .008 * child, .018)
    c.smooth(1)
    def col(V, N):
        X, Yy, Z = V.T
        a = np.full(len(V), skin) * (1 + .05 * da_wave(V, 60, 2))
        d = np.sqrt((X / (W * .98)) ** 2 + ((Yy - Y + .0008 - q * (X / W) ** 2) / .0078) ** 2)
        a = da_mix(a, skin * .46, (1 - da_step(d, .78, 1.05)) * (Z > .05))  # красное на старой пластине тёмное
        for s in (-1, 1):
            bx = (s * X - .031) / .0215
            by = Yy - .0225 - .0035 * brow + .0042 * bx * bx + eye * .01 * bx
            b = (1 - da_step(np.abs(bx), .8, 1.05)) * (1 - da_step(np.abs(by), .0016 * brow, .0036 * brow))
            a = da_mix(a, brows, b * (Z > .04) * (.75 + .25 * np.sin(X * 2600 + Yy * 900)))
            a = da_mix(a, skin * .72, .7 * np.exp(-((s * X - .031) / .016) ** 2 - ((Yy + .009) / .006) ** 2) * (Z > .05) * age)
            lash = np.exp(-(((s * X - .0315) / .0148) ** 2 + ((Yy - .0032) / .0068) ** 2 - .82) ** 2 / .02) * (Yy > .003) * (Z > .06)
            a = da_mix(a, .07, .75 * lash)
        return a
    da_mesh(c, col, .5)
    for s in (-1, 1):  # глазное яблоко: радужка и зрачок цветом
        o = np.array((s * .0315, .0032, .0665))
        u, v = np.meshgrid(np.linspace(0, 2 * PI, 41)[:-1], np.linspace(0, PI, 40))
        st = np.sin(v)
        P = np.stack([st * np.cos(u), st * np.sin(u), np.cos(v)], -1).reshape(-1, 3)
        k = np.degrees(np.arccos(np.clip(P @ unit(np.array((gaze - s * .03, -.03, 1))), -1, 1)))
        a = np.where(k < 11, .015, np.where(k < 25, .12 - .05 * (k > 21), .4))
        F = [[i * 40 + j, (i + 1) * 40 + j, (i + 1) * 40 + (j + 1) % 40, i * 40 + (j + 1) % 40] for i in range(39) for j in range(40)]
        da_body(o + P * .0129, F, a, .08, P)

def da_hair(style, tone=.08, w=1.0, hat=None):
    """Причёска отдельным телом поверх черепа."""
    if style in (None, 'none'): return
    c = DaClay((-.15, -.26, -.17), (.15, .2, .13), .0028)
    K = lambda k: (.077 * w + k, .086 + k, .096 + k)
    O = (0, .035, -.016)
    cut = lambda *a, **k: c.ell(*a, op='-', **k)
    grain = 'curl'
    if style in ('side', 'slick', 'short', 'bald', 'grey'):
        c.ell(O, K(dict(side=.011, slick=.006, short=.008, bald=.006, grey=.012)[style]))
        if style == 'side': c.ell((.018, .1, .036), (.056, .024, .05), .03, rz=-10)
        cut((0, -.03, .08), (.0715 * w, .098, .075), .012)
        c.box((0, -.17, 0), (.4, .25, .4), .01, .01, op='-')
        for s in (-1, 1):
            cut((s * .088, -.022, .02), (.02, .034, .024), .006)
            c.chain([(s * .078 * w, .02, .018), (s * .079 * w, -.028, .02)], [.007, .004], .006)
        if style == 'bald': cut((0, .13, .03), (.066, .085, .1), .01)
        grain = 'cross' if style in ('side', 'slick') else 'curl'
    if style in ('updo', 'pomp', 'bun', 'old'):
        t = dict(updo=.02, pomp=.03, bun=.009, old=.013)[style]
        c.ell((0, .042, -.02), (.077 * w + t * .75, .086 + t, .094 + t * .8))
        if style in ('updo', 'pomp'): c.chain([(-.075, .055, .035), (-.045, .1, .062), (.01, .115, .068), (.055, .095, .058), (.078, .05, .03)], [.022, .026, .028, .026, .02], .02)
        cut((0, -.034, .075), (.066 * w, .1, .075), .01)
        cut((0, -.15, .03), (.12, .085, .1), .01)
        if style == 'old': c.chain([(0, .125, .02), (0, .1, .08)], .0015, .006, op='-')
        q = dict(updo=((0, .13, -.045), .042), pomp=((0, .15, -.03), .045), bun=((0, .06, -.125), .038), old=((0, .1, -.09), .036))[style]
        c.ell(q[0], (q[1] * 1.15, q[1] * .8, q[1]), .008)
        grain = 'up'
    if style in ('girl', 'bob', 'braids', 'loose'):
        c.ell(O, K(.014))
        cut((0, -.042, .078), (.068 * w, .092, .075), .01)
        L = dict(girl=-.17, bob=-.085, braids=-.06, loose=-.12)[style]
        for s in (-1, 1):
            c.chain([(s * .074, .05, .02), (s * .088, -.02, .008), (s * .09, L * .6, .005), (s * .082, L, .012)], [.02, .021, .024, .014], .016)
            if style == 'braids':
                for i in range(6): c.ell((s * (.09 + .002 * i), -.075 - i * .025, .035 + i * .006), (.017, .016, .015), .006)
        c.chain([(-.06, -.03, -.08), (0, L * .7, -.09), (.06, -.03, -.08)], .045, .03)
        if style == 'bob': c.chain([(-.055, .062, .062), (0, .066, .08), (.055, .062, .062)], [.014, .016, .014], .012)
        grain = 'curl' if style == 'girl' else 'down'
    if style == 'curly':
        R = random.Random(4)
        c.ell(O, K(.012)); cut((0, -.03, .08), (.072 * w, .098, .075), .012); c.box((0, -.18, 0), (.4, .25, .4), .01, .01, op='-')
        for i in range(70):
            y, a = R.uniform(-.1, 1), R.uniform(0, 2 * PI)
            r = math.sqrt(max(0, 1 - y * y))
            p = np.array((.088 * r * math.cos(a), .035 + .1 * y, -.016 + .105 * r * math.sin(a)))
            if p[2] < .045 or p[1] > .075: c.ell(p, R.uniform(.013, .02), .006)
    if hat is not None: c.box((0, hat + .2, 0), (.5, .4, .5), .01, .02, op='-')
    def f(X, Y, Z):
        a = np.arctan2(X, Z + .03)
        n = {'cross': (X * .55 + Z * .5 + Y * .25) * 700, 'up': a * 46 + Y * 60, 'down': a * 46, 'curl': a * 30 + 3 * np.sin(Y * 130 + X * 40)}[grain]
        return .0013 * np.sin(n) + .0008 * np.sin(n * 2.7 + 40 * Y)
    c.push(f)
    da_mesh(c, lambda V, N: tone * (1 + .3 * da_wave(V, 300, 1) + .25 * np.sin(np.arctan2(V[:, 0], V[:, 2]) * 60 + V[:, 1] * 90)), .36)

def da_whisker(kind, tone=.09, Y=-.0605, long=0):
    """Усы и бороды: walrus, handle, thin, full, long, goatee, van, chops."""
    c = DaClay((-.13, -.27, -.05), (.13, .02, .14), .0024)
    y = Y + .0135
    if kind in ('walrus', 'handle', 'thin', 'full', 'goatee', 'van'):
        r, W, up = dict(walrus=(.0105, .036, -.016), handle=(.0074, .05, .012), thin=(.0052, .031, -.003), full=(.0098, .034, -.012), goatee=(.0066, .034, .0), van=(.007, .042, .008))[kind]
        for s in (-1, 1): c.chain([(s * .003, y, .0865), (s * W * .5, y - .003, .083), (s * W, y + up, .072 - (W - .034) * .75)], [r * .85, r, r * .25], .004)
    if kind in ('full', 'long'):
        c.ell((0, -.105, .032), (.066, .055, .058), .02)
        c.ell((0, -.135 - (.04 if kind == 'long' else 0), .05), (.045, .05, .032), .03)
        c.ell((0, -.03, .06), (.052, .046, .07), .01, op='-')
        c.ell((0, Y - .001, .09), (.024, .0085, .03), .005, op='-')
        for s in (-1, 1): c.chain([(s * .074, .0, .012), (s * .072, -.05, .022), (s * .055, -.09, .035)], [.006, .011, .014], .014)
    if kind in ('goatee', 'van'): c.chain([(0, -.08 - long, .07), (0, -.11 - long, .068), (0, -.142 - long, .062)], [.008, .014, .003], .012)
    if kind == 'chops':
        for s in (-1, 1): c.chain([(s * .076, .01, .014), (s * .076, -.04, .022), (s * .068, -.082, .034)], [.007, .015, .011], .012)
    c.push(lambda X, Yy, Z: .0013 * np.sin(np.abs(X) * 620 + Yy * 330) + .0009 * np.sin(X * 1500))
    da_mesh(c, lambda V, N: tone * (1 + .35 * np.sin(V[:, 0] * 900 + V[:, 1] * 300)), .45)
