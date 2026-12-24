import { P } from './palette';
import { pen, daub } from './ink';
import { mix, alpha } from './paint';
import { RNG } from '../core/math';
import type { ArtStyle } from '../game/biomes';

type Ctx = CanvasRenderingContext2D;
/** The families of buildings each region is made of. */
export type StructStyle = 'house' | 'shop' | 'brick' | 'saloon' | 'adobe' | 'motel' | 'factory' | 'shed' | 'deco' | 'tenement' | 'office' | 'bunker' | 'containers' | 'barracks' | 'brutal' | 'gothic' | 'clinic' | 'bank' | 'haven';
const STYLES: Record<ArtStyle, StructStyle[]> = {
  green: ['house', 'house', 'house', 'brick'], dust: ['saloon', 'saloon', 'adobe', 'motel'], ash: ['factory', 'shed', 'factory', 'brick'],
  city: ['deco', 'tenement', 'office', 'tenement'], frozen: ['bunker', 'containers', 'barracks', 'containers'], flood: ['brutal', 'gothic', 'office', 'gothic'],
};
const POI_STYLE: Record<string, StructStyle> = { market: 'shop', gas: 'shop', clinic: 'clinic', hospital: 'clinic', bank: 'bank', factory: 'factory', depot: 'shed', armory: 'bunker', lab: 'office' };
export function structStyle(art: ArtStyle, kind: string | undefined, rng: RNG): StructStyle {
  if (kind === 'haven' || kind === 'outpost') return 'haven';
  if (kind === 'beacon') return art === 'frozen' || art === 'flood' ? 'bunker' : 'brick';
  if (kind?.startsWith('poi:')) return POI_STYLE[kind.slice(4)] ?? 'shop';
  return rng.pick(STYLES[art]);
}

export interface StructOpts {
  w: number; h: number; pal: [string, string, string]; seed: number; style: StructStyle; art: ArtStyle;
  outline: number;
  /** 2 = gameplay layer, 1 = painted middle distance */
  lod: 1 | 2;
}
interface Win { style: 'sash' | 'arch' | 'point' | 'slit' | 'grid' | 'deep'; lit: number; frame: string; glow?: string; shutters?: string; bars?: boolean; }

const GLASS = '#26272f';

/**
 * Paint one ruined building: base at (0,0), flat walkable roof at -h, lit from the left with a
 * shaded return wall on the right. Everything stays inside 0..w so it matches the collision box.
 */
export function paintStructure(x: Ctx, o: StructOpts) {
  const rng = new RNG(o.seed), { w, h } = o;
  const [base, shade, trim] = o.pal;
  const D = o.lod === 2;
  const side = Math.min(20, w * 0.13), fw = w - side; // return wall / front wall
  pen.use(x, 0);
  const R = (a: number, b: number, c: number, d: number, col: string) => { x.fillStyle = col; x.fillRect(a, b, c, d); };
  const line = (x1: number, y1: number, x2: number, y2: number, lw: number, col: string) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
  /** stone or timber course that catches light on top and drops a shadow below */
  const ledge = (y: number, t: number, col: string, over = 3, x0 = 0, x1 = w) => {
    R(x0, y + t, x1 - x0, 5, 'rgba(20,8,16,0.3)');
    pen.begin().rect(x0 - over, y, x1 - x0 + over * 2, t).ink(col, D ? 1.6 : 0.8);
    R(x0 - over + 1, y + 0.8, x1 - x0 + over * 2 - 2, 1.4, 'rgba(255,244,214,0.5)');
    R(fw, y, side + over, t, 'rgba(24,10,22,0.3)');
  };

  // ---------------------------------------------------------------- walls
  const wall = (y0: number, kind: 'brick' | 'siding' | 'stucco' | 'metal' | 'concrete' | 'planks' | 'stone', col = base, dk = shade) => {
    const wh = -y0;
    const g = x.createLinearGradient(0, y0, 0, 0);
    g.addColorStop(0, mix(col, '#fff0c8', 0.16)); g.addColorStop(0.5, col); g.addColorStop(1, mix(dk, '#1c1018', 0.28));
    x.fillStyle = g; x.fillRect(0, y0, w, wh);
    for (let i = 0; i < (D ? 12 : 5); i++) daub(x, rng.range(0, w), rng.range(y0, 0), rng.range(10, 30), rng.chance(0.5) ? dk : mix(col, '#fff2d0', 0.35), 0.16, rng.next() * 999);
    if (D || kind === 'metal' || kind === 'planks') {
      const seam = alpha(mix(dk, '#160a10', 0.5), D ? 0.42 : 0.25), hi = 'rgba(255,240,205,0.16)';
      if (kind === 'brick' || kind === 'stone') {
        const bh = kind === 'brick' ? 5 : 12, bw = kind === 'brick' ? 11 : 24;
        for (let r = 0, y = y0; y < 0; y += bh, r++) {
          if (kind === 'stone') line(0, y, fw, y, 1, seam);
          for (let bx = (r % 2) * bw * 0.5; bx < fw; bx += bw) {
            if (kind === 'stone') { line(bx, y, bx, y + bh, 1, seam); if (rng.chance(0.2)) R(bx + 1, y + 1, bw - 2, bh - 2, rng.chance(0.5) ? hi : 'rgba(20,8,16,0.12)'); }
            else if (rng.chance(0.34)) R(bx, y, bw - 1.5, bh - 1.4, rng.pick([alpha(dk, 0.55), alpha(mix(col, '#ffd9a0', 0.4), 0.4), alpha(mix(col, '#401818', 0.4), 0.35)]));
          }
        }
      } else if (kind === 'siding') for (let y = y0; y < 0; y += 6) { line(0, y, fw, y, 1.1, seam); line(0, y + 1.3, fw, y + 1.3, 0.8, hi); }
      else if (kind === 'planks') for (let px = 0; px < fw; px += 8.5) { if (rng.chance(0.3)) R(px, y0, 8.5, wh, rng.chance(0.5) ? hi : 'rgba(20,8,16,0.13)'); line(px, y0, px, 0, 1.1, seam); }
      else if (kind === 'metal') for (let px = 0; px < fw; px += 6) { R(px, y0, 2.4, wh, 'rgba(20,8,16,0.16)'); R(px + 3.2, y0, 1.2, wh, hi); }
      else if (kind === 'concrete') { for (let y = y0 + 30; y < 0; y += 30) line(0, y, fw, y, 1.2, seam); for (let px = 34; px < fw; px += 34) line(px, y0, px, 0, 1, alpha(dk, 0.35)); for (let i = 0; i < w / 6; i++) R(rng.range(0, fw), rng.range(y0, 0), 1.6, 1.6, 'rgba(20,8,16,0.22)'); }
      else { x.strokeStyle = 'rgba(30,14,10,0.28)'; x.lineWidth = 1; for (let i = 0; i < 4; i++) { let cx = rng.range(0, fw), cy = rng.range(y0, 0); x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 5; k++) { cx += rng.range(-9, 9); cy += rng.range(3, 11); x.lineTo(cx, cy); } x.stroke(); } }
    }
    // the return wall sits in its own shade
    R(fw, y0, side, wh, alpha(mix(dk, '#1a0c20', 0.6), 0.62));
    line(fw, y0, fw, 0, 1.2, 'rgba(255,240,205,0.22)');
  };

  // ---------------------------------------------------------------- windows
  const win = (wx: number, wy: number, ww: number, wh: number, s: Win) => {
    const path = () => {
      x.beginPath();
      if (s.style === 'arch') { x.moveTo(wx, wy + wh); x.lineTo(wx, wy + ww / 2); x.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); x.lineTo(wx + ww, wy + wh); x.closePath(); }
      else if (s.style === 'point') { x.moveTo(wx, wy + wh); x.lineTo(wx, wy + ww * 0.7); x.quadraticCurveTo(wx, wy + ww * 0.2, wx + ww / 2, wy); x.quadraticCurveTo(wx + ww, wy + ww * 0.2, wx + ww, wy + ww * 0.7); x.lineTo(wx + ww, wy + wh); x.closePath(); }
      else x.rect(wx, wy, ww, wh);
    };
    const roll = rng.next(), lit = roll < s.lit;
    if (s.shutters && D) for (const sx of [wx - 6, wx + ww + 1]) { R(sx, wy - 1, 5, wh + 2, s.shutters); for (let k = 2; k < wh; k += 3) R(sx + 0.6, wy + k, 3.8, 0.9, 'rgba(20,8,16,0.35)'); x.strokeStyle = P.ink; x.lineWidth = 1; x.strokeRect(sx, wy - 1, 5, wh + 2); }
    path();
    x.fillStyle = lit ? (s.glow ?? '#ffcf72') : GLASS; x.fill();
    x.save(); x.clip();
    if (lit) {
      R(wx, wy, ww, wh * 0.45, 'rgba(255,250,215,0.55)'); R(wx, wy + wh * 0.72, ww, wh * 0.3, 'rgba(190,80,30,0.45)');
      if (D && rng.chance(0.35)) { x.fillStyle = 'rgba(50,22,18,0.75)'; const px = wx + ww * rng.range(0.3, 0.7); x.beginPath(); x.arc(px, wy + wh * 0.5, ww * 0.15, 0, 7); x.fill(); x.fillRect(px - ww * 0.2, wy + wh * 0.62, ww * 0.4, wh); }
    } else {
      R(wx, wy + wh * 0.5, ww, wh * 0.5, 'rgba(120,140,150,0.2)');
      if (roll > 0.52) { x.fillStyle = 'rgba(214,232,226,0.34)'; x.beginPath(); x.moveTo(wx, wy + wh * 0.62); x.lineTo(wx + ww * 0.72, wy); x.lineTo(wx + ww, wy); x.lineTo(wx, wy + wh * 0.95); x.fill(); }
      if (D && roll > 0.4 && roll < 0.52) R(wx, wy, ww * 0.34, wh, alpha(trim, 0.45)); // a curtain left behind
      if (D && roll > 0.9) { x.fillStyle = '#0f0c12'; x.beginPath(); x.moveTo(wx + ww * 0.3, wy + wh * 0.2); x.lineTo(wx + ww * 0.7, wy + wh * 0.35); x.lineTo(wx + ww * 0.55, wy + wh * 0.55); x.lineTo(wx + ww * 0.85, wy + wh * 0.8); x.lineTo(wx + ww * 0.35, wy + wh * 0.75); x.closePath(); x.fill(); }
    }
    if (D) { R(wx, wy, ww, 2.4, 'rgba(10,4,10,0.5)'); R(wx, wy, 1.8, wh, 'rgba(10,4,10,0.35)'); } // set back into the wall
    x.restore();
    // glazing bars
    if (s.style !== 'slit') {
      x.strokeStyle = s.frame; x.lineWidth = D ? 1.3 : 0.8;
      const nx = s.style === 'grid' || s.style === 'arch' ? Math.max(2, Math.round(ww / 6)) : 2, ny = s.style === 'grid' || s.style === 'arch' ? Math.max(2, Math.round(wh / 7)) : 2;
      x.beginPath();
      for (let k = 1; k < nx; k++) { x.moveTo(wx + (ww * k) / nx, wy + (s.style === 'arch' || s.style === 'point' ? 2 : 0)); x.lineTo(wx + (ww * k) / nx, wy + wh); }
      for (let k = 1; k < ny; k++) { x.moveTo(wx, wy + (wh * k) / ny); x.lineTo(wx + ww, wy + (wh * k) / ny); }
      x.stroke();
    }
    if (D && !lit && roll < s.lit + 0.13 && s.style !== 'grid') { // boarded up
      for (const [a, b, col] of [[2, wh - 4, P.brownLight], [wh - 3, 3, P.brown], [wh * 0.5, wh * 0.44, P.brownLight]] as [number, number, string][]) { line(wx - 2, wy + a, wx + ww + 2, wy + b, 4.6, P.ink); line(wx - 1.5, wy + a, wx + ww + 1.5, wy + b, 3, col); }
    }
    path(); x.strokeStyle = D ? P.ink : alpha(P.ink, 0.5); x.lineWidth = D ? 1.5 : 0.8; x.stroke();
    if (D) {
      R(wx - 2.5, wy + wh + 2.6, ww + 5, 3, 'rgba(20,8,16,0.28)');
      R(wx - 2.5, wy + wh, ww + 5, 2.8, mix(trim, base, 0.35)); R(wx - 2.5, wy + wh, ww + 5, 1, 'rgba(255,246,220,0.55)');
      if (rng.chance(0.3)) { const sg = x.createLinearGradient(0, wy + wh, 0, wy + wh + 20); sg.addColorStop(0, 'rgba(40,20,16,0.35)'); sg.addColorStop(1, 'rgba(40,20,16,0)'); R(wx + rng.range(0, ww - 3), wy + wh + 3, 3, 18, sg as any); }
    }
  };
  /** rows of windows between two heights */
  const grid = (y0: number, y1: number, floor: number, col: number, s: Win, fx = 0.56, fy = 0.58, each?: (cx: number, cy: number, cw: number, r: number, c: number) => void) => {
    const rows = Math.max(1, Math.round((y1 - y0) / floor)), fh = (y1 - y0) / rows, m = fw * 0.06;
    const cols = Math.max(1, Math.round((fw - m * 2) / col)), cw = (fw - m * 2) / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cx = m + c * cw, cy = y0 + r * fh;
      each?.(cx, cy, cw, r, c);
      win(cx + cw * (1 - fx) / 2, cy + fh * (1 - fy) * 0.45, cw * fx, fh * fy, s);
    }
    // a hint of windows on the return wall
    if (D) for (let r = 0; r < rows; r++) { R(fw + side * 0.3, y0 + r * fh + fh * 0.22, side * 0.4, fh * fy, 'rgba(12,6,16,0.55)'); }
    return { rows, fh, cw, m };
  };
  const door = (dx: number, dw: number, dh: number, col: string) => {
    pen.begin().rect(dx - 3, -dh - 3, dw + 6, dh + 3).ink(mix(trim, base, 0.3), 1.4);
    pen.begin().rect(dx, -dh, dw, dh).ink(col, 1.4);
    R(dx + 2, -dh + 3, dw - 4, dh * 0.32, 'rgba(255,240,200,0.14)'); R(dx, -dh, dw, 3, 'rgba(10,4,10,0.4)');
    x.fillStyle = P.brassLight; x.beginPath(); x.arc(dx + dw - 3.5, -dh * 0.45, 1.3, 0, 7); x.fill();
  };
  const awning = (ax: number, ay: number, aw: number, ah: number, a: string, b: string) => {
    R(ax + 2, ay + ah, aw, 9, 'rgba(14,6,14,0.38)');
    const n = Math.max(4, Math.round(aw / 11)), sw = aw / n;
    for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? b : a; x.beginPath(); x.moveTo(ax + i * sw * 0.94 + aw * 0.03, ay); x.lineTo(ax + (i + 1) * sw * 0.94 + aw * 0.03, ay); x.lineTo(ax + (i + 1) * sw, ay + ah); x.arc(ax + (i + 0.5) * sw, ay + ah, sw / 2, 0, Math.PI); x.closePath(); x.fill(); x.strokeStyle = P.ink; x.lineWidth = 1.1; x.stroke(); }
    R(ax + aw * 0.03, ay, aw * 0.94, 3, 'rgba(255,248,220,0.35)');
  };
  const pipe = (px: number, y0: number, y1: number, r: number, col: string) => {
    R(px + r, y0, r, y1 - y0, 'rgba(14,6,14,0.3)');
    pen.begin().rect(px - r, y0, r * 2, y1 - y0).ink(col, 1.3); R(px - r * 0.6, y0 + 1, r * 0.5, y1 - y0 - 2, 'rgba(255,240,210,0.4)');
    for (let y = y0 + 12; y < y1; y += 34) pen.begin().rect(px - r - 1.5, y, r * 2 + 3, 4).ink(mix(col, '#1a1014', 0.25), 1.1);
  };
  /** a bite out of the facade: dark rooms, a bent floor slab, rebar */
  const wound = () => {
    const cx = rng.range(fw * 0.3, fw * 0.75), cy = -h * rng.range(0.35, 0.62), r = Math.min(fw * 0.2, h * 0.16, 26);
    const pts: number[][] = []; for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2, q = r * rng.range(0.72, 1.2); pts.push([cx + Math.cos(a) * q * 1.15, cy + Math.sin(a) * q]); }
    pen.begin().poly(pts).ink(mix(base, '#fff0d0', 0.25), 1.4);
    const inn = pts.map(([a, b]) => [cx + (a - cx) * 0.8 + 1.5, cy + (b - cy) * 0.8 + 1.5]);
    pen.begin().poly(inn).ink('#1a1218', 1.4);
    x.save(); pen.begin().poly(inn).clip();
    R(cx - r * 1.5, cy + r * 0.1, r * 3, 4.5, mix(shade, '#1a1014', 0.2)); R(cx - r * 1.5, cy + r * 0.1, r * 3, 1.2, 'rgba(255,240,210,0.35)');
    R(cx - r * 0.3, cy - r * 0.7, 2, r * 0.8, '#4a3a30');
    x.restore();
    for (let i = 0; i < 4; i++) { const a = rng.range(-0.4, 1.2); line(cx + r * 0.7, cy - r * 0.3 + i * 5, cx + r * 0.7 + Math.cos(a) * 9, cy - r * 0.3 + i * 5 + Math.sin(a) * 7, 1.2, P.rustDark); }
  };

  // ================================================================ styles
  let sil: number[][] = [[0, 0], [0, -h], [w, -h], [w, 0]];
  const box = () => pen.begin().poly(sil);
  let roofTrim = true;
  const L = (n: number) => (D ? n : n * 0.7);
  if (o.style === 'house') {
    const rh = Math.max(24, Math.min(44, h * 0.36)), ey = -h + rh;
    sil = [[2, 0], [2, ey], [-9, ey], [7, -h], [w - 7, -h], [w + 9, ey], [w - 2, ey], [w - 2, 0]];
    x.save(); box().clip();
    wall(ey, 'siding');
    const two = -ey > 74;
    const shutter = rng.pick([P.tealDark, P.redDark, '#4d5a34', '#3d4c66']);
    const s: Win = { style: 'sash', lit: L(0.16), frame: P.paper, shutters: shutter };
    if (two) { grid(ey + 9, ey * 0.5, 40, 38, s, 0.4, 0.66); ledge(ey * 0.5, 3, trim, 0); }
    const gy = two ? ey * 0.5 : ey;
    const dx = fw * rng.pick([0.14, 0.44, 0.7]), dw = 17, dh = Math.min(38, -gy - 6);
    for (const px of [0.1, 0.42, 0.72]) if (Math.abs(px * fw - dx) > 20) win(px * fw, gy + 11, 17, Math.min(24, -gy * 0.42), s);
    door(dx, dw, dh, shutter);
    // porch
    pen.begin().m(dx - 14, -dh - 6).l(dx - 5, -dh - 17).l(dx + dw + 5, -dh - 17).l(dx + dw + 14, -dh - 6).close().ink(mix(shade, '#301818', 0.3), 1.6);
    R(dx - 12, -dh - 5, dw + 24, 5, 'rgba(14,6,14,0.35)');
    for (const px of [dx - 11, dx + dw + 8]) pen.begin().rect(px, -dh - 6, 3.4, dh + 6).ink(trim, 1.1);
    x.restore();
    // hipped roof in overlapping shingles; its flat ridge is the walkway
    const roof = mix(rng.pick(['#6a3b34', '#4b4f5c', '#5c4a38', '#41564f']), base, 0.12);
    const rp = [[-9, ey], [7, -h], [w - 7, -h], [w + 9, ey]];
    x.save(); pen.begin().poly(rp).fill(roof).clip();
    const rows = Math.round(rh / 7);
    for (let r = 0; r < rows; r++) {
      const y = -h + 3 + r * 7; R(-10, y + 5.4, w + 20, 1.6, 'rgba(20,8,16,0.32)');
      for (let sx = -10 + (r % 2) * 6; sx < w + 10; sx += 12) { line(sx, y, sx, y + 6, 1, 'rgba(20,8,16,0.3)'); if (rng.chance(0.24)) R(sx, y, 11, 5.4, rng.chance(0.55) ? 'rgba(255,236,196,0.17)' : 'rgba(20,8,16,0.2)'); }
    }
    x.fillStyle = 'rgba(24,10,26,0.34)'; x.beginPath(); x.moveTo(w - side - 8, -h); x.lineTo(w + 10, -h); x.lineTo(w + 10, ey); x.lineTo(w - side * 0.4, ey); x.fill();
    if (rng.chance(0.6)) { const hx = rng.range(w * 0.2, w * 0.7); pen.begin().poly([[hx - 9, ey - 12], [hx + 4, ey - 19], [hx + 13, ey - 9], [hx - 2, ey - 6]]).ink('#1f161a', 1.2); line(hx - 9, ey - 13, hx + 13, ey - 15, 2, P.brown); }
    x.restore();
    pen.begin().poly(rp).stroke(D ? o.outline : 0);
    pen.begin().rect(-11, ey - 1, w + 22, 4.5).ink(trim, 1.6);
    if (D && w > 120) { // dormer
      const gx = w * 0.5, gw = 24, top = -h + 5; const gb = ey - 4;
      pen.begin().m(gx - gw / 2 - 4, gb - 14).l(gx, top).l(gx + gw / 2 + 4, gb - 14).close().ink(mix(roof, '#1a0c14', 0.25), 1.8);
      pen.begin().rect(gx - gw / 2, gb - 14, gw, 14).ink(base, 1.6); win(gx - 7, gb - 12, 14, 9.5, { style: 'sash', lit: 0.45, frame: P.paper });
    }
  } else {
    x.save(); box().clip();
    switch (o.style) {
      case 'brick': case 'tenement': {
        wall(-h, 'brick');
        const g = o.style === 'tenement' && h > 100;
        const m = grid(-h + 18, -34, 38, 27, { style: 'sash', lit: L(0.15), frame: mix(trim, '#807060', 0.3) }, 0.5, 0.62, D ? (cx, cy, cw) => { R(cx + cw * 0.2, cy + 5, cw * 0.6, 3.4, mix(trim, base, 0.5)); if (rng.chance(0.07)) { pen.begin().rect(cx + cw * 0.28, cy + 26, cw * 0.46, 8).ink(P.steelLight, 1.2); R(cx + cw * 0.32, cy + 29, cw * 0.36, 1.2, P.steelDark); } } : undefined);
        ledge(-36, 5, mix(trim, base, 0.3), 1);
        win(fw * 0.08, -28, fw * 0.3, 22, { style: 'grid', lit: L(0.3), frame: trim }); door(fw * 0.46, 18, 28, P.tealDark); win(fw * 0.68, -28, fw * 0.24, 22, { style: 'grid', lit: L(0.3), frame: trim });
        if (g && D) { // iron fire escape
          const ex = fw * 0.52, ew = Math.min(46, fw * 0.4), iron = '#2b2028';
          for (let r = 0; r < m.rows; r++) {
            const y = -h + 18 + (r + 1) * m.fh - 5;
            R(ex + 3, y + 3, ew, 5, 'rgba(14,6,14,0.35)'); R(ex, y, ew, 3, iron);
            for (let k = 0; k <= ew; k += 5) line(ex + k, y, ex + k, y - 11, 1, iron); line(ex, y - 11, ex + ew, y - 11, 1.6, iron);
            if (r < m.rows - 1) { const f = r % 2; line(ex + (f ? 6 : ew - 6), y, ex + (f ? ew - 8 : 8), y + m.fh, 2.4, iron); line(ex + (f ? 12 : ew - 12), y, ex + (f ? ew - 2 : 2), y + m.fh, 1.2, iron); }
          }
        } else if (D) pipe(fw - 7, -h + 14, 0, 2.4, mix(shade, '#30303a', 0.4));
        ledge(-h + 6, 7, trim, 2); if (D) for (let k = 6; k < fw; k += 13) R(k, -h + 13, 4, 6, mix(trim, '#30201c', 0.45));
        break;
      }
      case 'shop': {
        wall(-h, 'stucco');
        if (h > 78) grid(-h + 16, -58, 34, 30, { style: 'sash', lit: L(0.18), frame: P.paper }, 0.5, 0.6);
        ledge(-60, 4, trim, 1);
        const n = Math.max(2, Math.round(fw / 60)), sw = (fw - 34) / n;
        for (let i = 0; i < n; i++) win(6 + i * sw, -40, sw - 7, 27, { style: 'grid', lit: 0.4, frame: trim });
        door(fw - 26, 19, 36, P.redDark); R(0, -11, fw, 11, alpha(mix(shade, '#1a1014', 0.35), 0.8));
        awning(2, -56, fw - 4, 13, rng.pick([P.red, P.teal, P.orange]), P.paper);
        break;
      }
      case 'saloon': {
        wall(-h, 'planks');
        ledge(-h + 4, 8, trim, 2); if (D) for (let k = 5; k < fw; k += 16) pen.begin().m(k, -h + 12).l(k + 7, -h + 12).q(k + 6, -h + 18, k, -h + 21).close().ink(mix(trim, base, 0.4), 1);
        const top = -h + 24;
        if (h > 105) grid(top + 16, -52, 40, 34, { style: 'sash', lit: L(0.15), frame: trim, shutters: rng.pick([P.rust, '#5a6a4a', P.tealDark]) }, 0.42, 0.6);
        // ghost of a painted sign
        if (D && fw > 70) { R(fw * 0.12, top - 1, fw * 0.76, 15, alpha(P.paper, 0.5)); x.font = '12px "Luckiest Guy", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = alpha(P.redDark, 0.62); x.fillText(rng.pick(['DRY GOODS', 'SALOON', 'FEED & SEED', 'ASSAY', 'BATHS 5¢', 'UNDERTAKER']), fw / 2, top + 7.5); }
        win(fw * 0.09, -36, fw * 0.24, 24, { style: 'grid', lit: L(0.3), frame: trim }); win(fw * 0.67, -36, fw * 0.24, 24, { style: 'grid', lit: L(0.3), frame: trim });
        pen.begin().rect(fw * 0.42, -36, fw * 0.16, 36).ink('#1c1216', 1.4); for (const d of [0.425, 0.505]) pen.begin().rect(fw * d, -29, fw * 0.07, 17).ink(P.brown, 1.1); // bat-wing doors
        R(0, -42, fw, 14, 'rgba(14,6,14,0.38)');
        pen.begin().poly([[-2, -44], [4, -52], [fw - 2, -52], [fw + 4, -44]]).ink(mix(shade, P.rust, 0.3), 1.6);
        for (let k = 0; k <= 4; k++) { const px = 3 + (k * (fw - 9)) / 4; pen.begin().rect(px, -44, 3.6, 44).ink(mix(shade, '#2a1810', 0.2), 1.1); }
        break;
      }
      case 'adobe': {
        wall(-h, 'stucco', mix(base, '#e8b878', 0.45), mix(shade, '#b07a48', 0.3));
        for (let y = -h + 20; y < -44; y += 62) for (let k = 9; k < fw - 4; k += 15) { x.fillStyle = 'rgba(14,6,14,0.3)'; x.beginPath(); x.ellipse(k + 4, y + 7, 3, 8, -0.5, 0, 7); x.fill(); pen.begin().ell(k, y, 3.6, 3.6).ink(P.brown, 1.3); x.fillStyle = P.brownLight; x.beginPath(); x.arc(k - 0.8, y - 0.8, 1.5, 0, 7); x.fill(); } // vigas
        grid(-h + 34, -40, 54, 44, { style: 'deep', lit: L(0.2), frame: P.tealDark }, 0.34, 0.42);
        door(fw * 0.42, 20, 33, P.teal); win(fw * 0.12, -31, 17, 17, { style: 'sash', lit: L(0.3), frame: P.tealDark }); win(fw * 0.72, -31, 17, 17, { style: 'sash', lit: L(0.3), frame: P.tealDark });
        if (D) for (let k = 0; k < 4; k++) { const px = fw * 0.12 + k * 5; line(px, -h + 26, px, -h + 40 + (k % 2) * 4, 3.4, P.redDark); }
        roofTrim = false; R(0, -h, w, 5, 'rgba(255,240,205,0.45)');
        break;
      }
      case 'motel': {
        const c2 = rng.pick(['#7fb0a4', '#d98f70', '#d8b46a']);
        wall(-h, 'stucco', mix(base, c2, 0.55), mix(shade, c2, 0.25));
        const rows = Math.max(1, Math.round(h / 46)), fh = h / rows;
        for (let r = 0; r < rows; r++) {
          const y = -h + r * fh; const n = Math.max(2, Math.round(fw / 48)), cw = fw / n;
          for (let i = 0; i < n; i++) { win(i * cw + cw * 0.46, y + fh * 0.28, cw * 0.42, fh * 0.34, { style: 'sash', lit: L(0.22), frame: P.paper }); pen.begin().rect(i * cw + cw * 0.12, y + fh * 0.24, cw * 0.24, fh * 0.7).ink(rng.pick([P.red, P.tealDark, P.gold]), 1.2); }
          if (r < rows - 1) { R(0, y + fh, fw, 9, 'rgba(14,6,14,0.36)'); R(0, y + fh - 4, fw, 5, trim); for (let k = 2; k < fw; k += 6) line(k, y + fh - 4, k, y + fh - 14, 1.1, P.inkSoft); line(0, y + fh - 14, fw, y + fh - 14, 2, P.inkSoft); }
        }
        break;
      }
      case 'factory': {
        wall(-h, 'brick', mix(base, '#8a4a38', 0.35), mix(shade, '#4a2420', 0.3));
        const n = Math.max(2, Math.round(fw / 42)), cw = fw / n, rows = Math.max(1, Math.round((h - 24) / 66)), fh = (h - 24) / rows;
        for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) win(i * cw + cw * 0.2, -h + 24 + r * fh + 4, cw * 0.6, fh * 0.72, { style: 'arch', lit: L(r === rows - 1 ? 0.65 : 0.3), frame: '#241a1c', glow: '#ff9a44' });
        for (let i = 0; i <= n; i++) { const px = Math.min(fw - 7, i * cw - 3.5); R(px + 7, -h + 14, 3, h, 'rgba(14,6,14,0.3)'); pen.begin().rect(Math.max(0, px), -h + 12, 7, h).ink(mix(shade, '#7a4434', 0.3), 1.2); R(Math.max(0, px) + 1, -h + 14, 1.6, h, 'rgba(255,220,170,0.25)'); }
        ledge(-h + 5, 8, mix(trim, shade, 0.4), 2);
        if (D) { pipe(fw - 14, -h + 18, 0, 4, P.rust); pipe(fw - 26, -h * 0.55, 0, 3, P.steelDark); }
        break;
      }
      case 'shed': {
        wall(-h, 'metal', mix(base, '#7d8a8c', 0.25), shade);
        for (let i = 0; i < 9; i++) { const sx = rng.range(0, fw), sy = rng.range(-h, -h * 0.3); const g = x.createLinearGradient(0, sy, 0, sy + 50); g.addColorStop(0, 'rgba(150,72,34,0.55)'); g.addColorStop(1, 'rgba(150,72,34,0)'); x.fillStyle = g; x.fillRect(sx, sy, rng.range(5, 16), 50); }
        grid(-h + 14, -h + 36, 22, 26, { style: 'grid', lit: L(0.35), frame: '#241a1c', glow: '#ffa850' }, 0.8, 0.7);
        for (let y = -h + 62; y < -52; y += 40) ledge(y, 3, mix(shade, '#2a2024', 0.3), 0);
        const dw = Math.min(62, fw * 0.46), dx = fw * 0.5 - dw / 2;
        pen.begin().rect(dx, -46, dw, 46).ink('#4c4a48', 1.8); for (let y = -42; y < 0; y += 5) R(dx + 1, y, dw - 2, 1.3, 'rgba(14,6,14,0.4)');
        x.save(); x.beginPath(); x.rect(dx - 3, -54, dw + 6, 8); x.clip(); R(dx - 3, -54, dw + 6, 8, P.gold); for (let k = -8; k < dw + 12; k += 12) { x.fillStyle = P.ink; x.beginPath(); x.moveTo(dx + k, -46); x.lineTo(dx + k + 8, -54); x.lineTo(dx + k + 14, -54); x.lineTo(dx + k + 6, -46); x.fill(); } x.restore();
        x.strokeStyle = P.ink; x.lineWidth = 1.4; x.strokeRect(dx - 3, -54, dw + 6, 8);
        break;
      }
      case 'deco': {
        wall(-h, 'concrete');
        const n = Math.max(3, Math.round(fw / 24)), cw = fw / n, rows = Math.max(3, Math.round((h - 74) / 26)), fh = (h - 74) / rows;
        for (let i = 0; i < n; i++) {
          R(i * cw + cw * 0.24, -h + 34, cw * 0.56, h - 74, alpha(mix(shade, '#140c18', 0.45), 0.75));
          for (let r = 0; r < rows; r++) win(i * cw + cw * 0.28, -h + 36 + r * fh, cw * 0.48, fh * 0.66, { style: 'sash', lit: L(0.17), frame: '#352a30' });
        }
        for (let i = 0; i <= n; i++) { const px = i * cw - cw * 0.18, c = Math.abs(i - n / 2) < n * 0.3 ? 14 : 24; R(px + cw * 0.36, -h + c, 3, h - c - 38, 'rgba(14,6,14,0.28)'); R(px, -h + c, cw * 0.36, h - c - 38, mix(base, '#fff0cc', 0.2)); R(px, -h + c, 1.6, h - c - 38, 'rgba(255,246,220,0.55)'); }
        // sunburst crown
        x.strokeStyle = alpha(P.brassLight, 0.8); x.lineWidth = 1.6; for (let k = 0; k <= 8; k++) { const a = Math.PI + (k / 8) * Math.PI; x.beginPath(); x.moveTo(fw / 2 + Math.cos(a) * 7, -h + 32 + Math.sin(a) * 6); x.lineTo(fw / 2 + Math.cos(a) * 24, -h + 32 + Math.sin(a) * 20); x.stroke(); }
        ledge(-h + 4, 5, trim, 2); ledge(-40, 6, trim, 1);
        pen.begin().rect(fw * 0.38, -32, fw * 0.24, 32).ink('#1c1216', 1.6); R(fw * 0.4, -30, fw * 0.2, 6, alpha(P.gold, 0.7)); awning(fw * 0.3, -42, fw * 0.4, 8, P.redDark, P.red);
        win(fw * 0.07, -27, fw * 0.2, 20, { style: 'grid', lit: L(0.4), frame: P.brassDark }); win(fw * 0.72, -27, fw * 0.2, 20, { style: 'grid', lit: L(0.4), frame: P.brassDark });
        break;
      }
      case 'office': {
        const flood = o.art === 'flood';
        wall(-h, 'concrete', mix(base, '#4a6068', 0.4), mix(shade, '#28343c', 0.4));
        const n = Math.max(4, Math.round(fw / 17)), cw = (fw - 8) / n, rows = Math.max(3, Math.round((h - 46) / 19)), fh = (h - 46) / rows;
        const sky = x.createLinearGradient(0, -h, fw * 0.5, -h * 0.2); sky.addColorStop(0, flood ? '#8f8bb0' : '#bcd2c4'); sky.addColorStop(0.5, flood ? '#4a4c6c' : '#6b8f94'); sky.addColorStop(1, '#2a3440');
        for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
          const a = 4 + i * cw, y = -h + 12 + r * fh, q = rng.next();
          x.fillStyle = q < L(0.1) ? (flood ? '#b8f08a' : '#ffcf72') : q < 0.3 ? '#17141c' : sky; x.fillRect(a + 0.8, y, cw - 1.6, fh - 4);
          if (q > 0.3 && q < 0.42) { x.fillStyle = '#17141c'; x.beginPath(); x.moveTo(a + 2, y + 3); x.lineTo(a + cw - 3, y + fh * 0.3); x.lineTo(a + cw * 0.5, y + fh * 0.6); x.fill(); }
          if (q > 0.72) { x.fillStyle = 'rgba(255,250,230,0.2)'; x.beginPath(); x.moveTo(a + 1, y + fh - 5); x.lineTo(a + cw * 0.6, y); x.lineTo(a + cw - 2, y); x.lineTo(a + cw * 0.3, y + fh - 5); x.fill(); }
        }
        for (let r = 0; r <= rows; r++) { R(0, -h + 8 + r * fh, fw, 3.4, mix(base, '#dfe6e0', 0.2)); R(0, -h + 11.4 + r * fh, fw, 1.6, 'rgba(14,6,14,0.35)'); }
        for (let i = 0; i <= n; i += 2) R(3 + i * cw, -h + 8, 2, h - 40, mix(base, '#dfe6e0', 0.3));
        R(0, -34, fw, 34, mix(shade, '#1a1820', 0.35)); door(fw * 0.4, 24, 29, '#26343a'); win(fw * 0.08, -27, fw * 0.26, 20, { style: 'grid', lit: L(0.3), frame: trim }); win(fw * 0.68, -27, fw * 0.24, 20, { style: 'grid', lit: L(0.3), frame: trim });
        break;
      }
      case 'bunker': {
        wall(-h, 'concrete');
        grid(-h + 30, -56, 46, 38, { style: 'slit', lit: L(0.3), frame: P.ink, glow: '#ff9a5a' }, 0.7, 0.2);
        const num = String(rng.int(1, 9)); x.font = '34px "Luckiest Guy", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = alpha(P.paper, 0.45); if (D) x.fillText('0' + num, fw * 0.77, -h * 0.5);
        x.save(); x.beginPath(); x.rect(0, -56, fw, 8); x.clip(); R(0, -56, fw, 8, P.gold); for (let k = -8; k < fw; k += 16) { x.fillStyle = '#2a2024'; x.beginPath(); x.moveTo(k, -48); x.lineTo(k + 8, -56); x.lineTo(k + 16, -56); x.lineTo(k + 8, -48); x.fill(); } x.restore();
        for (const px of [0, fw * 0.32, fw * 0.66]) { R(px + 9, -h, 4, h, 'rgba(14,6,14,0.25)'); pen.begin().poly([[px, 0], [px, -h + 12], [px + 7, -h + 12], [px + 11, 0]]).ink(mix(base, '#f0f0e8', 0.12), 1.3); }
        pen.begin().rect(fw * 0.42, -38, 30, 38).ink('#4a5350', 1.8); pen.begin().ell(fw * 0.42 + 15, -20, 7, 7).stroke(2, P.steelLight); line(fw * 0.42 + 8, -20, fw * 0.42 + 22, -20, 1.6, P.steelLight);
        ledge(-h + 4, 9, mix(trim, base, 0.5), 2);
        break;
      }
      case 'containers': {
        const rows = Math.max(2, Math.round(h / 36)), ch = h / rows;
        const cols = ['#a8503a', '#3f6d78', '#7d8450', '#c08a3a', '#5b6478', '#8a8f92'];
        for (let r = 0; r < rows; r++) {
          const split = w > 130 ? (r % 2 ? 0.42 : 0.6) : 1; const y = -h + r * ch;
          let a = 0;
          for (const sw of split < 1 ? [split * w, (1 - split) * w] : [w]) {
            const c = mix(rng.pick(cols), base, 0.25);
            const g = x.createLinearGradient(0, y, 0, y + ch); g.addColorStop(0, mix(c, '#fff0cc', 0.24)); g.addColorStop(0.25, c); g.addColorStop(1, mix(c, '#1c1018', 0.42));
            x.fillStyle = g; x.fillRect(a, y, sw, ch);
            for (let k = 5; k < sw - 3; k += 6.4) { R(a + k, y + 4, 2.4, ch - 8, 'rgba(14,6,14,0.24)'); R(a + k + 3, y + 4, 1.1, ch - 8, 'rgba(255,240,210,0.2)'); }
            if (rng.chance(0.4)) { R(a + sw - 26, y + 4, 22, ch - 8, mix(c, '#1c1018', 0.12)); for (const k of [6, 15]) line(a + sw - 26 + k, y + 4, a + sw - 26 + k, y + ch - 4, 1.8, P.steelLight); }
            else if (sw > 50) { x.fillStyle = alpha(P.paper, 0.55); x.font = `${ch * 0.34}px "Luckiest Guy", Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(rng.pick(['QZ-7', 'RELIEF', 'MIL', 'KEEP OUT']), a + sw * 0.45, y + ch * 0.54); }
            for (let k = 0; k < 2; k++) { const sx = a + rng.range(2, sw - 8); const s2 = x.createLinearGradient(0, y, 0, y + ch); s2.addColorStop(0, 'rgba(130,62,30,0.55)'); s2.addColorStop(1, 'rgba(130,62,30,0)'); x.fillStyle = s2; x.fillRect(sx, y + 3, rng.range(3, 9), ch); }
            R(a, y, sw, 3, 'rgba(255,240,210,0.3)'); R(a, y + ch - 3, sw, 3, 'rgba(14,6,14,0.4)');
            pen.begin().rect(a, y, sw, ch).stroke(D ? 1.8 : 0.8);
            a += sw;
          }
        }
        R(fw, -h, side, h, 'rgba(24,10,26,0.28)'); roofTrim = false;
        break;
      }
      case 'barracks': {
        wall(-h, 'siding');
        grid(-h + 18, -40, 40, 32, { style: 'sash', lit: L(0.18), frame: P.paper }, 0.52, 0.5, D ? (cx, cy, cw) => { if (rng.chance(0.16)) { line(cx + cw * 0.2, cy + 6, cx + cw * 0.8, cy + 24, 2.2, P.gold); line(cx + cw * 0.8, cy + 6, cx + cw * 0.2, cy + 24, 2.2, P.gold); } } : undefined);
        door(fw * 0.44, 22, 34, '#4c5a44');
        if (D && h > 90) { // quarantine drape
          const bx = fw * 0.12, bw = Math.min(40, fw * 0.28), bh = Math.min(86, h * 0.55);
          pen.begin().m(bx, -h + 10).l(bx + bw, -h + 10).l(bx + bw - 1, -h + 10 + bh).l(bx + bw * 0.66, -h + bh + 3).l(bx + bw * 0.4, -h + 12 + bh).l(bx + 1, -h + bh + 4).close().ink(P.gold, 1.8);
          R(bx + bw * 0.6, -h + 11, 4, bh - 8, 'rgba(120,60,10,0.25)');
          const cy = -h + 10 + bh * 0.42, cx = bx + bw / 2; x.strokeStyle = P.ink; x.lineWidth = 2.6; for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k * Math.PI * 2) / 3; x.beginPath(); x.arc(cx + Math.cos(a) * 6.5, cy + Math.sin(a) * 6.5, 6, a - 2.3, a + 2.3); x.stroke(); } x.fillStyle = P.ink; x.beginPath(); x.arc(cx, cy, 2.4, 0, 7); x.fill();
        }
        ledge(-h + 4, 5, trim, 2);
        break;
      }
      case 'brutal': {
        wall(-h, 'concrete');
        const rows = Math.max(3, Math.round((h - 34) / 32)), fh = (h - 34) / rows, n = Math.max(2, Math.round(fw / 34)), cw = fw / n;
        for (let r = 0; r < rows; r++) {
          const y = -h + 8 + r * fh;
          for (let i = 0; i < n; i++) {
            R(i * cw + 3, y + 3, cw - 6, fh - 8, '#1a1620'); win(i * cw + 6, y + 5, cw * 0.4, fh - 12, { style: 'sash', lit: L(0.16), frame: '#453c48', glow: '#c8f08e' });
            if (rng.chance(0.55)) { pen.begin().rect(i * cw + 2, y + fh * 0.55, cw - 4, fh * 0.36).ink(mix(base, '#e0dcd8', rng.range(0, 0.2)), 1.3); R(i * cw + 3, y + fh * 0.55, cw - 6, 1.5, 'rgba(255,246,230,0.4)'); if (D && rng.chance(0.3)) R(i * cw + 6, y + fh * 0.5, 9, fh * 0.34, alpha(rng.pick([P.red, P.teal, P.parchmentShade]), 0.8)); }
          }
          R(0, y - 3, fw, 5, mix(base, '#e0dcd8', 0.15)); R(0, y + 2, fw, 4, 'rgba(10,4,14,0.4)');
        }
        for (let i = 1; i < n; i++) R(i * cw - 2.5, -h, 5, h, mix(base, '#e0dcd8', 0.08));
        break;
      }
      case 'gothic': {
        wall(-h, 'stone');
        const s: Win = { style: 'point', lit: L(0.24), frame: '#2a2230', glow: '#c6ee86' };
        grid(-h + 34, -44, 56, 30, s, 0.5, 0.74);
        for (let y = -h + 88; y < -60; y += 56) ledge(y, 4, mix(trim, base, 0.5), 0);
        for (let k = 0; k <= 3; k++) { const px = (k * (fw - 9)) / 3; R(px + 9, -h + 22, 4, h, 'rgba(10,4,14,0.35)'); pen.begin().poly([[px, 0], [px, -h + 26], [px + 4.5, -h + 16], [px + 9, -h + 26], [px + 9, 0]]).ink(mix(base, '#e8e4ea', 0.12), 1.3); }
        pen.begin().m(fw * 0.4, 0).l(fw * 0.4, -24).q(fw * 0.42, -36, fw * 0.5, -42).q(fw * 0.58, -36, fw * 0.6, -24).l(fw * 0.6, 0).close().ink('#120e16', 2);
        ledge(-h + 5, 6, mix(trim, base, 0.4), 2); if (D) for (let k = 4; k < fw; k += 12) pen.begin().m(k, -h + 11).q(k + 4, -h + 19, k + 8, -h + 11).stroke(1.4, 'rgba(14,6,16,0.6)');
        break;
      }
      case 'clinic': {
        wall(-h, 'concrete', mix(base, '#efe8d8', 0.72), mix(shade, '#a8a49c', 0.55));
        grid(-h + 40, -40, 36, 30, { style: 'sash', lit: L(0.24), frame: P.steelLight, glow: '#e8f6d8' }, 0.6, 0.56);
        R(0, -h + 15, fw, 9, P.teal); R(0, -h + 24, fw, 3, 'rgba(14,6,14,0.25)');
        if (h > 100) { pen.begin().rect(fw * 0.5 - 17, -h + 42, 34, 34).ink(P.white, 1.8); R(fw * 0.5 - 4, -h + 47, 8, 24, P.redBright); R(fw * 0.5 - 12, -h + 55, 24, 8, P.redBright); }
        pen.begin().rect(fw * 0.34, -34, fw * 0.32, 34).ink('#28363c', 1.6); R(fw * 0.5 - 1, -34, 2, 34, P.steelLight); ledge(-42, 6, P.white, 0, fw * 0.28, fw * 0.72);
        ledge(-h + 3, 6, trim, 2);
        break;
      }
      case 'bank': {
        wall(-h, 'stone', mix(base, '#d8c8a4', 0.45), mix(shade, '#8a7654', 0.3));
        if (h > 110) grid(-h + 26, -92, 36, 32, { style: 'sash', lit: L(0.14), frame: P.brassDark }, 0.46, 0.62);
        ledge(-h + 4, 8, trim, 2);
        R(0, -74, fw, 74, 'rgba(14,6,14,0.45)'); pen.begin().rect(fw * 0.4, -46, fw * 0.2, 46).ink('#2b2020', 1.6);
        pen.begin().poly([[2, -76], [fw / 2, -98], [fw - 2, -76]]).ink(mix(trim, base, 0.2), 1.8); x.fillStyle = P.brass; x.beginPath(); x.arc(fw / 2, -84, 5, 0, 7); x.fill(); x.lineWidth = 1.2; x.strokeStyle = P.ink; x.stroke();
        for (let k = 0; k < 5; k++) { const px = 6 + (k * (fw - 22)) / 4; pen.begin().rect(px, -70, 10, 66).ink(mix(trim, base, 0.15), 1.3); R(px + 1.4, -68, 2.4, 62, 'rgba(255,250,225,0.6)'); R(px + 7, -70, 2.4, 66, 'rgba(14,6,14,0.25)'); }
        ledge(-76, 6, trim, 0); ledge(-6, 6, trim, 0);
        break;
      }
      case 'haven': {
        // lived in and looked after: patched walls, warm rooms, flower boxes
        wall(-h, 'brick', mix(base, '#c07a4c', 0.6), mix(shade, '#7a4430', 0.5));
        for (let i = 0; i < 4; i++) { const px = rng.range(4, fw - 34), py = rng.range(-h + 60, -24); pen.begin().rect(px, py, rng.range(20, 32), rng.range(14, 22)).ink(rng.pick(['#8fa09a', '#b88a4a', '#7a8c86']), 1.4); }
        grid(-h + 48, -42, 46, 36, { style: 'sash', lit: 0.86, frame: P.paper, shutters: P.teal }, 0.42, 0.52, D ? (cx, cy, cw) => { if (rng.chance(0.6)) { const by = cy + 34; pen.begin().rect(cx + cw * 0.22, by, cw * 0.56, 5).ink(P.brown, 1.2); for (let k = 0; k < 5; k++) { x.fillStyle = k % 2 ? P.oliveLight : rng.pick([P.redBright, P.gold, P.paper]); x.beginPath(); x.arc(cx + cw * (0.26 + k * 0.12), by - 2, 2.8, 0, 7); x.fill(); } } } : undefined);
        win(fw * 0.1, -31, 24, 21, { style: 'grid', lit: 1, frame: P.paper }); door(fw * 0.46, 20, 34, P.teal); win(fw * 0.72, -31, 24, 21, { style: 'grid', lit: 1, frame: P.paper });
        awning(fw * 0.36, -47, fw * 0.32, 9, P.teal, P.paper);
        pipe(fw - 7, -h + 14, 0, 2.6, P.steelDark);
        break;
      }
    }
    if (o.style !== 'haven' && o.style !== 'containers' && h > 90 && rng.chance(D ? 0.42 : 0.3)) wound();
    x.restore();
  }

  // ---------------------------------------------------------------- weather and light on everything
  x.save(); box().clip();
  if (D && o.style !== 'haven') for (let i = 0; i < 4; i++) {
    const sx = rng.range(2, fw - 6), sy = -h + 8; const g = x.createLinearGradient(0, sy, 0, sy + h * 0.45); g.addColorStop(0, 'rgba(60,30,20,0.34)'); g.addColorStop(1, 'rgba(60,30,20,0)');
    x.fillStyle = g; x.fillRect(sx, sy, rng.range(2, 6), h * 0.45);
  }
  const ao = x.createLinearGradient(0, -Math.min(70, h * 0.5), 0, 0); ao.addColorStop(0, 'rgba(26,10,22,0)'); ao.addColorStop(1, 'rgba(26,10,22,0.5)');
  x.fillStyle = ao; x.fillRect(-12, -70, w + 24, 70);
  const sun = x.createLinearGradient(0, 0, fw * 0.7, 0); sun.addColorStop(0, 'rgba(255,226,164,0.3)'); sun.addColorStop(0.18, 'rgba(255,226,164,0.1)'); sun.addColorStop(1, 'rgba(255,226,164,0)');
  x.fillStyle = sun; x.fillRect(-12, -h, fw, h);
  R(0, -h, 2.2, h, 'rgba(255,240,200,0.5)');
  x.restore();
  if (o.outline > 0) box().stroke(o.outline, D ? P.ink : alpha(P.ink, 0.55));
  // parapet: the bright walkable edge the whole game reads against
  if (D && o.style !== 'house') {
    pen.begin().rect(-4, -h - 6, w + 8, 9).ink(roofTrim ? trim : mix(base, '#fff0cc', 0.35), o.outline);
    R(-2.5, -h - 4.4, w + 5, 2, 'rgba(255,250,226,0.65)'); R(fw, -h - 4.6, side + 2, 6, 'rgba(26,10,22,0.28)');
  } else if (D) { pen.begin().rect(4, -h - 4, w - 8, 6).ink(mix(trim, '#8a5a40', 0.25), o.outline * 0.8); R(6, -h - 3, w - 12, 1.5, 'rgba(255,250,226,0.6)'); }
}
