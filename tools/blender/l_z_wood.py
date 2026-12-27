# l_z_wood.py — волокно дерева вдоль детали. Текстура дерева идёт полосами вдоль u, поэтому у каждого деревянного тела набора lab
# u кладём вдоль самой длинной стороны, v — поперёк без швов (сумма двух других координат). Файл исполняется последним.
L_WOOD = ('walnut', 'walnutDark', 'oak', 'mahogany')

def l_wood(p):
    for q in walk(p):
        base, k = 0, 0
        for V in q.v:
            n = len(V)
            ids = []
            while k < len(q.f) and q.f[k][0] < base + n: ids.append(k); k += 1
            if ids and q.m[ids[0]] in L_WOOD and n > 4:
                e = np.ptp(V, axis=0)
                a = int(e.argmax())
                b, c = [i for i in range(3) if i != a]
                if len(ids) <= 34:
                    s = (base * .0137) % 1.0  # соседние доски берут разные места текстуры
                    for i in ids: q.uv[i] = [(V[j - base][a] + s, V[j - base][b] + V[j - base][c] + s * .7) for j in q.f[i]]
                else:  # точёное и гнутое: менять местами u и v, только если вдоль детали сейчас идёт v
                    X = np.array([V[j - base][a] for i in ids for j in q.f[i]])
                    U = np.array([t for i in ids for t in q.uv[i]], float)
                    r = [abs(np.corrcoef(X, U[:, h])[0, 1]) if np.ptp(U[:, h]) > 1e-6 else 0 for h in (0, 1)]
                    if r[1] > .8 and r[1] > r[0]:
                        for i in ids: q.uv[i] = [(v, u) for u, v in q.uv[i]]
            base += n

def l_wrap(f):
    def g(p): f(p); l_wood(p)
    g.__name__ = f.__name__
    return g

for _n in PACK.get('lab', []): REG[_n] = (l_wrap(REG[_n][0]), REG[_n][1])
