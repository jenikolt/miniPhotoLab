# p_e_ladies.py — мать семейства и мадам Перрен: закрытые платья, рукава-окорока, голые кисти.
def p_lady(m, B, fr, A, E, H, hands, dress, sleeve, face, seed=4, collar=None, torso=None, skirt=None, puff=(.085, .096, .088), tone=1.0, stout=1.0, neck=(0, 1.10, -.022), front=None, skin='skinPale', tris=3400, belt='velvetBlack', hipbone=.56):
    """Общая сидящая дама. Возвращает лепки торса, головы и параметры лица."""
    p_bones(m, B, A, E, H, neck=neck, hip=hipbone)
    c = m.clay((-.24, .42, -.21), (.24, 1.18, .22), .0038, B)
    p_torso_w(c, **{**dict(ysh=1.05, sh=.145, waist=.108, chest=.138), **(torso or {})})
    c.push(lambda X, Y, Z: .0046 * p_sm(.70, .75, Y) * p_sm(.93, .78, Y) * (1 - 2 * np.abs(np.sin(X * (95 - 260 * (Y - .75)) + 1.2 * np.sin(Y * 26 + seed))) ** .6) * (np.abs(X) > .03) + .0018 * p_sm(.70, .78, Y) * np.sin(X * 170 + 1.2 * np.sin(Y * 26 + seed)) * (Z > 0) * p_sm(1.06, .98, Y))
    c.push(p_folds(.0018, 36, seed, (1, .5, 1)))
    tn = {dress: lambda V: np.full(len(V), tone)}
    bl = [lambda V: V[:, 1] - .705 + .2 * np.maximum(V[:, 2], 0), lambda V: .738 - .2 * np.maximum(V[:, 2], 0) - V[:, 1]]
    m.mesh('m_torso', c, dress, 3600, [(front, 'lace'), (bl, belt)] if front else [(bl, belt)], tn, B)
    for s in (-1, 1):
        n = 'LR'[s < 0]; a, e, h = (np.array(v[n] if isinstance(v, dict) else v, float) for v in (A, E, H))
        p_sleeve(m, s, B, a, e, h, sleeve, puff, .32, .0100, .97, tris, seed + s, .040 * stout, .027, tn, h=.0042)
        S, T = e * (s, 1, 1), h * (s, 1, 1); d = unit(T - S); u = unit(np.cross(d, (0, 0, 1))); v = np.cross(d, u); q = T - d * .012
        C = [(u * math.cos(t) + v * math.sin(t)) for t in np.linspace(0, 2 * PI, 31)]
        p_ribbon(m, 'm_arm' + n, B, [q + x * .029 for x in C], C, .020, 'lace', .003, 12, .001, None, d, 2, .003)
        p_arm(m, s, B, h - (h - e) / np.linalg.norm(h - e) * .05, h, skin, dict(th=.96, **hands[n]), (.024, .0235, .0225), None, 2300, None, .0021)
    p_skirt_sit(m, B, dress, **{**dict(tris=5600, seed=seed), **(skirt or {})}, tone=tn)
    g, k = p_head(m, fr, skin=skin, **face)
    return c, g, k

@p_person('mother')
def mother(p):
    """Мать: тёмный пробор, низкий узел, серо-лиловое платье с кружевной вставкой. Левая рука на плече Эмиля — придерживает."""
    m = P_Man(p, 'mother', 1.25)
    B = P_Frame(ry=2); fr = P_Frame((.004, 1.255, .012), rx=1, ry=5, rz=2)
    A = (.150, 1.02, -.012); E = dict(L=(.262, .815, .075), R=(.232, .80, .03)); H = dict(L=(.358, .900, .212), R=(.055, .665, .215))
    hands = dict(L=dict(d=(.52, -.12, .42), n=(-.05, 1, .12), curl=.26), R=dict(d=(.80, -.25, .30), n=(.1, .95, .3), curl=.3))
    front = lambda V: np.minimum(.052 + .16 * (V[:, 1] - .95) - np.abs(V[:, 0]), np.minimum(V[:, 1] - .80, V[:, 2] - .0))
    c, g, k = p_lady(m, B, fr, A, E, H, hands, 'woolGrey', 'woolGrey', dict(tris=12600, wide=1.02, jaw=.97, full=.9, chin=1.1, lip=.64, mouth_w=.90, corner=.0012, nose_w=.90, hump=.0006, tip=1.0, tilt=.5, ex=.0318, brow_n=64, lip_col=(.72, .36, .34), iris=(.10, .07, .045), brow_mat='hairDark', brow_tone=1.4, brow_w=1.1, brow_arch=.7, brow_y=-.001, nose_l=.002, bridge=.001, flush=.8),
        5, front=front, neck=(0, 1.08, -.022), skirt=dict(hem=.05))
    P, N = p_collar_band(m, [(k, fr)], 1.094, .038, 'lace', ruff=.009, lift=.004)
    q = P_Frame(P[len(P) // 2] + (0, .010, .007)); m.prim('neck', lambda t: (t.ball('gold', .0095, 0, 0, 0, 1.25, 1, .4, 16, 8), t.ball('porcelain', .0062, 0, 0, .003, 1.25, 1, .4, 14, 8)), None, q)
    for s in (-1, 1):
        Y = np.linspace(.795, 1.062, 18); P, N = p_on(c, s * (.050 + .16 * (Y - .95)), Y); p_ribbon(m, 'm_torso', B, P + N * .001, N, .013, 'velvetBlack', th=.002, up=(s, 0, 0), n=1)
    P, N = p_on(c, np.linspace(-.026, .026, 9), .797); p_ribbon(m, 'm_torso', B, P + N * .001, N, -.013, 'velvetBlack', th=.002, up=(0, 1, 0), n=1)
    p_buttons(m, c, B, 'chest', 'porcelain', [(0, y) for y in (.99, .95, .91, .87, .83)], .005)
    def ex(c):
        for s in (-1, 1): c.chain([(s * .067, .008, .037), (s * .072, -.014, .032), (s * .069, -.030, .034)], [.0036, .0030, .0010], .001, 4)
    p_hair_up(m, fr, 'hairDark', knot=(0, .052, -.098), puff=.015, front=.9, n=22, r=.0125, part=0, knotr=.031, tris=8000, seed=8, bun=.030, locks=30, lr=.0066, tone=(.75, 1.95), extra=ex, wave=.004, h=.0019, soft=1)
    m.prim('head', lambda t: [t.ball('gold', .0042, s * .0800, -.0425, -.0015, seg=10, n=6) for s in (-1, 1)], None, fr)
    m.finish()

@p_person('perrin')
def perrin(p):
    """Мадам Перрен: вдова, чёрное платье, седой пучок, фартук, очки на носу. Сидит за ретушёрным столиком, кисть в правой руке."""
    m = P_Man(p, 'perrin', 1.22)
    B = P_Frame(rx=0); fr = P_Frame((0, 1.215, .052), rx=17, ry=0)
    A = (.150, .985, .0); E = dict(L=(.232, .775, .10), R=(.235, .785, .10)); H = dict(L=(.105, .845, .315), R=(.085, .875, .300))
    hands = dict(L=dict(d=(-.45, -.18, .72), n=(-.1, .95, .25), curl=.24), R=dict(d=(.42, -.30, .70), n=(-.45, .82, .30), curl=.62))
    c, g, k = p_lady(m, B, fr, A, E, H, hands, 'woolBlack', 'woolBlack', dict(tris=12600, wide=1.0, jaw=1.03, age=1.0, brow_n=44, nose_w=1.02, hump=.0016, pale=(1.30, 1.56, 1.72), lip_col=(.74, .45, .43), full=.35, lip=.5, mouth_w=.94, corner=-.0008, iris=(.16, .20, .24), brow_mat='hairGrey', brow_tone=.9, brow_w=1.15, brow_arch=.6, nose_l=.004, nose_z=.003, bridge=.002, flush=.7, lid=17, crease=.92, lash=.4),
        9, puff=(.078, .088, .080), torso=dict(ysh=1.02, waist=.125, chest=.145, hip=.16), neck=(0, 1.055, .0), skin='skinOld', stout=1.05, tone=1.1, belt='woolBlack', skirt=dict(knee=.36, foot=.40))
    P, N = p_collar_band(m, [(k, fr)], 1.064, .034, 'woolBlack', o=(0, .005), ruff=.007)
    q = P_Frame(P[len(P) // 2] + (0, .008, .006)); m.prim('neck', lambda t: (t.ball('brass', .009, 0, 0, 0, 1, 1.2, .4, 14, 8), t.ball('eyeDark', .0066, 0, 0, .0026, 1, 1.2, .4, 12, 8)), None, q)
    # фартук: полотно поверх юбки и лифа
    a = m.clay((-.24, .28, -.05), (.24, 1.0, .50), .0052, B)
    sk = next(q for q, f in m.clays if q.h == .0062)
    a.d = c_union(a, [(c, .007), (sk, .008)], lambda X, Y, Z: np.maximum.reduce([np.abs(X) - np.where(Y > .70, .085 + .05 * np.clip((.9 - Y) / .2, 0, 1), .165 + .02 * np.sin(Z * 30)), Y - .915, .02 - Z, .34 - Y + 0 * X]))
    m.mesh('m_torso', a, 'linen', 1800, [], {'linen': lambda V: .92 - .10 * p_sm(.55, .75, V[:, 2] * 1.5)}, B)
    def ex(c):
        for s in (-1, 1): c.chain([(s * .066, .010, .037), (s * .0715, -.012, .031), (s * .0705, -.026, .026)], [.0034, .0028, .0010], .001, 4)
    p_hair_up(m, fr, 'hairGrey', bun=.030, skin=False, edge=0, locks=0, knot=(0, .108, -.060), puff=.010, front=.9, n=22, r=.0115, part=0, knotr=.030, tris=8600, seed=12, tone=(.55, 1.25), extra=ex, h=.0019)
    def specs(t):
        for s in (-1, 1):
            with t.at(s * .0305, -.0135, .1015, ry=s * 7, rx=-6): t.tube('steel', [(.0175 * math.cos(q), .0128 * math.sin(q), 0) for q in np.arange(26) * 2 * PI / 26], .0010, 5, wrap=True)
            t.tube('steel', [(s * .048, -.0125, .099), (s * .0720, -.006, .064), (s * .0800, .0, .0)], .0010, 5)
        t.tube('steel', spline([(.0135, -.012, .1035), (0, -.0075, .1075), (-.0135, -.012, .1035)], 5), .0011, 5)
    m.prim('head', specs, {'steel': lambda V: np.full(len(V), .8)}, fr)
    h = np.array(H['R']) * (-1, 1, 1); d = unit(np.array((.42, -.30, .70)))
    m.prim('handR', lambda t: (t.rod('mahogany', h + d * .06 + (0, .10, -.045), h + d * .125 + (0, -.035, .022), .0032, .0026, 7), t.rod('hairDark', h + d * .125 + (0, -.035, .022), h + d * .125 + (0, -.052, .031), .0027, .0004, 7)), None, B)
    m.finish()

def c_union(a, parts, cut):
    """Поле «оболочка»: раздутые лепки в той же рамке, обрезанные cut."""
    G = np.stack(np.meshgrid(*[a.ax[i] for i in range(3)], indexing='ij'), -1).reshape(-1, 3).astype(float)
    d = np.full(len(G), .5)
    for c, off in parts:
        hi = c.lo + (c.n - 1) * c.h; Q = np.clip(G, c.lo, hi); d = p_smin(d, c.at(Q) + np.linalg.norm(G - Q, axis=1) - off, .02)
    if cut: d = np.maximum(d, cut(G[:, 0], G[:, 1], G[:, 2]))
    return d.reshape(a.d.shape).astype(np.float32)
