// Работа без сети. Оболочка кладётся в кэш сразу, мастерская — когда её открыли (страница присылает { keep: город }).
// Ключ в кэше — путь с отпечатком содержимого: при обновлении скачивается только изменившееся.
const PACKS = {"core":{"app-FQ7XOBEM.js":"3e919424","js/chunk-2TW5F4OO.js":"74c246ec","js/chunk-3KEXIRJG.js":"fecce59d","fonts/old-standard-tt-cyrillic-400-normal.woff2":"2e8f8356","fonts/old-standard-tt-latin-400-normal.woff2":"97755edf","fonts/old-standard-tt-cyrillic-400-italic.woff2":"dd482fc6","fonts/old-standard-tt-latin-400-italic.woff2":"d3c56299","fonts/old-standard-tt-cyrillic-700-normal.woff2":"49aa76b1","fonts/old-standard-tt-latin-700-normal.woff2":"4aaf25c6","fonts/marck-script-cyrillic-400-normal.woff2":"28a4e0e7","fonts/marck-script-latin-400-normal.woff2":"6e2c7d44","fonts/alegreya-sans-cyrillic-400-normal.woff2":"54709203","fonts/alegreya-sans-latin-400-normal.woff2":"123cd4a1","fonts/alegreya-sans-cyrillic-500-normal.woff2":"9a5709aa","fonts/alegreya-sans-latin-500-normal.woff2":"005c64e2","fonts/alegreya-sans-cyrillic-700-normal.woff2":"e4babb0d","fonts/alegreya-sans-latin-700-normal.woff2":"403b0911","fonts/oswald-cyrillic-500-normal.woff2":"539609e6","fonts/oswald-latin-500-normal.woff2":"0cdd34c0","fonts/oswald-cyrillic-600-normal.woff2":"5e1a276a","fonts/oswald-latin-600-normal.woff2":"f2e5d1ad","fonts/neucha-cyrillic-400-normal.woff2":"4b1dc97a","fonts/neucha-latin-400-normal.woff2":"daa41bdb","app-YZDDIQAE.css":"d20f525c","icons/apple-touch-icon.png":"958581ce","icons/icon-192.png":"3e5ebac4","icons/icon-512.png":"2a8cb103","icons/icon-maskable-512.png":"3182890d","icons/icon.svg":"62f72500","start/ny.webp":"c9dc66ca","start/paris.webp":"51d2ec8e","start/table.webp":"8283b1db","licenses.txt":"84793f69","manifest.webmanifest":"d607ddc8","index.html":"6aaef774"},"common":{"js/chunk-CMUTL5G7.js":"d18e6e41","js/app-G645RMVC.js":"14681161","js/chunk-DAYH2CFS.js":"c95e81d4","textures/common/brush.webp":"657244f9","textures/common/detail.webp":"90bcb323","textures/common/fiber.webp":"a9794596","textures/common/relief.webp":"45099c41","textures/common/wood.webp":"cdf566e7"},"paris":{"js/paris-DHL6Y4O5.js":"9b23b025","models/paris/decora.glb":"c4451b7e","models/paris/decorb.glb":"4795417a","models/paris/lab.glb":"55de1c06","models/paris/people.glb":"52ef5db3","models/paris/studio.glb":"9b7c9842","textures/paris/backdrop.webp":"b229b59d","textures/paris/lace.webp":"5d6cbb66","textures/paris/painting.webp":"8b6c12b1","textures/paris/paris.webp":"5371e377","textures/paris/parquet.webp":"80adfda9","textures/paris/poster.webp":"9406fce7","textures/paris/rug.webp":"b1db944d","textures/paris/studio-prints.webp":"838767c3","textures/paris/tile.webp":"b9f96908","textures/paris/wallpaper.webp":"1c84f0ac","photos/paris/arcs-boutants.webp":"53b81771","photos/paris/ecole-de-medecine.webp":"bcd1d35e","photos/paris/hotel-de-cluny.webp":"cd685461","photos/paris/impasse-briare.webp":"a7912519","photos/paris/nuages-invalides.webp":"91c1fe1e","photos/paris/port-saint-nicolas.webp":"c5ee833d","photos/paris/seine-pont-des-arts.webp":"b4bf42b2","photos/paris/statue-industrie.webp":"59601aff","audio/paris/beds.mp3":"74a1eb0e","audio/paris/first.mp3":"ca7fb54f","audio/paris/hands.mp3":"ab5827c7","audio/paris/life.mp3":"688c078b","audio/paris/music.mp3":"e39c7357","audio/paris/people.mp3":"6a65b176"},"ny":{"js/ny-PK5BSA7L.js":"9f5cb7f3","models/ny/decora.glb":"ae261f4c","models/ny/decorb.glb":"ef3a7bf9","models/ny/lab.glb":"4717c31c","models/ny/people.glb":"4a0ec7c2","models/ny/room.glb":"26036dd0","textures/ny/brickwork.webp":"90ed3fdd","textures/ny/lino.webp":"39c2e0c7","textures/ny/ny-rooms.webp":"f7568d66","textures/ny/ny-sky.webp":"0ca37544","textures/ny/planks.webp":"5b8533a9","textures/ny/tin.webp":"32184ac1","photos/ny/city-01.webp":"75c7d4b1","photos/ny/city-02.webp":"86c26647","photos/ny/city-03.webp":"58a60795","photos/ny/city-04.webp":"0747a1e3","photos/ny/city-05.webp":"8a2387f7","photos/ny/city-06.webp":"691cd13d","photos/ny/city-07.webp":"e5e3dfa1","photos/ny/city-08.webp":"7d8e2293","photos/ny/city-09.webp":"3430df30","photos/ny/city-10.webp":"5451eb15","photos/ny/city-11.webp":"0bd3f4bd","photos/ny/city-12.webp":"66d0309d","photos/ny/club-01.webp":"c8e36c60","photos/ny/club-02.webp":"94b084df","photos/ny/club-03.webp":"01b071f4","photos/ny/club-04.webp":"b8a93c1b","photos/ny/club-05.webp":"88ea7ac4","photos/ny/club-06.webp":"852ae98c","photos/ny/club-07.webp":"7521742b","photos/ny/club-08.webp":"ffec20ee","photos/ny/club-09.webp":"3d1b0035","photos/ny/club-10.webp":"20f9fba4","photos/ny/club-11.webp":"34f1f4a3","photos/ny/club-12.webp":"53271d47","photos/ny/contact-city.webp":"03cea1c5","photos/ny/contact-club.webp":"5cf416c6","photos/ny/contact-street.webp":"9283bc2f","photos/ny/street-01.webp":"efc6bf33","photos/ny/street-02.webp":"8c6b6305","photos/ny/street-03.webp":"8da62279","photos/ny/street-04.webp":"99160001","photos/ny/street-05.webp":"f657ae54","photos/ny/street-06.webp":"4faeb37a","photos/ny/street-07.webp":"756f8f50","photos/ny/street-08.webp":"5c435a9a","photos/ny/street-09.webp":"bba6a4c0","photos/ny/street-10.webp":"d25717dc","photos/ny/street-11.webp":"70138128","photos/ny/street-12.webp":"4875c8a2","audio/ny/beds.mp3":"af70204e","audio/ny/first.mp3":"a3c5d9ba","audio/ny/hands.mp3":"2b628e2e","audio/ny/life.mp3":"9ce61b67","audio/ny/music.mp3":"c2ef5d8f","audio/ny/people.mp3":"50cb3778"}}, STORE = 'lat-files';
const HASH = Object.assign({}, ...Object.values(PACKS));
const key = f => new URL(`${f}?h=${HASH[f]}`, registration.scope).href, mark = p => new URL(`pack-${p}`, registration.scope).href;
async function fill(c, pack) {
  const list = Object.keys(PACKS[pack]);
  // по четыре сразу: телефон не захлёбывается
  await Promise.all([0, 1, 2, 3].map(async n => {
    for (let i = n; i < list.length; i += 4) {
      const k = key(list[i]);
      if (await c.match(k)) continue;
      const r = await fetch(k);
      if (!r.ok) throw new Error(list[i] + ' ' + r.status);
      await c.put(k, r);
    }
  }));
}
async function keep(c, city) {
  if (!PACKS[city]) return;
  await fill(c, 'common');
  await fill(c, city);
  await c.put(mark(city), new Response('1'));
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const names = await caches.keys(), c = await caches.open(STORE);
  await fill(c, 'core');
  for (const p of Object.keys(PACKS)) {
    // первая версия игры состояла из одного Парижа и хранилась целиком под именем lat-<номер>
    const old = p === 'paris' && names.some(n => n.startsWith('lat-') && n !== STORE);
    if (old || await c.match(mark(p))) await keep(c, p);
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('lat-') && n !== STORE) await caches.delete(n);
  const c = await caches.open(STORE), live = new Set([...Object.keys(HASH).map(key), ...Object.keys(PACKS).map(mark)]);
  for (const r of await c.keys()) if (!live.has(r.url)) await c.delete(r);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data?.keep) e.waitUntil(caches.open(STORE).then(c => keep(c, e.data.keep)).catch(() => {}));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(registration.scope)) return;
  const f = e.request.mode === 'navigate' ? 'index.html' : decodeURIComponent(u.href.slice(registration.scope.length).split(/[?#]/)[0]),
    h = u.searchParams.get('h');
  // чужой отпечаток: страница собрана раньше этого файла, пусть решает сеть
  if (!HASH[f] || (h && h !== HASH[f] && e.request.mode !== 'navigate')) return;
  e.respondWith((async () => {
    const c = await caches.open(STORE), k = key(f), hit = await c.match(k);
    if (hit) return hit;
    const r = await fetch(k);
    if (r.ok) e.waitUntil(c.put(k, r.clone()));
    return r;
  })());
});
