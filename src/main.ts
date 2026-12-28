import './ui/fonts.css';
import './ui/style.css';
import './ui/widgets.css';
import './shell/start.css';
import './ny/theme.css';
import { showStart } from './shell/start';
import { keep } from './shell/offline';
const params = new URLSearchParams(location.search),
  qa = params.has('qa');
const open = showStart(async l => {
  document.body.dataset.city = l.id;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', l.tint);
  localStorage.setItem('lat:city', JSON.stringify(l.id));
  const [core, city] = await Promise.all([import('./core/app'), l.open()]);
  document.getElementById('over')!.textContent = city.default.words.over;
  await core.boot(document.getElementById('scene') as HTMLCanvasElement, city.default);
  if (!qa) void keep(l.id);
});
const want = params.get('city');
if (want) open(want);
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !qa)
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
document.body.dataset.start = 'true';
