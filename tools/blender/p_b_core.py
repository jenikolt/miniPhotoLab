# p_b_core.py — сборка человека: рамки (голова повёрнута отдельно от тела), оттенок и запечённые тени в вершинах, кэш готовых моделей.
# UV набора people — не развёртка: u = r + 256·g + 65536·b (множитель цвета материала, 128 = 1), v = затенение общее + 256·боковое + 65536·верхнее.
# Распаковка: src/paris/entities/people-build.ts. Узлы «m_…» — лепка с мягкой привязкой, остальные — кости.
import os, pickle, time as _time
P_SEAT = dict(perrin=((.4, -1.72), 0), clemence=((-3.15, -.3), 76), mother=((-3.15, -.12), 84), father=((-3.5, -.5), 92), emile=((-2.95, -.62), 96), cat=((-3.15, -.3), 90), cat_nap=((-3.15, -.3), 90))

class P_Frame:
    """Местные оси: точка o, поворот (градусы) и масштаб k в системе модели."""
    def __init__(s, o=(0, 0, 0), rx=0, ry=0, rz=0, k=1.0):
        s.k, s.o, s.R = k, np.array(o, float), np.array(rot(rx, ry, rz).to_3x3())
    def P(s, v): return np.asarray(v, float) @ s.R.T * s.k + s.o
    def D(s, v): return np.asarray(v, float) @ s.R.T
    def I(s, v): return (np.asarray(v, float) - s.o) @ s.R / s.k
P_ID = P_Frame()
_PAL = {}
def P_LIN(name):
    """Цвет палитры художника в линейных долях."""
    if not _PAL:
        import json; _PAL.update(json.load(open(f'{ROOT}/src/art/palette.json', encoding='utf-8')))
    h = _PAL[name].lstrip('#'); return [((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 3294 for v in (int(h[i:i + 2], 16) for i in (0, 2, 4))]

# доля треугольников от записанного в модели: крупно снимают только Клеманс
LEAN = dict(clemence=.63, cat=.76, cat_nap=1.0)
class P_Man:
    def __init__(s, p, seat, eye=1.3):
        s.p, s.items, s.clays, s.nodes = p, [], [], {}
        (x, z), ry = P_SEAT[seat]
        a = ry * D2R
        def model(d): return unit(np.array((d[0] * math.cos(a) - d[2] * math.sin(a), d[1], d[0] * math.sin(a) + d[2] * math.cos(a))))
        s.lean = LEAN.get(seat, .43)
        # к середине бокового остекления и ската крыши от лица (как в src/art/shade.ts)
        s.side = model((.45, 1.7 - eye, -2.2 - z)); s.roof = model((.3, 2.8 - eye, -1.45 - z))
    def node(s, name, at, frame=P_ID, up=None):
        """Кость с осью в точке at рамки; оси — по рамке."""
        q = (s.nodes[up] if up else s.p).node(name, *frame.P(at))
        q.R = frame.R.copy()
        s.nodes[name] = q
        return q
    def clay(s, lo, hi, h, frame=P_ID, occ=True):
        c = P_Clay(lo, hi, h)
        if occ: s.clays.append((c, frame))
        return c
    def mesh(s, name, c, mat, tris, paint=(), tone=None, frame=P_ID, smooth=1, keep=None, fine=0, at=(0, 0, 0)):
        """Лепка → узел. paint — [(функция(V) или их список, материал)]; tone — {материал: f(V) → множитель (n,) или (n,3)}."""
        if smooth: c.smooth(smooth)
        tris = int(tris * (s.lean if name != 'm_head' else 1))
        V, N, F = c.mesh(tris, keep)
        tag = np.zeros(len(F), int)
        for i, (f, _) in enumerate(paint, 1):
            hit = np.ones(len(F), bool)
            for q in f if isinstance(f, (list, tuple)) else [f]:
                if fine and not isinstance(f, (list, tuple)):
                    V, F, src = p_refine(V, F, q, c.snap, fine)
                    N, tag, hit = c.normals(V), tag[src], hit[src]
                V, N, F, side, src = p_cut_mesh(V, N, F, np.asarray(q(V), float))
                tag, hit = tag[src], hit[src] & (side > 0)
            tag[hit] = i
        names = [mat, *[m for _, m in paint]]
        s.raw(name, V, N, F, [names[i] for i in tag], tone, frame, at)
        return V, N, F
    def raw(s, name, V, N, F, mats, tone=None, frame=P_ID, at=(0, 0, 0), lit=None):
        if name not in s.nodes: s.node(name, at)
        s.items.append((s.nodes[name], np.asarray(V, float), np.asarray(N, float), np.asarray(F, int), np.array(mats), tone or {}, frame, lit))
    def prim(s, name, f, tone=None, frame=P_ID, at=(0, 0, 0), lit=None):
        """Обычные тела common.py (трубы, шары, лофты): f(часть) строит их в рамке."""
        t = Part('t')
        f(t)
        bake_part(t)
        P, N, _, M = t.tri
        q, i, j = np.unique(np.round(np.c_[P * 1e5, N * 100]), axis=0, return_index=True, return_inverse=True)     # общие вершины: сглаживание теней и вес файла
        s.raw(name, P[i], N[i], j.reshape(-1, 3), M, tone, frame, at, lit)
    def dist(s, P):
        d = np.full(len(P), 9.0)
        for c, fr in s.clays:
            L = fr.I(P); hi = c.lo + (c.n - 1) * c.h
            Q = np.clip(L, c.lo, hi); out = np.linalg.norm(L - Q, axis=1)
            near = out < .3
            if near.any(): d[near] = np.minimum(d[near], (c.at(Q[near]) + out[near]) * fr.k)
        return d
    def shade(s, P, N):
        """Общее затенение щелей и мягкие тени к боковому окну и к крыше."""
        o = np.zeros(len(P)); w = 0
        for i, h in enumerate((.004, .009, .02, .04, .075, .13)):
            k = .82 ** i; w += k
            o += k * np.clip((h - s.dist(P + N * h)) / h, 0, 1.3)
        ao = np.clip(1.04 - 1.25 * o / w, .12, 1)
        def vis(D, soft):
            r = np.ones(len(P)); t = .005
            Q = P + N * .0035
            while t < .42:
                r = np.minimum(r, .5 + .5 * soft * s.dist(Q + D * t) / t); t *= 1.24
            r = np.clip(r, 0, 1)
            return .07 + .93 * r * r * (3 - 2 * r)
        return np.stack([ao, vis(s.side, 3.0), vis(s.roof, 2.2)], 1)
    def finish(s):
        for part, V, N, F, M, tone, fr, lit in s.items:
            P, Q = fr.P(V), unit(fr.D(N))
            S = np.round(np.clip(s.shade(P, Q), 0, 1) * 255) if lit is None else np.full((len(V), 3), 255.0 * lit)
            if part.name.startswith('m_arm'): S = np.maximum(S, 120)   # руку поднимают: лежачая тень не должна ехать с ней
            if lit is None and len(V) > 60:     # запечённые тени без полос: сглаживание по рёбрам сетки
                e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); n_ = np.bincount(np.r_[e[:, 0], e[:, 1]], minlength=len(V)) + 1.0
                for _ in range(5): S = np.stack([(S[:, i] + np.bincount(e[:, 0], S[e[:, 1], i], len(V)) + np.bincount(e[:, 1], S[e[:, 0], i], len(V))) / n_ for i in range(3)], 1)
                S = np.round(S)
            v = S[:, 0] + 256 * S[:, 1] + 65536 * S[:, 2]
            U = np.zeros((len(F), 3, 2)); U[:, :, 1] = v[F]
            for m in np.unique(M):
                f = tone.get(m)
                T = np.ones((len(V), 3))
                if f is not None:
                    q = np.asarray(f(V), float)
                    T = np.broadcast_to(q[:, None] if q.ndim == 1 else q, T.shape)
                c = np.clip(np.round(T * 128), 0, 255)
                k = M == m
                if m.startswith(('hair', 'fur')):
                    # волосам хватает яркости; остальные 16 бит — место поперёк пряди, метры (0…1.2), шейдер рисует по нему волоски
                    q = np.asarray(tone['_s'](V), float) if '_s' in tone else V[:, 0] * .7 + V[:, 2] * .7
                    q = q[F[k]] + .5; per = tone.get('_p')
                    if per: q = np.where(q.max(1, keepdims=True) - q < per / 2, q, q + per)
                    U[k, :, 0] = c[:, 1][F[k]] + 256 * np.clip(np.round(q / 1.2 * 65535), 0, 65535)
                else: U[k, :, 0] = (c[:, 0] + 256 * c[:, 1] + 65536 * c[:, 2])[F[k]]
            part.add(P, F.tolist(), M.tolist(), U.tolist(), None, Q)

def p_pack(p): return dict(name=p.name, pivot=p.pivot, R=p.R, v=p.v, f=p.f, m=p.m, uv=p.uv, n=p.n, nr=p.nr, kids=[p_pack(k) for k in p.kids])
def p_unpack(p, d):
    for k, v in d.items():
        if k != 'kids': setattr(p, k, v)
    p.kids = [p_unpack(Part(k['name']), k) for k in d['kids']]
    return p
def p_person(name, w=None, h=None, d=None):
    """@model('people') с кэшем: P_ONLY=clemence sh run.sh people — остальные берутся из qa/tmp/people."""
    def deco(f):
        def g(p):
            only = os.environ.get('P_ONLY'); path = f'{ROOT}/qa/tmp/people/{name}.pkl'
            if only and name not in only.split(',') and os.path.exists(path): p_unpack(p, pickle.load(open(path, 'rb'))); return
            t = _time.time(); f(p); print(f'  {name}: {_time.time() - t:.0f} с')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            pickle.dump(p_pack(p), open(path, 'wb'))
        g.__name__ = name
        return model('people', w, h, d)(g)
    return deco
def p_sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def p_line(pts, n=8):
    """Кривая y(x) через точки (для губ, бровей, края волос)."""
    P = spline(pts, n); i = np.argsort(P[:, 0]); return lambda x: np.interp(x, P[i, 0], P[i, 1])
def p_near(pts, wid, n=6):
    """Полоса вдоль кривой в плоскости лица: > 0 внутри; wid — полуширина в опорных точках."""
    Q = spline(np.c_[np.array(pts, float), wid], n)
    def f(V):
        best = np.full(len(V), -9.0)
        for a, b in zip(Q[:-1], Q[1:]):
            w = b[:2] - a[:2]; t = np.clip(((V[:, :2] - a[:2]) @ w) / max(w @ w, 1e-12), 0, 1)
            best = np.maximum(best, a[2] + (b[2] - a[2]) * t - np.linalg.norm(V[:, :2] - a[:2] - t[:, None] * w, axis=1))
        return best
    return f
def p_on(c, x, y, sgn=1, far=.3):
    """Точки поверхности лепки на лучах вдоль z (sgn=1 — спереди)."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    s = x.shape; x, y = x.ravel(), y.ravel()
    T = np.linspace(far, -far * .5, 200) * sgn
    D = np.stack([c.at(np.stack([x, y, np.full(len(x), t)], 1)) for t in T], 1)
    i = np.maximum((D < 0).argmax(1), 1); r = np.arange(len(x)); a, b = D[r, i - 1], D[r, i]
    z = T[i - 1] + (T[i] - T[i - 1]) * np.clip(a / np.maximum(a - b, 1e-6), 0, 1)
    P = np.stack([x, y, z], 1)
    return P.reshape(*s, 3), (c.normals(P) if hasattr(c, 'G') else P * 0).reshape(*s, 3)
