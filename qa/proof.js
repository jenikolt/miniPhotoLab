// Контрольный лист: один и тот же портрет с разными решениями. node tools/shot.mjs --name=proof --jsf=qa/proof.js --size=1500x1150 --t=0.1
const ph = P.photo;
c.entities.people.cast(['clemence']);
c.rig.place('light');
ph.lens('portrait');
ph.face(0.5, 0.3, 0.1, 0.09);
const box = document.createElement('div');
box.style.cssText = 'position:fixed;inset:0;z-index:99;background:#ddd;display:grid;grid-template-columns:repeat(8,1fr);gap:8px;padding:8px;font:14px sans-serif';
document.body.append(box);
const put = (k, t) => {
  const f = document.createElement('div'),
    cv = ph.thumb(k, 260);
  cv.style.width = '100%';
  f.append(cv, t);
  box.append(f);
};
const light = (roof, side) => {
  P.set({ roof, side });
  for (let i = 0; i < 4; i++) P.tick(1 / 30);
  c.scene.updateMatrixWorld();
};
const full = { dev: 1, uneven: 0, fix: 1, sun: 1, hard: 1, tone: 0.8, pfix: 1 };
const go = (n, sec, o = {}, def = 0) => {
  ph.open(def);
  for (let t = 0; t < sec; t += 0.12) {
    P.tick(0.03);
    c.scene.updateMatrixWorld();
    ph.frame(0.12);
  }
  ph.close();
  ph.set({ ...full, ...o });
  const s = ph.stats();
  put('negative', n + ' (негатив)');
  put('print', `${n}: лицо ${s.pFace.toFixed(2)}, размах ${s.range.toFixed(2)}`);
};
light(0.4, 0.9);
ph.calibrate(4);
go('норма', 4);
go('мало света', 1);
go('мало, проявлять дольше', 1, { dev: 1.8 });
go('резкость', 4, {}, 0.6);
light(0, 1);
go('только бок', 4 / Math.max(0.05, ph.meter() * 4));
light(1, 0);
go('только верх', 4 / Math.max(0.05, ph.meter() * 4));
light(1, 1);
go('всё открыто', 4 / Math.max(0.05, ph.meter() * 4));
light(0.4, 0.9);
go('не качали', 4, { uneven: 1, tone: 0.2 });
