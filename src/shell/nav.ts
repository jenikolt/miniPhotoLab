// Смена мастерской — новая страница: в памяти всегда одна, и видеокарта гарантированно свободна (Safari иначе копит контексты).
const go = (city: string | null) => {
  const p = new URLSearchParams(location.search);
  city ? p.set('city', city) : p.delete('city');
  const q = p.toString().replace(/=(?=&|$)/g, '');
  location.replace(location.pathname + (q ? '?' + q : ''));
};
export const nav = { enter: (city: string) => go(city), leave: () => go(null) };
