import { P } from './palette';
import { pen } from './ink';
import { mix } from './paint';
import { LIGHT } from './light';
import { RNG } from '../core/math';
import type { ArtStyle, Biome } from '../game/biomes';

type Ctx = CanvasRenderingContext2D;
export type PropKind = 'fence' | 'mailbox' | 'lamp' | 'pole' | 'hydrant' | 'car' | 'truck' | 'tree' | 'deadtree' | 'pine' | 'cactus' | 'trough' | 'wheel' | 'skull' | 'drum' | 'crate' | 'pipes' | 'signal' | 'news' | 'barricade' | 'hedgehog' | 'sandbags' | 'jersey' | 'wire' | 'grave' | 'cone' | 'sign' | 'flood' | 'bush';
export interface Prop { kind: PropKind; x: number; y: number; seed: number; tilt: number; }
export interface Light { x: number; y: number; r: number; rgb: string; a: number; flicker: number; }

/** what stands in the open street, and what may lean against a facade (kept low so it never hides a window full of trouble) */
const STREET: Record<ArtStyle, { open: PropKind[]; wall: PropKind[] }> = {
  green: { open: ['fence', 'tree', 'lamp', 'car', 'fence', 'tree'], wall: ['bush', 'mailbox', 'hydrant', 'bush'] },
  dust: { open: ['pole', 'cactus', 'car', 'sign', 'cactus', 'wheel'], wall: ['trough', 'wheel', 'skull', 'crate'] },
  ash: { open: ['lamp', 'pipes', 'truck', 'drum', 'crate', 'pole'], wall: ['drum', 'crate', 'cone', 'pipes'] },
  city: { open: ['lamp', 'car', 'signal', 'barricade', 'car', 'lamp'], wall: ['hydrant', 'news', 'cone', 'mailbox'] },
  frozen: { open: ['hedgehog', 'truck', 'flood', 'pine', 'wire', 'jersey'], wall: ['sandbags', 'drum', 'sandbags', 'crate'] },
  flood: { open: ['deadtree', 'lamp', 'car', 'grave', 'deadtree', 'barricade'], wall: ['grave', 'drum', 'cone', 'crate'] },
};
const WIDTH: Partial<Record<PropKind, number>> = { car: 92, truck: 112, fence: 74, tree: 56, pipes: 60, wire: 80, jersey: 60, barricade: 48, hedgehog: 44, deadtree: 50, pine: 44 };

/** Dress the gaps between buildings. Purely visual: nothing here collides. */
export function planStreet(b: Biome, spans: { x: number; w: number; kind?: string }[], groundY: (x: number) => number, seed: number): { props: Prop[]; lights: Light[] } {
  const rng = new RNG(seed * 13 + 5), props: Prop[] = [], lights: Light[] = [], set = STREET[b.art];
  let n = rng.int(0, 5);
  const put = (kind: PropKind, x: number) => {
    const y = groundY(x), slope = Math.atan2(groundY(x + 16) - groundY(x - 16), 32);
    props.push({ kind, x, y, seed: rng.int(1, 99999), tilt: slope });
    if (kind === 'lamp' && b.art !== 'green') lights.push({ x: x + 15, y: y - 93, r: 78, rgb: b.art === 'flood' ? LIGHT.acid : LIGHT.warm, a: 0.55, flicker: rng.chance(0.4) ? 1 : 0.15 });
    if (kind === 'drum' && b.art !== 'green') lights.push({ x, y: y - 34, r: 58, rgb: LIGHT.fire, a: 0.7, flicker: 0.6 });
    if (kind === 'flood') lights.push({ x: x + 8, y: y - 98, r: 90, rgb: LIGHT.cold, a: 0.5, flicker: 0.1 });
  };
  spans.forEach((s, i) => {
    if (s.w > 100 && rng.chance(0.8)) put(rng.pick(set.wall), s.x + (rng.chance(0.5) ? rng.range(6, 22) : s.w - rng.range(6, 22)));
    const next = spans[i + 1]; if (!next) return;
    let x = s.x + s.w + 16; const end = next.x - 12;
    while (x < end) {
      const kind = set.open[n++ % set.open.length], w = WIDTH[kind] ?? 26;
      if (x + w > end) { if (end - x > 26) put(rng.pick(set.wall), (x + end) / 2); break; }
      put(kind, x + w / 2); x += w + rng.range(10, 40);
    }
  });
  return { props, lights };
}

/** Draw one prop with its foot at 0,0. Lit from the left like everything else. */
export function paintProp(x: Ctx, p: Prop, b: Biome) {
  const rng = new RNG(p.seed), R = (a: number, c: number, w: number, h: number, col: string) => { x.fillStyle = col; x.fillRect(a, c, w, h); };
  const HI = 'rgba(255,244,212,0.5)', LO = 'rgba(20,8,18,0.32)', iron = '#38323a', snow = b.art === 'frozen';
  const cap = (a: number, y: number, w: number) => { if (snow) { pen.begin().m(a - 2, y + 2).q(a, y - 6, a + w / 2, y - 6).q(a + w, y - 6, a + w + 2, y + 2).close().ink('#f7fbff', 1.4); } };
  const wood = (a: number, y: number, w: number, h: number, col: string = P.brown) => { pen.begin().rect(a, y, w, h).ink(col, 1.6); R(a + 1, y + 1, Math.max(1, w * 0.28), h - 2, 'rgba(255,238,200,0.28)'); };
  x.fillStyle = 'rgba(20,8,18,0.3)'; x.beginPath(); x.ellipse(5, 2, (WIDTH[p.kind] ?? 24) * 0.52, 4, 0, 0, 7); x.fill();
  switch (p.kind) {
    case 'fence': {
      const col = '#efe6cf'; for (const y of [-21, -10]) { pen.begin().rect(-37, y, 74, 4).ink(mix(col, '#7a6a5a', 0.25), 1.3); }
      for (let k = 0; k < 8; k++) { if (rng.chance(0.14)) continue; x.save(); x.translate(-33 + k * 9.4, 2); x.rotate(rng.range(-0.05, 0.05) + (rng.chance(0.12) ? 0.35 : 0)); pen.begin().poly([[-3, 0], [-3, -26], [0, -31], [3, -26], [3, 0]]).ink(col, 1.5); R(0.8, -26, 1.8, 25, 'rgba(90,70,70,0.25)'); x.restore(); }
      break;
    }
    case 'bush': for (const [dx, dy, r] of [[-12, -7, 11], [11, -7, 11], [0, -13, 13]]) { pen.begin().ell(dx, dy, r, r * 0.9).ink('#42683a', 1.6); } for (const [dx, dy, r] of [[-12, -7, 9], [11, -7, 9], [0, -12, 11]]) { x.fillStyle = '#56803f'; x.beginPath(); x.arc(dx - 1, dy - 1, r, 0, 7); x.fill(); x.fillStyle = '#8fb055'; x.beginPath(); x.ellipse(dx - 3, dy - 5, r * 0.45, r * 0.3, -0.4, 0, 7); x.fill(); } if (rng.chance(0.5)) for (let k = 0; k < 7; k++) { x.fillStyle = k % 2 ? P.paper : P.red; x.beginPath(); x.arc(rng.range(-18, 18), rng.range(-20, -5), 1.9, 0, 7); x.fill(); } break;
    case 'mailbox': wood(-2, -22, 4, 24, P.brownDark); pen.begin().m(-10, -20).l(-10, -29).q(-10, -36, -3, -36).l(9, -36).q(12, -36, 12, -29).l(12, -20).close().ink(P.tealDark, 1.8); R(-7, -33, 14, 2, HI); pen.begin().rect(8, -42, 2, 10).fill(P.red); pen.begin().rect(8, -43, 7, 5).ink(P.red, 1.1); break;
    case 'hydrant': pen.begin().rect(-7, -4, 14, 5).ink(P.redDark, 1.6); pen.begin().rect(-5, -20, 10, 17).ink(P.red, 1.7); pen.begin().m(-7, -19).q(0, -30, 7, -19).close().ink(P.red, 1.7); pen.begin().ell(-7, -13, 3, 3).ink(P.brass, 1.2); pen.begin().ell(7, -13, 3, 3).ink(P.brass, 1.2); R(-3.4, -18, 2, 13, HI); cap(-6, -25, 12); break;
    case 'lamp': {
      x.save(); x.rotate(b.art === 'flood' ? rng.range(-0.1, 0.12) : 0);
      const c = b.art === 'green' ? '#33463f' : iron; pen.begin().rect(-5, -9, 10, 10).ink(c, 1.6); pen.begin().rect(-2, -98, 4, 92).ink(c, 1.5); R(-1.4, -96, 1.1, 88, HI); pen.begin().rect(-4, -62, 8, 4).ink(c, 1.2);
      pen.begin().m(0, -97).q(2, -107, 14, -105).stroke(4.6, P.ink); pen.begin().m(0, -97).q(2, -107, 14, -105).stroke(2.4, c);
      pen.begin().m(5, -96).q(15, -110, 25, -96).close().ink(c, 1.6); pen.begin().ell(15, -94, 6, 4).ink(b.art === 'green' ? '#d8d0ae' : b.art === 'flood' ? '#d6f59a' : '#ffe9a6', 1.3); x.restore(); cap(5, -104, 20); break;
    }
    case 'pole': {
      wood(-3, -124, 6, 126, '#6b4a30'); for (const y of [-112, -99]) { pen.begin().rect(-24, y, 48, 5).ink('#5a3e2a', 1.5); for (const dx of [-21, -12, 9, 18]) pen.begin().rect(dx, y - 5, 4, 5).ink('#9fc0b0', 1.1); }
      x.strokeStyle = P.ink; x.lineWidth = 1.3; x.beginPath(); x.moveTo(22, -116); x.quadraticCurveTo(40, -94, 27, -56); x.quadraticCurveTo(22, -46, 30, -40); x.moveTo(-19, -103); x.quadraticCurveTo(-34, -88, -28, -70); x.stroke(); // snapped lines
      break;
    }
    case 'signal': pen.begin().rect(-2.5, -86, 5, 88).ink(iron, 1.6); R(-1.6, -84, 1.2, 82, HI); pen.begin().rrect(-8, -114, 16, 34, 4).ink('#3f4a3e', 1.8); for (const [y, c] of [[-107, '#7a2a24'], [-97, '#8a6a2a'], [-87, '#3c5a3a']] as [number, string][]) pen.begin().ell(0, y, 4, 4).ink(c, 1.2); R(-6.5, -111, 2, 28, HI); break;
    case 'car': {
      const c = rng.pick(b.art === 'city' ? ['#d2a23c', P.tealDark, '#8a4238'] : b.art === 'flood' ? ['#4a4660', '#5c4048'] : ['#4f8a86', '#a85a44', '#c4a468', '#6a7a8a']); const rust = mix(c, P.rustDark, 0.35);
      pen.begin().m(-27, -21).q(-21, -39, -8, -39).l(12, -39).q(21, -38, 27, -21).close().ink(mix(c, '#fff0d0', 0.1), 2.2); // cabin
      pen.begin().m(-20, -22).q(-16, -34, -8, -34).l(0, -34).l(0, -22).close().ink('#2a2a34', 1.4); pen.begin().m(4, -34).l(12, -34).q(17, -33, 20, -22).l(4, -22).close().ink('#2a2a34', 1.4);
      x.fillStyle = 'rgba(214,232,226,0.5)'; x.beginPath(); x.moveTo(-14, -24); x.lineTo(-7, -33); x.lineTo(-3, -33); x.lineTo(-10, -24); x.fill();
      pen.begin().m(-44, -6).q(-46, -20, -32, -22).l(28, -22).q(45, -20, 45, -6).l(45, -3).l(-44, -3).close().ink(c, 2.4); R(-40, -20, 78, 2.6, HI); R(-44, -8, 88, 5, LO);
      x.fillStyle = rust; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(rng.range(-38, 38), rng.range(-16, -5), rng.range(2, 7), rng.range(1.4, 3), 0, 0, 7); x.fill(); }
      pen.begin().m(0, -22).l(0, -6).stroke(1.2); pen.begin().rect(39, -12, 9, 4).ink(P.steel, 1.2); pen.begin().rect(-49, -12, 9, 4).ink(P.steel, 1.2); pen.begin().ell(43, -16, 3, 3.6).ink('#e8dcb0', 1.3);
      for (const wx of [-26, 27]) { const flat = wx > 0 && rng.chance(0.6) ? 2 : 0; pen.begin().ell(wx, -4 + flat, 9.5, 9 - flat).ink('#211b20', 2); pen.begin().ell(wx, -4 + flat, 4, 4).ink(P.steel, 1.2); } cap(-10, -39, 24); break;
    }
    case 'truck': {
      const c = b.art === 'frozen' ? '#6d7550' : '#7d5a42';
      pen.begin().rect(-54, -48, 68, 37).ink(mix(c, '#fff0d0', 0.08), 2.2); if (b.art === 'frozen') { for (let k = 0; k < 5; k++) { R(-48 + k * 14, -47, 2.4, 35, LO); R(-45.4 + k * 14, -47, 1.4, 35, 'rgba(255,244,212,0.3)'); } x.fillStyle = P.paper; x.font = '13px "Luckiest Guy", Impact, sans-serif'; x.textAlign = 'center'; x.fillText('ARMY', -20, -24); } else for (const y of [-38, -28]) { R(-52, y, 64, 2, LO); }
      pen.begin().m(16, -11).l(16, -44).l(34, -44).q(40, -43, 42, -28).l(54, -25).l(56, -11).close().ink(c, 2.2); pen.begin().m(21, -28).l(21, -39).l(33, -39).l(37, -28).close().ink('#2a2a34', 1.4); R(-52, -46.6, 64, 2.2, HI); R(17, -42.4, 16, 2, HI); pen.begin().rect(-56, -13, 114, 6).ink('#332c30', 1.8);
      for (const wx of [-38, -18, 39]) { pen.begin().ell(wx, -5, 10, 9.6).ink('#211b20', 2); pen.begin().ell(wx, -5, 4, 4).ink(P.steelDark, 1.2); } pen.begin().ell(54, -18, 3, 4).ink('#e8dcb0', 1.2); cap(-52, -48, 64); break;
    }
    case 'tree': {
      pen.begin().m(-6, 3).q(-2, -24, -5, -54).l(5, -54).q(3, -24, 7, 3).close().ink('#6b4c34', 2); R(-3, -50, 2, 48, 'rgba(255,236,196,0.35)');
      const f: number[][] = [[-20, -60, 17], [20, -62, 17], [-9, -80, 19], [12, -82, 17], [0, -64, 20]]; for (const [a, y, r] of f) { x.fillStyle = P.ink; x.beginPath(); x.arc(a, y, r + 2, 0, 7); x.fill(); } for (const [a, y, r] of f) { x.fillStyle = '#4c7a3a'; x.beginPath(); x.arc(a, y, r, 0, 7); x.fill(); } for (const [a, y, r] of f) { x.fillStyle = '#6c9a44'; x.beginPath(); x.arc(a - 2.5, y - 3, r * 0.78, 0, 7); x.fill(); } for (const [a, y, r] of f) { x.fillStyle = '#a3bf5c'; x.beginPath(); x.ellipse(a - 6, y - 8, r * 0.36, r * 0.24, -0.5, 0, 7); x.fill(); }
      break;
    }
    case 'deadtree': { const br = (bx: number, by: number, a: number, l: number, t: number) => { const ex = bx + Math.cos(a) * l, ey = by + Math.sin(a) * l; pen.begin().m(bx, by).q((bx + ex) / 2 + rng.range(-3, 3), (by + ey) / 2, ex, ey).stroke(t, '#251d2c'); if (t > 1.5) { br(ex, ey, a - rng.range(0.35, 0.75), l * 0.66, t * 0.6); br(ex, ey, a + rng.range(0.25, 0.8), l * 0.7, t * 0.6); } }; br(0, 3, -1.57 + rng.range(-0.15, 0.15), 36, 9); break; }
    case 'pine': pen.begin().rect(-3, -12, 6, 14).ink('#4a342c', 1.6); for (let k = 0; k < 4; k++) { const w = 24 - k * 5, y = -8 - k * 15; pen.begin().m(-w, y).q(-w * 0.4, y - 6, 0, y - 28).q(w * 0.4, y - 6, w, y).q(0, y + 5, -w, y).close().ink('#375450', 1.8); pen.begin().m(-w + 2, y - 1).q(-w * 0.4, y - 7, 0, y - 26).q(0, y - 10, 3, y - 6).close().fill('#f1f6fa'); } break;
    case 'cactus': { const h = rng.range(44, 66); for (const [lw, c] of [[17, P.ink], [13, '#5f8444']] as [number, string][]) { pen.begin().m(0, 0).l(0, -h).stroke(lw, c); pen.begin().m(0, -h * 0.4).l(-17, -h * 0.4).l(-17, -h * 0.72).stroke(lw * 0.72, c); pen.begin().m(0, -h * 0.55).l(16, -h * 0.55).l(16, -h * 0.9).stroke(lw * 0.72, c); } for (const d of [-3.4, 0.4]) pen.begin().m(d, -3).l(d, -h).stroke(1.2, d < 0 ? '#abc474' : '#456332'); x.fillStyle = P.red; x.beginPath(); x.arc(0, -h - 6, 3.4, 0, 7); x.fill(); break; }
    case 'trough': pen.begin().poly([[-24, -14], [24, -14], [21, 1], [-21, 1]]).ink('#8a6440', 1.8); R(-22, -13, 44, 2.6, HI); R(-21, -7, 42, 1.4, LO); break;
    case 'wheel': pen.begin().ell(0, -15, 15, 15).stroke(5.4, P.ink); pen.begin().ell(0, -15, 15, 15).stroke(2.8, '#8a6440'); for (let k = 0; k < 4; k++) { const a = k * 0.785 + 0.2; pen.begin().m(Math.cos(a) * 13, -15 + Math.sin(a) * 13).l(-Math.cos(a) * 13, -15 - Math.sin(a) * 13).stroke(2.2, '#6b4a30'); } pen.begin().ell(0, -15, 3.4, 3.4).ink('#8a6440', 1.4); break;
    case 'skull': pen.begin().m(-7, -9).q(-20, -10, -20, -20).q(-13, -14, -6, -14).l(6, -14).q(13, -14, 20, -20).q(20, -10, 7, -9).l(4, 1).l(-4, 1).close().ink('#ece0c4', 1.6); for (const d of [-3.4, 3.4]) { x.fillStyle = P.ink; x.beginPath(); x.ellipse(d, -9, 1.7, 2.3, 0, 0, 7); x.fill(); } break;
    case 'drum': { const c = b.art === 'flood' ? '#6a6a34' : b.art === 'frozen' ? '#5d6a58' : '#7a4a34'; pen.begin().rect(-10, -28, 20, 29).ink(c, 1.9); R(-7, -27, 3.4, 26, HI); R(4, -27, 5, 27, LO); for (const y of [-20, -10]) pen.begin().m(-10, y).l(10, y).stroke(1.4); pen.begin().ell(0, -28, 10, 3).ink('#1f1518', 1.6); x.fillStyle = '#ff9a3c'; x.beginPath(); x.ellipse(0, -28, 7, 1.9, 0, 0, 7); x.fill(); break; }
    case 'crate': for (const [a, y, s] of [[-11, 0, 21], [11, 0, 17], [-7, -21, 16]]) { pen.begin().rect(a - s / 2, y - s, s, s).ink('#9a734a', 1.7); pen.begin().rect(a - s / 2 + 2.6, y - s + 2.6, s - 5.2, s - 5.2).ink('#7f5c3a', 1); pen.begin().m(a - s / 2 + 3, y - 3).l(a + s / 2 - 3, y - s + 3).stroke(2.4, '#a9825a'); R(a - s / 2 + 1, y - s + 1, s - 2, 1.7, HI); } break;
    case 'pipes': for (const [a, y] of [[-17, -7], [0, -7], [17, -7], [-8.5, -21], [8.5, -21]]) { pen.begin().ell(a, y, 8, 8).ink('#8a5a44', 1.7); pen.begin().ell(a, y, 4.6, 4.6).ink('#1f1518', 1.2); x.strokeStyle = HI; x.lineWidth = 1.6; x.beginPath(); x.arc(a, y, 6.4, 3.4, 4.8); x.stroke(); } break;
    case 'news': pen.begin().rect(-9, -28, 18, 24).ink(P.red, 1.8); for (const d of [-7, 5]) pen.begin().rect(d, -5, 2.6, 6).ink(iron, 1); pen.begin().rect(-6, -24, 12, 9).ink('#e6dcc0', 1.2); R(-5, -22, 10, 1.4, P.ink); R(-5, -19, 7, 1, P.inkSoft); R(-8, -27, 2, 22, HI); break;
    case 'cone': pen.begin().rect(-9, -3, 18, 4).ink(P.orange, 1.6); pen.begin().poly([[-6, -3], [-1.6, -22], [1.6, -22], [6, -3]]).ink(P.orange, 1.6); pen.begin().poly([[-4.4, -10], [-3, -15], [3, -15], [4.4, -10]]).fill(P.paper); break;
    case 'barricade': for (const d of [-19, 19]) { pen.begin().m(d - 5, 2).l(d, -28).l(d + 5, 2).stroke(3.4, '#6b4a30'); } for (const y of [-27, -14]) { x.save(); pen.begin().rect(-25, y, 50, 9).fill('#efe2c0').clip(); for (let k = -30; k < 30; k += 14) { x.fillStyle = P.red; x.beginPath(); x.moveTo(k, y + 9); x.lineTo(k + 7, y); x.lineTo(k + 14, y); x.lineTo(k + 7, y + 9); x.fill(); } x.restore(); pen.begin().rect(-25, y, 50, 9).stroke(1.7); } break;
    case 'hedgehog': for (const [a, c, d, e] of [[-18, 2, 14, -32], [18, 2, -14, -32], [-22, -9, 22, -19]]) { pen.begin().m(a, c).l(d, e).stroke(8, P.ink); pen.begin().m(a, c).l(d, e).stroke(5, '#6a5a52'); pen.begin().m(a - 1, c - 1).l(d - 1, e - 1).stroke(1.3, '#b8a494'); } x.fillStyle = '#f7fbff'; x.beginPath(); x.ellipse(12, -34, 6, 2.6, 0, 0, 7); x.fill(); break;
    case 'sandbags': for (const [a, y] of [[-18, -5], [0, -5], [18, -5], [-9, -14], [9, -14], [0, -22]]) { pen.begin().rrect(a - 9.5, y - 5, 19, 10, 5).ink('#b09c74', 1.6); R(a - 6, y - 3.6, 9, 1.6, HI); } cap(-9, -26, 18); break;
    case 'jersey': pen.begin().poly([[-30, 2], [-26, -10], [-22, -27], [22, -27], [26, -10], [30, 2]]).ink('#a7aab0', 2); R(-21, -25.6, 42, 2.2, HI); R(-28, -9, 56, 10, 'rgba(20,8,18,0.18)'); for (let k = -18; k < 18; k += 12) { x.fillStyle = 'rgba(190,60,44,0.75)'; x.beginPath(); x.moveTo(k, -12); x.lineTo(k + 5, -20); x.lineTo(k + 10, -20); x.lineTo(k + 5, -12); x.fill(); } cap(-22, -27, 44); break;
    case 'wire': for (const d of [-36, 0, 36]) pen.begin().m(d - 5, 2).l(d + 5, -24).m(d + 5, 2).l(d - 5, -24).stroke(2.4, '#5a4a42'); x.strokeStyle = '#4a4a54'; x.lineWidth = 1.3; for (let k = 0; k < 9; k++) { x.beginPath(); x.ellipse(-34 + k * 8.5, -14, 8, 10, 0, 0, 7); x.stroke(); } break;
    case 'grave': pen.begin().m(-10, 2).l(-10, -19).q(-10, -30, 0, -30).q(10, -30, 10, -19).l(10, 2).close().ink('#74718a', 1.9); R(-7.5, -20, 2.4, 20, HI); R(5, -22, 4, 23, LO); x.fillStyle = 'rgba(30,24,40,0.75)'; x.font = '8px "Luckiest Guy", Impact, sans-serif'; x.textAlign = 'center'; x.fillText('RIP', 0, -14); break;
    case 'sign': wood(-2, -48, 4, 50, '#6b4a30'); pen.begin().poly([[-24, -52], [18, -52], [27, -44], [18, -36], [-24, -36]]).ink('#cfa468', 1.8); x.fillStyle = P.ink; x.font = '9px "Luckiest Guy", Impact, sans-serif'; x.textAlign = 'center'; x.fillText(rng.pick(['WATER?', 'NOWHERE', 'NO TOWN']), -1, -40.6); R(-22, -51, 39, 1.8, HI); break;
    case 'flood': for (const d of [-9, 9]) pen.begin().m(0, -60).l(d, 2).stroke(2.8, iron); pen.begin().rect(-1.6, -96, 3.2, 40).ink(iron, 1.2); for (const d of [-8, 8]) { pen.begin().rrect(d - 7, -106, 14, 15, 3).ink('#4e5a60', 1.7); pen.begin().ell(d, -98.5, 4.6, 4.6).ink('#f2fbff', 1.2); } cap(-15, -106, 30); break;
  }
}
