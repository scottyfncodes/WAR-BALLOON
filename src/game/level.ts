import { P } from '../render/palette';
import { makeCanvas, pen } from '../render/ink';
import { mix, alpha } from '../render/paint';
import { paintStructure, structStyle } from '../render/architecture';
import { planStreet, paintProp, type Prop, type Light } from '../render/streetArt';
import { glow, LIGHT } from '../render/light';
import { RNG, noise1 } from '../core/math';
import { BIOMES, type Biome } from './biomes';
import { overlayBuilding } from '../render/biomeArt';

export const GROUND = 500;
export const CEILING = 50;
export const WORLD_BOTTOM = 560;

export interface Building { x: number; w: number; h: number; top: number; canvas: HTMLCanvasElement; pad: number; chimney?: boolean; id: number; kind?: string; }

export interface BuildingSpec { x: number; w: number; h: number; chimney?: boolean; kind?: string; }

const ART = 1.5; // prerender resolution multiplier for gameplay-layer art
const GTOP = GROUND - 170; // ground chunks are tall enough to carry street furniture

export class Terrain {
  length: number;
  buildings: Building[] = [];
  chunks: HTMLCanvasElement[] = [];
  chunkW = 1024;
  seed: number;
  biome: Biome;
  lava: [number, number][];
  props: Prop[] = [];
  lights: Light[] = [];
  constructor(length: number, seed: number, specs: BuildingSpec[], biome: Biome = BIOMES.suburbs, lava: [number, number][] = []) {
    this.length = length; this.seed = seed; this.biome = biome; this.lava = lava;
    const rng = new RNG(seed);
    specs.sort((a, b) => a.x - b.x).forEach((s, i) => this.addBuilding(s, rng, i));
    const street = planStreet(biome, this.buildings, (x) => this.groundY(x), seed);
    this.props = street.props; this.lights = street.lights;
    for (let cx = 0; cx < length + 200; cx += this.chunkW) this.chunks.push(this.paintChunk(cx));
  }
  groundY(x: number) { return GROUND - 10 - noise1(x / 140 + this.seed) * 22 - noise1(x / 37 + 9) * 6; }
  /** Highest solid surface under x (smallest y). */
  /** Ground or water surface, whichever is higher. */
  floorY(x: number) { const g = this.groundY(x); return this.biome.water !== undefined ? Math.min(g, this.biome.water) : g; }
  surfaceY(x: number) {
    let y = this.floorY(x);
    for (const b of this.buildings) if (x >= b.x && x <= b.x + b.w && b.top < y) y = b.top;
    return y;
  }
  lavaAt(x: number) { return this.lava.some(([a, w]) => x > a && x < a + w); }
  buildingAt(x: number, y: number) { for (const b of this.buildings) if (x >= b.x && x <= b.x + b.w && y >= b.top) return b; return null; }
  private addBuilding(s: BuildingSpec, rng: RNG, i: number) {
    const pad = 30;
    const base = Math.max(this.groundY(s.x), this.groundY(s.x + s.w), this.groundY(s.x + s.w / 2)) + 14; // sunk into rubble
    const h = base - (this.groundY(s.x + s.w / 2) - s.h);
    const pal = rng.pick(this.biome.buildings);
    const cw = s.w + pad * 2, ch = h + 120;
    const [c, x] = makeCanvas(cw * ART, ch * ART);
    x.scale(ART, ART);
    x.translate(pad, ch - 4);
    const style = structStyle(this.biome.art, s.kind, rng);
    paintStructure(x, { w: s.w, h, pal, seed: rng.int(1, 99999), style, art: this.biome.art, outline: 3, lod: 2 });
    if (style !== 'haven') overlayBuilding(x, this.biome, s.w, h, rng.int(0, 9999));
    pen.use(x, 0);
    // rooftop clutter (doesn't affect collision; sits on roof plane)
    if (s.kind === 'haven' || s.kind === 'outpost' || s.kind === 'beacon') { /* decorated live */ } else if (s.chimney) {
      const cx2 = s.w * 0.5 - 16;
      pen.begin().rect(cx2, -h - 70, 32, 66).ink('#7a4a38', 3);
      for (let yy = -h - 64; yy < -h - 6; yy += 10) { x.fillStyle = 'rgba(40,20,10,0.3)'; x.fillRect(cx2 + 2, yy, 28, 2); }
      pen.begin().rect(cx2 - 4, -h - 78, 40, 10).ink(P.rustDark, 3);
    } else {
      const r = rng.next();
      if (r < 0.3) { // rooftop shack door
        pen.begin().rect(s.w * 0.65, -h - 30, 26, 24).ink(pal[1], 2.5); pen.begin().rect(s.w * 0.65 + 8, -h - 22, 10, 16).ink('#2a2426', 1.5);
      } else if (r < 0.55) { // vent pipes
        pen.begin().rect(s.w * 0.2, -h - 20, 10, 16).ink(P.steel, 2); pen.begin().ell(s.w * 0.2 + 5, -h - 20, 7, 3).ink(P.steelDark, 2);
      } else if (r < 0.7) { // tiny garden of survivors past
        for (let k = 0; k < 4; k++) { x.fillStyle = k % 2 ? P.olive : P.oliveLight; x.beginPath(); x.ellipse(s.w * 0.3 + k * 9, -h - 9, 6, 7, 0, 0, Math.PI * 2); x.fill(); }
      }
    }
    // the wall sinks into its own shadow and a skirt of rubble
    const ao = x.createLinearGradient(0, -34, 0, 0); ao.addColorStop(0, 'rgba(20,8,18,0)'); ao.addColorStop(1, 'rgba(20,8,18,0.5)'); x.fillStyle = ao; x.fillRect(0, -34, s.w, 34);
    for (let k = 0; k < 6; k++) { const q = rng.range(-10, s.w), r = rng.range(5, 13); pen.begin().poly([[q - r, 3], [q - r * 0.4, -r * 0.8], [q + r * 0.5, -r * 0.6], [q + r, 3]]).ink(mix(pal[1], '#1a1014', 0.2), 1.8); x.fillStyle = 'rgba(255,240,205,0.3)'; x.beginPath(); x.moveTo(q - r * 0.8, 1); x.lineTo(q - r * 0.4, -r * 0.6); x.lineTo(q, -r * 0.55); x.lineTo(q - r * 0.3, 1); x.fill(); }
    const b: Building = { x: s.x, w: s.w, h, top: base - h, canvas: c, pad, chimney: s.chimney, id: i, kind: s.kind };
    this.buildings.push(b);
  }
  private paintChunk(cx: number): HTMLCanvasElement {
    const W = this.chunkW, top = GTOP, H = WORLD_BOTTOM - top + 20;
    const [c, x] = makeCanvas(W * ART, H * ART);
    x.scale(ART, ART);
    const rng = new RNG(this.seed * 31 + cx), art = this.biome.art, gp = this.biome.ground;
    pen.use(x, 0);
    const gy = (i: number) => this.groundY(cx + i) - top;
    /** a band that follows the lie of the land */
    const band = (d0: number, d1: number, col: string | CanvasGradient, wob = 0) => {
      x.beginPath(); for (let i = -8; i <= W + 8; i += 8) x.lineTo(i, gy(i) + d0);
      for (let i = W + 8; i >= -8; i -= 8) x.lineTo(i, gy(i) + d1 + (wob ? (noise1((cx + i) / 26 + d1) - 0.5) * wob : 0)); x.closePath(); x.fillStyle = col; x.fill();
    };
    // street furniture stands behind the kerb
    for (const p of this.props) { const px = p.x - cx; if (px < -70 || px > W + 70) continue; x.save(); x.translate(px, p.y - top + 3); x.rotate(p.tilt); paintProp(x, p, this.biome); x.restore(); }
    // soil in cross-section: strata, stones, and what got buried
    const g = x.createLinearGradient(0, GROUND - top - 30, 0, H); g.addColorStop(0, gp.mid); g.addColorStop(1, gp.deep);
    band(0, 200, g);
    x.save(); x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, gy(i)); x.lineTo(W, H); x.closePath(); x.clip();
    band(24, 36, alpha(mix(gp.mid, gp.deep, 0.75), 0.6), 14); band(46, 90, alpha(mix(gp.deep, '#120a10', 0.35), 0.75), 16);
    for (let i = 0; i < 46; i++) {
      const rx = rng.range(0, W), r = rng.range(3, 10), ry = gy(rx) + rng.range(20, 74), col = rng.pick(gp.bits);
      x.fillStyle = mix(col, gp.deep, 0.35); x.beginPath(); x.ellipse(rx, ry, r, r * 0.62, 0, 0, 7); x.fill();
      x.fillStyle = mix(col, '#fff0cc', 0.18); x.beginPath(); x.ellipse(rx - r * 0.16, ry - r * 0.18, r * 0.7, r * 0.34, 0, 0, 7); x.fill();
    }
    for (let i = 0; i < 4; i++) { // buried bones, bottles and pipes
      const px = rng.range(30, W - 30), py = gy(px) + rng.range(34, 56), q = rng.next();
      x.save(); x.translate(px, py); x.rotate(rng.range(-0.6, 0.6));
      if (q < 0.4) { const bone = mix('#e4d8bc', gp.deep, 0.25); pen.begin().m(-11, 0).l(11, 0).stroke(5.6, P.ink); for (const d of [-12, 12]) for (const e of [-2.4, 2.4]) pen.begin().ell(d, e, 3, 3).ink(bone, 1.4); pen.begin().m(-11, 0).l(11, 0).stroke(3.2, bone); }
      else { pen.begin().rect(-32, -5, 64, 10).ink(mix(q < 0.7 ? P.steelDark : P.rust, gp.deep, 0.25), 1.8); x.fillStyle = 'rgba(255,240,205,0.25)'; x.fillRect(-31, -3.6, 62, 2); pen.begin().rect(20, -7, 7, 14).ink(mix(P.rustDark, gp.deep, 0.2), 1.6); }
      x.restore();
    }
    x.restore();
    // the surface you would walk on
    if (art === 'dust') { band(0, 11, gp.top, 9); band(0, 3, '#f6d79a', 3); for (let i = 0; i < 40; i++) { const a = rng.range(0, W); x.strokeStyle = 'rgba(140,88,48,0.4)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(a, gy(a) + 7); x.quadraticCurveTo(a + 10, gy(a + 10) + 4, a + 22, gy(a + 22) + 7); x.stroke(); } }
    else if (art === 'frozen') { band(-3, 14, '#eef4f9', 14); band(-3, 1.5, '#ffffff', 3); band(9, 14, 'rgba(110,140,186,0.4)', 12); }
    else {
      const road = art === 'green' ? '#59603e' : gp.top;
      if (art === 'green') { band(0, 12, gp.top, 13); band(0, 4, '#86a648', 6); }
      else { band(0, 13, road); band(0, 2.6, mix(road, '#ffe6ba', 0.4)); band(12, 16, 'rgba(16,8,14,0.45)', 3); for (let i = rng.range(0, 30); i < W; i += rng.range(34, 70)) { x.strokeStyle = 'rgba(16,8,14,0.55)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(i, gy(i) + 1); x.lineTo(i + rng.range(-5, 5), gy(i) + 7); x.lineTo(i + rng.range(-7, 7), gy(i) + 13); x.stroke(); }
        if (art === 'city') for (let i = 12; i < W; i += 46) { x.strokeStyle = 'rgba(236,206,130,0.55)'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(i, gy(i) + 7.5); x.lineTo(i + 20, gy(i + 20) + 7.5); x.stroke(); }
        if (art === 'flood' || art === 'ash') for (let i = 0; i < 5; i++) { const a = rng.range(20, W - 90), w = rng.range(34, 74), col = art === 'flood' ? this.biome.sky.sun : this.biome.sky.horizon; x.fillStyle = alpha(mix(this.biome.sky.mid, col, 0.3), 0.9); x.beginPath(); x.moveTo(a, gy(a) + 3); for (let k = 0; k <= w; k += 8) x.lineTo(a + k, gy(a + k) + 3); x.quadraticCurveTo(a + w / 2, gy(a + w / 2) + 10, a, gy(a) + 3); x.fill(); x.fillStyle = alpha(col, 0.7); x.fillRect(a + w * 0.3, gy(a + w * 0.4) + 3.6, w * 0.26, 1.2); } // puddles holding the sky
      }
    }
    x.beginPath(); for (let i = -8; i <= W + 8; i += 8) x.lineTo(i, gy(i) + (art === 'frozen' ? -3 : 0)); x.lineWidth = 2.8; x.strokeStyle = gp.edge; x.stroke();
    // lava pools
    for (const [lx, lw] of this.lava) {
      if (lx + lw < cx || lx > cx + W) continue;
      const a = lx - cx, gy0 = this.groundY(lx + lw / 2) - top;
      const lg = x.createLinearGradient(0, gy0 - 6, 0, gy0 + 14); lg.addColorStop(0, '#ffd070'); lg.addColorStop(0.4, '#ff7a2a'); lg.addColorStop(1, '#a8301a');
      pen.begin().m(a, gy0 + 4).q(a + lw / 2, gy0 - 10, a + lw, gy0 + 4).q(a + lw / 2, gy0 + 22, a, gy0 + 4).close().ink(lg, 3);
      for (let k = 0; k < lw / 20; k++) { x.fillStyle = 'rgba(255,240,180,0.7)'; x.beginPath(); x.ellipse(a + rng.range(8, lw - 8), gy0 + rng.range(-1, 6), rng.range(3, 7), 2, 0, 0, Math.PI * 2); x.fill(); }
    }
    // weeds & bits on top
    for (let i = 0; i < 46; i++) {
      const wx = rng.range(0, W), wy = gy(wx);
      if (rng.chance(art === 'frozen' ? 0.35 : 0.66)) {
        const col = rng.pick(gp.tufts);
        for (let k = 0; k < 5; k++) { x.strokeStyle = k === 1 ? mix(col, this.biome.sky.sun, 0.35) : col; x.lineWidth = 1.8; x.beginPath(); x.moveTo(wx + k * 2, wy + 1); x.quadraticCurveTo(wx + k * 2 + rng.range(-3, 3), wy - 6, wx + k * 3 + rng.range(-6, 6), wy - rng.range(6, 14)); x.stroke(); }
      } else {
        const r = rng.range(4, 8); pen.begin().poly([[wx - r, wy + 2], [wx - r * 0.5, wy - r * 0.9], [wx + r * 0.6, wy - r * 0.7], [wx + r * 1.2, wy + 2]]).ink(rng.pick(gp.bits), 1.6); x.fillStyle = 'rgba(255,240,205,0.35)'; x.fillRect(wx - r * 0.45, wy - r * 0.75, r * 0.7, 1.4);
      }
    }
    return c;
  }
  drawBuildings(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    for (const b of this.buildings) {
      if (b.x + b.w + b.pad < x0 || b.x - b.pad > x1) continue;
      const ch = b.h + 120;
      ctx.drawImage(b.canvas, b.x - b.pad, b.top + b.h - ch + 4, b.w + b.pad * 2, ch);
    }
  }
  drawGround(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const top = GTOP, H = WORLD_BOTTOM - top + 20;
    for (let i = 0; i < this.chunks.length; i++) {
      const cx = i * this.chunkW;
      if (cx + this.chunkW < x0 || cx > x1) continue;
      ctx.drawImage(this.chunks[i], cx, top, this.chunkW + 1, H);
    }
  }
  /** street lamps, drum fires: light laid over the finished world */
  drawLights(ctx: CanvasRenderingContext2D, x0: number, x1: number, t: number) {
    for (const l of this.lights) {
      if (l.x + l.r < x0 || l.x - l.r > x1) continue;
      const f = 1 - l.flicker * (0.16 + 0.16 * Math.sin(t * 17 + l.x) * Math.sin(t * 5.3 + l.x * 2));
      glow(ctx, l.x, l.y, l.r * f, l.rgb, l.a * f);
      if (l.rgb === LIGHT.fire) { // drum fire
        for (const [k, col, s] of [[0, '#e8602a', 1], [1, '#ffb040', 0.68], [2, '#fff0a8', 0.36]] as [number, string, number][]) {
          const h = (17 + Math.sin(t * 13 + l.x + k) * 4) * s, w = 7.5 * s, lean = Math.sin(t * 7 + l.x + k) * 3 * s;
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(l.x - w, l.y + 6); ctx.quadraticCurveTo(l.x - w, l.y + 6 - h * 0.5, l.x + lean, l.y + 6 - h); ctx.quadraticCurveTo(l.x + w, l.y + 6 - h * 0.5, l.x + w, l.y + 6); ctx.fill();
        }
      } else glow(ctx, l.x, l.y + 82, l.r * 0.9, l.rgb, l.a * 0.45, 0.2); // pool on the road
    }
  }
}
