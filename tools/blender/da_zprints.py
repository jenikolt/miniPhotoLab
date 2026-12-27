# da_zprints.py — съёмка настенных портретов (Cycles, серые PNG в qa/tmp/prints). В обычной сборке набора ничего не делает.
#   sh tools/blender/run.sh decora --only=- --prints=all        или --prints=soldat,twins --pw=200 --ps=24
# Лист для игры собирает tools/textures/studio_prints.py.
def da_person(head=None, hair=None, wear=None, tie=None, hat=None, whisker=None, specs=None, at=(0, 0, 0), ry=0, nod=0, tilt=0, k=1.0, turn=0):
    """Один человек: turn — поворот корпуса отдельно от головы, nod и tilt — наклон головы."""
    out = []
    global DA_OBJ
    head = dict(head or {})
    ch = head.get('child', 0)
    DA_OBJ = []
    da_head(**head)
    if hair: da_hair(**hair)
    for w in ([whisker] if isinstance(whisker, dict) else whisker or []): da_whisker(**w)
    if specs is not None: da_specs(**specs)
    if hat: da_hat(**hat)
    H = move(0, -.12, -.03) @ rot(rx=nod, ry=ry - turn, rz=tilt) @ move(0, .12, .03)
    A = [(o, H) for o in DA_OBJ]
    DA_OBJ = []
    if wear: da_wear(**{'child': ch, **wear})
    for t in ([tie] if isinstance(tie, dict) else tie or []): da_tie(**t)
    A += [(o, Matrix()) for o in DA_OBJ]
    G = move(*at) @ rot(ry=turn) @ Matrix.Scale(k * (1 - .1 * ch), 4)
    for (V, F, N, a, r), M in A:
        M = G @ M
        R = np.array(M.to_3x3())
        out.append((V @ R.T + np.array(M.translation), F, None if N is None else unit(N @ np.linalg.inv(R)), a, r))
    return out

da_m = lambda kind, tone=.05, **k: dict(kind=kind, tone=tone, **k)
da_s = lambda style, tone=.08, **k: dict(style=style, tone=tone, **k)
# имя → люди в кадре и камера: cy — высота взгляда, d — расстояние, bg — фон, key — сила бокового света, side — с какой стороны
DA_CAST = {
    'perrin': dict(who=[dict(head=dict(jaw=1.05, long=.004, nose=1.1, age=.4, brow=1.2, smile=.5), hair=da_s('side', .1), whisker=da_m('handle', .07), wear=da_m('man', .035), tie=da_m('lavaliere', .03), ry=-16, turn=-24)], bg=.2),
    'soldat': dict(who=[dict(head=dict(jaw=1.1, nose=.95, brow=.9), hair=da_s('short', .05, hat=.07), hat=da_m('kepi', .07), whisker=da_m('thin', .06), wear=da_m('uniform', .08), ry=12, turn=20)], bg=.3),
    'grandmere': dict(who=[dict(head=dict(jaw=.95, age=1, nose=1.12, lips=.55, eye=.25, skin=.5, brows=.3, brow=.7), hair=da_s('old', .55, hat=.1), hat=da_m('cap'), wear=da_m('shawl', .06), tie=da_m('brooch'), ry=-8, nod=4)], bg=.12),
    'mariee': dict(who=[dict(head=dict(jaw=.86, nose=.85, lips=1.1, skin=.52, smile=.3, cheek=1.1), hair=da_s('updo', .09), hat=da_m('veil'), wear=da_m('bride', .75), ry=20, turn=26, nod=5)], bg=.3),
    'baryton': dict(who=[dict(head=dict(jaw=1.25, wide=1.1, nose=1.2, brow=1.5, smile=.3), hair=da_s('slick', .05, w=1.1), whisker=[da_m('van', .05)], wear=da_m('fur', .045, build=1.18), ry=26, turn=34, nod=-7)], bg=.1),
    'marin': dict(who=[dict(head=dict(child=1, nose=.8, cheek=1.2, skin=.52, smile=.2, brows=.2), hair=da_s('short', .2, hat=.07), hat=da_m('sailor', y=.082, tilt=-14), wear=da_m('sailor'), tie=da_m('bow', y=-.2, tone=.08), ry=-6)], bg=.4),
    'cuisinier': dict(who=[dict(head=dict(jaw=1.3, wide=1.12, nose=1.25, cheek=1.35, smile=1.1, skin=.44), hair=da_s('short', .1, w=1.1, hat=.07), hat=da_m('toque', y=.07), whisker=da_m('walrus', .12), wear=da_m('apron', build=1.2), tie=da_m('bow', tone=.7), ry=6)], bg=.18),
    'lutteur': dict(who=[dict(head=dict(jaw=1.35, wide=1.06, nose=1.15, brow=1.5, bow=.002), hair=da_s('slick', .05), whisker=da_m('handle', .04), wear=da_m('bare', build=1.22), ry=-22, turn=-30, nod=-4)], bg=.26, cy=-.1, d=1.4),
    'cycliste': dict(who=[dict(head=dict(jaw=.92, nose=.9, smile=.8, skin=.48), hair=da_s('bun', .16, hat=.075), hat=da_m('boater', y=.078, tilt=-10, rz=-7), wear=da_m('stripe', build=.92), tie=da_m('bow', tone=.05), ry=18, turn=10)], bg=.42),
    'soeur': dict(who=[dict(head=dict(jaw=.92, nose=1.0, lips=.75, skin=.5, eye=.1, age=.35), hat=da_m('nun'), wear=da_m('nun', .03), ry=-10, nod=3)], bg=.22),
    'capitaine': dict(who=[dict(head=dict(jaw=1.1, nose=1.2, age=.9, eye=.2, skin=.36, brows=.35, brow=1.4), hair=da_s('grey', .4, hat=.07), hat=da_m('captain', y=.075), whisker=da_m('full', .5), wear=da_m('uniform', .045), ry=22, turn=28)], bg=.3),
    'professeur': dict(who=[dict(head=dict(jaw=.9, long=.008, nose=1.15, age=.6, wide=.96), hair=da_s('bald', .3), whisker=da_m('goatee', .3), specs=dict(), wear=da_m('man', .06, build=.92), tie=da_m('long', tone=.03), ry=-14, turn=-22)], bg=.2),
    'dame': dict(who=[dict(head=dict(jaw=.88, nose=.92, lips=1.1, eye=-.08, skin=.52), hair=da_s('pomp', .06, hat=.09), hat=da_m('big', .05, y=.095, tilt=-10, rz=8), wear=da_m('puff', .08), tie=da_m('brooch'), ry=26, turn=34, nod=-3)], bg=.35, cy=-.02, d=1.36),
    'jumelles': dict(who=[dict(head=dict(child=.9, nose=.8, cheek=1.2, skin=.52, brows=.18), hair=da_s('braids', .12), wear=da_m('dots', .14), at=(-.115, 0, 0), ry=5, tilt=-5), dict(head=dict(child=.9, nose=.8, cheek=1.2, skin=.52, brows=.18, gaze=.35, smile=1), hair=da_s('braids', .12), wear=da_m('dots', .14), at=(.12, .004, -.01), ry=-8, tilt=6)], bg=.3, d=1.42, cy=-.08),
    'noces': dict(who=[dict(head=dict(jaw=1.05, age=.9, nose=1.15), hair=da_s('bald', .45), whisker=da_m('walrus', .4), wear=da_m('tails', .03), tie=da_m('bow', tone=.8), at=(-.13, .05, -.05), ry=10, turn=14), dict(head=dict(jaw=.98, age=.9, lips=.6, skin=.5, brows=.3), hair=da_s('old', .5), wear=da_m('lady', .05), tie=da_m('brooch'), at=(.13, -.05, .03), ry=-9, turn=-14)], bg=.16, d=1.62, cy=-.09),
    'poete': dict(who=[dict(head=dict(jaw=.85, long=.004, nose=1.05, eye=.2, skin=.5, gaze=-.5), hair=da_s('loose', .06), whisker=da_m('thin', .07), wear=da_m('man', .04, build=.86), tie=da_m('lavaliere', tone=.02), ry=-32, turn=-20, tilt=7)], bg=.1, key=1.35, fill=.4),
    'fillette': dict(who=[dict(head=dict(child=1, nose=.78, cheek=1.25, skin=.53, brows=.22, smile=-.5), hair=da_s('girl', .3), wear=da_m('puff', .7, build=.95), ry=10, nod=4)], bg=.45),
    'colonel': dict(who=[dict(head=dict(jaw=1.15, age=1, nose=1.2, brow=1.6, brows=.4), hair=da_s('grey', .5), whisker=[da_m('walrus', .5), da_m('chops', .5)], specs=dict(monocle=True), wear=da_m('uniform', .06, build=1.1), ry=-20, turn=-28, nod=-5)], bg=.24),
    'modiste': dict(who=[dict(head=dict(jaw=.95, nose=.95, smile=.6, age=.2, skin=.47), hair=da_s('updo', .1, hat=.09), hat=da_m('flowers', .5, y=.088, tilt=12, rz=-12), wear=da_m('lady', .16), tie=da_m('brooch'), ry=-18, turn=-8)], bg=.3, d=1.3, cy=-.05),
    'etudiant': dict(who=[dict(head=dict(jaw=1.0, wide=.98, nose=1.05, skin=.3, lips=1.25, brows=.05), hair=da_s('curly', .03), whisker=da_m('thin', .04), wear=da_m('man', .05), tie=da_m('bow', tone=.03), ry=16, turn=24)], bg=.38),
    'commis': dict(who=[dict(head=dict(jaw=.95, nose=1.25, open=1.35, brow=.8), hair=da_s('slick', .07, hat=.07), hat=da_m('bowler', .05, y=.082), wear=da_m('waist', .1, build=.9), tie=da_m('long', tone=.4), ry=3)], bg=.33),
    'veuve': dict(who=[dict(head=dict(jaw=.94, nose=1.05, age=.35, lips=.8, skin=.5), hair=da_s('bun', .1), wear=da_m('lady', .025), tie=da_m('brooch'), ry=14, turn=20)], bg=.2),
    'famille': dict(who=[dict(head=dict(jaw=1.1, nose=1.1), hair=da_s('side', .07), whisker=da_m('full', .08), wear=da_m('man', .04), tie=da_m('bow', tone=.03), at=(-.17, .13, -.12), ry=6, turn=10), dict(head=dict(jaw=.9, skin=.51), hair=da_s('updo', .12), wear=da_m('puff', .2), tie=da_m('brooch'), at=(.17, .0, -.02), ry=-6, turn=-8), dict(head=dict(child=1, skin=.53, nose=.8, brows=.2), hair=da_s('bob', .22), wear=da_m('puff', .7, build=.9), at=(-.02, -.2, .14), ry=4), dict(head=dict(child=1, skin=.52, nose=.8, open=1.3), hair=da_s('short', .15), wear=da_m('sailor'), at=(-.3, -.22, .1), ry=9)], bg=.25, d=2.15, cy=-.1),
}
DA_CAST['bouge'] = dict(who=[dict(head=dict(jaw=1.0, nose=1.0), hair=da_s('side', .06), whisker=da_m('walrus', .06), wear=da_m('man', .045), tie=da_m('bow', tone=.03), ry=a, tilt=a * .25) for a in (-26, -14, -4, 5, 17)], bg=.3, blur=True)

# вещи и звери: (модель, x, y, z, поворот)
DA_CAST['cheval'] = dict(props=[('da_horse', .02, -.44, 0, 24)], bg=.3, d=3.3, cy=-.03)
DA_CAST['pigeon'] = dict(props=[('da_pigeon', 0, -.13, 0, 38)], bg=.36, d=.66, cy=-.03)
DA_CAST['chapeau'] = dict(props=[('da_ladyhat', .0, .075, -.03, 20), ('da_bust', 0, -.33, 0, -30)], bg=.2, d=1.5, cy=-.02)

def da_things(props):
    """Готовые модели набора: цвет палитры → серое, как его видит пластина (красное темнее, синее светлее)."""
    out = []
    for n, x, y, z, ry in props:
        q = Part(n)
        REG[n][0](q)
        M = move(x, y, z) @ rot(ry=ry)
        R = np.array(M.to_3x3())
        for p in walk(q):
            if not bake_part(p): continue
            P, N, _, m = p.tri
            V = P @ R.T + np.array(M.translation)
            for k in dict.fromkeys(m):
                r, g, b = COL[k]
                W = V[np.repeat(m == k, 3)]
                out.append((W, np.arange(len(W)).reshape(-1, 3), (N @ np.linalg.inv(R))[np.repeat(m == k, 3)], np.full(len(W), .12 * r + .35 * g + .5 * b + .01), .5))
    return out

def da_shoot(name, w=208, samples=40):
    """Снять один портрет: бок в окне слева, слабый верх, расплывчатый фон."""
    q = DA_CAST[name]
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for d in (bpy.data.meshes, bpy.data.lights, bpy.data.cameras): [d.remove(x) for x in list(d)]
    sc = scene()
    B = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    def mat(rough):
        n = f'da_ph{rough:.2f}'
        M = bpy.data.materials.get(n)
        if not M:
            M = bpy.data.materials.new(n); M.use_nodes = True
            t = M.node_tree
            p = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED')
            a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'g'
            t.links.new(a.outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough
            p.inputs['Specular IOR Level'].default_value = .35
        return M
    frames = [[p] for p in q['who']] if q.get('blur') else [q.get('who', [])]
    pics = []
    def put(V, F, N, a, r, own=False):
        me = bpy.data.meshes.new('da_ph'); me.from_pydata(B(V).tolist(), [], [list(map(int, f)) for f in F])
        g = me.color_attributes.new('g', 'FLOAT_COLOR', 'POINT')
        a = np.clip(a, .004, .9); g.data.foreach_set('color', np.stack([a, a, a, np.ones(len(a))], 1).ravel())
        me.materials.append(mat(r)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
        if own: me.normals_split_custom_set(B(np.asarray(N)).tolist())
        o = bpy.data.objects.new('da_ph', me); sc.collection.objects.link(o); return o
    side = q.get('side', -1)
    for f, people in enumerate(frames):
        for o in list(sc.collection.objects): bpy.data.objects.remove(o)
        for p in people:
            for b in da_person(**p): put(*b)
        for b in da_things(q.get('props', [])): put(*b, own=True)
        # фон: холст с облаком света за плечом
        n = 40; X, Y = np.meshgrid(np.linspace(-2, 2, n), np.linspace(-2, 2, n)); V = np.stack([X.ravel(), Y.ravel(), np.full(n * n, -.75)], 1)
        g = q['bg'] * (.55 + .75 * np.exp(-((X - .25 * side * -1) ** 2 + (Y + .05) ** 2) / .22) + .18 * da_wave(V, 6, len(name)).reshape(n, n))
        put(V, [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(n - 1) for j in range(n - 1)], None, g.ravel(), .95)
        def lamp(size, power, at, to=(0, -.03, 0)):
            l = bpy.data.lights.new('da_ph', 'AREA'); l.energy = power; l.size = size; o = bpy.data.objects.new('da_ph', l); sc.collection.objects.link(o)
            a, b = (Vector(B(np.array([v], float))[0]) for v in (at, to)); o.location = a; o.rotation_euler = (b - a).to_track_quat('-Z', 'Y').to_euler()
        k = q.get('key', 1)
        lamp(1.0, 30 * k, (side * 1.15, .5, .85)); lamp(1.4, 3.6 * q.get('fill', 1), (side * -.9, .1, 1.5)); lamp(.8, 9, (side * -.3, 1.3, -.3))
        cd = bpy.data.cameras.new('da_ph'); cam = bpy.data.objects.new('da_ph', cd); sc.collection.objects.link(cam); sc.camera = cam
        d = q.get('d', 1.22); cy = q.get('cy', -.075); cam.location = B(np.array([[0, cy + .01, d]]))[0]; cam.rotation_euler = (PI / 2, 0, 0)
        cd.sensor_fit = 'VERTICAL'; cd.angle = 25 * D2R; cd.dof.use_dof = True; cd.dof.focus_distance = d - .07; cd.dof.aperture_fstop = .55
        W = sc.world or bpy.data.worlds.new('da_ph'); sc.world = W; W.use_nodes = True
        for x in W.node_tree.nodes:
            if x.type == 'BACKGROUND': x.inputs[0].default_value = (.05, .05, .05, 1)
        r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
        r.resolution_x, r.resolution_y, r.resolution_percentage = w, round(w * 18 / 13), 100
        r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'BW'; r.image_settings.color_depth = '8'; sc.view_settings.view_transform = 'Standard'
        os.makedirs(f'{ROOT}/qa/tmp/prints', exist_ok=True)
        r.filepath = f'{ROOT}/qa/tmp/prints/{name}' + (f'-{f}' if len(frames) > 1 else '') + '.png'
        bpy.ops.render.render(write_still=True, scene=sc.name)
    print('  снято', name)

_a = dict(a[2:].split('=', 1) for a in sys.argv if a.startswith('--') and '=' in a) if 'sys' in globals() else {}
if not _a:
    import sys, os
    _a = dict(a[2:].split('=', 1) for a in sys.argv if a.startswith('--') and '=' in a)
if 'prints' in _a:
    for _n in (DA_CAST if _a['prints'] == 'all' else _a['prints'].split(',')): da_shoot(_n, int(_a.get('pw', 208)), int(_a.get('ps', 40)))
    clean()
