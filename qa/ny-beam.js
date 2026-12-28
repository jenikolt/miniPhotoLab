// Лист под лучом, рука с кружком: node tools/shot.mjs --jsf=qa/ny-beam.js --pose="enlarger;easel"
// Кадр: --js не нужен, берётся первый из frames.json или парижский вид.
const L = c.photo, D = c.entities.dev, img = new Image();
img.src = 'photos/ny/' + (window.__frame ?? (await (await fetch('ny-frame')).text())) + '.webp';
await img.decode();
L.load(img, 0.1);
L.frame({ zoom: 1.1 });
D.slot('easel').add(L.sheet);
L.sheet.position.set(0, 0, 0); L.sheet.rotation.set(0, 0, 0); L.sheet.visible = true;
P.set({ beam: 1, amber: 1, white: 0, height: 0.4 });
D.enlarger.height(0.4);
L.glow(1, 0xffe9c4);
L.hold({ kind: 'wand', u: 0.45, v: 0.4, size: 0.12 });
D.tool('wand', 0.45, 0.4, 0.12);
