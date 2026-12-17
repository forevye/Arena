// Izometrik/eğik kamera: dünya (x, y, z) → ekran (sx, sy).
//   yaw  : dünyanın dikey eksen etrafındaki dönüşü (0 = eksen hizalı, 45° = klasik izometrik elmas)
//   elev : kameranın yer düzleminden yüksekliği (90° = tam tepeden). 30° → 2:1 elmas.
// Birim: 1 dünya birimi = 1 ızgara karesi. `scale` = piksel / birim.
export interface Pt { x: number; y: number }

export class IsoCamera {
  yaw = 0; elev = 0; scale = 32; ox = 0; oy = 0;
  private c = 1; private s = 0; private se = 0.5; private ce = 0.866;

  constructor(init: { yawDeg: number; elevDeg: number; scale?: number; ox?: number; oy?: number }) {
    this.set(init.yawDeg, init.elevDeg);
    if (init.scale) this.scale = init.scale;
    this.ox = init.ox ?? 0; this.oy = init.oy ?? 0;
  }
  set(yawDeg: number, elevDeg: number): void {
    this.yaw = yawDeg * Math.PI / 180; this.elev = elevDeg * Math.PI / 180;
    this.c = Math.cos(this.yaw); this.s = Math.sin(this.yaw);
    this.se = Math.sin(this.elev); this.ce = Math.cos(this.elev);
  }
  clone(): IsoCamera {
    const k = new IsoCamera({ yawDeg: this.yaw * 180 / Math.PI, elevDeg: this.elev * 180 / Math.PI, scale: this.scale, ox: this.ox, oy: this.oy });
    return k;
  }
  /** Dönmüş dünya koordinatı (ekran yönleri): rx sağa, ry aşağıya (yakına) doğru. */
  rx(x: number, y: number): number { return x * this.c - y * this.s; }
  ry(x: number, y: number): number { return x * this.s + y * this.c; }
  /** Dünya noktasını ekrana yansıtır. z yukarı yöndür. */
  project(x: number, y: number, z = 0): Pt {
    return { x: this.ox + (x * this.c - y * this.s) * this.scale, y: this.oy + (x * this.s + y * this.c) * this.scale * this.se - z * this.scale * this.ce };
  }
  /** Dünya orijinini (wx, wy) noktasına taşıyan kamera kopyası: o noktadan başlayan bir ızgara yerel koordinatlarla çizilebilir. */
  shifted(wx: number, wy: number): IsoCamera {
    const k = this.clone(), p = this.project(wx, wy, 0);
    k.ox = p.x; k.oy = p.y;
    return k;
  }
  /** Ekran noktasını z yüksekliğindeki yatay düzleme geri çevirir. */
  unproject(sx: number, sy: number, z = 0): Pt {
    const rx = (sx - this.ox) / this.scale;
    const ry = (sy - this.oy + z * this.scale * this.ce) / (this.scale * this.se);
    return { x: rx * this.c + ry * this.s, y: -rx * this.s + ry * this.c };
  }
  /** Boyama sırası anahtarı: büyük değer kameraya daha yakın (sonra çizilir). */
  depth(x: number, y: number): number { return x * this.s + y * this.c; }
  /** z=0'da 1x1 karenin elmas/dikdörtgen ekran genişliği ve yüksekliği. */
  get tileW(): number { return (Math.abs(this.c) + Math.abs(this.s)) * this.scale; }
  get tileH(): number { return (Math.abs(this.c) + Math.abs(this.s)) * this.scale * this.se; }
  /** Dünyada 1 birim yüksekliğin ekranda kaç piksel olduğu. */
  get zPx(): number { return this.scale * this.ce; }
  get sinElev(): number { return this.se; }
  get cosElev(): number { return this.ce; }
  get cosYaw(): number { return this.c; }
  get sinYaw(): number { return this.s; }
}

/** Klasik 2:1 izometrik kamera (çiftlik, baskın) */
export const makeFarmCamera = (scale = 40): IsoCamera => new IsoCamera({ yawDeg: 45, elevDeg: 30, scale });
/** Eğik dikey kamera (arena): yaw 0, yukarıdan ~52° */
export const ARENA_ELEV = 52;
export const makeArenaCamera = (scale = 27): IsoCamera => new IsoCamera({ yawDeg: 0, elevDeg: ARENA_ELEV, scale });
