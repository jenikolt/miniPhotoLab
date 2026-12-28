// Готовый отпечаток: в проявителе, на доске, на стене; пробная полоска на закрепителе; контактный лист на столе.
const L = c.photo, D = c.entities.dev, img = new Image(), name = await (await fetch('ny-frame')).text();
img.src = 'photos/ny/' + name + '.webp';
await img.decode();
L.load(img, 0.1);
L.fresh();
const spot = { x: 0.5, y: 0.45, rx: 0.12, ry: 0.15 }, need = L.need(spot, 0.32, 5);
L.expose(need);
L.set({ dev: 1, filter: 5 });
P.set({ beam: 0 });
L.test({ spot, steps: [0.48, 0.69, 1, 1.45, 2.1].map(k => k * need), dev: 1, filters: [5, 5, 5, 5, 5] });
D.slot('fix').add(L.strip); L.strip.visible = true;
L.sheet.visible = true;
window.__put = id => { D.slot(id).add(L.sheet); L.sheet.position.set(0, 0, 0); L.sheet.rotation.set(0, 0, 0); };
const go = c.rig.go.bind(c.rig);
c.rig.go = async (p, o) => {
  const s = { dev: 'dev', board: 'board', wall: 'wall2', print: 'wall2', easel: 'easel' }[p];
  if (s) window.__put(s);
  if (p === 'board' || p === 'print') P.set({ white: p === 'board' ? 1 : 0, amber: p === 'board' ? 0 : 1, eye: 0 });
  return go(p, o);
};
console.warn('нужная выдержка', need.toFixed(2), JSON.stringify(L.stats({ main: spot, dodge: [], burn: [] })));
