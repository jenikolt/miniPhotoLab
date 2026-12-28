# nl_a_core.py — общее для набора ny-lab: лепка (P_Clay из p_a_clay.py), винты, рифлёные ручки, листовая жесть, шрифт шкал.
exec(compile(open(f'{HERE}/p_a_clay.py', encoding='utf-8').read(), 'p_a_clay.py', 'exec'), globals())

def nl_screw(p, mat, x, y, z, r=.003, rx=0, ry=0, rz=0, a=25, slot='steelDark'):
    """Винт с прорезью: головка по +Y местной системы."""
    with p.at(x, y, z, rx=rx, ry=ry, rz=rz):
        p.lathe(mat, [(r, 0), (r, r * .3), (r * .72, r * .52), (0, r * .58)], seg=8, cap=False)
        if slot:
            with p.at(ry=a): p.box(slot, r * 1.5, r * .12, r * .26, 0, r * .53, 0, r=0)

def nl_knob(p, mat, r, h, x, y, z, axis='x', s=1, n=14, cap=None):
    """Рифлёная ручка от точки вдоль оси (s = −1 — в обратную сторону); cap — материал вставки в торце."""
    q = dict(x=rot(rz=-90 * s), z=rot(rx=90 * s), y=rot(rx=0 if s > 0 else 180))[axis]
    with p.at(x, y, z):
        p.stack[-1] = p.stack[-1] @ q
        p.lathe(mat, [(r * .55, 0), (r * .55, h * .22), (r * .9, h * .22)], seg=10, cap=False)
        flutes(p, mat, [(r * .9, h * .22), (r, h * .3), (r, h * .82), (r * .9, h * .97)], n, .1)
        p.lathe(cap or mat, [(r * .66, h * .965), (r * .6, h * 1.03), (0, h * 1.05)], seg=10, cap=False)

def nl_mesh(p, c, mat, tris, smooth=1, keep=None, uv=1.0):
    """Лепка → часть модели, с нормалями поля."""
    if smooth: c.smooth(smooth)
    V, N, F = c.mesh(tris, keep)
    p.add(V, F.tolist(), mat, (p_grid_uv(V, F) * uv).tolist(), None, N)
    return V, N, F

def nl_wire(p, mat, pts, r, seg=6, rad=0, wrap=False):
    """Проволока с закруглёнными сгибами и круглыми нормалями."""
    P = bend(pts, rad, 4, wrap) if rad else np.array(pts, float)
    p.tube(mat, P, r, seg, cap=False, wrap=wrap)
    V = p.v[-1].reshape(-1, seg, 3)
    N = unit((V - V.mean(1, keepdims=True)).reshape(-1, 3))
    p.nr.update(zip(range(p.n - len(N), p.n), N))
    if not wrap:
        for e in (0, -1): p.ball(mat, r, *P[e], seg=6, n=3)

def nl_frame(p, mat, prof, M=None, seg=3):
    """Рамка-наличник лицом к +Z по сечению [(ш, в, r, z)…] снаружи внутрь."""
    return p.loft(mat, [[(a, b, z) for a, b in rrect(w, h, r, seg)] for w, h, r, z in prof], False, False, M=M)

def nl_grid(p, mat, f, nu, nv, c=(0, 0, 0), out=True):
    """Поверхность f(u, v) → точка, u, v 0..1, UV 0..1; лицом от точки c."""
    G = np.array([[f(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)], float)
    N = np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0)).reshape(-1, 3)
    V = G.reshape(-1, 3)
    flip = (np.einsum('ij,ij->i', N, V - np.array(c, float)).sum() < 0) == out
    F, UV = [], []
    for j in range(nv):
        for i in range(nu):
            q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
            if flip: q = q[::-1]
            F.append([a * (nu + 1) + b for a, b in q])
            UV.append([(b / nu, a / nv) for a, b in q])
    return p.add(V, F, mat, UV, None, unit(N) * (-1 if flip else 1))
