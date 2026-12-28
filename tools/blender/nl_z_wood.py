# nl_z_wood.py — волокно дерева вдоль детали (как l_z_wood.py в парижском наборе). Исполняется последним.
import os
NL_WOOD = ('walnut', 'walnutDark', 'oak', 'mahogany', 'maple', 'plywood')

def nl_wood(p):
    for q in walk(p):
        base, k = 0, 0
        for V in q.v:
            n = len(V)
            ids = []
            while k < len(q.f) and q.f[k][0] < base + n: ids.append(k); k += 1
            if ids and q.m[ids[0]] in NL_WOOD and n > 4:
                e = np.ptp(V, axis=0)
                a = int(e.argmax())
                b, c = [i for i in range(3) if i != a]
                s = (base * .0137) % 1.0
                for i in ids: q.uv[i] = [(V[j - base][a] + s, V[j - base][b] + V[j - base][c] + s * .7) for j in q.f[i]]
            base += n

def nl_wrap(f):
    def g(p): f(p); nl_wood(p)
    g.__name__ = f.__name__
    return g

for _n in PACK.get('ny-lab', []): REG[_n] = (nl_wrap(REG[_n][0]), REG[_n][1])

# Осмотр: NL_POSE='{"lamp":{"rx":-60},"carrier":{"x":0.12}}' — сдвинуть и повернуть узлы на листе; NL_CROP=x,y,z,r — крупный план (cols=1).
if os.environ.get('NL_POSE') or os.environ.get('NL_CROP'):
    _build = build
    def build(name):
        o = _build(name)
        for k, q in json.loads(os.environ.get('NL_POSE') or '{}').items():
            for c in o.children_recursive:
                if c.name.split('.')[-1] != k: continue
                M = move(*(q.get(a, 0) for a in 'xyz')) @ rot(*(q.get('r' + a, 0) for a in 'xyz')) @ Matrix.Diagonal((*(q.get('s' + a, 1) for a in 'xyz'), 1))
                S = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
                L = Matrix.Translation(c.location)
                c.matrix_basis = L @ S @ M @ S.inverted()
        if os.environ.get('NL_CROP'):
            x, y, z, r = map(float, os.environ['NL_CROP'].split(','))
            t = Part('crop')
            t.tri = (np.array([(x + a * r, y + b * r, z + c * r) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]), None, None, None)
            BUILT[name] = t
        return o
