# p_d_hair.py — волосы из прядей-валиков: каждая идёт от края волос к узлу поверх черепа. Местные оси головы (p_c_face.py).
P_LINE = [(0, .080, .0765), (.022, .079, .073), (.043, .070, .0615), (.0585, .049, .047), (.066, .022, .036), (.0695, -.006, .021), (.0715, -.018, -.002),
    (.069, -.034, -.034), (.055, -.062, -.062), (.031, -.082, -.072), (0, -.088, -.074)]

def p_strands(c, axis=(0, -.03), n=84, amp=.0007, seed=0.0):
    """Тонкие желобки вдоль прядей: вокруг оси узла."""
    c.push(lambda X, Y, Z: amp * np.sin(np.arctan2(X - axis[0], Z - axis[1]) * n + 2.2 * np.sin(Y * 60 + seed) + seed))

def p_lock(man, fr, mat, pts, r, name='m_hair', seg=8, sides=6, flat=1.7, out=None, tone=(.6, 1.5), tip=.10, root=.6, seed=0, at=.35, soft=.35, dark=.72):
    """Прядь: сплющенная сужающаяся трубка по линии pts; out — наружу (вектор, точка-центр не нужна) или None — от середины головы. Место поперёк — для волосков шейдера."""
    P = spline(np.array(pts, float), 8); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, 1, seg + 1); P = np.stack([np.interp(t * L[-1], L, P[:, a]) for a in range(3)], 1)
    T = unit(np.gradient(P, axis=0)); N = (P - (0, .03, -.01)) if out is None else np.broadcast_to(np.array(out, float), P.shape); N = unit(N - T * (N * T).sum(1)[:, None]); B = np.cross(T, N)
    R = r * np.interp(t, [0, at, 1], [root, 1, tip]) if np.ndim(r) == 0 else np.interp(t, np.linspace(0, 1, len(r)), r)
    A = np.arange(sides) * 2 * PI / sides + PI / sides; V, M, S, W = [], [], [], []
    for i in range(seg + 1):
        for a in A:
            b, n = math.cos(a), math.sin(a); V.append(P[i] + R[i] * (B[i] * b + N[i] * n / flat)); M.append(unit(B[i] * b + N[i] * n * flat)); q = (a + PI / 2) % (2 * PI); q = min(q, 2 * PI - q)
            S.append(seed * .0173 % .3 + q * R.max() * .85); W.append(t[i])
    F = []
    for i in range(seg):
        for j in range(sides): a, b, c, d = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j; F += [(a, b, c), (a, c, d)]
    V, M, F, S, W = np.array(V), np.array(M), np.array(F), np.array(S), np.array(W); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    if (np.cross(b - a, c - a) * M[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    M = unit(M * (1 - soft) + np.repeat(N, sides, 0) * soft)      # нормали подмешаны от поверхности: прядь не выглядит отдельной щепкой
    k = tone[0] + (tone[1] - tone[0]) * (.5 + .5 * math.sin(seed * 2.7 + 1)); lum = k * (dark + (1.06 - dark) * p_sm(0, .4, W))
    man.raw(name, V, M, F, [mat] * len(F), {mat: lambda _: lum, '_s': lambda _: S}, fr)

def p_wisps(man, fr, mat, roots, tone=1.2, w=.00045, name='m_hair', seed=1):
    """Выбившиеся волоски: roots — [(точка, направление, длина)…]; треугольные нити с двух сторон."""
    R = random.Random(seed); V, N, F = [], [], []
    for o, d, l in roots:
        o, d = np.array(o, float), unit(np.array(d, float)); g = np.array((R.uniform(-.35, .35), -.55, R.uniform(-.1, .3))); P = [o + d * l * t + g * l * t * t for t in (0, .35, .7, 1)]; s = unit(np.cross(d, (0, .3, 1))) * w; n = unit(o - (0, .03, -.01)); k = len(V)
        V += [P[0] - s, P[0] + s, P[1] - s, P[1] + s, P[2] - s * .7, P[2] + s * .7, P[3]]; N += [n] * 7
        f = [(0, 1, 3), (0, 3, 2), (2, 3, 5), (2, 5, 4), (4, 5, 6)]; F += [tuple(k + i for i in q) for q in f] + [tuple(k + i for i in q[::-1]) for q in f]
    man.raw(name, V, N, F, [mat] * len(F), {mat: lambda V: np.full(len(V), tone)}, fr)

def p_drape(c, P, lift=.0):
    """Положить линию на готовую (уже отсечённую в сетку) лепку."""
    Q = c.snap(np.array(P, float), 10); return Q + c.normals(Q) * lift

def p_bun(man, fr, mat, K, r, tone, seed=1, strands=3, turns=1.5, rise=1.5, th=.42):
    """Узел: несколько толстых прядей, закрученных улиткой."""
    K = np.array(K, float)
    for i in range(strands):
        a = i * 2 * PI / strands + np.linspace(0, turns * 2 * PI, 26); t = np.linspace(0, 1, 26); q = r * (1 - .70 * t); P = K + np.stack([np.sin(a) * q, r * rise * t ** .85, np.cos(a) * q], 1)
        p_lock(man, fr, mat, P, [r * th * .55, r * th, r * th * .92, r * th * .7, r * th * .35], seg=22, sides=8, flat=1.15, out=(0, .35, 0) + (P[::1].mean(0) - K) * 0 + np.array((0, 1.0, 0)), tone=tone, seed=seed + i * 1.3)

def p_over(S, K, u, puff, W=1.0):
    """Точка на пути от S к узлу K над черепом: puff(u) — подъём над кожей."""
    C = np.array((0, .036, -.01)); R = np.array((.0745 * W, .083, .0945))
    q = lerp(np.array(S, float), np.array(K, float), u) - C
    return C + q / np.linalg.norm(q / R) * (1 + puff / .084)

def p_hair_up(man, fr, mat, W=1.0, knot=(0, .128, -.034), puff=.024, low=.006, front=1.0, n=33, r=.0098, tris=12000, seed=3, tone=(.5, 1.5), line=P_LINE, part=None, knotr=.03, grey=None, extra=None, wave=.004, h=.0018, locks=24, lr=.0052, bun=None, skin=None, edge=46, soft=0):
    """Высокая причёска: пряди от всего края вверх к узлу. part — x пробора; extra(c) — чёлка, локоны, шиньон."""
    c = man.clay((-.13, -.115, -.15), (.13, .215, .125), h, fr)
    c.ell((0, .046, -.021), (.0755 * W, .083, .091)) if part is None else c.ell((0, .046, -.0225), (.0775 * W, .0895, .0925))
    P = spline(line, 8); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    R = random.Random(seed); K = np.array(knot, float)
    for i in range(n):
        for s in (-1, 1):
            f = (i + (.5 if part is None else .3)) / n * L[-1]
            S = np.array([np.interp(f, L, P[:, a]) for a in range(3)]) * (s * W, 1, 1)
            a = f / L[-1]; pf = (puff * front if a < .55 else puff * .55) * R.uniform(.86, 1.12)
            sway = R.uniform(-1, 1) * wave; q = []
            kk = K if part is None or a > .5 else np.array((s * .012, K[1] - .008, K[2] + .008))
            for u in (0, .10, .26, .46, .68, .88, 1):
                b = p_over(S, kk, min(u, .93), low * .4 + (pf + low) * math.sin(min(1, u * 1.06) ** .72 * PI) ** .8, W)
                if u == 0: b = S + unit(S - (0, .02, -.02)) * .0005
                if u == 1: b = kk
                b = b + np.array((sway * math.sin(u * 7 + i), 0, 0)) * (u < .9)
                q.append(b)
            rr = r * R.uniform(.85, 1.15)
            c.chain(q, [rr * .42, rr * .82, rr, rr * 1.12, rr * 1.05, rr * .85, rr * .7], .0011, 3)
    if bun: c.ell(K + (0, bun * .35, 0), (bun * .85, bun * .75, bun * .85), .004); knotr = 0
    if knotr:
        a = np.linspace(0, 4.4 * PI, 40); t = a / a[-1]
        rad = knotr * (1 - .62 * t); y = K[1] + .002 + knotr * 1.25 * t
        c.ell(K + (0, knotr * .4, 0), (knotr * .8, knotr * .9, knotr * .8), .004)
        c.chain([K * (1, 0, 1) + (d * math.sin(q), yy, d * math.cos(q)) for d, yy, q in zip(rad, y, a)], knotr * (.46 - .12 * t), .0012, 2)
    p_strands(c, (K[0], K[2]), 66, .0011, seed)
    if extra: extra(c)
    def tn(V):
        a = np.arctan2(V[:, 0], V[:, 2] - K[2])
        q = .5 + .5 * np.sin(a * 41 + 2 * np.sin(V[:, 1] * 50 + seed)) * np.sin(a * 17 + V[:, 1] * 30)
        return tone[0] + (tone[1] - tone[0]) * q
    man.mesh('m_hair', c, mat, tris, [], {mat: tn, '_s': lambda V: p_ang(V[:, 0], V[:, 2] - K[2]) * .085, '_p': 2 * PI * .085}, fr, soft)
    # верхние пряди: разной толщины, немного поверх общей массы
    for i in range(locks):
        s = 1 if i % 2 else -1; f = (i // 2 + R.uniform(.25, .75)) / (locks / 2); a = f * .94 + .02; S = np.array([np.interp(a * L[-1], L, P[:, j]) for j in range(3)]) * (s * W, 1, 1); kk = K if part is None or a > .5 else np.array((s * .012, K[1] - .008, K[2] + .008))
        pf = puff * front if a < .55 else puff * .55; w_ = R.uniform(-1, 1) * wave * 1.5; q = [p_over(S, kk, min(u, .93), low * .4 + (pf + low) * math.sin(min(1, u * 1.06) ** .72 * PI) ** .8, W) + np.array((w_ * math.sin(u * 5 + i), 0, 0)) for u in (.0, .14, .32, .52, .74, .94)]
        rr = lr * R.uniform(.7, 1.35); q = p_drape(c, spline(np.array(q), 3), rr * .40)
        for _ in range(5): q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4      # бороздки лепки не должны ломать прядь
        p_lock(man, fr, mat, q, rr, seg=11, sides=4, flat=1.9, tone=(lerp(*tone, .30), lerp(*tone, .72)), tip=.10, root=.06, seed=i + seed, at=.4)
    if bun: p_bun(man, fr, mat, K, bun, tone, seed)
    # край роста: короткие тонкие прядки, заострённые к коже, вместо зубцов лепки
    for i in range(edge):
        s = 1 if i % 2 else -1; a = (i // 2 + R.uniform(.2, .8)) / (edge / 2) * .60; S = np.array([np.interp(a * L[-1], L, P[:, j]) for j in range(3)]) * (s * W, 1, 1); kk = K if part is None or a > .5 else np.array((s * .012, K[1] - .008, K[2] + .008))
        q = [p_over(S, kk, u, low * .4 + (pf_ + low) * math.sin(min(1, max(u, 0) * 1.06) ** .72 * PI) ** .8, W) for pf_ in (puff * front if a < .55 else puff * .55,) for u in (.02, .09, .18, .30, .44)]; q = p_drape(c, q, .0009); o = unit(S - (0, .02, -.02))
        q[0] = S - (q[1] - S) * .70 + o * .0002; q = np.vstack([q[:1], [S + o * .0012], q[1:]]); p_lock(man, fr, mat, q, R.uniform(.0036, .0058), seg=6, sides=4, flat=2.0, tone=(lerp(*tone, .22), lerp(*tone, .62)), tip=.12, root=.05, seed=i * 1.7, at=.45)
    # пушок по краю роста и на затылке
    W_ = []
    for i in range(26):
        s = 1 if i % 2 else -1; a = R.uniform(.42, .98); S = np.array([np.interp(a * L[-1], L, P[:, j]) for j in range(3)]) * (s * W, 1, 1); d = np.array((s * R.uniform(-.1, .5), R.uniform(-.8, .5), R.uniform(.1, .6) if a < .5 else -.4)); W_.append((S + unit(S - (0, .02, -.02)) * .0010, d, R.uniform(.010, .021)))
    p_wisps(man, fr, mat, W_, tone[1], seed=seed)
    if part is not None and skin is not False:     # пробор: светлая дорожка кожи в ложбине
        q = p_drape(c, [(0, y, z) for y, z in zip(np.linspace(.091, K[1] - .012, 12), np.linspace(.073, max(K[2] + .015, -.03), 12))], .0004); n = c.normals(q); p_ribbon(man, 'm_hair', fr, q - (.0008, 0, 0), n, .0016, 'skinPale' if skin is None else skin, th=.0004, tone={'skinPale' if skin is None else skin: lambda V: np.full((len(V), 3), (.92, .92, .95))}, up=(1, 0, 0), n=1)
    return c

def p_curl(c, at, r=.0075, th=.0033, turns=1.35, s=1, out=(0, 0, 1), start=0.0, drop=.0):
    """Завиток на лбу или у виска: плоская спираль, прижатая к коже (нормаль out)."""
    n = unit(np.array(out, float)); u = unit(np.cross((0, 1, 0), n)); v = np.cross(n, u); at = np.array(at, float)
    P = [at + (u * math.cos(a) * s + v * math.sin(a)) * r * (1 - .68 * t) + n * (.0025 * t + th * .4) + np.array((0, drop * (1 - t), 0)) for t, a in ((t, start + t * turns * 2 * PI) for t in np.linspace(0, 1, 11))]
    c.ell(at + n * th * .1, (r * .85, r * .85, r * .5), .001)
    c.chain(P, [th * .6, th, th, th, th, th, th, th, th, th * .9, th * .7], .0008, 2)

def p_hair_down(man, fr, mat, ends, crown=(0, .119, -.03), n=40, r=.010, puff=.007, tris=6000, seed=4, tone=(.55, 1.45), W=1.0, wave=.004, h=.0018, groove=.0010, lift=.002, k=.0011, extra=None, locks=30, lr=.0050, long=.92, reach=.0, skull=None):
    """Короткая стрижка: пряди от пробора или макушки к линии ends (точки правой половины, спереди назад)."""
    c = man.clay((-.115, -.115, -.14), (.115, .155, .125), h, fr)
    c.ell((0, .046, -.022), (.0785 * W, .0835, .092))
    P = spline(ends, 8); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; R = random.Random(seed); K = np.array(crown, float)
    for i in range(n):
        for s in (-1, 1):
            f = (i + .5) / n * L[-1]; S = np.array([np.interp(f, L, P[:, a]) for a in range(3)]) * (s * W, 1, 1); S = S + np.array((R.uniform(-1, 1), R.uniform(-1, .6), 0)) * wave
            pf = puff * R.uniform(.7, 1.3); q = []; sw = R.uniform(-1, 1) * wave
            for u in (1, .82, .6, .38, .18, 0):
                b = p_over(S, K, min(u, .97), lift + pf * math.sin(min(1, .15 + u * .8) * PI) ** .8, W)
                q.append(b + np.array((sw * math.sin(u * 6 + i), 0, 0)))
            rr = r * R.uniform(.85, 1.15); c.chain(q, [rr * .8, rr, rr, rr * .9, rr * .7, rr * .25], k, 3)
    p_strands(c, (K[0], K[2]), 60, groove, seed)
    if extra: extra(c)
    def tn(V):
        a = np.arctan2(V[:, 0] - K[0], V[:, 2] - K[2]); q = .5 + .5 * np.sin(a * 41 + 2 * np.sin(V[:, 1] * 50 + seed)) * np.sin(a * 17 + V[:, 1] * 30); return tone[0] + (tone[1] - tone[0]) * q
    man.mesh('m_hair', c, mat, tris, [], {mat: tn, '_s': lambda V: p_ang(V[:, 0] - K[0], V[:, 2] - K[2]) * .085, '_p': 2 * PI * .085}, fr, 0)
    for i in range(locks):
        s = 1 if i % 2 else -1; f = (i // 2 + R.uniform(.2, .8)) / (locks / 2) * L[-1]; S = np.array([np.interp(f, L, P[:, a]) for a in range(3)]) * (s * W, 1, 1); sw = R.uniform(-1, 1) * wave * 1.6; rr = lr * R.uniform(.7, 1.3)
        q = [p_over(S, K, u, lift + puff * math.sin(min(1, .15 + u * .8) * PI) ** .8, W) + np.array((sw * math.sin(u * 6 + i), 0, 0)) for u in (long, .72, .5, .3, .12, 0)]; q = p_drape(c, q, rr * .14); d = unit(q[-1] - q[-2])
        if reach: q = np.vstack([q, q[-1] + d * reach * R.uniform(.3, 1.2) + (R.uniform(-.002, .002), 0, .0008)])
        if skull is not None:      # кончики лежат на коже, а не в ней
            g_ = np.stack([(skull.at(q + e) - skull.at(q - e)) for e in np.eye(3) * .001], 1); q = q + unit(g_ + 1e-9) * np.clip(.0016 - skull.at(q), 0, .02)[:, None]
        p_lock(man, fr, mat, q, rr, seg=9, sides=4, flat=2.0, tone=tone, tip=.12, root=.35, seed=i + seed, at=.7)
    return c

def p_moustache(man, fr, g, k, mat, w=.046, r=.0085, curl=.012, droop=.004, tris=1400, tone=(.6, 1.4)):
    """Усы прядями: от желобка в стороны, кончики нафабрены и закручены; снизу короткие волоски."""
    y = g.my + .0122; R = random.Random(7)
    for s in (-1, 1):
        for i in range(13):
            e = (i % 5) / 4 * 2 - 1; o = (i // 5) * .0014; l = w * (1.0 if i > 7 else R.uniform(.72, .96)); X = np.array((-.0022 + .0008 * (i % 3), .28 * l, .60 * l, l)) * s
            Y = np.array((y + e * r * .42 - .0008, y + e * r * .36 - .0005, y - droop - .0015 + e * r * .22, y - droop + e * r * .06)); Z = p_on(k, X, Y, far=.13)[0][:, 2] + np.array((.0016, .0030, .0032, .0040)) + o * (1 - abs(e))
            q = [np.array(v) for v in zip(X, Y, Z)]; t = q[-1]
            if i > 7: q += [t + (s * .0062, curl * .42, -.0010), t + (s * .0060, curl * .82, -.0008), t + (s * .0022, curl * 1.0, .0004)]
            p_lock(man, fr, mat, q, r * R.uniform(.40, .56), seg=11 if i > 7 else 7, sides=5, flat=1.35, out=(s * .25, .05, 1), tone=tone, tip=.12, root=.75, seed=i + 5 * s, at=.35)
        W_ = []
        for i in range(14): x = s * R.uniform(.002, w * .62); yy = y - r * .35 - droop * abs(x) / w; W_.append((p_on(k, x, yy, far=.13)[0] + (0, 0, .0030), (s * R.uniform(.3, .9), -.75, .15), R.uniform(.004, .007)))
        p_wisps(man, fr, mat, W_, tone[1], .0004, seed=int(s) + 3)
