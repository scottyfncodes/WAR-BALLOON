import { makeCanvas } from './ink';
import { RNG, lerp } from '../core/math';

/** Mix two hex colors. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(lerp(pa & 255, pb & 255, t));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

export interface SkyStyle {
  top: string; mid: string; horizon: string; sun: string; glow: string; cloud: string; cloudShade: string;
  /** where the light hangs (fractions of the screen) and how big it is */
  sunX: number; sunY: number; sunR: number;
  /** sun = shafts of light, smog = a flat disc in the murk, moon = cratered, with stars */
  kind: 'sun' | 'smog' | 'moon';
}

/** #rrggbb -> rgba() */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Painted sky backdrop (screen-space, prerendered). */
export function paintSky(W: number, H: number, st: SkyStyle, seed = 3): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, H);
  const rng = new RNG(seed);
  const g = x.createLinearGradient(0, 0, 0, H * 0.92);
  g.addColorStop(0, st.top); g.addColorStop(0.42, st.mid); g.addColorStop(0.78, st.horizon); g.addColorStop(1, st.glow);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // gouache strokes that break the gradient
  for (let i = 0; i < 200; i++) {
    const y = rng.range(0, H), t = y / H;
    const col = t < 0.42 ? mix(st.top, st.mid, t / 0.42) : mix(st.mid, st.horizon, (t - 0.42) / 0.58);
    x.globalAlpha = 0.16; x.fillStyle = mix(col, rng.chance(0.55) ? st.sun : st.top, 0.14);
    x.beginPath(); x.ellipse(rng.range(0, W), y, rng.range(60, 240), rng.range(2, 8), rng.range(-0.03, 0.03), 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  const sx = W * st.sunX, sy = H * st.sunY, r = st.sunR;
  if (st.kind === 'moon') for (let i = 0; i < 90; i++) {
    x.fillStyle = `rgba(255,248,230,${rng.range(0.15, 0.8)})`; const q = rng.chance(0.12) ? 1.7 : rng.range(0.5, 1.1);
    x.beginPath(); x.arc(rng.range(0, W), rng.range(0, H * 0.55), q, 0, 7); x.fill();
  }
  // broad bloom, then a tight one
  for (const [rad, a] of [[r * 9, 0.5], [r * 3.6, 0.6]]) {
    const b = x.createRadialGradient(sx, sy, r * 0.4, sx, sy, rad);
    b.addColorStop(0, alpha(st.sun, a)); b.addColorStop(0.4, alpha(st.sun, a * 0.3)); b.addColorStop(1, alpha(st.sun, 0));
    x.fillStyle = b; x.fillRect(0, 0, W, H);
  }
  // theatrical shafts of light
  if (st.kind === 'sun') {
    const rg = x.createRadialGradient(sx, sy, r, sx, sy, W * 0.62);
    rg.addColorStop(0, alpha(st.sun, 0.26)); rg.addColorStop(1, alpha(st.sun, 0));
    x.fillStyle = rg;
    let a = rng.range(0, 0.4);
    while (a < Math.PI * 2) {
      const w = rng.range(0.04, 0.13);
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * W, sy + Math.sin(a) * W); x.lineTo(sx + Math.cos(a + w) * W, sy + Math.sin(a + w) * W); x.closePath(); x.fill();
      a += w + rng.range(0.12, 0.3);
    }
  }
  x.fillStyle = mix(st.sun, '#ffffff', st.kind === 'smog' ? 0.1 : 0.45); x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill();
  if (st.kind === 'moon') {
    x.save(); x.clip(); x.fillStyle = alpha(st.mid, 0.35);
    for (const [dx, dy, q] of [[-0.35, -0.2, 0.26], [0.3, 0.25, 0.34], [0.2, -0.45, 0.15], [-0.25, 0.45, 0.18], [0.62, -0.1, 0.13]]) { x.beginPath(); x.arc(sx + dx * r, sy + dy * r, q * r, 0, 7); x.fill(); }
    x.beginPath(); x.rect(sx - r * 2, sy - r * 2, r * 4, r * 4); x.arc(sx - r * 0.22, sy - r * 0.18, r, 0, Math.PI * 2, true); x.fillStyle = alpha(st.top, 0.45); x.fill('evenodd');
    x.restore();
  }
  // long lit cirrus, then cumulus stacked on the horizon and sinking into the haze
  for (let i = 0; i < 16; i++) {
    const y = rng.range(H * 0.1, H * 0.55), w = rng.range(90, 300), cx = rng.range(-50, W + 50);
    x.globalAlpha = rng.range(0.1, 0.26); x.fillStyle = mix(st.cloud, st.sun, 0.5);
    x.beginPath(); x.moveTo(cx - w, y); x.quadraticCurveTo(cx, y - rng.range(4, 12), cx + w, y - rng.range(-4, 4)); x.quadraticCurveTo(cx, y + rng.range(0, 4), cx - w, y); x.fill();
  }
  for (let i = 0; i < 7; i++) {
    const s = rng.range(60, 120), spr = cloudSprite(s, st, seed * 31 + i * 7, 0.45);
    x.globalAlpha = 0.6; x.drawImage(spr, (i / 6) * W - spr.width / 2 + rng.range(-40, 40), H * 0.72 - spr.height + rng.range(-24, 20));
  }
  x.globalAlpha = 1;
  const hz = x.createLinearGradient(0, H * 0.45, 0, H * 0.85); hz.addColorStop(0, alpha(st.horizon, 0)); hz.addColorStop(1, alpha(st.horizon, 0.8));
  x.fillStyle = hz; x.fillRect(0, H * 0.45, W, H);
  return c;
}

/** One solid cumulus: a single silhouette, modelled by the light from the upper left. `far` fades it into the sky. */
export function cloudSprite(size: number, st: SkyStyle, seed: number, far = 0): HTMLCanvasElement {
  const [c, x] = makeCanvas(size * 3, size * 1.5);
  const rng = new RNG(Math.floor(seed) + 1);
  const cx = size * 1.5, base = size * 1.16;
  const puffs: number[][] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1, hump = Math.pow(1 - u * u, 0.7);
    const r = size * (0.16 + 0.24 * hump) * rng.range(0.8, 1.15);
    puffs.push([cx + u * size * 1.12, base - r * 0.72, r]);
    if (hump > 0.45) puffs.push([cx + u * size * 0.8 + rng.range(-8, 8), base - size * (0.3 + 0.26 * hump * rng.range(0.7, 1.2)), r * rng.range(0.7, 0.95)]);
  }
  const lit = mix(st.cloud, st.horizon, far), dark = mix(st.cloudShade, st.horizon, far);
  x.fillStyle = dark;
  for (const [px, py, r] of puffs) { x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'source-atop';
  for (const [px, py, r] of puffs.sort((a, b) => b[1] - a[1])) {
    const g = x.createRadialGradient(px - r * 0.45, py - r * 0.5, r * 0.1, px - r * 0.1, py - r * 0.1, r * 1.12);
    g.addColorStop(0, mix(lit, '#ffffff', 0.55 * (1 - far))); g.addColorStop(0.5, alpha(lit, 0.95)); g.addColorStop(0.8, alpha(mix(lit, dark, 0.6), 0.55)); g.addColorStop(1, alpha(dark, 0));
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  const sh = x.createLinearGradient(0, base - size * 0.5, 0, base); sh.addColorStop(0, alpha(dark, 0)); sh.addColorStop(1, alpha(dark, 0.9));
  x.fillStyle = sh; x.fillRect(0, 0, c.width, c.height);
  // flat, dissolving underside
  x.globalCompositeOperation = 'destination-out';
  const cut = x.createLinearGradient(0, base - size * 0.16, 0, base + size * 0.04); cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = cut; x.fillRect(0, base - size * 0.16, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/** Lens: warm spill from the light side, cool falloff in the corners (screen space, prerendered). */
export function paintLens(W: number, H: number, st: SkyStyle): HTMLCanvasElement {
  const [c, x] = makeCanvas(W / 2, H / 2);
  x.scale(0.5, 0.5);
  const g = x.createRadialGradient(W * 0.46, H * 0.5, H * 0.42, W * 0.5, H * 0.5, W * 0.72);
  const edge = mix(st.top, '#1a0c10', 0.72);
  g.addColorStop(0, alpha(edge, 0)); g.addColorStop(0.55, alpha(edge, 0.16)); g.addColorStop(1, alpha(edge, 0.62));
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const l = x.createRadialGradient(W * st.sunX, H * st.sunY, 10, W * st.sunX, H * st.sunY, W * 0.5);
  l.addColorStop(0, alpha(st.sun, 0.2)); l.addColorStop(1, alpha(st.sun, 0));
  x.fillStyle = l; x.fillRect(0, 0, W, H);
  return c;
}
