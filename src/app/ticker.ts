// Saniyede bir çalışan ortak zamanlayıcı (geri sayımlar, üretim göstergeleri). Sekme gizliyken durur.
const fns = new Set<() => void>();
let timer = 0;

export function onTick(fn: () => void): () => void {
  fns.add(fn);
  return () => { fns.delete(fn); };
}
export function startTicker(extra?: () => void): void {
  if (timer) return;
  const run = (): void => {
    if (document.hidden) return;
    extra?.();
    for (const f of Array.from(fns)) { try { f(); } catch (e) { console.error(e); } }
  };
  timer = window.setInterval(run, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
}
