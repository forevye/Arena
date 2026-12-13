// Standart iskelet: tüm birlikler aynı pivotları ve kol dinlenme yönlerini paylaşır (motion.ts açıları buna göre yazılmıştır).
import type { BB, Pt } from './kit';
import type { PartDef, Slot } from './rig';

export const PV: Record<Slot, Pt> = {
  back: [-4, -60], armB: [-8, -58], foreB: [-3.5, -45], legB: [-5, -31], body: [0, -30],
  legF: [4, -31], front: [0, -33], head: [3, -62], armF: [9, -57], foreF: [14.5, -47.5],
};
/** Ön (silah) elin dinlenme konumu ve arka (yardımcı) el */
export const FIST: Pt = [28.4, -54];
export const HAND_B: Pt = [9, -40.5];
export const ORDER: readonly Slot[] = ['back', 'armB', 'legB', 'body', 'legF', 'front', 'foreB', 'armF', 'head', 'foreF'];
export const part = (slot: Slot, bb: BB, paint: PartDef['paint'], vars?: number): PartDef => ({ pv: PV[slot], bb, paint, ...(vars ? { vars } : {}) });
