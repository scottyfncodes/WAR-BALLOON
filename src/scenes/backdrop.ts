import { paintSky, cloudSprite, paintLens, mix, alpha } from '../render/paint';
import { paintBiomeLayer, type LayerKind } from '../render/biomeArt';
import { glow, shadow, LIGHT } from '../render/light';
import { calmFx } from '../core/save';
import { grain, makeCanvas } from '../render/ink';
import { RNG } from '../core/math';
import { BIOMES, type Biome } from '../game/biomes';

type Img = HTMLCanvasElement;
interface BiomeCache { W: number; sky: Img; lens: Img; layers: { c: Img; f: number; base: number; under: string }[]; fore: Img; clouds: { c: Img; x: number; y: number; speed: number; f: number }[]; }
const caches = new Map<string, BiomeCache>();
let grainPat: CanvasPattern | null = null;
/** far skyline -> near set pieces: strip width, height, parallax factor, ground line */
const PLANES: [LayerKind, number, number, number, number][] = [['far', 1300, 310, 0.06, 452], ['dist', 1400, 290, 0.15, 470], ['mid', 1700, 330, 0.3, 492], ['near', 1600, 230, 0.56, 520]];

function ensure(b: Biome, W: number, H: number): BiomeCache {
  let c = caches.get(b.id);
  if (c && c.W === W) return c;
  // keep memory in check on phones: only hold two biomes at once
  if (!c && caches.size >= 2) { const first = caches.keys().next().value as string; caches.delete(first); }
  const foot = mix(b.sky.horizon, b.sky.glow, 0.25);
  const layers = c?.layers ?? PLANES.map(([kind, w, h, f, base], i) => ({ c: paintBiomeLayer(b, kind, w, h, 5 + i * 4), f, base, under: mix(foot, b.ground.deep, i * 0.22) }));
  let clouds = c?.clouds;
  if (!clouds) {
    const rng = new RNG(77 + b.id.length);
    clouds = [];
    const n = b.art === 'flood' || b.art === 'ash' ? 6 : 4;
    for (let i = 0; i < n; i++) clouds.push({ c: cloudSprite(rng.range(45, b.art === 'flood' ? 110 : 85), b.sky, i * 31 + 7), x: i * 450 + rng.range(0, 200), y: rng.range(-10, 110), speed: rng.range(4, 12), f: rng.range(0.03, 0.05) });
  }
  c = { W, sky: paintSky(W, H, b.sky, 3 + b.id.length), lens: paintLens(W, H, b.sky), layers, clouds, fore: c?.fore ?? paintBiomeLayer(b, 'fore', 1500, 60, 31) };
  caches.set(b.id, c);
  return c;
}

function tile(ctx: CanvasRenderingContext2D, c: Img, scroll: number, y: number, W: number) {
  const tw = c.width; let ox = -(scroll % tw); if (ox > 0) ox -= tw;
  for (let x = ox; x < W; x += tw) ctx.drawImage(c, Math.round(x), y);
}

/** What moves in the distance: birds, chimney smoke, searchlights, lightning. Each region has its own habit. */
function drawLife(ctx: CanvasRenderingContext2D, W: number, H: number, b: Biome, camX: number, t: number) {
  ctx.save();
  if (b.art === 'ash') { // furnace smoke leaning on the wind
    for (let s = 0; s < 4; s++) {
      const bx = ((s * 380 + 90 - camX * 0.06) % (W + 400) + W + 400) % (W + 400) - 160;
      for (let k = 0; k < 9; k++) { const u = ((t * 0.05 + k / 9 + s * 0.13) % 1); const r = 16 + u * 74; shadow(ctx, bx + u * 190 + Math.sin(u * 9 + s) * 7, H * 0.36 - u * 130 + s * 14, r, r, 0.5 * Math.sin(Math.min(1, u * 5) * 1.57) * (1 - u)); }
    }
  } else if (b.art === 'frozen') { // searchlights still sweeping
    ctx.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 2; s++) {
      const bx = ((s * 640 + 260 - camX * 0.15) % (W + 300) + W + 300) % (W + 300) - 150, a = -1.57 + Math.sin(t * 0.22 + s * 2.4) * 0.62, L = 520;
      const g = ctx.createLinearGradient(bx, H * 0.8, bx + Math.cos(a) * L, H * 0.8 + Math.sin(a) * L); g.addColorStop(0, 'rgba(235,245,255,0.26)'); g.addColorStop(1, 'rgba(235,245,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx, H * 0.8); ctx.lineTo(bx + Math.cos(a - 0.07) * L, H * 0.8 + Math.sin(a - 0.07) * L); ctx.lineTo(bx + Math.cos(a + 0.07) * L, H * 0.8 + Math.sin(a + 0.07) * L); ctx.fill();
    }
  } else if (b.art === 'flood') { // sheet lightning inside the cloud, well apart, and none with calm effects
    const u = (t % 11) / 11;
    if (!calmFx() && u < 0.05) { const a = Math.sin((u / 0.05) * Math.PI); glow(ctx, W * (0.55 + 0.35 * Math.sin(Math.floor(t / 11) * 2.7)), H * 0.2, 300, LIGHT.cold, 0.5 * a, 0.6); }
  }
  if (b.art !== 'ash' && b.art !== 'frozen') { // crows, or whatever is left of the pigeons
    ctx.strokeStyle = alpha(mix(b.sky.top, '#1a1018', 0.5), 0.75); ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (let f = 0; f < 2; f++) {
      const span = W + 500, fx = ((f * 700 + t * (15 + f * 6) - camX * 0.08) % span + span) % span - 120, fy = H * (0.2 + f * 0.13) + Math.sin(t * 0.3 + f) * 12;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) { const x = fx - Math.abs(k - 2) * 17 + (k > 2 ? -7 : 0), y = fy + (k - 2) * 10 + Math.sin(t * 1.3 + k) * 3, w = Math.sin(t * 8 + k * 1.7 + f) * 3.4; ctx.moveTo(x - 6, y - w); ctx.quadraticCurveTo(x - 2, y - 2, x, y); ctx.quadraticCurveTo(x + 2, y - 2, x + 6, y - w); }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Painted parallax backdrop. camX/camY are world camera offsets. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number, camX: number, camY: number, t: number, opts: { biome?: Biome } = {}) {
  const b = opts.biome ?? BIOMES.suburbs;
  const c = ensure(b, W, H);
  ctx.drawImage(c.sky, 0, Math.max(-40, Math.min(0, -camY * 0.02 - 20)), W, H + 40);
  const span = W + 700;
  for (const cl of c.clouds) {
    const x = ((cl.x - camX * cl.f + t * cl.speed) % span + span) % span - 350;
    ctx.drawImage(cl.c, x, cl.y - camY * 0.04);
  }
  drawLife(ctx, W, H, b, camX, t);
  for (const L of c.layers) {
    const bottom = Math.round(L.base - camY * L.f), top = bottom - L.c.height;
    if (top > H) continue;
    tile(ctx, L.c, camX * L.f, top, W);
    if (bottom < H) { ctx.fillStyle = L.under; ctx.fillRect(0, bottom - 1, W, H - bottom + 1); }
  }
}

/** Dark shapes between the lens and the stage. Only the very bottom of the frame. */
export function drawForeground(ctx: CanvasRenderingContext2D, W: number, H: number, camX: number, camY: number, b: Biome) {
  const c = ensure(b, W, H);
  const y = H - 46 + Math.max(0, -camY * 1.3); // sinks out of frame as you climb
  if (y < H) tile(ctx, c.fore, camX * 1.35, y, W);
}

/** Screen-space weather: sand, rain, spores, snow or ash. intensity 0..2 (storms). */
export function drawAmbient(ctx: CanvasRenderingContext2D, W: number, H: number, b: Biome, t: number, camX: number, intensity = 1, wind = 0) {
  if (b.ambient === 'none') return;
  const n = Math.floor((b.ambient === 'rain' ? 70 : 45) * intensity);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const seed = i * 97.13;
    const sp = 0.6 + (i % 7) / 7;
    switch (b.ambient) {
      case 'rain': {
        const x = ((seed * 13 - camX * 0.9 + t * (wind * 2 - 60) * sp) % (W + 40) + W + 40) % (W + 40) - 20;
        const y = ((seed * 7 + t * 620 * sp) % (H + 40)) - 20;
        ctx.strokeStyle = 'rgba(210,225,230,0.45)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4 - wind * 0.05, y + 16); ctx.stroke();
        break;
      }
      case 'snow': {
        const x = ((seed * 13 - camX * 0.7 + t * (wind + 20) * sp + Math.sin(t * 1.5 + i) * 20) % (W + 40) + W + 40) % (W + 40) - 20;
        const y = ((seed * 7 + t * 50 * sp) % (H + 40)) - 20;
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x, y, 1.5 + sp * 1.6, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'sand': {
        const x = ((seed * 13 - camX * 0.8 + t * (180 + wind * 3) * sp) % (W + 80) + W + 80) % (W + 80) - 40;
        const y = (seed * 7 + Math.sin(t * 2 + i) * 14) % H;
        ctx.strokeStyle = `rgba(230,190,130,${0.25 + 0.2 * sp})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14 * sp, y + 1); ctx.stroke();
        break;
      }
      case 'spores': {
        const x = ((seed * 13 - camX * 0.6 + t * 12 * sp + Math.sin(t * 0.8 + i) * 30) % (W + 40) + W + 40) % (W + 40) - 20;
        const y = ((seed * 7 - t * 14 * sp) % H + H) % H;
        ctx.fillStyle = i % 3 ? 'rgba(255,250,200,0.6)' : 'rgba(200,240,140,0.6)';
        ctx.beginPath(); ctx.arc(x, y, 1.5 + sp, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'ash': {
        const x = ((seed * 13 - camX * 0.7 + t * (wind + 10) * sp + Math.sin(t + i) * 16) % (W + 40) + W + 40) % (W + 40) - 20;
        const y = ((seed * 7 + t * 36 * sp) % (H + 20)) - 10;
        const ember = i % 6 === 0;
        ctx.fillStyle = ember ? `rgba(255,${140 + (i % 4) * 20},60,0.85)` : 'rgba(70,60,58,0.6)';
        ctx.beginPath(); ctx.arc(x, ember ? H - ((seed * 3 + t * 40 * sp) % H) : y, ember ? 1.8 : 2.2, 0, Math.PI * 2); ctx.fill();
        break;
      }
    }
  }
  ctx.restore();
}

let danger: { W: number; c: Img } | null = null;
/** The dead closing in: red pressed in from the edges, so the balloon itself stays clear. */
export function drawDanger(ctx: CanvasRenderingContext2D, W: number, H: number, a: number) {
  if (!danger || danger.W !== W) {
    const [c, x] = makeCanvas(W / 4, H / 4); const g = x.createRadialGradient(W / 8, H / 8, H * 0.09, W / 8, H / 8, W * 0.15);
    g.addColorStop(0, 'rgba(160,26,18,0)'); g.addColorStop(0.5, 'rgba(160,26,18,0.3)'); g.addColorStop(1, 'rgba(120,14,16,1)'); x.fillStyle = g; x.fillRect(0, 0, W, H); danger = { W, c };
  }
  ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.drawImage(danger.c, 0, 0, W, H); ctx.restore();
}

/** Lens and film: grade, vignette, grain. */
export function drawPost(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, b: Biome = BIOMES.suburbs) {
  ctx.drawImage(ensure(b, W, H).lens, 0, 0, W, H);
  if (!grainPat) grainPat = ctx.createPattern(grain(), 'repeat');
  if (grainPat) {
    ctx.save();
    const ox = Math.floor(t * 24) % 4 * 61, oy = Math.floor(t * 24) % 3 * 37;
    ctx.translate(-ox, -oy);
    ctx.globalAlpha = 0.55; ctx.fillStyle = grainPat; ctx.fillRect(0, 0, W + 256, H + 256);
    ctx.restore();
  }
  const fl = Math.sin(t * 50) * Math.sin(t * 13);
  if (fl > 0.85) { ctx.fillStyle = 'rgba(255,240,200,0.03)'; ctx.fillRect(0, 0, W, H); }
}
