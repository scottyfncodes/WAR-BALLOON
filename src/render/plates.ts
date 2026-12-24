import { P } from './palette';
import { makeCanvas, pen, grain, daub } from './ink';
import { mix } from './paint';
import { Engine } from '../core/engine';
import { RNG } from '../core/math';

type Ctx = CanvasRenderingContext2D;
/**
 * Instrument-maker's kit: parchment sheets, leather-and-brass plates and enamel buttons.
 * Every piece is painted once at screen resolution and kept, so rich panels cost one drawImage.
 */
const cache = new Map<string, { c: HTMLCanvasElement; px: number }>();
const MAX_PX = 7e6;
let total = 0, res = 0;
const PAD = 14;

function cached(ctx: Ctx, key: string, x: number, y: number, w: number, h: number, paint: (x: Ctx) => void) {
  const k = Math.min(2, Math.ceil(Engine.scale * Engine.dpr * 4) / 4);
  if (k !== res) { cache.clear(); total = 0; res = k; }
  w = Math.round(w); h = Math.round(h);
  const id = `${key}|${w}|${h}`;
  let e = cache.get(id);
  if (!e) {
    const [c, q] = makeCanvas((w + PAD * 2) * k, (h + PAD * 2) * k);
    q.scale(k, k); q.translate(PAD, PAD);
    const { ctx: pc, amp, seed } = pen; pen.use(q, 0); paint(q); pen.use(pc ?? ctx, amp, seed);
    e = { c, px: c.width * c.height }; total += e.px;
    for (const [old, v] of cache) { if (total <= MAX_PX) break; cache.delete(old); total -= v.px; }
  } else cache.delete(id); // re-inserted below: most recently used last
  cache.set(id, e);
  ctx.drawImage(e.c, x - PAD, y - PAD, w + PAD * 2, h + PAD * 2);
}

const brass = (q: Ctx, y0: number, y1: number) => { const g = q.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#f6dd90'); g.addColorStop(0.28, '#cf9f42'); g.addColorStop(0.62, '#8d6322'); g.addColorStop(1, '#c39238'); return g; };
const rivet = (q: Ctx, x: number, y: number, r = 2.2) => { q.fillStyle = 'rgba(20,10,8,0.6)'; q.beginPath(); q.arc(x + 0.5, y + 0.8, r + 0.7, 0, 7); q.fill(); q.fillStyle = P.brass; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); q.fillStyle = '#ffedb4'; q.beginPath(); q.arc(x - r * 0.3, y - r * 0.35, r * 0.42, 0, 7); q.fill(); };
const drop = (q: Ctx, x: number, y: number, w: number, h: number, r: number) => { q.save(); q.shadowColor = 'rgba(18,8,10,0.55)'; q.shadowBlur = 12; q.shadowOffsetY = 6; q.fillStyle = '#1a0f0c'; q.beginPath(); q.roundRect?.(x, y, w, h, r); if (!q.roundRect) q.rect(x, y, w, h); q.fill(); q.restore(); };

/** A sheet of heavy printed paper, foxed at the edges. */
export function parchment(ctx: Ctx, x: number, y: number, w: number, h: number, col: string = P.parchment) {
  cached(ctx, 'p' + col, x, y, w, h, (q) => {
    const rng = new RNG(Math.round(w * 7 + h * 3)), pts: number[][] = [], st = 26;
    const edge = (x0: number, y0: number, x1: number, y1: number) => { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / st)); for (let i = 0; i < n; i++) { const u = i / n; pts.push([x0 + (x1 - x0) * u + rng.range(-0.9, 0.9), y0 + (y1 - y0) * u + rng.range(-0.9, 0.9)]); } };
    edge(1, 1, w - 1, 1); edge(w - 1, 1, w - 1, h - 1); edge(w - 1, h - 1, 1, h - 1); edge(1, h - 1, 1, 1);
    drop(q, 2, 2, w - 4, h - 4, 3);
    q.save(); pen.begin().poly(pts).fill(col).clip();
    const g = q.createLinearGradient(0, 0, w * 0.5, h); g.addColorStop(0, 'rgba(255,252,236,0.65)'); g.addColorStop(0.45, 'rgba(255,248,224,0)'); g.addColorStop(1, 'rgba(150,96,48,0.2)'); q.fillStyle = g; q.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 5200 + 3; i++) daub(q, rng.range(0, w), rng.range(0, h), rng.range(30, 90), rng.chance(0.5) ? '#fffaf0' : '#c79a5c', 0.045, rng.next() * 999);
    // age creeps in from the edges
    for (const [a, b, c, d, x0, y0, x1, y1] of [[0, 0, 0, 18, 0, 0, w, 18], [0, h, 0, h - 24, 0, h - 24, w, 24], [0, 0, 18, 0, 0, 0, 18, h], [w, 0, w - 22, 0, w - 22, 0, 22, h]]) { const e = q.createLinearGradient(a, b, c, d); e.addColorStop(0, 'rgba(120,70,30,0.34)'); e.addColorStop(1, 'rgba(120,70,30,0)'); q.fillStyle = e; q.fillRect(x0, y0, x1, y1); }
    q.globalAlpha = 0.8; q.fillStyle = q.createPattern(grain(), 'repeat')!; q.fillRect(0, 0, w, h); q.globalAlpha = 1;
    q.restore();
    pen.begin().poly(pts).stroke(2.6);
    if (w > 120 && h > 80) { q.strokeStyle = 'rgba(94,59,26,0.3)'; q.lineWidth = 1; q.strokeRect(5.5, 5.5, w - 11, h - 11); }
  });
}

/** Oiled leather screwed into a brass frame: the cockpit's own furniture. */
export function leather(ctx: Ctx, x: number, y: number, w: number, h: number) {
  cached(ctx, 'l', x, y, w, h, (q) => {
    const r = Math.min(10, h * 0.28);
    drop(q, 0, 0, w, h, r);
    pen.begin().rrect(0, 0, w, h, r).ink(brass(q, 0, h), 2.4);
    pen.begin().rrect(3, 3, w - 6, h - 6, r - 2).fill('#241510');
    q.save(); pen.begin().rrect(4, 4, w - 8, h - 8, r - 3).clip();
    const g = q.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a3d2c'); g.addColorStop(0.3, '#432c20'); g.addColorStop(1, '#2c1c15'); q.fillStyle = g; q.fillRect(0, 0, w, h);
    const rng = new RNG(Math.round(w + h * 5)); for (let i = 0; i < (w * h) / 900; i++) daub(q, rng.range(0, w), rng.range(0, h), rng.range(4, 15), rng.chance(0.5) ? '#7a563c' : '#1c100c', 0.12, rng.next() * 999);
    q.globalAlpha = 0.9; q.fillStyle = q.createPattern(grain(), 'repeat')!; q.fillRect(0, 0, w, h); q.globalAlpha = 1;
    q.fillStyle = 'rgba(12,6,6,0.45)'; q.fillRect(0, 0, w, 6); q.restore();
    if (h > 44 && w > 80) for (const [a, b] of [[8.5, 8.5], [w - 8.5, 8.5], [8.5, h - 8.5], [w - 8.5, h - 8.5]]) rivet(q, a, b, 1.8);
  });
}

export type FaceStyle = 'brass' | 'paper' | 'red' | 'teal' | 'olive' | 'ghost' | 'off';
const FACE: Record<FaceStyle, [string, string]> = { brass: ['#e2ae48', '#a8741f'], paper: ['#f6e6c2', '#d3b581'], red: ['#cf4d40', '#8e2a24'], teal: ['#479099', '#28585f'], olive: ['#8c9244', '#5a5f28'], ghost: ['#4b3427', '#2b1b14'], off: ['#c9b48a', '#a68f68'] };

/** Enamel key seated in a brass collar. `down` sinks it into the housing. */
export function buttonFace(ctx: Ctx, w: number, h: number, style: FaceStyle, down: boolean) {
  cached(ctx, `b${style}${down ? 1 : 0}`, 0, 0, w, h, (q) => {
    const r = Math.min(13, h * 0.34), dy = down ? 3 : 0, [a, b] = FACE[style];
    q.save(); q.fillStyle = 'rgba(16,8,8,0.35)'; pen.begin().rrect(1, 7, w - 2, h + 1, r).fill('rgba(16,8,8,0.35)'); q.restore();
    pen.begin().rrect(0, 4, w, h, r).fill(P.ink);
    pen.begin().rrect(0, dy, w, h, r).ink(style === 'off' ? '#8b7858' : brass(q, dy, dy + h), 2.4);
    const ix = 4, iy = dy + 4, iw = w - 8, ih = h - 9;
    pen.begin().rrect(ix - 0.8, iy - 0.8, iw + 1.6, ih + 1.6, r - 3).fill('rgba(36,18,12,0.85)');
    q.save(); pen.begin().rrect(ix, iy, iw, ih, r - 3.5).clip();
    const g = q.createLinearGradient(0, iy, 0, iy + ih); g.addColorStop(0, mix(a, '#ffffff', 0.12)); g.addColorStop(0.5, a); g.addColorStop(1, b); q.fillStyle = g; q.fillRect(ix, iy, iw, ih);
    if (style !== 'off') { // glaze
      q.fillStyle = style === 'ghost' ? 'rgba(255,240,205,0.1)' : 'rgba(255,252,236,0.26)'; q.beginPath(); q.moveTo(ix, iy); q.lineTo(ix + iw, iy); q.lineTo(ix + iw, iy + ih * 0.3); q.quadraticCurveTo(ix + iw / 2, iy + ih * 0.52, ix, iy + ih * 0.3); q.fill();
      q.fillStyle = 'rgba(255,252,236,0.5)'; q.fillRect(ix + 6, iy + 1.4, iw - 12, 1.3);
      q.fillStyle = 'rgba(20,8,10,0.25)'; q.fillRect(ix, iy + ih - 3, iw, 3);
    }
    q.globalAlpha = 0.5; q.fillStyle = q.createPattern(grain(), 'repeat')!; q.fillRect(0, 0, w, h + 8); q.globalAlpha = 1; q.restore();
  });
}

/** Round enamel plunger for the thumbs. Centre at 0,0. */
export function knob(ctx: Ctx, r: number, col: string) {
  const d = r * 2;
  cached(ctx, 'k' + col, -r, -r, d, d, (q) => {
    q.translate(r, r);
    q.fillStyle = 'rgba(16,8,8,0.35)'; q.beginPath(); q.arc(0, 7, r + 1, 0, 7); q.fill();
    pen.begin().ell(0, 4, r, r).fill(P.ink); pen.begin().ell(0, 0, r - 1, r - 1).ink(brass(q, -r, r), 2.6);
    q.strokeStyle = 'rgba(70,40,14,0.55)'; q.lineWidth = 1.2; for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; q.beginPath(); q.moveTo(Math.cos(a) * (r - 2.6), Math.sin(a) * (r - 2.6)); q.lineTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5)); q.stroke(); } // knurled
    const ir = r * 0.86; q.fillStyle = 'rgba(30,14,10,0.9)'; q.beginPath(); q.arc(0, 0, ir + 1.4, 0, 7); q.fill();
    const g = q.createRadialGradient(-ir * 0.35, -ir * 0.45, ir * 0.1, 0, 0, ir); g.addColorStop(0, mix(col, '#fff4d8', 0.42)); g.addColorStop(0.45, col); g.addColorStop(1, mix(col, '#1c0c10', 0.42)); q.fillStyle = g; q.beginPath(); q.arc(0, 0, ir, 0, 7); q.fill();
    q.save(); q.beginPath(); q.arc(0, 0, ir - 2, 0, 7); q.clip(); q.fillStyle = 'rgba(255,252,236,0.22)'; q.beginPath(); q.ellipse(-ir * 0.1, -ir * 0.62, ir * 0.82, ir * 0.42, -0.1, 0, 7); q.fill(); q.restore();
    q.strokeStyle = 'rgba(255,240,205,0.35)'; q.lineWidth = 1.6; q.beginPath(); q.arc(0, 0, ir - 2.4, 0.5, 2.3); q.stroke();
  });
}

/** Glass tube gauge in a brass sleeve. k = 0..1 */
export function tube(ctx: Ctx, x: number, y: number, w: number, h: number, k: number, col: string) {
  cached(ctx, 'tube', x, y, w, h, (q) => {
    pen.begin().rrect(-2, -2, w + 4, h + 4, (h + 4) / 2).ink(brass(q, -2, h + 2), 1.6);
    pen.begin().rrect(0, 0, w, h, h / 2).fill('#170d0c'); q.fillStyle = 'rgba(255,240,205,0.08)'; q.fillRect(h / 2, h * 0.55, w - h, h * 0.3);
  });
  if (k > 0.01) {
    const fw = Math.max(h * 0.9, w * k);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, fw, h); ctx.clip();
    ctx.fillStyle = col; roundBar(ctx, x + 1, y + 1, fw - 2, h - 2); ctx.fill();
    ctx.fillStyle = 'rgba(20,8,10,0.28)'; ctx.fillRect(x, y + h * 0.62, fw, h);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,252,236,0.5)'; ctx.fillRect(x + h * 0.4, y + h * 0.2, w - h * 0.8, 1.3);
  ctx.fillStyle = 'rgba(20,8,10,0.45)'; for (let i = 1; i < 4; i++) ctx.fillRect(x + (w * i) / 4, y + 1, 1, h * 0.36);
}
function roundBar(ctx: Ctx, x: number, y: number, w: number, h: number) { const r = Math.min(h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

/** Vertical brass altimeter: sky, low air, and the zone where hands reach. lowK/gripK are fractions from the top. */
export function altimeterFace(ctx: Ctx, x: number, y: number, w: number, h: number, lowK: number, gripK: number) {
  const bucket = (v: number) => Math.round(v * 24) / 24; // repaint only when the ground under you really changes
  const l = bucket(lowK), c = bucket(gripK);
  cached(ctx, `alt${l.toFixed(2)}${c.toFixed(2)}`, x, y, w, h, (q) => {
    drop(q, -5, -7, w + 10, h + 14, 9);
    pen.begin().rrect(-5, -7, w + 10, h + 14, 9).ink(brass(q, -7, h + 7), 2.2); rivet(q, w / 2, -3.4, 1.4); rivet(q, w / 2, h + 3.4, 1.4);
    q.save(); pen.begin().rrect(0, 0, w, h, 4).fill('#170d0c').clip();
    const band = (a: number, b: number, c0: string, c1: string) => { const g = q.createLinearGradient(0, a * h, 0, b * h); g.addColorStop(0, c0); g.addColorStop(1, c1); q.fillStyle = g; q.fillRect(0, a * h, w, (b - a) * h + 1); };
    band(0, l, '#3f7d96', '#8fc0bd'); band(l, c, '#e9c36a', '#d98b35'); band(c, 1, '#cf4a34', '#7c211c');
    q.fillStyle = 'rgba(36,18,12,0.7)'; for (let i = 1; i < 16; i++) q.fillRect(0, (i / 16) * h, i % 4 ? 4 : 8, 1.2);
    q.fillStyle = 'rgba(20,8,10,0.3)'; q.fillRect(w - 4, 0, 4, h); q.fillStyle = 'rgba(255,252,236,0.3)'; q.fillRect(1.6, 0, 1.8, h); q.fillStyle = 'rgba(20,8,10,0.4)'; q.fillRect(0, 0, w, 3); q.restore();
  });
}
