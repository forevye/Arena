// HESAP 04 — Pencere ömrü: açılışta kurulan her şey (zamanlayıcı, dinleyici, ek zamanlayıcılar) burada toplanır
// ve pencere kapanınca TEK çağrıyla temizlenir. Saf TypeScript; DOM'a dokunmaz.
export interface Scope {
  /** Temizleyici ekler; kapsam çoktan kapandıysa hemen çalıştırır. Aynı temizleyiciyi geri vermek için dönüş: kendi sökücüsü. */
  add(fn: () => void): () => void;
  dispose(): void;
  readonly disposed: boolean;
  readonly size: number;
}

export function createScope(): Scope {
  let list: (() => void)[] = [];
  let dead = false;
  return {
    add(fn) {
      if (dead) { fn(); return () => {}; }
      list.push(fn);
      return () => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); };
    },
    dispose() {
      if (dead) return;
      dead = true;
      const run = list; list = [];
      for (let i = run.length - 1; i >= 0; i--) { try { run[i]!(); } catch (e) { console.error(e); } }
    },
    get disposed() { return dead; },
    get size() { return list.length; },
  };
}
