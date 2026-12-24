import { P } from './palette';
import { makeCanvas, pen, daub } from './ink';
import { mix, alpha, paintSky } from './paint';
import { paintStructure } from './architecture';
import { paintBiomeLayer } from './biomeArt';
import { paintProp } from './streetArt';
import { glow, LIGHT } from './light';
import { RNG } from '../core/math';
import { BIOMES, type Biome } from '../game/biomes';

type Ctx = CanvasRenderingContext2D;
type Img = HTMLCanvasElement;
const K = 1.5; // painted above 1:1 so sets stay crisp on phones
const sets = new Map<string, Img>();
function set(id: string, w: number, h: number, paint: (x: Ctx) => void): Img {
  const key = `${id}|${Math.round(w)}|${Math.round(h)}`; let c = sets.get(key);
  if (c) return c;
  for (const k of sets.keys()) if (k.startsWith(id + '|')) sets.delete(k); // one size of each set at a time
  const [cv, x] = makeCanvas(w * K, h * K); x.scale(K, K); pen.use(x, 0); paint(x); sets.set(key, cv); c = cv;
  return c;
}
const HI = 'rgba(255,244,212,0.45)', LO = 'rgba(20,8,18,0.32)';

/** Haven's roof: a garden, a water tank, a bunkhouse and too much washing. Roof line at `roofY`. */
export function drawHavenRoof(ctx: Ctx, w: number, H: number, roofY: number, shipX: number, t: number) {
  const c = set('roof', w, H, (x) => {
    const R = (a: number, b: number, q: number, r: number, col: string) => { x.fillStyle = col; x.fillRect(a, b, q, r); };
    // bunkhouse at the far left, built from what was lying about
    const hx = 6, hw = 118, hh = 96, by = roofY - 6;
    x.save(); x.translate(hx, by); pen.begin().rect(0, -hh, hw, hh).fill('#8a6a4a').clip();
    const cols = ['#9a7450', '#7f8f8a', '#a8623e', '#86643f', '#6f8480']; const rng = new RNG(8);
    for (let k = 0; k < 9; k++) { const px = k * 13.4; R(px, -hh, 13.4, hh, cols[k % 5]); R(px + 1, -hh, 2, hh, 'rgba(255,240,205,0.16)'); R(px + 12, -hh, 1.4, hh, LO); }
    for (let k = 0; k < 8; k++) daub(x, rng.range(0, hw), rng.range(-hh, 0), 18, '#2a1814', 0.14, k); R(hw - 18, -hh, 18, hh, 'rgba(24,10,22,0.32)'); x.restore();
    pen.begin().rect(hx, by - hh, hw, hh).stroke(3);
    pen.begin().poly([[hx - 10, by - hh + 2], [hx - 2, by - hh - 20], [hx + hw + 4, by - hh - 28], [hx + hw + 14, by - hh - 4]]).ink('#7a4636', 3); for (let k = 0; k < 11; k++) pen.begin().m(hx + k * 11.4, by - hh - 20 - k * 0.7).l(hx - 6 + k * 12.4, by - hh).stroke(1.2, 'rgba(30,12,14,0.5)');
    pen.begin().rect(hx + 14, by - 74, 36, 28).ink('#ffd27a', 2.4); R(hx + 16, by - 72, 32, 9, 'rgba(255,252,225,0.7)'); pen.begin().m(hx + 32, by - 74).l(hx + 32, by - 46).m(hx + 14, by - 60).l(hx + 50, by - 60).stroke(2, P.paper); pen.begin().rect(hx + 10, by - 46, 44, 7).ink(P.brown, 1.6); for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? P.red : '#7ea04a'; x.beginPath(); x.arc(hx + 14 + k * 7.4, by - 49, 4.2, 0, 7); x.fill(); }
    pen.begin().rect(hx + 68, by - 62, 30, 62).ink(P.tealDark, 2.4); R(hx + 71, by - 58, 24, 18, 'rgba(255,214,130,0.9)'); R(hx + 70, by - 60, 2, 58, HI); x.fillStyle = P.brassLight; x.beginPath(); x.arc(hx + 93, by - 28, 2.2, 0, 7); x.fill();
    // mooring mast
    const mx = shipX - 100; pen.begin().poly([[mx - 9, by + 2], [mx - 3, by - 226], [mx + 3, by - 226], [mx + 9, by + 2]]).ink('#6b4a30', 2.6); for (let k = 0; k < 9; k++) pen.begin().m(mx - 8 + k * 0.6, by - k * 25).l(mx + 8 - k * 0.6, by - k * 25 - 12).stroke(2, '#3f2a1c'); pen.begin().ell(mx, by - 230, 6, 6).ink(P.red, 2); pen.begin().m(mx, by - 210).q(mx + 40, by - 176, shipX - 18, by - 116).stroke(1.8, P.ink);
    // landing mat
    x.save(); x.beginPath(); x.ellipse(shipX, by + 1, 92, 8, 0, 0, 7); x.fillStyle = '#5a4438'; x.fill(); x.lineWidth = 2.4; x.strokeStyle = P.gold; x.setLineDash([14, 9]); x.stroke(); x.restore();
    // raised beds, crates, the tank
    let gx = shipX + 104; const room = w - gx;
    if (room > 170) { const tx = w - 74; for (const d of [-24, 24]) pen.begin().m(tx + d, by).l(tx + d * 0.8, by - 40).stroke(5, '#5a3e2a'); pen.begin().m(tx - 22, by - 6).l(tx + 20, by - 38).stroke(3, '#5a3e2a'); pen.begin().rrect(tx - 32, by - 102, 64, 64, 4).ink('#9a6a48', 3); for (let k = 0; k < 6; k++) R(tx - 30 + k * 11, by - 100, 1.6, 60, LO); R(tx - 28, by - 100, 7, 60, 'rgba(255,240,205,0.3)'); R(tx + 14, by - 100, 17, 60, 'rgba(24,10,22,0.28)'); for (const y of [-92, -52]) pen.begin().rect(tx - 34, by + y, 68, 5).ink(P.steelDark, 1.6); pen.begin().m(tx - 38, by - 101).l(tx, by - 126).l(tx + 38, by - 101).close().ink('#6b3f30', 3); }
    if (room > 60) { const bw = Math.min(86, room - (room > 170 ? 116 : 10)); pen.begin().rect(gx, by - 17, bw, 18).ink('#8a6440', 2.4); R(gx + 1, by - 16, bw - 2, 2.4, HI); R(gx + 3, by - 20, bw - 6, 5, '#3a2618'); for (let k = 0; k < bw / 11 - 1; k++) { const px = gx + 9 + k * 11, hh2 = 13 + (k % 3) * 5; for (const d of [-5, 0, 5]) pen.begin().m(px, by - 19).q(px + d, by - 19 - hh2 * 0.6, px + d * 1.5, by - 19 - hh2).stroke(3.4, k % 2 ? '#5f8a3c' : '#7fa84a'); if (k % 3 === 0) { x.fillStyle = P.redBright; for (const d of [-4, 3]) { x.beginPath(); x.arc(px + d, by - 25 - d, 3, 0, 7); x.fill(); } } } }
    // the building itself
    const g = x.createLinearGradient(0, roofY, 0, H); g.addColorStop(0, '#9c5f44'); g.addColorStop(1, '#4e2c26'); R(-10, roofY, w + 10, H, g as unknown as string);
    for (let r = 0, y = roofY + 10; y < H; y += 9, r++) for (let bx = (r % 2) * 10 - 10; bx < w; bx += 20) { const q = rng.next(); R(bx + 1, y + 1, 18, 7, q < 0.22 ? 'rgba(255,200,140,0.18)' : q < 0.5 ? 'rgba(50,16,20,0.2)' : 'rgba(120,60,44,0.22)'); }
    const sun = x.createLinearGradient(0, 0, w, 0); sun.addColorStop(0, 'rgba(255,220,150,0.12)'); sun.addColorStop(1, 'rgba(24,8,20,0.42)'); x.fillStyle = sun; x.fillRect(0, roofY, w, H);
    R(-10, roofY + 8, w + 10, 9, 'rgba(20,8,18,0.4)');
    for (let sx = -6; sx < w; sx += 23) { pen.begin().rrect(sx, roofY - 9, 22, 12, 5).ink(rng.pick(['#c9b083', '#bfa574', '#d3bc92']), 1.8); R(sx + 4, roofY - 7.4, 12, 2, HI); }
    pen.begin().rect(-10, roofY + 2, w + 14, 7).ink('#c7b089', 2.2); R(-8, roofY + 3.4, w + 9, 1.8, 'rgba(255,250,226,0.6)');
    pen.begin().m(w, roofY + 2).l(w, H).stroke(3);
  });
  ctx.drawImage(c, 0, 0, w, H);
  // washing on the line, lanterns after dark work
  const x0 = shipX - 100, y0 = roofY - 150; pen.use(ctx, 0.3).begin().m(x0, y0).q((x0 + 62) / 2, y0 + 40, 62, roofY - 122).stroke(1.6);
  [P.redDark, P.paper, P.teal, P.gold].forEach((col, i) => { const u = 0.2 + i * 0.19, lx = (1 - u) ** 2 * x0 + 2 * u * (1 - u) * ((x0 + 62) / 2) + u * u * 62, ly = (1 - u) ** 2 * y0 + 2 * u * (1 - u) * (y0 + 40) + u * u * (roofY - 122), sw = Math.sin(t * 2 + i) * 3; if (x0 - 62 > 40) pen.begin().m(lx - 7, ly).l(lx + 7, ly).l(lx + 7 + sw, ly + 19).q(lx + sw, ly + 22 - sw, lx - 7 + sw, ly + 18).close().ink(col, 1.6); });
  glow(ctx, 38, roofY - 64, 74, LIGHT.warm, 0.42 + 0.03 * Math.sin(t * 9));
}

/** A tenement to stand on. Roof centre at 0,0. */
export function drawTower(ctx: Ctx, h: number) {
  const w = 330;
  const c = set('tower', w + 40, h + 60, (x) => { x.translate(20, h + 40); paintStructure(x, { w, h, pal: ['#a86a4c', '#7c4a38', '#e6d3a8'], seed: 21, style: 'tenement', art: 'city', outline: 3, lod: 2 }); });
  ctx.drawImage(c, -w / 2 - 20, -40, w + 40, h + 60);
}

/** Granny Gert's hangar: doors open on the evening, lamp over the bench. */
export function drawHangar(ctx: Ctx, W: number, H: number, cx: number) {
  const c = set('hangar', W, H, (x) => {
    const R = (a: number, b: number, q: number, r: number, col: string) => { x.fillStyle = col; x.fillRect(a, b, q, r); };
    const rng = new RNG(42), fy = H * 0.84;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a261c'); g.addColorStop(0.6, '#6b4833'); g.addColorStop(1, '#4a3022'); R(0, 0, W, H, g as unknown as string);
    for (let px = 0; px < W; px += 34) { R(px, 0, 33, fy, rng.pick(['rgba(140,94,60,0.35)', 'rgba(110,72,48,0.35)', 'rgba(80,50,36,0.35)'])); R(px + 32, 0, 2, fy, 'rgba(18,8,8,0.5)'); R(px, 0, 1.4, fy, 'rgba(255,226,170,0.1)'); for (let k = 0; k < 2; k++) daub(x, px + 17, rng.range(0, fy), 16, '#22120e', 0.2, rng.next() * 99); }
    // the great doorway
    const dw = Math.min(260, W * 0.33), dx = cx - dw / 2, dy = 96, sky = BIOMES.town.sky;
    x.save(); pen.begin().m(dx, fy).l(dx, dy + 46).q(cx, dy - 34, dx + dw, dy + 46).l(dx + dw, fy).close().fill('#000').clip();
    x.drawImage(paintSky(dw * 1.7, fy, { ...sky, sunX: 0.36, sunY: 0.52, sunR: 40 }, 9), dx - dw * 0.2, 0);
    x.drawImage(paintBiomeLayer(BIOMES.suburbs, 'dist', 760, 190, 9), dx - 160, fy - 186); pen.use(x, 0); R(dx, fy - 60, dw, 60, 'rgba(250,196,120,0.35)'); x.restore();
    pen.begin().m(dx, fy).l(dx, dy + 46).q(cx, dy - 34, dx + dw, dy + 46).l(dx + dw, fy).stroke(12, '#2e1c14'); pen.begin().m(dx, fy).l(dx, dy + 46).q(cx, dy - 34, dx + dw, dy + 46).l(dx + dw, fy).stroke(7, '#7d5638'); pen.begin().m(dx - 2, fy).l(dx - 2, dy + 46).q(cx, dy - 36, dx + dw, dy + 44).stroke(1.6, 'rgba(255,226,170,0.5)');
    // roof trusses
    for (const y of [36, 74]) { pen.begin().rect(-6, y, W + 12, 13).ink('#4e3424', 2.4); R(0, y + 1.6, W, 2, 'rgba(255,220,160,0.25)'); } for (let k = -1; k < W / 88; k++) { pen.begin().m(k * 88, 46).l(k * 88 + 44, 78).l(k * 88 + 88, 46).stroke(8, '#241510'); pen.begin().m(k * 88, 46).l(k * 88 + 44, 78).l(k * 88 + 88, 46).stroke(4.4, '#5c3e2a'); }
    // plank floor with the sun lying across it
    const fg = x.createLinearGradient(0, fy, 0, H); fg.addColorStop(0, '#7a5236'); fg.addColorStop(1, '#33201a'); R(0, fy, W, H, fg as unknown as string);
    x.strokeStyle = 'rgba(20,8,10,0.45)'; x.lineWidth = 1.6; for (let k = -14; k < 26; k++) { x.beginPath(); x.moveTo(cx + k * 34, fy); x.lineTo(cx + k * 78, H); x.stroke(); } x.save(); x.beginPath(); x.rect(0, fy, W, H); x.clip(); x.fillStyle = 'rgba(255,200,116,0.3)'; x.beginPath(); x.moveTo(dx + 6, fy); x.lineTo(dx + dw - 6, fy); x.lineTo(dx + dw + 70, H); x.lineTo(dx - 70, H); x.fill(); x.restore(); R(0, fy - 2, W, 4, 'rgba(20,8,10,0.6)');
    // pegboard and bench on the left
    const bw = Math.max(0, dx - 26); if (bw > 40) {
      pen.begin().rect(12, 150, bw, 104).ink('#8c6444', 2.4); for (let a = 20; a < bw + 4; a += 9) for (let b = 158; b < 250; b += 9) { x.fillStyle = 'rgba(30,12,10,0.4)'; x.beginPath(); x.arc(a, b, 0.9, 0, 7); x.fill(); }
      const tools: ((q: number) => void)[] = [(q) => { pen.begin().m(q, 168).l(q, 214).stroke(5, P.ink); pen.begin().m(q, 180).l(q, 214).stroke(3, '#b07c45'); pen.begin().rect(q - 9, 164, 18, 9).ink(P.steel, 1.6); }, (q) => { pen.begin().m(q, 176).l(q, 214).stroke(6, P.ink); pen.begin().m(q, 176).l(q, 214).stroke(3.4, P.steelLight); pen.begin().ell(q, 171, 7, 7).ink(P.steelLight, 1.8); pen.begin().poly([[q - 3, 162], [q + 3, 162], [q + 2, 171], [q - 2, 171]]).fill('#8c6444'); }, (q) => { pen.begin().poly([[q - 9, 168], [q + 9, 172], [q + 4, 218], [q - 2, 218]]).ink(P.steelLight, 1.6); pen.begin().rrect(q - 8, 160, 17, 11, 3).ink(P.red, 1.6); }, (q) => { pen.begin().ell(q, 184, 12, 12).stroke(6, P.ink); pen.begin().ell(q, 184, 12, 12).stroke(3.4, '#cfae70'); }]; for (let k = 0; k * 27 + 30 < bw + 2; k++) tools[k % 4](30 + k * 27);
      const by = fy - 58; pen.begin().rect(6, by, bw + 12, 9).ink('#9c6e46', 2.4); R(8, by + 1.4, bw + 8, 2, HI); for (const q of [12, bw + 4]) pen.begin().rect(q, by + 9, 8, 50).ink('#6b4a30', 2);
      for (const [q, col] of [[24, P.redDark], [44, P.paper], [64, P.tealDark]] as [number, string][]) if (q < bw - 6) { pen.begin().ell(q, by - 9, 10, 9).ink(col, 2); pen.begin().ell(q, by - 9, 3.4, 3.4).ink('#5e3b1a', 1.2); }
      if (bw > 100) { pen.begin().rect(82, by - 7, 30, 7).ink('#2a2024', 1.6); pen.begin().m(86, by - 7).l(86, by - 30).l(108, by - 30).l(108, by - 21).l(96, by - 21).l(96, by - 7).close().ink('#2a2024', 1.8); pen.begin().ell(110, by - 26, 5.4, 5.4).ink(P.brass, 1.6); }
    }
    // gas bottles by the door
    for (const [q, col] of [[dx + dw + 22, P.redDark], [dx + dw + 44, '#5a6a4a'], [dx + dw + 66, P.tealDark]] as [number, string][]) { pen.begin().rrect(q - 9, fy - 72, 18, 74, 8).ink(col, 2.4); R(q - 6, fy - 64, 3.4, 58, HI); pen.begin().rect(q - 4, fy - 80, 8, 9).ink(P.brass, 1.6); }
    x.fillStyle = 'rgba(18,8,10,0.4)'; x.beginPath(); x.ellipse(cx, fy + 22, 78, 9, 0, 0, 7); x.fill();
    // grade: the far corners fall away
    const v = x.createRadialGradient(cx, H * 0.5, H * 0.25, cx, H * 0.5, W * 0.7); v.addColorStop(0, 'rgba(24,8,12,0)'); v.addColorStop(1, 'rgba(24,8,12,0.72)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
    glow(x, cx - dw * 0.1, H * 0.5, 230, LIGHT.warm, 0.34);
  });
  ctx.drawImage(c, 0, 0, W, H);
}

/** A little hand-tinted view of a region, for the map card. */
const cards = new Map<string, Img>();
export function postcard(b: Biome): Img {
  let c = cards.get(b.id); if (c) return c;
  const W = 560, H = 150; const [cv, x] = makeCanvas(W, H);
  x.drawImage(paintSky(W, 230, b.sky, 5), 0, -46);
  for (const [k, w, h, y] of [['far', 620, 150, -30], ['dist', 640, 130, -14]] as const) x.drawImage(paintBiomeLayer(b, k, w, h, 3), -20, H - h + y + 22);
  x.save(); x.scale(0.62, 0.62); const L = paintBiomeLayer(b, 'mid', 1100, 240, 4); x.drawImage(L, -40, H / 0.62 - 240 - 6); x.restore();
  const g = x.createLinearGradient(0, H - 22, 0, H); g.addColorStop(0, mix(b.ground.top, b.sky.horizon, 0.2)); g.addColorStop(1, b.ground.deep); x.fillStyle = g; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 20) x.lineTo(i, H - 17 + Math.sin(i / 60) * 2.4); x.lineTo(W, H); x.fill();
  pen.use(x, 0); const props = ({ green: ['fence', 'tree'], dust: ['cactus', 'sign'], ash: ['drum', 'pipes'], city: ['lamp', 'car'], frozen: ['hedgehog', 'pine'], flood: ['deadtree', 'grave'] } as const)[b.art];
  props.forEach((kind, i) => { x.save(); x.translate(i ? W - 60 : 48, H - 13); paintProp(x, { kind, x: 0, y: 0, seed: 7 + i, tilt: 0 }, b); x.restore(); });
  const v = x.createLinearGradient(0, 0, 0, H); v.addColorStop(0, alpha(b.sky.top, 0.3)); v.addColorStop(0.5, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  cards.set(b.id, cv); return cv;
}
