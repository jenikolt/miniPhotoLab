// Работа без сети. Оболочка кладётся в кэш сразу, мастерская — когда её открыли (страница присылает { keep: город }).
// Ключ в кэше — путь с отпечатком содержимого: при обновлении скачивается только изменившееся.
const PACKS = __PACKS__, STORE = 'lat-files';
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
