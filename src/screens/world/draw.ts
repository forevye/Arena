// Dünya haritası tuval çizimi (Dark Fantasy, TASARIM_REHBERİ.md). Tek ışık yönü: sol-üst; gölge sağ-alta.
// Çizim yalnızca `visiblePlots` ile gelen parsellere yapılır. Renkler dosya başındaki paletten gelir.
import type { IsoCamera } from '../../iso/camera';
import { fmtNum } from '../../ui/format';
import {
  LABEL_FULL_SCALE, LABEL_MIN_SCALE, PLOT_SIZE, blockPad, buildingHeight, drawOrder, groundDetails, hasBanner, hasStoneFrame, plotBadge, shortName, towerCount,
  visibleBlocks, type Ground, type Placed,
} from './layout';

const PAL = {
  bg: '#1B1626', ink: '#2A1B24', inkSoft: '#4A3541',
  mud: '#4B3A2E', mudDark: '#3A2C23', path: '#8A7355', pathDark: '#6E5A44', grass: '#3E5A3A', grassLight: '#5C7A48', bone: '#CDBFA4',
  stone: { l: '#B4AFA6', m: '#8C8780', d: '#5D5A58' }, wood: { l: '#B07C48', m: '#855A33', d: '#573922' },
  slate: { l: '#6F8099', m: '#4F5E73', d: '#3A4658' }, rust: { l: '#C0683C', m: '#9A4B2A', d: '#6F3720' }, blood: { l: '#A63444', m: '#7A1F2B', d: '#561620' },
  torch: '#FFB24A', gold: '#F3C34E', goldDark: '#B88A1E', danger: '#D8433B', moon: '#7FB6E8', cream: '#FFF3D6', plate: '#2A2230',
} as const;
type Tone = { l: string; m: string; d: string };

const FOG_ALPHA = 0.5;
const GRID_LINES = 4;
const GRID_ALPHA = 0.07;
const FONT = '"Baloo 2","Nunito","Trebuchet MS","Segoe UI",system-ui,sans-serif';

export interface DrawState {
  w: number; h: number; t: number; now: number;
  reduced: boolean; selectedId: string | null; protectedMe: boolean;
  /** Satın alınabilir (kendi toprağına bitişik, boş) parseller → fiyat. Yoksa tüm boş parseller "kilitli" çizilir. */
  buyable?: ReadonlyMap<string, { price: number; affordable: boolean }>;
  /** Kısa süreli satın alma parıltıları (`age` saniye). */
  flashes?: readonly { id: string; age: number }[];
  /** Sahip olunan arazi zemini: Üs adasının renkleriyle uyum için dışarıdan verilebilir. */
  landTone?: { base: string; tones: [string, string, string] };
  /** Ayrıntı/çizgi ölçeği (varsayılan 1). Büyütülmüş kamerayla çizerken (Üs ekranı) 1'den küçük verilir. */
  lineScale?: number;
}

type Ctx = CanvasRenderingContext2D;
type P3 = [number, number, number];

const groundCache = new Map<number, Ground>();
function groundOf(seed: number): Ground {
  let g = groundCache.get(seed);
  if (!g) { if (groundCache.size > 600) groundCache.clear(); g = groundDetails(seed); groundCache.set(seed, g); }
  return g;
}

function poly(ctx: Ctx, cam: IsoCamera, pts: P3[]): void {
  ctx.beginPath();
  pts.forEach(([x, y, z], i) => { const p = cam.project(x, y, z); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
  ctx.closePath();
}
function faceFill(ctx: Ctx, cam: IsoCamera, pts: P3[], tone: Tone, lw: number, flip = false): void {
  const ys = pts.map(([x, y, z]) => cam.project(x, y, z).y), top = Math.min(...ys), bot = Math.max(...ys);
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, flip ? tone.m : tone.l); g.addColorStop(0.65, flip ? tone.d : tone.m); g.addColorStop(1, tone.d);
  poly(ctx, cam, pts);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = lw; ctx.strokeStyle = PAL.ink; ctx.lineJoin = 'round'; ctx.stroke();
}
function ellipseAt(ctx: Ctx, cam: IsoCamera, x: number, y: number, z: number, r: number, fill: string): void {
  const p = cam.project(x, y, z);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(0.5, r * cam.scale), Math.max(0.5, r * cam.scale * cam.sinElev), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}

/* ───────────── Zemin ───────────── */

function drawRoads(ctx: Ctx, cam: IsoCamera, vis: readonly Placed[]): void {
  for (const b of visibleBlocks(vis)) {
    const r = blockPad(b.bx, b.by);
    poly(ctx, cam, [[r.x, r.y, 0], [r.x + r.w, r.y, 0], [r.x + r.w, r.y + r.h, 0], [r.x, r.y + r.h, 0]]);
    ctx.fillStyle = PAL.pathDark; ctx.fill();
  }
  // yol üstüne ince açık taş izleri (tohumsuz, sabit desen: blok köşelerine göre)
  ctx.globalAlpha = 0.5;
  for (const b of visibleBlocks(vis)) {
    const r = blockPad(b.bx, b.by);
    for (let i = 0; i < 6; i++) {
      const u = 0.1 + ((i * 37 + b.bx * 11 + b.by * 17) % 80) / 100;
      ellipseAt(ctx, cam, r.x + r.w * u, r.y + 0.28, 0, 0.09, PAL.path);
      ellipseAt(ctx, cam, r.x + 0.28, r.y + r.h * u, 0, 0.08, PAL.path);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawGround(ctx: Ctx, cam: IsoCamera, p: Placed, st: DrawState): void {
  const r = p.rect, kind = p.plot.kind, ls = st.lineScale ?? 1, ds = cam.scale * ls;   // ds: ayrıntı ölçeği
  const corners: P3[] = [[r.x, r.y, 0], [r.x + r.w, r.y, 0], [r.x + r.w, r.y + r.h, 0], [r.x, r.y + r.h, 0]];
  const landBase = st.landTone?.base ?? '#557A43', landTones = st.landTone?.tones ?? ['#3E6A38', '#86A94C', '#A98D5B'];
  ctx.save();
  poly(ctx, cam, corners);
  ctx.fillStyle = kind === 'empty' ? PAL.mudDark : kind === 'land' ? landBase : PAL.mud; ctx.fill();
  ctx.clip();
  const g = groundOf(p.seed), tones = kind === 'land' ? landTones : [PAL.mudDark, PAL.grass, PAL.path];
  ctx.globalAlpha = kind === 'empty' ? 0.55 : kind === 'land' ? 0.9 : 0.8;
  for (const b of g.blotches) ellipseAt(ctx, cam, r.x + b.u * r.w, r.y + b.v * r.h, 0, b.r * r.w, tones[b.tone]);
  ctx.globalAlpha = 1;
  if (ds >= 10) for (const t of g.tufts) {
    const x = r.x + t.u * r.w, y = r.y + t.v * r.h, s = ds;
    if (t.kind === 'grass') {
      const q = cam.project(x, y, 0);
      ctx.strokeStyle = PAL.grassLight; ctx.lineWidth = Math.max(1, s * 0.05); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(q.x - s * 0.1, q.y); ctx.lineTo(q.x - s * 0.14, q.y - s * 0.22); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y - s * 0.3); ctx.moveTo(q.x + s * 0.1, q.y); ctx.lineTo(q.x + s * 0.15, q.y - s * 0.2); ctx.stroke();
    } else if (t.kind === 'stone') ellipseAt(ctx, cam, x, y, 0, 0.12, PAL.bone);
    else {
      const q = cam.project(x, y, 0);
      ctx.strokeStyle = PAL.ink; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(1, s * 0.04);
      ctx.beginPath(); ctx.moveTo(q.x - s * 0.25, q.y); ctx.lineTo(q.x - s * 0.05, q.y + s * 0.08); ctx.lineTo(q.x + s * 0.1, q.y - s * 0.02); ctx.lineTo(q.x + s * 0.28, q.y + s * 0.06); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  if (kind === 'empty') { poly(ctx, cam, corners); ctx.fillStyle = 'rgba(190,200,225,0.08)'; ctx.fill(); }   // sisli/soluk: henüz senin değil
  // çok soluk karo çizgisi
  ctx.strokeStyle = `rgba(0,0,0,${GRID_ALPHA})`; ctx.lineWidth = 1;
  for (let i = 1; i < GRID_LINES; i++) {
    const k = (i / GRID_LINES) * r.w;
    const a = cam.project(r.x + k, r.y, 0), b = cam.project(r.x + k, r.y + r.h, 0), c = cam.project(r.x, r.y + k, 0), d = cam.project(r.x + r.w, r.y + k, 0);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  }
  ctx.restore();

  if (kind === 'land') drawLandUse(ctx, cam, r, p.plot.development, g, ds);

  // çerçeve: oyuncu altın, bot kırmızı; boş parsel soluk çizgili (satın alınabiliyorsa altın çizgili); senin arazin düz altın
  const lw = Math.max(1.5, cam.scale * 0.1 * ls);
  poly(ctx, cam, corners);
  if (kind === 'empty') {
    const buy = st.buyable?.get(p.plot.id);
    ctx.setLineDash([cam.scale * 0.35 * ls, cam.scale * 0.3 * ls]);
    ctx.strokeStyle = buy ? 'rgba(243,195,78,0.8)' : 'rgba(205,191,164,0.32)';
    ctx.lineWidth = Math.max(1, lw * (buy ? 0.75 : 0.5)); ctx.stroke(); ctx.setLineDash([]);
  } else if (kind === 'land') {
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(1.5, lw * 0.8); ctx.lineJoin = 'round'; ctx.stroke();
  } else {
    if (hasStoneFrame(p.plot.level)) { ctx.strokeStyle = PAL.stone.m; ctx.lineWidth = lw * 2.6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.strokeStyle = PAL.ink; ctx.lineWidth = lw * 3.4; ctx.globalCompositeOperation = 'destination-over'; ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; poly(ctx, cam, corners); }
    ctx.strokeStyle = kind === 'me' ? PAL.gold : PAL.danger; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
  }
  if (st.selectedId === p.plot.id) {
    const pulse = st.reduced ? 1 : 0.65 + 0.35 * Math.sin(st.t * 5);
    poly(ctx, cam, corners.map(([x, y, z]) => [x + (x < r.x + r.w / 2 ? -0.15 : 0.15), y + (y < r.y + r.h / 2 ? -0.15 : 0.15), z] as P3));
    ctx.strokeStyle = PAL.cream; ctx.globalAlpha = pulse; ctx.lineWidth = Math.max(2, cam.scale * 0.12 * ls); ctx.stroke(); ctx.globalAlpha = 1;
  }
}


type RectLike = Placed['rect'];

/** Arazi üstünde kullanılan küçük, deterministik çiftlik sanatları. Tüm ölçüler parselin yerel
 * koordinatlarıdır; uzaklaştırmada ayrıntı düşürülür, böylece yüzlerce parsel çizilirken yük sınırlı kalır. */
function line3(ctx: Ctx, cam: IsoCamera, pts: P3[], color: string, width: number): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  pts.forEach(([x, y, z], i) => { const p = cam.project(x, y, z); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, width); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
}

function drawBloom(ctx: Ctx, cam: IsoCamera, x: number, y: number, color: string, size = 0.085): void {
  const p = cam.project(x, y, 0.06), r = Math.max(1, cam.scale * size);
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5;
    ctx.beginPath(); ctx.ellipse(p.x + Math.cos(a) * r * 0.66, p.y + Math.sin(a) * r * 0.48, r * 0.52, r * 0.38, a, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#F6D36F'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, r * 0.28), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTree(ctx: Ctx, cam: IsoCamera, x: number, y: number, tone: number): void {
  const p = cam.project(x, y, 0), k = cam.scale;
  const leaves = tone === 0 ? ['#4F8D45', '#72A94F', '#A6C56A'] : tone === 1 ? ['#B95F49', '#D47A50', '#E3A06B'] : ['#547C65', '#739B73', '#A0B98A'];
  ctx.save();
  ctx.fillStyle = 'rgba(28,45,27,.22)'; ctx.beginPath(); ctx.ellipse(p.x + k * .10, p.y + k * .04, k * .40, k * .22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#765036'; ctx.lineWidth = Math.max(1.4, k * .12); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - k * .43); ctx.stroke();
  const centers = [[0,-.57],[-.22,-.44],[.2,-.43],[0,-.29]] as const;
  centers.forEach(([dx,dy],i) => { ctx.fillStyle = leaves[(i + tone) % leaves.length]; ctx.beginPath(); ctx.ellipse(p.x + dx*k, p.y + dy*k, k*(i===0?.31:.25), k*(i===0?.23:.19), 0, 0, Math.PI*2); ctx.fill(); });
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = Math.max(1, k * .035);
  ctx.beginPath(); ctx.arc(p.x-k*.07,p.y-k*.52,k*.17,Math.PI*1.05,Math.PI*1.75); ctx.stroke();
  ctx.restore();
}

function drawFenceRect(ctx: Ctx, cam: IsoCamera, x: number, y: number, w: number, h: number): void {
  const sides: [number,number,number,number][] = [[x,y,x+w,y],[x+w,y,x+w,y+h],[x+w,y+h,x,y+h],[x,y+h,x,y]];
  const k = cam.scale;
  // Alt gölge ve iki ahşap yatay kayıt.
  for (const z of [.19,.47]) for (const [x1,y1,x2,y2] of sides) {
    line3(ctx,cam,[[x1,y1,z],[x2,y2,z]],'#563A29',Math.max(2,k*.105));
    line3(ctx,cam,[[x1,y1,z+.035],[x2,y2,z+.035]],z>.3?'#D4A66D':'#B57B45',Math.max(1,k*.045));
  }
  // Köşeler ve ara direkler.
  for (const [x1,y1,x2,y2] of sides) {
    const count = Math.max(1,Math.ceil(Math.hypot(x2-x1,y2-y1)/.8));
    for (let i=0;i<=count;i++) {
      const t=i/count, px=x1+(x2-x1)*t, py=y1+(y2-y1)*t;
      line3(ctx,cam,[[px,py,.04],[px,py,.64]],'#5A3928',Math.max(2,k*.12));
      line3(ctx,cam,[[px-.025,py,.58],[px-.025,py,.64]],'#E0B87A',Math.max(1,k*.035));
    }
  }
}

function drawStonePath(ctx: Ctx, cam: IsoCamera, x: number, y: number, count = 6): void {
  const k=cam.scale;
  for(let i=0;i<count;i++){
    const t=(i+.35)/count, px=x+t*2.65, py=y+(1-t)*2.65;
    const a=cam.project(px-.22,py-.12,.035), b=cam.project(px+.22,py-.12,.035), c=cam.project(px+.22,py+.12,.035), d=cam.project(px-.22,py+.12,.035);
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y); ctx.closePath();
    ctx.fillStyle=i%2?'#CFC9B1':'#B9B39D'; ctx.fill(); ctx.strokeStyle='#898875'; ctx.lineWidth=Math.max(1,k*.025); ctx.stroke();
  }
}

function drawCropBed(ctx: Ctx, cam: IsoCamera, x: number, y: number, w: number, h: number, mature: boolean): void {
  const k=cam.scale;
  poly(ctx,cam,[[x,y,0.03],[x+w,y,0.03],[x+w,y+h,0.03],[x,y+h,0.03]]);
  ctx.fillStyle='#8A5A35';ctx.fill();ctx.strokeStyle='#D1A36C';ctx.lineWidth=Math.max(1,k*.045);ctx.stroke();
  for(let row=1;row<=3;row++){
    const yy=y+h*row/4;
    line3(ctx,cam,[[x+.12,yy,.06],[x+w-.12,yy,.06]],'#67442D',Math.max(1,k*.035));
    for(let col=0;col<5;col++){
      const xx=x+.2+(w-.4)*(col+.5)/5, p=cam.project(xx,yy-.045,.09);
      ctx.fillStyle=mature?(col%2?'#75A94B':'#93B858'):'#7DAA55';
      ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(1,k*.06),Math.max(1,k*.09),-.25,0,Math.PI*2);ctx.fill();
      if(mature){ctx.fillStyle='#E7C86A';ctx.beginPath();ctx.arc(p.x-k*.025,p.y-k*.1,Math.max(.8,k*.028),0,Math.PI*2);ctx.fill();}
    }
  }
}

function drawAnimal(ctx: Ctx, cam: IsoCamera, x: number, y: number, kind: 'sheep'|'chicken', variant: number): void {
  const p=cam.project(x,y,.08), k=cam.scale;
  ctx.save();
  ctx.fillStyle='rgba(39,35,23,.18)';ctx.beginPath();ctx.ellipse(p.x+k*.05,p.y+k*.07,k*.25,k*.12,0,0,Math.PI*2);ctx.fill();
  if(kind==='sheep'){
    ctx.fillStyle=variant%2?'#F0E8D5':'#FFF6E4';ctx.beginPath();
    for(let i=0;i<7;i++){const a=i*Math.PI*2/7;ctx.lineTo(p.x+Math.cos(a)*k*.18,p.y+Math.sin(a)*k*.12);}
    ctx.closePath();ctx.fill();
    ctx.fillStyle='#4C3D35';ctx.beginPath();ctx.arc(p.x+k*.17,p.y-k*.025,k*.075,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#E6B6A5';ctx.beginPath();ctx.arc(p.x+k*.22,p.y-k*.05,k*.025,0,Math.PI*2);ctx.fill();
  }else{
    ctx.fillStyle='#FFF0D6';ctx.beginPath();ctx.ellipse(p.x,p.y,k*.14,k*.11,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#D84B3E';ctx.beginPath();ctx.arc(p.x-k*.01,p.y-k*.105,k*.045,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#EBA53C';ctx.beginPath();ctx.moveTo(p.x+k*.1,p.y-k*.01);ctx.lineTo(p.x+k*.2,p.y+k*.015);ctx.lineTo(p.x+k*.1,p.y+k*.045);ctx.fill();
  }
  ctx.restore();
}

function drawFarmShed(ctx: Ctx, cam: IsoCamera, x: number, y: number, kind: 'workshop'|'storage'): void {
  const p=cam.project(x,y,.08), k=cam.scale, roof=kind==='workshop'?'#B94D42':'#9A5540', wall=kind==='workshop'?'#E8C58C':'#D7B779';
  ctx.save();
  ctx.fillStyle='rgba(39,27,22,.2)';ctx.beginPath();ctx.ellipse(p.x+k*.08,p.y+k*.13,k*.72,k*.27,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=wall;ctx.strokeStyle='#68452F';ctx.lineWidth=Math.max(1.5,k*.06);ctx.fillRect(p.x-k*.48,p.y-k*.52,k*.96,k*.72);ctx.strokeRect(p.x-k*.48,p.y-k*.52,k*.96,k*.72);
  ctx.fillStyle=roof;ctx.beginPath();ctx.moveTo(p.x-k*.62,p.y-k*.5);ctx.lineTo(p.x,p.y-k*.96);ctx.lineTo(p.x+k*.62,p.y-k*.5);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#67432F';ctx.fillRect(p.x-k*.12,p.y-k*.18,k*.24,k*.38);
  ctx.fillStyle='#9CCBD0';ctx.fillRect(p.x-k*.36,p.y-k*.32,k*.16,k*.15);ctx.strokeRect(p.x-k*.36,p.y-k*.32,k*.16,k*.15);
  if(kind==='storage'){ctx.fillStyle='#B7894E';ctx.fillRect(p.x+k*.22,p.y-k*.15,k*.18,k*.18);ctx.strokeRect(p.x+k*.22,p.y-k*.15,k*.18,k*.18);}
  ctx.restore();
}

function drawChickenCoop(ctx: Ctx, cam: IsoCamera, x: number, y: number): void {
  const p=cam.project(x,y,.08), k=cam.scale;
  ctx.save();
  ctx.fillStyle='rgba(38,28,23,.18)';ctx.beginPath();ctx.ellipse(p.x+k*.04,p.y+k*.1,k*.38,k*.16,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#F0D6A6';ctx.strokeStyle='#5D3B2A';ctx.lineWidth=Math.max(1.2,k*.045);
  ctx.fillRect(p.x-k*.27,p.y-k*.32,k*.54,k*.38);ctx.strokeRect(p.x-k*.27,p.y-k*.32,k*.54,k*.38);
  ctx.fillStyle='#B8443D';ctx.beginPath();ctx.moveTo(p.x-k*.35,p.y-k*.31);ctx.lineTo(p.x,p.y-k*.62);ctx.lineTo(p.x+k*.35,p.y-k*.31);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#62402D';ctx.fillRect(p.x-k*.07,p.y-k*.16,k*.14,k*.22);
  ctx.fillStyle='#B7D5D0';ctx.fillRect(p.x+k*.12,p.y-k*.24,k*.08,k*.08);
  ctx.restore();
}

function drawPond(ctx: Ctx, cam: IsoCamera, x: number, y: number): void {
  const p=cam.project(x,y,.03), k=cam.scale;
  ctx.save();
  ctx.fillStyle='#B9A078';ctx.beginPath();ctx.ellipse(p.x,p.y,k*.68,k*.34,-.08,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#5BA7B0';ctx.beginPath();ctx.ellipse(p.x,p.y-k*.035,k*.57,k*.27,-.08,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='rgba(240,255,230,.55)';ctx.lineWidth=Math.max(1,k*.025);ctx.beginPath();ctx.ellipse(p.x-k*.08,p.y-k*.07,k*.23,k*.08,-.1,Math.PI,Math.PI*1.8);ctx.stroke();
  ctx.fillStyle='#6E9B54';ctx.beginPath();ctx.ellipse(p.x+k*.28,p.y-k*.08,k*.12,k*.045,.25,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#F4DA77';ctx.beginPath();ctx.arc(p.x+k*.27,p.y-k*.1,Math.max(1,k*.04),0,Math.PI*2);ctx.fill();
  ctx.restore();
}

/** Satın alınan parseli Hay Day benzeri canlı çiftlik alanına dönüştürür.
 * Geliştirilmemiş arazi de artık boş gri levha değil; çiçekli çim, taş yol ve çevre bitkileri taşır. */
export function drawLandUse(ctx: Ctx, cam: IsoCamera, r: RectLike, use: string | undefined, g: Ground, ds = cam.scale): void {
  const k = cam.scale;
  ctx.save();
  poly(ctx,cam,[[r.x,r.y,0],[r.x+r.w,r.y,0],[r.x+r.w,r.y+r.h,0],[r.x,r.y+r.h,0]]);
  ctx.clip();

  // Parsel sınırında alçak çit/çiçek şeridi: uzakta sade bir kontur, yakında ayrı çalı ve çiçekler.
  if (ds >= 5) {
    drawFenceRect(ctx,cam,r.x+.22,r.y+.22,r.w-.44,r.h-.44);
    const colors=['#E86F76','#F5D56F','#F4F0D9','#D99BC5'];
    for(let i=0;i<5;i++){
      const t=.45+i*.68;
      drawBloom(ctx,cam,r.x+t,r.y+.16,colors[i%4],.075);
      drawBloom(ctx,cam,r.x+t,r.y+r.h-.16,colors[(i+2)%4],.075);
      drawBloom(ctx,cam,r.x+.16,r.y+t,colors[(i+1)%4],.075);
      drawBloom(ctx,cam,r.x+r.w-.16,r.y+t,colors[(i+3)%4],.075);
    }
  }

  if (!use) {
    drawFreeLand(ctx,cam,r,g,ds);
    if(ds>=6){
      drawStonePath(ctx,cam,r.x+.1,r.y+.15,5);
      drawTree(ctx,cam,r.x+.82,r.y+.8,0);
      drawTree(ctx,cam,r.x+r.w-.82,r.y+r.h-.8,2);
      const rock=cam.project(r.x+r.w-.75,r.y+.82,.04);
      ctx.fillStyle='#B7B7A4';ctx.beginPath();ctx.ellipse(rock.x,rock.y,k*.13,k*.08,-.2,0,Math.PI*2);ctx.fill();
      if(ds>=10){drawBloom(ctx,cam,r.x+2.2,r.y+1.1,'#EF879B');drawBloom(ctx,cam,r.x+1.15,r.y+2.7,'#F2D66E');}
    }
  } else if (use === 'field') {
    // Dört ayrı ekim yatağı ve ortadan geçen servis yolu.
    drawCropBed(ctx,cam,r.x+.48,r.y+.48,1.28,1.12,true);
    drawCropBed(ctx,cam,r.x+2.22,r.y+.48,1.28,1.12,false);
    drawCropBed(ctx,cam,r.x+.48,r.y+2.42,1.28,1.12,false);
    drawCropBed(ctx,cam,r.x+2.22,r.y+2.42,1.28,1.12,true);
    drawFenceRect(ctx,cam,r.x+.32,r.y+.32,r.w-.64,r.h-.64);
    if(ds>=8){drawBloom(ctx,cam,r.x+2,r.y+2,'#F2D66E');drawBloom(ctx,cam,r.x+2.3,r.y+2,'#E8797D');}
  } else if (use === 'pasture') {
    // Çift sıra ahşap çit, yemlik ve küçük koyun/tavuk sürüsü.
    drawFenceRect(ctx,cam,r.x+.42,r.y+.46,r.w-.84,r.h-.92);
    drawChickenCoop(ctx,cam,r.x+3.05,r.y+.95);
    const trough=cam.project(r.x+2.9,r.y+2.9,.08);
    ctx.fillStyle='#8B6543';ctx.strokeStyle='#4A3528';ctx.lineWidth=Math.max(1,k*.045);
    ctx.fillRect(trough.x-k*.25,trough.y-k*.06,k*.5,k*.12);ctx.strokeRect(trough.x-k*.25,trough.y-k*.06,k*.5,k*.12);
    drawAnimal(ctx,cam,r.x+1.12,r.y+1.1,'sheep',0);
    drawAnimal(ctx,cam,r.x+2.15,r.y+1.75,'sheep',1);
    drawAnimal(ctx,cam,r.x+2.95,r.y+1.12,'chicken',0);
    drawAnimal(ctx,cam,r.x+1.45,r.y+2.85,'chicken',1);
    const hay=cam.project(r.x+.85,r.y+2.9,.04);ctx.fillStyle='#D9B85B';ctx.beginPath();ctx.ellipse(hay.x,hay.y,k*.18,k*.11,0,0,Math.PI*2);ctx.fill();
  } else if (use === 'workshop' || use === 'storage') {
    drawStonePath(ctx,cam,r.x+.2,r.y+.1,5);
    drawFarmShed(ctx,cam,r.x+2,r.y+2, use);
    // Üretim sandıkları ve variller.
    for(let i=0;i<3;i++){
      const q=cam.project(r.x+.72+i*.48,r.y+3.08,.06);
      ctx.fillStyle=i===1?'#B98A4D':'#8A633F';ctx.strokeStyle='#4E3829';ctx.lineWidth=Math.max(1,k*.035);
      ctx.fillRect(q.x-k*.12,q.y-k*.1,k*.24,k*.2);ctx.strokeRect(q.x-k*.12,q.y-k*.1,k*.24,k*.2);
      ctx.strokeStyle='rgba(255,230,180,.45)';ctx.beginPath();ctx.moveTo(q.x,q.y-k*.1);ctx.lineTo(q.x,q.y+k*.1);ctx.stroke();
    }
    drawTree(ctx,cam,r.x+3.25,r.y+.85,0);
  } else {
    // Dekor bölgesi: taş yürüyüş yolu, süs havuzu, budanmış ağaçlar ve çiçek adaları.
    drawStonePath(ctx,cam,r.x+.1,r.y+.15,6);
    drawPond(ctx,cam,r.x+2.05,r.y+1.9);
    drawTree(ctx,cam,r.x+.9,r.y+.9,0);
    drawTree(ctx,cam,r.x+3.1,r.y+3.05,1);
    for(const [x,y,c] of [[.8,2.4,'#E8798B'],[1.25,3.05,'#F2D66E'],[3.1,.9,'#F3F0D8'],[2.9,2.85,'#D99BC5']] as const)
      drawBloom(ctx,cam,r.x+x,r.y+y,c,.09);
    // Küçük oturma bankı.
    const b=cam.project(r.x+2.95,r.y+1.55,.08);
    ctx.strokeStyle='#765035';ctx.lineWidth=Math.max(2,k*.08);ctx.beginPath();ctx.moveTo(b.x-k*.2,b.y);ctx.lineTo(b.x+k*.2,b.y-k*.05);ctx.stroke();
    ctx.strokeStyle='#C9945D';ctx.lineWidth=Math.max(2,k*.13);ctx.beginPath();ctx.moveTo(b.x-k*.2,b.y-k*.12);ctx.lineTo(b.x+k*.2,b.y-k*.17);ctx.stroke();
  }

  ctx.restore();
}

/** Sahibi sen olan ama henüz geliştirilmemiş parsel: çiçekli çim ve altın flamalı sınır kazığı. */
function drawFreeLand(ctx: Ctx, cam: IsoCamera, r: RectLike, g: Ground, ds: number): void {
  if (ds < 4) return;
  const colors = ['#F29AB6', '#FFE27A', '#FFFFFF', '#9CC8F2'];
  let n = 0;
  for (const t of g.tufts) {
    if (t.kind !== 'grass') continue;
    drawBloom(ctx,cam,r.x+t.u*r.w,r.y+t.v*r.h,colors[n%colors.length],.07);
    if (++n >= (ds>=8?10:4)) break;
  }
  if(ds>=6){
    const c=cam.project(r.x+r.w*.5,r.y+r.h*.5,0),pole=ds*.65,lwp=Math.max(1.2,ds*.055);
    ctx.strokeStyle=PAL.ink;ctx.lineWidth=lwp;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(c.x,c.y-pole);ctx.stroke();
    ctx.beginPath();ctx.moveTo(c.x,c.y-pole);ctx.lineTo(c.x+ds*.38,c.y-pole+ds*.13);ctx.lineTo(c.x,c.y-pole+ds*.26);ctx.closePath();
    ctx.fillStyle=PAL.gold;ctx.fill();ctx.lineWidth=Math.max(1,lwp*.6);ctx.stroke();
  }
}

function drawPadlock(ctx: Ctx, x: number, y: number, s: number, fill: string): void {
  const bw = s, bh = s * 0.74, r = s * 0.3, top = y - bh * 0.1;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = Math.max(1.6, s * 0.26);          // kulp: önce koyu dış çizgi
  ctx.beginPath(); ctx.arc(x, top, r, Math.PI, 0); ctx.stroke();
  ctx.strokeStyle = fill; ctx.lineWidth = Math.max(1, s * 0.13);
  ctx.beginPath(); ctx.arc(x, top, r, Math.PI, 0); ctx.stroke();
  roundRect(ctx, x - bw / 2, top, bw, bh, s * 0.16); ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = Math.max(1.2, s * 0.11); ctx.strokeStyle = PAL.ink; ctx.stroke();
  ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.arc(x, top + bh * 0.42, s * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - s * 0.035, top + bh * 0.42, s * 0.07, bh * 0.28);
}

/** Boş parselin ekran işareti: kilit + "Arsa"; bitişik ve satın alınabiliyorsa altın "+" ve fiyat etiketi. */
export function drawPlotMark(ctx: Ctx, cam: IsoCamera, p: Placed, st: DrawState): void {
  const r = p.rect, pw = r.w * cam.scale * 1.414;                  // parselin ekrandaki yaklaşık genişliği (px)
  if (pw < 34) return;
  const c = cam.project(r.x + r.w / 2, r.y + r.h / 2, 0), s = Math.max(9, Math.min(26, pw * 0.17));
  const buy = st.buyable?.get(p.plot.id);
  ctx.save();
  if (buy) {
    const y = c.y - s * 0.55;
    ctx.beginPath(); ctx.arc(c.x, y, s * 0.82, 0, Math.PI * 2); ctx.fillStyle = PAL.gold; ctx.fill();
    ctx.lineWidth = Math.max(1.5, s * 0.14); ctx.strokeStyle = PAL.ink; ctx.stroke();
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, s * 0.26); ctx.beginPath();
    ctx.moveTo(c.x - s * 0.4, y); ctx.lineTo(c.x + s * 0.4, y); ctx.moveTo(c.x, y - s * 0.4); ctx.lineTo(c.x, y + s * 0.4); ctx.stroke();
    if (pw >= 70) {
      const fs = Math.max(10, Math.min(14, pw * 0.085)), txt = fmtNum(buy.price);
      ctx.font = `800 ${fs}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(txt).width, coin = fs * 0.5, w = coin * 2 + tw + 14, h = fs + 8, x = Math.round(c.x - w / 2), yy = Math.round(c.y + s * 0.45);
      roundRect(ctx, x, yy, w, h, h / 2); ctx.fillStyle = PAL.plate; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = buy.affordable ? PAL.gold : PAL.danger; ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 7 + coin, yy + h / 2, coin, 0, Math.PI * 2); ctx.fillStyle = PAL.gold; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = PAL.goldDark; ctx.stroke();
      ctx.fillStyle = buy.affordable ? PAL.cream : '#FF9A92'; ctx.fillText(txt, x + 9 + coin * 2, yy + h / 2 + 0.5);
    }
  } else {
    ctx.globalAlpha = pw >= 150 ? 0.62 : 0.5;          // soluk: henüz senin değil, dikkat satın alınabilenlerde
    drawPadlock(ctx, c.x, c.y - s * 0.35, s, 'rgba(255,243,214,0.88)');
    if (pw >= 200) {
      const fs = Math.max(10, Math.min(13, pw * 0.075));
      ctx.font = `800 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = PAL.ink; ctx.fillStyle = PAL.cream;
      ctx.strokeText('Arsa', c.x, c.y + s * 0.75); ctx.fillText('Arsa', c.x, c.y + s * 0.75);
    }
  }
  ctx.restore();
}

/** Satın alma parıltısı: parselin etrafında genişleyen ve sönen altın çerçeve. */
export function drawBuyFlash(ctx: Ctx, cam: IsoCamera, r: RectLike, age: number): void {
  const k = Math.min(1, Math.max(0, age) / 0.9);
  if (k >= 1) return;
  const grow = r.w * 0.1 * k, a = 1 - k;
  poly(ctx, cam, [[r.x - grow, r.y - grow, 0], [r.x + r.w + grow, r.y - grow, 0], [r.x + r.w + grow, r.y + r.h + grow, 0], [r.x - grow, r.y + r.h + grow, 0]]);
  ctx.fillStyle = `rgba(243,195,78,${0.3 * a})`; ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.globalAlpha = a; ctx.lineWidth = Math.max(2, cam.scale * 0.14 * a + 1.5); ctx.lineJoin = 'round'; ctx.stroke(); ctx.globalAlpha = 1;
}

/* ───────────── Yapılar ───────────── */

interface Part { cx: number; cy: number; size: number; h: number; roofH: number; wall: Tone; roof: Tone }

function drawPart(ctx: Ctx, cam: IsoCamera, pt: Part, lw: number): void {
  const half = pt.size / 2, x0 = pt.cx - half, x1 = pt.cx + half, y0 = pt.cy - half, y1 = pt.cy + half, H = pt.h;
  // gölge: sağ-alta uzanan yumuşak oval
  ctx.save(); ctx.globalAlpha = 1;
  const sh = cam.project(pt.cx + half * 0.55, pt.cy + half * 0.55, 0);
  ctx.beginPath(); ctx.ellipse(sh.x, sh.y, pt.size * cam.scale * 0.9 * 0.9, pt.size * cam.scale * 0.5 * 0.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,10,25,0.35)'; ctx.fill(); ctx.restore();
  // duvarlar: sol (açık), sağ (koyu)
  faceFill(ctx, cam, [[x0, y1, 0], [x1, y1, 0], [x1, y1, H], [x0, y1, H]], pt.wall, lw);
  faceFill(ctx, cam, [[x1, y1, 0], [x1, y0, 0], [x1, y0, H], [x1, y1, H]], pt.wall, lw, true);
  // tahta/taş çizgileri (ince iç çizgi)
  ctx.strokeStyle = PAL.inkSoft; ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(1, lw * 0.4);
  for (const f of [1 / 3, 2 / 3]) {
    const a = cam.project(x0, y1, H * f), b = cam.project(x1, y1, H * f), c = cam.project(x1, y0, H * f);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // çatı: sivri, hafif taşkın
  const o = pt.size * 0.12, ap: P3 = [pt.cx, pt.cy, H + pt.roofH];
  faceFill(ctx, cam, [[x0 - o, y1 + o, H], [x1 + o, y1 + o, H], ap], { l: pt.roof.l, m: pt.roof.l, d: pt.roof.m }, lw);
  faceFill(ctx, cam, [[x1 + o, y1 + o, H], [x1 + o, y0 - o, H], ap], { l: pt.roof.m, m: pt.roof.m, d: pt.roof.d }, lw, true);
}

export function drawBuilding(ctx: Ctx, cam: IsoCamera, p: Placed, st: DrawState): void {
  const pl = p.plot, me = pl.kind === 'me', lvl = pl.level;
  const hgt = buildingHeight(pl.kind, lvl);
  const lw = Math.max(1.4, cam.scale * 0.075);
  const wall: Tone = me ? PAL.wood : PAL.stone;
  const roof: Tone = me ? PAL.blood : PAL.slate;           // ahır = kan kırmızısı çatı, kule = gri taş
  const main: Part = me
    ? { cx: p.cx, cy: p.cy, size: 2.6, h: hgt, roofH: 1.2, wall, roof }
    : { cx: p.cx, cy: p.cy, size: 1.7, h: hgt, roofH: 1.4, wall, roof };
  const parts: Part[] = [main];
  const n = towerCount(lvl);
  if (n >= 2) parts.push({ cx: p.cx - 1.3, cy: p.cy + 0.55, size: 0.95, h: hgt * 0.65, roofH: 1.0, wall: me ? PAL.stone : wall, roof: me ? PAL.slate : roof });
  if (n >= 3) parts.push({ cx: p.cx + 0.6, cy: p.cy - 1.3, size: 0.95, h: hgt * 0.7, roofH: 1.0, wall: me ? PAL.stone : wall, roof: me ? PAL.slate : roof });
  parts.sort((a, b) => cam.depth(a.cx, a.cy) - cam.depth(b.cx, b.cy));

  const rebuilding = plotBadge(pl, st.now) === 'rebuilding';
  ctx.save();
  if (rebuilding) ctx.globalAlpha = 0.5;
  for (const pt of parts) drawPart(ctx, cam, pt, lw);

  // kapı + pencere (sol yüz): küçük asimetrik detay
  const half = main.size / 2, y1 = p.cy + half, xa = p.cx - half;
  const door = (t: number, w: number, hh: number, fill: string): void => {
    const x = xa + main.size * t;
    poly(ctx, cam, [[x, y1, 0], [x + w, y1, 0], [x + w, y1, hh], [x, y1, hh]]); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = Math.max(1, lw * 0.6); ctx.strokeStyle = PAL.ink; ctx.stroke();
  };
  door(0.18, main.size * 0.2, hgt * 0.5, PAL.wood.d);
  const flick = st.reduced ? 1 : 1 + 0.08 * Math.sin(st.t * 9 + p.seed % 7);
  door(0.62, main.size * 0.14, hgt * 0.28, PAL.torch);
  // yıpranma: çatlak (sağ yüz) + me için yamalı çatı
  const x1 = p.cx + half, cr = cam.project(x1, p.cy + 0.1, hgt * 0.7), ck = cam.scale * 0.2;
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = Math.max(1, lw * 0.5); ctx.beginPath(); ctx.moveTo(cr.x, cr.y); ctx.lineTo(cr.x - ck * 0.3, cr.y + ck * 0.5); ctx.lineTo(cr.x + ck * 0.2, cr.y + ck); ctx.stroke();
  if (me) { const yq = cam.project(p.cx - 0.3, p.cy + half, hgt + 0.45); ctx.fillStyle = PAL.blood.d; ctx.fillRect(yq.x - ck * 0.5, yq.y, ck, ck * 0.7); }
  else { const sk = cam.project(p.cx + 0.2, y1 + 0.02, hgt * 0.85); ctx.beginPath(); ctx.arc(sk.x, sk.y, Math.max(1.5, cam.scale * 0.09), 0, Math.PI * 2); ctx.fillStyle = PAL.bone; ctx.fill(); ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.restore();

  // meşale parıltısı (sol-üst ışık kaynağı)
  const g = cam.project(p.cx - half + 0.1, y1 + 0.1, hgt * 0.7), rad = cam.scale * 1.1 * flick;
  const rg = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, rad);
  rg.addColorStop(0, 'rgba(255,178,74,0.35)'); rg.addColorStop(1, 'rgba(255,178,74,0)');
  ctx.fillStyle = rg; ctx.fillRect(g.x - rad, g.y - rad, rad * 2, rad * 2);
  ellipseAt(ctx, cam, p.cx - half + 0.1, y1 + 0.1, hgt * 0.7, 0.07, PAL.torch);

  // bayrak (seviye ≥ 3)
  if (hasBanner(lvl) && !rebuilding) {
    const a = cam.project(p.cx, p.cy, hgt + main.roofH), b = cam.project(p.cx, p.cy, hgt + main.roofH + 1.0), w = cam.scale * 0.55 * (st.reduced ? 1 : 1 + 0.06 * Math.sin(st.t * 4 + p.seed % 5));
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = Math.max(1.5, lw * 0.8); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + w, b.y + cam.scale * 0.16); ctx.lineTo(b.x, b.y + cam.scale * 0.32); ctx.closePath();
    ctx.fillStyle = me ? PAL.gold : PAL.danger; ctx.fill(); ctx.lineWidth = Math.max(1, lw * 0.6); ctx.stroke();
  }
  if (rebuilding) drawScaffold(ctx, cam, p, hgt, lw);
}

function drawScaffold(ctx: Ctx, cam: IsoCamera, p: Placed, hgt: number, lw: number): void {
  ctx.strokeStyle = PAL.wood.m; ctx.lineWidth = Math.max(1.5, lw); ctx.lineCap = 'round';
  const h = hgt + 1, s = 1.4;
  for (const [dx, dy] of [[-s, s], [s, s], [s, -s]]) {
    const a = cam.project(p.cx + dx, p.cy + dy, 0), b = cam.project(p.cx + dx, p.cy + dy, h);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (const z of [h * 0.4, h * 0.8]) {
    const a = cam.project(p.cx - s, p.cy + s, z), b = cam.project(p.cx + s, p.cy + s, z), c = cam.project(p.cx + s, p.cy - s, z);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  }
}

/* ───────────── Levha ve rozetler ───────────── */

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawPlate(ctx: Ctx, cam: IsoCamera, p: Placed, st: DrawState): void {
  const pl = p.plot;
  if (pl.kind === 'empty' || pl.kind === 'land') return;
  const small = cam.scale < LABEL_MIN_SCALE, full = cam.scale >= LABEL_FULL_SCALE;
  if (small && pl.kind === 'me') return;
  const fs = cam.scale > 30 ? 14 : 12;
  const roofH = pl.kind === 'me' ? 1.2 : 1.4;
  const head = buildingHeight(pl.kind, pl.level) + roofH + (hasBanner(pl.level) ? 1.0 : 0.2);
  const a = cam.project(p.cx, p.cy, head);
  const name = small ? '' : shortName(pl.name, full ? 14 : 9), badge = plotBadge(pl, st.now);
  ctx.font = `800 ${fs}px ${FONT}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const lvl = full ? `Sv ${pl.level}` : '', nameW = name ? ctx.measureText(name).width : 0, lvlW = lvl ? ctx.measureText(lvl).width : 0;
  const botW = pl.kind === 'bot' ? ctx.measureText('BOT').width + 10 : 0;
  const pad = 6, gap = 6, h = fs + 9;
  const w = pad + botW + (botW && (nameW || lvlW) ? gap : 0) + nameW + (nameW && lvlW ? gap : 0) + lvlW + pad;
  const x = Math.round(a.x - w / 2), y = Math.round(a.y - h - 4);
  roundRect(ctx, x, y, w, h, 8); ctx.fillStyle = PAL.plate; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = pl.kind === 'me' ? PAL.gold : badge === 'rebuilding' ? PAL.torch : PAL.goldDark; ctx.stroke();
  let cx = x + pad;
  if (botW) {
    roundRect(ctx, cx, y + 4, botW, h - 8, 5); ctx.fillStyle = PAL.danger; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('BOT', cx + 5, y + h / 2 + 0.5); cx += botW + (nameW || lvlW ? gap : 0);
  }
  if (name) { ctx.fillStyle = PAL.cream; ctx.fillText(name, cx, y + h / 2 + 0.5); cx += nameW + gap; }
  if (lvl) { ctx.fillStyle = PAL.gold; ctx.fillText(lvl, cx, y + h / 2 + 0.5); }
  if (badge === 'rebuilding' && !small) { ctx.font = `800 ${fs - 1}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = PAL.torch; ctx.lineWidth = 3; ctx.strokeStyle = PAL.ink; ctx.strokeText('yeniden inşa', a.x, y - 8); ctx.fillText('yeniden inşa', a.x, y - 8); ctx.textAlign = 'left'; }
}

function drawShield(ctx: Ctx, cam: IsoCamera, p: Placed, st: DrawState): void {
  const a = cam.project(p.rect.x + p.rect.w - 0.5, p.rect.y + 0.5, 0), s = Math.max(10, cam.scale * 0.62);
  const bob = st.reduced ? 0 : Math.sin(st.t * 2.2 + p.seed % 3) * 1.5;
  const x = a.x, y = a.y - s * 0.7 + bob;
  ctx.beginPath(); ctx.moveTo(x - s * 0.5, y - s * 0.55); ctx.lineTo(x + s * 0.5, y - s * 0.55); ctx.lineTo(x + s * 0.5, y + s * 0.05); ctx.quadraticCurveTo(x + s * 0.4, y + s * 0.55, x, y + s * 0.75); ctx.quadraticCurveTo(x - s * 0.4, y + s * 0.55, x - s * 0.5, y + s * 0.05); ctx.closePath();
  ctx.fillStyle = PAL.moon; ctx.fill(); ctx.lineWidth = Math.max(1.5, s * 0.12); ctx.strokeStyle = PAL.ink; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - s * 0.4); ctx.lineTo(x, y + s * 0.5); ctx.moveTo(x - s * 0.32, y - s * 0.05); ctx.lineTo(x + s * 0.32, y - s * 0.05); ctx.strokeStyle = '#eaf4ff'; ctx.lineWidth = Math.max(1.2, s * 0.09); ctx.stroke();
}

/* ───────────── Ana çizim ───────────── */

export function drawWorld(ctx: Ctx, cam: IsoCamera, visible: readonly Placed[], st: DrawState): void {
  ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, st.w, st.h);
  drawRoads(ctx, cam, visible);
  const order = drawOrder(cam, visible);
  for (const p of order) drawGround(ctx, cam, p, st);            // zeminler önce: yapı gölgesi komşu zemine taşabilir
  for (const f of st.flashes ?? []) { const fp = order.find(q => q.plot.id === f.id); if (fp) drawBuyFlash(ctx, cam, fp.rect, f.age); }
  for (const p of order) if (p.plot.kind === 'empty') drawPlotMark(ctx, cam, p, st);   // kilit/fiyat: komşu zemin örtmesin diye ayrı geçiş
  for (const p of order) {
    if (p.plot.kind === 'me' || p.plot.kind === 'bot') drawBuilding(ctx, cam, p, st);
    if (p.plot.kind === 'me' && st.protectedMe) drawShield(ctx, cam, p, st);
  }
  for (const p of order) drawPlate(ctx, cam, p, st);
  // uzaklaştıkça sis: kenarlar #1B1626 alfa 0.5
  const R = Math.hypot(st.w, st.h) / 2, fog = ctx.createRadialGradient(st.w / 2, st.h / 2, R * 0.45, st.w / 2, st.h / 2, R);
  fog.addColorStop(0, 'rgba(27,22,38,0)'); fog.addColorStop(1, `rgba(27,22,38,${FOG_ALPHA})`);
  ctx.fillStyle = fog; ctx.fillRect(0, 0, st.w, st.h);
}

export const PLOT_WORLD_SIZE = PLOT_SIZE;
