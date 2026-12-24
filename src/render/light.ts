import { makeCanvas } from './ink';

/**
 * Cheap light for Canvas 2D: every glow and soft shadow is one small prerendered sprite that is
 * scaled and blended, so no gradients or blurs are built while the game is running.
 */
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(rgb: string, soft: number): HTMLCanvasElement {
  const key = rgb + soft;
  let c = sprites.get(key);
  if (c) return c;
  const [cv, x] = makeCanvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(soft, `rgba(${rgb},0.42)`); g.addColorStop(0.7, `rgba(${rgb},0.1)`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  c = cv; sprites.set(key, c);
  return c;
}

export const LIGHT = { fire: '255,150,60', warm: '255,206,120', sun: '255,232,176', cold: '170,215,255', acid: '170,235,90', red: '255,70,50', white: '255,250,235' };

/** Additive light pool. */
export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number, squash = 1) {
  if (a <= 0.01 || r <= 0) return;
  const ga = ctx.globalAlpha, op = ctx.globalCompositeOperation;
  ctx.globalAlpha = Math.min(1, a) * ga; ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(sprite(rgb, 0.3), x - r, y - r * squash, r * 2, r * 2 * squash);
  ctx.globalAlpha = ga; ctx.globalCompositeOperation = op;
}

/** Soft contact shadow lying on a surface. */
export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a: number) {
  const ga = ctx.globalAlpha;
  ctx.globalAlpha = Math.min(1, a) * ga;
  ctx.drawImage(sprite('24,12,16', 0.5), x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = ga;
}
