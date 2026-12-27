# p_d_dress.py — тело, платье, руки. Рамка тела: y = 0 — пол, лицо к +Z, левая сторона +X. Сидящие вылеплены сразу сидя.
def p_ang(x, z): return np.arctan2(x, z)

def p_hand(c, W, d, n, s, size=1.0, curl=.32, spread=1.0, k=.0035, thumb=1.0, th=1.0):
    """Кисть от запястья W: d — вдоль пальцев, n — тыльная сторона, s = 1 левая, −1 правая; curl — сгиб в каждом суставе (рад)."""
    d = unit(np.array(d, float)); n = np.array(n, float); n = unit(n - d * n.dot(d)); t = np.cross(d, n) * s; W = np.array(W, float)
    q = lambda a, b, e: W + size * (a * d + b * n + e * t)
    m = size * th
    c.chain([W - d * .02 * size, q(.012, 0, 0), q(.035, .001, .002)], [.0235 * m, .0225 * m, .02 * m], .012, 3, flat=(n, 1.35))
    ci = np.array((.0275, .0095, -.0085, -.0255)); ln = (.066, .075, .069, .053)
    for i, (e, l) in enumerate(zip(ci, ln)):
        kx = .086 - .006 * abs(i - 1.2)
        c.chain([q(.018, 0, e * .55), q(kx * .6, .003, e * .85), q(kx, .003, e)], [.0125 * m, .0125 * m, .0112 * m], .008, 2)
        p = q(kx, .003, e); P = [p]; a = curl * .55; g = (i - 1.35) * -.055 * spread
        for j, f in enumerate((.46, .31, .25)):
            v = d * math.cos(a) - n * math.sin(a) + t * g; p = p + unit(v) * l * f * size; P.append(p); a += curl * (1 + .18 * i)
        c.chain(P, [.0104 * m, .0094 * m, .0085 * m, .0066 * m], k, 3)
    c.chain([q(.016, -.004, .020), q(.046, -.008 * thumb, .042), q(.074, -.013 * thumb, .046), q(.099, -.019 * thumb, .041)], [.0135 * m, .0118 * m, .0098 * m, .0072 * m], k * 1.6, 3)
    return q

def p_torso_w(c, waist=.105, chest=.138, bust=1.0, hip=.15, y0=.55, ysh=1.075, sh=.15, d=1.28, neck=.036, k=1.0, post=0.0):
    """Торс в корсете: таз → талия → грудь → плечи и основание шеи. Всё в долях высоты от y0 до ysh."""
    Y = lambda t: lerp(y0, ysh, t); F = ((0, 0, 1), d)
    c.chain([(0, Y(-.04), -.022), (0, Y(.12), -.018), (0, Y(.37), -.008), (0, Y(.62), .002), (0, Y(.80), -.002), (0, Y(.90), -.010)], [hip, hip * .92, waist, chest * .92, chest, chest * .82], .03, 5, flat=F)
    for s in (-1, 1):
        c.cap((s * .045, Y(.985), -.018), (s * sh, Y(.945), -.014), .042 * k, .044 * k, .045)
        c.chain([(0, Y(1.05), -.026), (s * .05, Y(1.0), -.022), (s * .11, Y(.965), -.016)], [.022, .024, .026], .035, 3)
        if bust: c.ell((s * .058, Y(.765), .068), (.060, .056 * bust, .046 * bust), .035)
    c.cap((0, Y(1.0), -.02), (0, Y(1.17), -.022), neck * 1.12, neck * .95, .03)
    for s in (-1, 1): c.chain([(s * .012, Y(1.005), .024), (s * .06, Y(1.02), .022), (s * .12, Y(.985), .0)], [.006, .006, .006], .022, 3)   # ключицы

def p_folds(amp, f=26, seed=1, st=(1, .35, 1)):
    return lambda X, Y, Z: amp * (p_wave((X * st[0], Y * st[1], Z * st[2]), f, seed) + .5 * p_wave((X * st[0], Y * st[1] * 1.4, Z * st[2]), f * 2.1, seed + 5))

def p_skirt_sit(man, fr, mat, seat=.5, knee=.38, wide=1.0, tris=7000, seed=2, hem=None, paint=(), tone=None, fold=1.0, z0=-.02, floor=.004, h=.0062, foot=.43):
    """Юбка сидящей: колени, подол до пола, глубокие складки."""
    c = man.clay((-.42 * wide, -.03, -.36), (.42 * wide, .74, .64), h, fr)
    w = wide; y = seat
    c.ell((0, y + .06, z0 - .02), (.168 * w, .13, .155))
    for s in (-1, 1):
        c.chain([(s * .085 * w, y + .05, z0 + .02), (s * .105 * w, y + .06, knee * .55), (s * .12 * w, y + .05, knee - .02)], [.098, .092, .085], .06, 3)
        c.chain([(s * .12 * w, y + .02, knee - .015), (s * .135 * w, y * .55, foot - .02), (s * .19 * w, .05, foot)], [.082, .098, .135], .07, 3)
        c.chain([(s * .16 * w, y - .02, .05), (s * .20 * w, y * .5, .08), (s * .25 * w, .05, .12)], [.075, .09, .12], .1, 3)
    c.chain([(0, y + .01, knee * .5), (0, y + .0, knee - .03), (0, y * .5, foot - .02), (0, .05, foot + .015)], [.09, .082, .11, .15], .09, 3)
    c.chain([(0, y - .02, -.13), (0, y * .5, -.15), (0, .05, -.18)], [.11, .12, .15], .1, 3)
    c.ell((0, .2, .12), (.23 * w, .3, .26), .1)
    def folds(X, Y, Z):
        a = p_ang(X, Z - .10); low = p_sm(y + .06, y * .35, Y)
        v = np.sin(a * 11 + 1.3 * np.sin(a * 4 + seed) + 1.6 * np.sin(Y * 7 + seed))
        deep = .019 * fold * low * (np.abs(v) ** .7 * np.sign(v))
        lap = (1 - low) * .0085 * fold * np.sin(X / (.10 + .55 * np.clip(Z + .12, 0, 1)) * 16 + 1.5 * np.sin(Z * 14 + seed))
        return deep + lap + .004 * fold * p_wave((X, Y * .5, Z), 15, seed)
    c.push(folds)
    if hem: c.push(lambda X, Y, Z: (.012 + .009 * np.sin(p_ang(X, Z - .10) * 62 + 3 * np.sin(Y * 30))) * p_sm(hem + .004, hem - .006, Y))
    c.floor(floor, .003)
    man.mesh('m_skirt', c, mat, tris, list(paint), tone, fr)
    return c

def p_sleeve(man, s, fr, A, E, H, mat, puff=(.095, .108, .095), at=.36, gather=.006, end=.8, tris=3600, seed=1, low=.040, cuff=.026, tone=None, paint=(), h=.0042, droop=.02, fold=.0022):
    """Рукав-окорок: буф у плеча, ниже at сужается к предплечью; end — докуда идёт по предплечью (доля), <0 — до локтя."""
    A, E, H = (np.array(v, float) * (s, 1, 1) for v in (A, E, H)); d = unit(E - A)
    lo = np.minimum(np.minimum(A, E), H) - .16; hi = np.maximum(np.maximum(A, E), H) + .16
    c = man.clay(lo, hi, h, fr)
    C = lerp(A, E, at) + np.array((s * .012, 0, 0))
    if puff:
        z = math.degrees(math.atan2(d[0], -d[1]))
        c.ell(C, puff, .02, rz=z); c.ell(C - (0, droop, 0), np.array(puff) * (.94, .9, .94), .03, rz=z)
    c.cap(A, lerp(A, E, .5), .058, .055, .03)
    if end >= 0:
        c.chain([lerp(A, E, .55), E, lerp(E, H, .5), lerp(E, H, end)], [low * 1.45, low * 1.12, low * .95, cuff * 1.08], .03, 4)
    else: c.cap(lerp(A, E, .5), lerp(A, E, -end), low * 1.2, low * 1.05, .02)
    u = unit(np.cross(d, (0, 0, 1))); v = np.cross(d, u)
    def g(X, Y, Z):
        q = np.stack(np.broadcast_arrays(X - A[0], Y - A[1], Z - A[2]), -1); t = q @ d; L = np.linalg.norm(E - A)
        a = np.arctan2(q @ u, q @ v); m = p_sm(.95, .5, t / L)
        r = np.sin(a * 10 + 1.4 * np.sin(a * 3 + seed) + 6 * t * np.sin(a * 2 + seed))
        return gather * m * r * (.55 + .45 * np.cos(t / L * PI * 1.1)) + fold * p_wave((X, Y * .8, Z), 34, seed) * (1 - m * .5)
    c.push(g)
    q = E - A; e = unit(unit(E - A) + unit(H - E))
    # поперечные заломы у локтя
    c.push(lambda X, Y, Z: .0022 * np.sin(((X - E[0]) * e[0] + (Y - E[1]) * e[1] + (Z - E[2]) * e[2]) / .0085) * np.exp(-(((X - E[0]) ** 2 + (Y - E[1]) ** 2 + (Z - E[2]) ** 2) / .055 ** 2)))
    man.mesh('m_arm' + 'LR'[s < 0], c, mat, tris, list(paint), tone, fr)
    return c

def p_arm(man, s, fr, E, H, mat, hand, r=(.036, .031, .0245), start=None, tris=3600, tone=None, h=.0024, paint=(), wr=None):
    """Предплечье с кистью одной лепкой (голая рука или перчатка). hand — параметры p_hand: d, n, curl…"""
    E, H = (np.array(v, float) * (s, 1, 1) for v in (E, H)); S = E if start is None else np.array(start, float) * (s, 1, 1)
    pts = [S, E, lerp(E, H, .5), H] if start is not None else [E, lerp(E, H, .5), H]
    rr = [r[0] * 1.08, *r] if start is not None else list(r)
    tip = H + unit(np.array(hand['d'], float)) * .2
    c = man.clay(np.minimum(np.minimum(S, E), np.minimum(H, tip)) - .055, np.maximum(np.maximum(S, E), np.maximum(H, tip)) + .055, h, fr)
    c.chain(pts, rr, .01, 4)
    p_hand(c, H, s=s, **hand)
    if wr: e = unit(H - E); c.push(lambda X, Y, Z: wr * np.sin(((X - H[0]) * e[0] + (Y - H[1]) * e[1] + (Z - H[2]) * e[2]) / .0021) * np.exp(-(((X - H[0]) ** 2 + (Y - H[1]) ** 2 + (Z - H[2]) ** 2) / .03 ** 2)))
    man.mesh('m_arm' + 'LR'[s < 0], c, mat, tris, list(paint), tone, fr)
    return c

def p_bones(man, fr, A, E, H, hip=.56, chest=.84, neck=(0, 1.13, -.022)):
    """Кости тела; плечо, локоть, запястье — для левой стороны (или пары {L, R})."""
    man.node('body', (0, hip, 0), fr); man.node('chest', (0, chest, 0), fr, 'body'); man.node('neck', neck, P_ID, 'chest')
    for s, n in ((1, 'L'), (-1, 'R')):
        a, e, h = (np.array(v[n] if isinstance(v, dict) else v, float) * (s, 1, 1) for v in (A, E, H))
        man.node('arm' + n, a, fr, 'chest'); man.node('fore' + n, e, fr, 'arm' + n); man.node('hand' + n, h, fr, 'fore' + n)

def p_ribbon(man, name, fr, P, N, w, mat, wave=0.0, waves=0, th=.0012, tone=None, up=None, n=4, flare=0.0):
    """Лента или рюш вдоль линии P: N — наружу, up — куда ширина; wave — волна рюша, метры."""
    P, N = np.array(P, float), unit(np.array(N, float)); k = len(P); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L /= L[-1]
    T = unit(np.gradient(P, axis=0)); U = unit(np.cross(T, N)) if up is None else unit(np.array(up, float) - N * (N @ np.array(up, float))[:, None])
    R = []
    for j in range(n + 1):
        v = j / n; o = (wave * v ** .7 * np.sin(L * waves * 2 * PI) + flare * v ** 1.5)[:, None]
        R.append(P + U * (np.asarray(w) * v)[..., None] * 1.0 + N * (o + .0008))
    V = np.concatenate(R); F = []
    for j in range(n):
        for i in range(k - 1): a = j * k + i; F += [(a, a + 1, a + k + 1), (a, a + k + 1, a + k)]
    V2 = V.reshape(n + 1, k, 3); du = np.gradient(V2, axis=1); dv = np.gradient(V2, axis=0); M = unit(np.cross(du, dv)).reshape(-1, 3)
    if (M * np.tile(N, (n + 1, 1))).sum() < 0: M = -M; F = [f[::-1] for f in F]
    B = len(V); V = np.concatenate([V, V - M * th]); F = F + [tuple(i + B for i in f[::-1]) for f in F]; M = np.concatenate([M, -M])
    man.raw(name, V, M, F, [mat] * len(F), tone, fr)

def p_ring(man, clays, y, n=120, lift=.001, o=(0, 0), frame=P_ID, far=.3):
    """Кольцо по поверхности лепок [(лепка, рамка)…]: y(угол) — высота, угол 0 — спереди, o — ось (x, z). Точки и нормали в рамке frame."""
    A = np.linspace(-PI, PI, n); D = np.stack([np.sin(A), 0 * A, np.cos(A)], 1)
    C = np.stack([0 * A + o[0], np.array([y(a) for a in A]), 0 * A + o[1]], 1)
    def near(P):
        d = np.full(len(P), 9.0); W = frame.P(P)
        for c, f in clays:
            L = f.I(W); Q = np.clip(L, c.lo, c.lo + (c.n - 1) * c.h); d = np.minimum(d, (c.at(Q) + np.linalg.norm(L - Q, axis=1)) * f.k)
        return d
    t = np.full(n, far)
    for _ in range(90): t = np.maximum(t - np.clip(near(C + D * t[:, None]), 0, .02) * .7, .002)
    P = C + D * t[:, None]; e = .002
    N = unit(np.stack([near(P + v) - near(P - v) for v in np.eye(3) * e], 1))
    for _ in range(2):
        for Q in (P, N): Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
    return P + unit(N) * lift, unit(N)

def p_collar_band(man, clays, y, h, mat, o=(0, -.012), frame=P_ID, lift=.0015, th=.003, tone=None, name='neck', tilt=.004, far=.12, n=70, ruff=0, waves=0):
    """Стоячий воротник: лента вокруг шеи; ruff — рюш по верхнему краю."""
    P, N = p_ring(man, clays, lambda a: y - tilt * math.cos(a), n, lift, o, frame, far)
    P[0] = P[-1] = (P[0] + P[-1]) / 2
    p_ribbon(man, name, frame, P, N, h, mat, th=th, up=(0, 1, 0), tone=tone)
    if ruff:
        U = unit(np.array((0, 1.0, 0)) - N * N[:, 1:2]); p_ribbon(man, name, frame, P + U * h * .86 + N * th, N, ruff, 'lace', ruff * .28, waves or 26, .001, None, (0, 1, 0), 2, ruff * .4)
    return P, N

def p_shawl(man, c, fr, name, mat, inner, outer, lift=.005, th=.003, nj=8, stripes=None, tone=None, wave=0):
    """Отложной воротник: сетка между внутренним и внешним контуром, прижатая к лепке. stripes — [(j0, j1, материал)] в долях."""
    A, B = np.array(inner, float), np.array(outer, float); k = len(A)
    J = np.unique(np.r_[np.linspace(0, 1, nj + 1), [q for s in (stripes or []) for q in s[:2]]]); G = []
    for j in J:
        Q = lerp(A, B, j); Q = c.snap(Q, 8); G.append(Q + c.normals(Q) * (lift + (.002 if 0 < j < 1 else 0)))
    G = np.array(G); m = len(J); V = G.reshape(-1, 3); N = c.normals(V); F, M = [], []
    for j in range(m - 1):
        mm = next((s[2] for s in stripes or [] if s[0] - 1e-6 <= J[j] and J[j + 1] <= s[1] + 1e-6), mat)
        for i in range(k - 1): a = j * k + i; F += [(a, a + 1, a + k + 1), (a, a + k + 1, a + k)]; M += [mm, mm]
    a, b, d = (V[[f[i] for f in F]] for i in range(3))
    if (np.cross(b - a, d - a) * N[[f[0] for f in F]]).sum() < 0: F = [f[::-1] for f in F]
    n0 = len(V); rim = []
    e = [(j * k + i) for j, i in [(m - 1, i) for i in range(k)]]; I = V - N * th
    V2 = np.concatenate([V, I]); N2 = np.concatenate([N, N]); H = V.mean(0)
    for x, y in zip(e[:-1], e[1:]):
        t = [(x, y, y + n0), (x, y + n0, x + n0)]
        w = np.cross(V2[y] - V2[x], V2[y + n0] - V2[x]); 
        if w @ (V2[x] - V2[x - k]) < 0: t = [q[::-1] for q in t]
        rim += t
    man.raw(name, V2, N2, F + rim, M + [mat] * len(rim), tone, fr)

def p_buttons(man, c, fr, name, mat, pts, r=.007, far=.3):
    for x, y in pts:
        P, N = p_on(c, x, y, far=far); q = P_Frame(fr.P(P + N * .001)); z = unit(fr.D(N)); u = unit(np.cross((0, 1, 0), z)); q.R = np.stack([u, np.cross(z, u), z], 1)
        man.prim(name, lambda t: t.ball(mat, r, 0, 0, 0, 1, 1, .45, 10, 6), None, q)

def p_shoe(c, x, z, s=1, ry=0, k=1.0, heel=.02, y=0.0):
    """Ботинок носком к +Z."""
    a = ry * D2R; q = lambda u, v, w: (x + (u * math.cos(a) + w * math.sin(a)) * k, y + v * k, z + (w * math.cos(a) - u * math.sin(a)) * k)
    c.chain([q(0, .045, -.045), q(0, .05, .0), q(s * .004, .036, .07), q(s * .006, .028, .125)], np.array([.034, .037, .034, .024]) * k, .008, 4)
    c.cap(q(0, .05, -.03), q(0, .12, -.03), .035 * k, .038 * k, .02)
