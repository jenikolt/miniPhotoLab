# p_d_hair.py — волосы из прядей-валиков: каждая идёт от края волос к узлу поверх черепа. Местные оси головы (p_c_face.py).
P_LINE = [(0, .080, .0765), (.022, .079, .073), (.043, .070, .0615), (.0585, .049, .047), (.066, .022, .036), (.0695, -.006, .021), (.0715, -.018, -.002),
    (.069, -.034, -.034), (.055, -.062, -.062), (.031, -.082, -.072), (0, -.088, -.074)]

def p_strands(c, axis=(0, -.03), n=84, amp=.0007, seed=0.0):
    """Тонкие желобки вдоль прядей: вокруг оси узла."""
    c.push(lambda X, Y, Z: amp * np.sin(np.arctan2(X - axis[0], Z - axis[1]) * n + 2.2 * np.sin(Y * 60 + seed) + seed))

def p_over(S, K, u, puff, W=1.0):
    """Точка на пути от S к узлу K над черепом: puff(u) — подъём над кожей."""
    C = np.array((0, .036, -.01)); R = np.array((.0745 * W, .083, .0945))
    q = lerp(np.array(S, float), np.array(K, float), u) - C
    return C + q / np.linalg.norm(q / R) * (1 + puff / .084)

def p_hair_up(man, fr, mat, W=1.0, knot=(0, .128, -.034), puff=.024, low=.006, front=1.0, n=33, r=.0098, tris=12000, seed=3, tone=(.5, 1.5), line=P_LINE, part=None, knotr=.03, grey=None, extra=None, wave=.004, h=.0018):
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
    man.mesh('m_hair', c, mat, tris, [(grey[0], grey[1])] if grey else [], {mat: tn, **({grey[1]: tn} if grey else {})}, fr, 0)
    return c

def p_curl(c, at, r=.0075, th=.0033, turns=1.35, s=1, out=(0, 0, 1), start=0.0, drop=.0):
    """Завиток на лбу или у виска: плоская спираль, прижатая к коже (нормаль out)."""
    n = unit(np.array(out, float)); u = unit(np.cross((0, 1, 0), n)); v = np.cross(n, u); at = np.array(at, float)
    P = [at + (u * math.cos(a) * s + v * math.sin(a)) * r * (1 - .68 * t) + n * (.0025 * t + th * .4) + np.array((0, drop * (1 - t), 0)) for t, a in ((t, start + t * turns * 2 * PI) for t in np.linspace(0, 1, 11))]
    c.ell(at + n * th * .1, (r * .85, r * .85, r * .5), .001)
    c.chain(P, [th * .6, th, th, th, th, th, th, th, th, th * .9, th * .7], .0008, 2)

def p_hair_down(man, fr, mat, ends, crown=(0, .119, -.03), n=40, r=.010, puff=.007, tris=6000, seed=4, tone=(.55, 1.45), W=1.0, wave=.004, h=.0018, groove=.0010, lift=.002, k=.0011, extra=None):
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
    man.mesh('m_hair', c, mat, tris, [], {mat: tn}, fr, 0)
    return c

def p_moustache(man, fr, g, k, mat, w=.046, r=.0085, curl=.012, droop=.004, tris=1400, tone=(.6, 1.4)):
    """Усы: два валика от желобка к закрученным кончикам."""
    c = man.clay((-.08, g.my - .025, .05), (.08, g.my + .045, .125), .0013, fr); y = g.my + .0125
    for s in (-1, 1):
        X = np.array((.003, .3 * w, .62 * w, w)) * s; Z = p_on(k, X, np.array((y, y - .001, y - droop - .002, y - droop)), far=.13)[0][:, 2]
        q = [(X[0], y + .002, Z[0] + .001), (X[1], y, Z[1] + .003), (X[2], y - droop, Z[2] + .003), (X[3], y - droop * .6, Z[3] + .004), (X[3] + s * .006, y + curl * .5, Z[3] + .002), (X[3] + s * .002, y + curl, Z[3] + .002)]
        c.chain(q, [r * .7, r, r * .78, r * .42, r * .26, r * .12], .002, 5)
    c.push(lambda X, Y, Z: .0007 * np.sin(Y * 1500 + np.abs(X) * 500 + 1.5 * np.sin(X * 300)))
    man.mesh('m_hair', c, mat, tris, [], {mat: lambda V: tone[0] + (tone[1] - tone[0]) * (.5 + .5 * np.sin(V[:, 1] * 1500 + np.abs(V[:, 0]) * 500))}, fr, 0)
