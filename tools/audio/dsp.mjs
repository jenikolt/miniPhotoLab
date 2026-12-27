// Обработка записей: чтение через ffmpeg, фильтры, чистка фона, обрезка, шов петли, громкость. Всё моно, Float32Array.
import { spawnSync } from 'node:child_process';
export const db = x => 10 ** (x / 20);
export function ff(args, input) {
  const r = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-nostdin', ...args].filter(a => !(input && a === '-nostdin')),
    { maxBuffer: 1 << 30, input },
  );
  if (r.status !== 0) throw new Error('ffmpeg: ' + r.stderr);
  return r.stdout;
}
export function read(file, sr) {
  const u = ff(['-i', file, '-map_metadata', '-1', '-f', 'f32le', '-ac', '1', '-ar', String(sr), '-']);
  return new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.length - (u.length % 4)));
}
export const peak = d => {
  let m = 0;
  for (const x of d) m = Math.max(m, Math.abs(x));
  return m;
};
/** Фильтр второго порядка (Баттерворт), вперёд. */
export function filt(d, sr, type, f, q = 0.707) {
  if (f >= sr * 0.49) return d;
  const w = (2 * Math.PI * f) / sr,
    c = Math.cos(w),
    a = Math.sin(w) / (2 * q),
    k = type === 'hp' ? (1 + c) / 2 : (1 - c) / 2,
    b0 = k / (1 + a),
    b1 = ((type === 'hp' ? -2 : 2) * k) / (1 + a),
    a1 = (-2 * c) / (1 + a),
    a2 = (1 - a) / (1 + a),
    o = new Float32Array(d.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < d.length; i++) {
    const y = b0 * d[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = d[i];
    y2 = y1;
    o[i] = y1 = y;
  }
  return o;
}
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) (([re[i], re[j]] = [re[j], re[i]]), ([im[i], im[j]] = [im[j], im[i]]));
  }
  for (let l = 2; l <= n; l <<= 1) {
    const a = (-2 * Math.PI) / l;
    for (let k = 0; k < l / 2; k++) {
      const c = Math.cos(a * k),
        s = Math.sin(a * k);
      for (let i = k; i < n; i += l) {
        const j = i + l / 2,
          x = re[j] * c - im[j] * s,
          y = re[j] * s + im[j] * c;
        re[j] = re[i] - x;
        im[j] = im[i] - y;
        re[i] += x;
        im[i] += y;
      }
    }
  }
}
/** Убрать ровный фон: в каждой полосе частот уровень самых тихих мгновений записи считается шумом. depth — насколько глубже, дБ. */
export function clean(d, depth, noise = d) {
  const N = 1024,
    H = N / 4,
    win = Float64Array.from({ length: N }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))),
    frame = (s, at) => {
      const re = new Float64Array(N),
        im = new Float64Array(N);
      for (let i = 0; i < N; i++) re[i] = (s[at + i] ?? 0) * win[i];
      fft(re, im);
      return [re, im];
    },
    prof = Array.from({ length: N / 2 + 1 }, () => []);
  for (let at = 0; at + N <= noise.length; at += Math.max(H, (noise.length / 700) | 0)) {
    const [re, im] = frame(noise, at);
    for (let i = 0; i <= N / 2; i++) prof[i].push(Math.hypot(re[i], im[i]));
  }
  const base = prof.map(p => p.sort((a, b) => a - b)[(p.length * 0.12) | 0] ?? 0),
    floor = db(-depth),
    o = new Float32Array(d.length),
    was = new Float64Array(N / 2 + 1).fill(floor);
  for (let at = -N + H; at < d.length; at += H) {
    const [re, im] = frame(d, at),
      g = new Float64Array(N / 2 + 1);
    for (let i = 0; i <= N / 2; i++) {
      const k = (base[i] * 2.4) / (Math.hypot(re[i], im[i]) + 1e-12);
      g[i] = Math.max(floor, 1 - k * k);
    }
    for (let i = 0; i <= N / 2; i++) {
      // соседние полосы и прошлое мгновение сглаживают решение: нет «водяных» призвуков
      const q = (g[Math.max(0, i - 1)] + 2 * g[i] + g[Math.min(N / 2, i + 1)]) / 4;
      was[i] = q > was[i] ? q : was[i] * 0.6 + q * 0.4;
      re[i] *= was[i];
      im[i] *= was[i];
      if (i && i < N / 2) {
        re[N - i] = re[i];
        im[N - i] = -im[i];
      }
    }
    for (let i = 0; i < N; i++) im[i] = -im[i];
    fft(re, im);
    for (let i = 0; i < N; i++) if (at + i >= 0 && at + i < d.length) o[at + i] += ((re[i] / N) * win[i]) / 2;
  }
  return o;
}
/** Сдвиг высоты скоростью, как на плёнке; чтение кубическое. */
export function speed(d, k) {
  if (Math.abs(k - 1) < 1e-6) return d;
  const s = k > 1 ? filt(d, 2, 'lp', 0.96 / k / 1.02) : d,
    o = new Float32Array(Math.floor((d.length - 3) / k)),
    at = i => s[i] ?? 0;
  for (let i = 0; i < o.length; i++) {
    const p = i * k,
      n = Math.floor(p),
      t = p - n,
      a = at(n - 1),
      b = at(n),
      c = at(n + 1),
      e = at(n + 2);
    o[i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)));
  }
  return o;
}
/** Срезать тишину до первого звука: окна по 1 мс, порог от пика. */
export function trim(d, sr, th = -26, pre = 0.002) {
  const w = Math.round(sr / 1000),
    lim = peak(d) * db(th);
  let i = 0;
  while (i < d.length && Math.abs(d[i]) < lim) i++;
  return d.subarray(Math.max(0, i - Math.round(pre * sr) - w));
}
/** Края в ноль, косинусом. */
export function fades(d, sr, a, r) {
  const o = Float32Array.from(d),
    A = Math.min(o.length >> 1, Math.round(a * sr)),
    R = Math.min(o.length - A, Math.round(r * sr));
  for (let i = 0; i < A; i++) o[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / A);
  for (let i = 0; i < R; i++) o[o.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / R);
  return o;
}
/** Петля: хвост длиной x с перетекает в начало с равной мощностью. */
export function seam(d, sr, x) {
  const n = Math.round(x * sr),
    o = d.slice(0, d.length - n);
  for (let i = 0; i < n; i++) {
    const k = ((i + 0.5) / n) * (Math.PI / 2);
    o[i] = d[i] * Math.sin(k) + d[o.length + i] * Math.cos(k);
  }
  return o;
}
/** Громкость по самому громкому окну 60 мс (whole — по всей записи) с поправкой на слух, дБ. Окно скользит с шагом 5 мс. */
export function loud(d, sr, whole = false) {
  const h = Math.exp((-2 * Math.PI * 130) / sr),
    l = 1 - Math.exp((-2 * Math.PI * 1800) / sr),
    n = d.length,
    sum = new Float64Array(n + 1);
  let lo = 0,
    px = 0,
    hp = 0;
  for (let i = 0; i < n; i++) {
    hp = h * (hp + d[i] - px);
    px = d[i];
    lo += (hp - lo) * l;
    const y = hp + 0.55 * (hp - lo);
    sum[i + 1] = sum[i] + y * y;
  }
  if (whole) return 10 * Math.log10(sum[n] / n + 1e-12);
  const win = Math.round(sr * 0.06);
  let best = 0;
  for (let a = 0; !a || a + win <= n; a += Math.round(sr * 0.005)) best = Math.max(best, sum[Math.min(n, a + win)] - sum[a]);
  return 10 * Math.log10(best / win + 1e-12);
}
/** Смягчить одинокие пики: кратковременное ослабление вокруг всего, что выше порога. */
export function tame(d, sr, lim) {
  const o = Float32Array.from(d),
    rel = Math.exp(-1 / (0.03 * sr)),
    look = Math.round(0.002 * sr);
  let g = 1;
  for (let i = 0; i < d.length + look; i++) {
    const x = Math.abs(d[i] ?? 0),
      want = x > lim ? lim / x : 1;
    g = Math.min(want, 1 - (1 - g) * rel);
    if (i >= look) o[i - look] *= g;
  }
  // то, что успело проскочить за время взгляда вперёд
  for (let i = 0; i < o.length; i++) if (Math.abs(o[i]) > lim) o[i] = Math.sign(o[i]) * lim;
  return o;
}
/** Высота ноты, Гц: сильнейший ряд гармоник рядом с ожидаемой. */
export function tune(d, sr, near) {
  const at = Math.round(0.15 * sr),
    n = Math.min(d.length - at, Math.round(1.2 * sr));
  let best = 0,
    top = 0;
  for (let c = -80; c <= 80; c += 2) {
    const f = near * 2 ** (c / 1200);
    let s = 0;
    for (let h = 1; h <= (near > 700 ? 1 : 3); h++) {
      const w = (2 * Math.PI * f * h) / sr;
      let a = 0,
        b = 0;
      for (let i = 0; i < n; i++) {
        const x = d[at + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
        a += x * Math.cos(w * i);
        b += x * Math.sin(w * i);
      }
      s += Math.hypot(a, b);
    }
    if (s > top) ((top = s), (best = c));
  }
  return { cents: best, power: top / n };
}
