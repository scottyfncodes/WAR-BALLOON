import { P } from './palette';
import { makeCanvas, pen, daub } from './ink';
import { mix, alpha } from './paint';
import { paintStructure, structStyle } from './architecture';
import { RNG } from '../core/math';
import type { Biome } from '../game/biomes';

/** Multiplane camera: far skyline, distant blocks, middle ground, near set pieces, and dark shapes passing in front of the lens. */
export type LayerKind = 'far' | 'dist' | 'mid' | 'near' | 'fore';
type Ctx = CanvasRenderingContext2D;

/** Tileable parallax strip for any biome. Ground line at the bottom (H). */
export function paintBiomeLayer(b: Biome, kind: LayerKind, W: number, H: number, seed: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, H);
  const rng = new RNG(seed + b.art.length * 101);
  const sky = b.sky;
  pen.use(x, 0);
  /** draws an element again on the far side when it crosses the seam, with the same random numbers */
  const wrap = (bx: number, bw: number, fn: (ox: number) => void) => {
    const s = rng.s; fn(bx); const e = rng.s;
    if (bx + bw > W) { rng.s = s; fn(bx - W); }
    if (bx < 0) { rng.s = s; fn(bx + W); }
    rng.s = e;
  };
  const ridgeY = (i: number, base: number, amp: number, freq: number, s: number) => {
    const u = (i / W) * Math.PI * 2;
    return base - amp * (0.5 + 0.3 * Math.sin(u * freq + s) + 0.14 * Math.sin(u * (freq * 2 + 1) + s * 2) + 0.06 * Math.sin(u * (freq * 5 + 2) + s * 3));
  };
  /** rolling land, lit along its crest */
  const ridge = (base: number, amp: number, freq: number, col: string, s = 0, ink = 0) => {
    const path = () => { x.beginPath(); x.moveTo(-4, H); for (let i = -4; i <= W + 4; i += 6) x.lineTo(i, ridgeY(i, base, amp, freq, s)); x.lineTo(W + 4, H); x.closePath(); };
    path(); const g = x.createLinearGradient(0, base - amp, 0, H); g.addColorStop(0, mix(col, sky.sun, 0.22)); g.addColorStop(0.35, col); g.addColorStop(1, mix(col, '#1a1018', 0.3));
    x.fillStyle = g; x.fill();
    x.save(); x.clip(); x.lineWidth = 5; x.strokeStyle = alpha(sky.sun, 0.35); path(); x.stroke();
    for (let i = 0; i < 26; i++) { const px = rng.range(0, W), y = ridgeY(px, base, amp, freq, s) + rng.range(8, 60); x.globalAlpha = 0.14; x.fillStyle = rng.chance(0.5) ? mix(col, '#1a1018', 0.5) : sky.sun; x.beginPath(); x.ellipse(px, y, rng.range(20, 70), rng.range(2, 5), rng.range(-0.1, 0.1), 0, 7); x.fill(); }
    x.restore();
    if (ink) { path(); x.lineWidth = ink; x.strokeStyle = alpha(P.ink, 0.7); x.stroke(); }
  };
  /** air between this plane and the lens: thicker at the foot, where the mist pools */
  const fog = (top: number, foot: number) => {
    const g = x.createLinearGradient(0, 0, 0, H); const col = mix(sky.horizon, sky.glow, 0.25);
    g.addColorStop(0, alpha(mix(col, sky.mid, 0.4), top)); g.addColorStop(0.55, alpha(col, (top + foot) / 2)); g.addColorStop(1, alpha(col, foot));
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
  };
  const blocks = (hMin: number, hMax: number, wMin: number, wMax: number, gMin: number, gMax: number, ink: number, topper?: (bw: number, bh: number) => void) => {
    let bx = rng.range(0, 20);
    while (bx < W - wMin * 0.6) {
      const bw = Math.min(rng.range(wMin, wMax), W - bx + 20), bh = rng.range(hMin, hMax), pal = rng.pick(b.buildings);
      const sd = rng.int(1, 99999), st = structStyle(b.art, undefined, rng), rs = rng.s;
      wrap(bx, bw, (ox) => { x.save(); x.translate(ox, H); paintStructure(x, { w: bw, h: bh, pal, seed: sd, style: st, art: b.art, outline: ink, lod: 1 }); overlayBuilding(x, b, bw, bh, sd, 1); rng.s = rs; if (st !== 'house') topper?.(bw, bh); x.restore(); });
      bx += bw + rng.range(gMin, gMax);
    }
  };
  const waterTower = (bw: number, bh: number, col: string = P.rust) => {
    const tx = bw * 0.45, ty = -bh - 4;
    pen.begin().m(tx - 13, ty).l(tx - 9, ty - 20).m(tx + 13, ty).l(tx + 9, ty - 20).m(tx - 12, ty - 4).l(tx + 9, ty - 18).stroke(2);
    pen.begin().rrect(tx - 16, ty - 44, 32, 25, 2).ink(col, 1.6); pen.begin().m(tx - 19, ty - 43).l(tx, ty - 56).l(tx + 19, ty - 43).close().ink(mix(col, '#1a1018', 0.35), 1.6);
    x.fillStyle = 'rgba(255,240,205,0.35)'; x.fillRect(tx - 14, ty - 42, 4, 21);
  };
  const flat = (pts: number[][], col: string) => { pen.begin().poly(pts).fill(col); };
  const each = (n: number, w: number, fn: (ox: number, i: number) => void) => { for (let i = 0; i < n; i++) wrap(((i + rng.range(0.1, 0.8)) / n) * W, w, (ox) => fn(ox, i)); };

  switch (b.art) {
    // ------------------------------------------------------------ SUBURBS
    case 'green': {
      const tree = (tx: number, ty: number, s: number, col: string, ink: number) => {
        pen.begin().m(tx - 4 * s, ty + 4).q(tx - 2 * s, ty - 20 * s, tx - 3 * s, ty - 44 * s).l(tx + 3 * s, ty - 44 * s).q(tx + 2 * s, ty - 20 * s, tx + 5 * s, ty + 4).close().ink(mix('#5a4430', '#1a1018', 0.2), ink);
        const pf: number[][] = []; for (let k = 0; k < 8; k++) pf.push([tx + rng.range(-24, 24) * s, ty - (48 + rng.range(-8, 30)) * s, rng.range(12, 19) * s]);
        if (ink) for (const [px, py, r] of pf) { x.fillStyle = P.ink; x.beginPath(); x.arc(px, py, r + ink * 0.8, 0, 7); x.fill(); }
        for (const [px, py, r] of pf) { x.fillStyle = mix(col, '#16201a', 0.32); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
        for (const [px, py, r] of pf) { x.fillStyle = col; x.beginPath(); x.arc(px - r * 0.14, py - r * 0.16, r * 0.8, 0, 7); x.fill(); }
        for (const [px, py, r] of pf) { x.fillStyle = mix(col, sky.sun, 0.42); x.beginPath(); x.arc(px - r * 0.34, py - r * 0.4, r * 0.36, 0, 7); x.fill(); }
      };
      if (kind === 'far') {
        ridge(H * 0.72, H * 0.42, 2, '#6d9488', 1); ridge(H * 0.9, H * 0.3, 3, '#5f8a70', 4);
        each(3, 40, (ox, i) => { const y = H * 0.56; if (i === 1) { flat([[ox + 10, y], [ox + 10, y - 34], [ox + 16, y - 78], [ox + 22, y - 34], [ox + 22, y]], '#547a70'); flat([[ox + 22, y], [ox + 22, y - 22], [ox + 50, y - 22], [ox + 50, y]], '#547a70'); } else { x.fillStyle = '#547a70'; x.beginPath(); x.ellipse(ox + 20, y - 62, 20, 13, 0, 0, 7); x.fill(); for (const d of [6, 18, 32]) x.fillRect(ox + d, y - 56, 3, 70); } });
        each(46, 40, (ox) => { x.fillStyle = mix('#4f7a62', '#6d9488', rng.next()); x.beginPath(); x.arc(ox + 20, H - rng.range(20, H * 0.26), rng.range(10, 20), 0, 7); x.fill(); });
        fog(0.5, 0.78);
      } else if (kind === 'dist') { blocks(60, 130, 70, 120, 20, 70, 0); each(9, 60, (ox) => tree(ox + 30, H + 4, rng.range(0.9, 1.4), '#6f9a5a', 0)); fog(0.44, 0.66); }
      else if (kind === 'mid') { each(5, 80, (ox) => tree(ox + 40, H + 6, rng.range(1.5, 2), '#648f48', 0)); blocks(80, 165, 95, 145, 50, 130, 0.9); each(7, 60, (ox) => tree(ox + 30, H + 10, rng.range(0.9, 1.3), '#79a24c', 0.8)); fog(0.2, 0.46); }
      else if (kind === 'near') { each(6, 100, (ox) => tree(ox + 50, H + 6, rng.range(1.5, 2.1), rng.pick(['#4d7a38', '#5d8a3a', '#3f6c40']), 2)); each(16, 60, (ox) => { x.fillStyle = rng.pick(['#3f6630', '#4b7434']); for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(ox + k * 14, H - 2, 15 + (k % 2) * 7, 0, 7); x.fill(); } }); fog(0.04, 0.2); }
      break;
    }
    // ------------------------------------------------------------ DUSTBOWL
    case 'dust': {
      const mesa = (ox: number, mw: number, mh: number, col: string) => {
        const pts = [[ox, H], [ox + mw * 0.12, H - mh * 0.45], [ox + mw * 0.18, H - mh * 0.48], [ox + mw * 0.22, H - mh], [ox + mw * 0.5, H - mh * 1.02], [ox + mw * 0.78, H - mh * 0.97], [ox + mw * 0.82, H - mh * 0.5], [ox + mw * 0.9, H - mh * 0.44], [ox + mw, H]];
        x.save(); pen.begin().poly(pts).fill(col).clip();
        for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? alpha('#7a3a24', 0.25) : alpha('#ffe0a0', 0.2); x.fillRect(ox, H - mh + 8 + k * mh * 0.13, mw, mh * 0.05); }
        x.fillStyle = alpha(sky.sun, 0.28); x.beginPath(); x.moveTo(ox, H); x.lineTo(ox + mw * 0.12, H - mh * 0.45); x.lineTo(ox + mw * 0.22, H - mh); x.lineTo(ox + mw * 0.36, H - mh); x.lineTo(ox + mw * 0.26, H); x.fill();
        x.fillStyle = 'rgba(80,30,40,0.3)'; x.beginPath(); x.moveTo(ox + mw * 0.62, H - mh); x.lineTo(ox + mw, H - mh); x.lineTo(ox + mw, H); x.lineTo(ox + mw * 0.55, H); x.fill(); x.restore();
      };
      if (kind === 'far') { each(4, 330, (ox) => mesa(ox, rng.range(190, 330), rng.range(H * 0.42, H * 0.82), rng.pick(['#b8694a', '#c47c54']))); each(3, 60, (ox) => mesa(ox, 60, H * rng.range(0.5, 0.75), '#b06448')); ridge(H * 0.98, H * 0.22, 2, '#d8a06a', 1); fog(0.36, 0.72); }
      else if (kind === 'dist') { ridge(H * 0.92, H * 0.24, 2, '#d09a64', 2); blocks(45, 105, 60, 110, 40, 130, 0, (bw, bh) => { if (rng.chance(0.3)) waterTower(bw, bh); }); fog(0.38, 0.62); }
      else if (kind === 'mid') {
        blocks(70, 150, 90, 140, 90, 210, 0.9, (bw, bh) => { if (rng.chance(0.3)) waterTower(bw, bh); });
        each(2, 120, (ox) => { const by = H - 6; for (const s of [0, 40]) pen.begin().m(ox + 20 + s, by).l(ox + 38, by - 150).stroke(3.4, P.brownDark); for (let k = 1; k < 6; k++) pen.begin().m(ox + 20 + k * 3, by - k * 24).l(ox + 58 - k * 3, by - k * 24 - 14).stroke(1.4, P.brownDark); for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; pen.begin().m(ox + 38, by - 154).l(ox + 38 + Math.cos(a) * 24, by - 154 + Math.sin(a) * 24).l(ox + 38 + Math.cos(a + 0.28) * 24, by - 154 + Math.sin(a + 0.28) * 24).close().ink(P.parchmentShade, 0.9); } pen.begin().m(ox + 38, by - 154).l(ox + 74, by - 162).l(ox + 74, by - 146).close().ink(P.red, 1.2); }); // wind pumps
        // the airliner that never made it
        x.save(); x.translate(W * 0.62, H - 30); x.rotate(-0.16); pen.begin().m(-150, 6).q(-90, -34, 20, -34).l(70, -36).l(96, -122).l(138, -122).l(128, -30).q(140, -8, 96, 8).close().ink('#d9d2c2', 1.4); pen.begin().m(102, -116).l(134, -116).l(131, -84).l(92, -84).close().fill(P.red); for (let k = 0; k < 14; k++) { x.fillStyle = '#3a3038'; x.fillRect(-100 + k * 12, -22, 5, 7); } x.fillStyle = 'rgba(60,20,30,0.22)'; x.fillRect(-150, -8, 290, 20); x.restore();
        ridge(H * 0.99, H * 0.2, 3, '#d9a366', 2); fog(0.14, 0.4);
      } else if (kind === 'near') {
        each(3, 130, (ox) => { x.save(); x.translate(ox + 60, H - 30); x.rotate(rng.range(-0.3, 0.3)); pen.begin().rrect(-60, -15, 120, 28, 12).ink('#c9b696', 2); pen.begin().ell(60, -1, 7, 14).ink('#4a382c', 2); x.fillStyle = 'rgba(255,250,225,0.4)'; x.fillRect(-52, -11, 104, 4); x.restore(); });
        each(8, 60, (ox) => { const cx = ox + 30, by = H - 14, ch = rng.range(46, 92), col = '#5f7d3c'; for (const [w2, cc] of [[15, P.ink], [11, col]] as [number, string][]) { pen.begin().m(cx, by + 20).l(cx, by - ch).stroke(w2, cc); pen.begin().m(cx, by - ch * 0.4).l(cx - 15, by - ch * 0.4).l(cx - 15, by - ch * 0.72).stroke(w2 * 0.72, cc); pen.begin().m(cx, by - ch * 0.55).l(cx + 14, by - ch * 0.55).l(cx + 14, by - ch * 0.86).stroke(w2 * 0.72, cc); } pen.begin().m(cx - 3, by).l(cx - 3, by - ch + 2).stroke(1.8, '#a3b86a'); });
        ridge(H * 1.0, H * 0.3, 2, '#c08a52', 4, 1.6); fog(0.03, 0.16);
      }
      break;
    }
    // ------------------------------------------------------------ SMOKESTACK ROW
    case 'ash': {
      const stack = (ox: number, sw: number, sh: number, col: string, ink: number) => {
        const p = [[ox, H], [ox + sw * 0.16, H - sh], [ox + sw * 0.84, H - sh], [ox + sw, H]];
        x.save(); pen.begin().poly(p).fill(col).clip(); x.fillStyle = 'rgba(255,190,120,0.22)'; x.fillRect(ox, H - sh, sw * 0.36, sh); x.fillStyle = 'rgba(20,8,18,0.32)'; x.fillRect(ox + sw * 0.62, H - sh, sw, sh);
        for (let k = 0; k < 3; k++) { x.fillStyle = k % 2 ? alpha(P.parchment, 0.5) : alpha(P.red, 0.6); x.fillRect(ox, H - sh + 6 + k * 13, sw, 13); } x.restore();
        if (ink) pen.begin().poly(p).stroke(ink); pen.begin().rect(ox + sw * 0.08, H - sh - 4, sw * 0.84, 6).ink(mix(col, '#1a1018', 0.3), ink);
      };
      const cooling = (ox: number, cw: number, ch: number, col: string) => {
        const g = x.createLinearGradient(ox, 0, ox + cw, 0); g.addColorStop(0, mix(col, sky.sun, 0.4)); g.addColorStop(0.35, col); g.addColorStop(1, mix(col, '#1a1018', 0.45));
        x.fillStyle = g; x.beginPath(); x.moveTo(ox, H); x.bezierCurveTo(ox + cw * 0.24, H - ch * 0.5, ox + cw * 0.2, H - ch * 0.8, ox + cw * 0.14, H - ch); x.lineTo(ox + cw * 0.86, H - ch); x.bezierCurveTo(ox + cw * 0.8, H - ch * 0.8, ox + cw * 0.76, H - ch * 0.5, ox + cw, H); x.fill();
        x.fillStyle = mix(col, '#1a1018', 0.6); x.beginPath(); x.ellipse(ox + cw / 2, H - ch, cw * 0.36, 6, 0, 0, 7); x.fill();
      };
      if (kind === 'far') { ridge(H * 0.95, H * 0.3, 2, '#6c4440', 1); each(4, 150, (ox) => cooling(ox, rng.range(90, 150), rng.range(H * 0.4, H * 0.62), '#80564c')); each(12, 22, (ox) => stack(ox, rng.range(10, 20), rng.range(H * 0.45, H * 0.92), '#70443e', 0)); fog(0.32, 0.72); }
      else if (kind === 'dist') { each(7, 26, (ox) => stack(ox, rng.range(16, 26), rng.range(H * 0.55, H * 0.88), '#643e38', 0)); blocks(60, 140, 80, 150, 10, 60, 0); fog(0.3, 0.6); }
      else if (kind === 'mid') {
        each(5, 34, (ox) => stack(ox, rng.range(24, 34), rng.range(H * 0.66, H * 0.94), '#643c34', 1.2)); blocks(70, 160, 95, 160, 40, 120, 0.9);
        each(3, 100, (ox) => { pen.begin().rrect(ox, H - 96, 96, 100, 12).ink('#6d4c40', 1.4); x.fillStyle = 'rgba(255,196,130,0.3)'; x.fillRect(ox + 6, H - 88, 14, 90); x.fillStyle = 'rgba(20,8,18,0.3)'; x.fillRect(ox + 66, H - 94, 28, 96); for (const y of [70, 42, 16]) pen.begin().m(ox, H - y).l(ox + 96, H - y).stroke(1.1, '#33201e'); });
        fog(0.12, 0.42);
      } else if (kind === 'near') {
        for (const f of [0.16, 0.7]) { // jib cranes
          const cx = W * f, ch = H * 0.9; x.strokeStyle = '#4e2b20'; x.lineWidth = 2; for (let y = 0; y < ch; y += 17) { x.beginPath(); x.moveTo(cx - 9, H - y); x.lineTo(cx + 9, H - y - 17); x.lineTo(cx - 9, H - y - 17); x.stroke(); }
          pen.begin().m(cx - 9, H).l(cx - 9, H - ch).m(cx + 9, H).l(cx + 9, H - ch).stroke(4, P.rust); pen.begin().m(cx - 50, H - ch).l(cx + 180, H - ch + 14).stroke(6, P.ink); pen.begin().m(cx - 50, H - ch).l(cx + 180, H - ch + 14).stroke(3.4, P.rust); pen.begin().m(cx, H - ch - 24).l(cx + 170, H - ch + 12).m(cx, H - ch - 24).l(cx - 48, H - ch).stroke(1.2); pen.begin().rect(cx - 50, H - ch, 22, 18).ink('#5a4a46', 1.8); pen.begin().m(cx + 150, H - ch + 12).l(cx + 150, H - ch * 0.48).stroke(1.4); pen.begin().m(cx + 146, H - ch * 0.48).q(cx + 150, H - ch * 0.48 + 14, cx + 156, H - ch * 0.48).stroke(3);
        }
        each(12, 130, (ox) => { const mw = rng.range(80, 130), mh = rng.range(20, 48); pen.begin().m(ox, H + 2).q(ox + mw * 0.3, H - mh, ox + mw * 0.5, H - mh).q(ox + mw * 0.75, H - mh * 0.9, ox + mw, H + 2).close().ink(rng.pick(['#3a2a28', '#46322c']), 1.8); });
        fog(0.03, 0.2);
      }
      break;
    }
    // ------------------------------------------------------------ DOWNTOWN
    case 'city': {
      const tower = (ox: number, tw: number, th: number, col: string, spire: boolean) => {
        const y = H - th, g = x.createLinearGradient(ox, 0, ox + tw, 0); g.addColorStop(0, mix(col, sky.sun, 0.45)); g.addColorStop(0.25, col); g.addColorStop(1, mix(col, '#1c1830', 0.35)); x.fillStyle = g;
        x.fillRect(ox, y + th * 0.3, tw, th); x.fillRect(ox + tw * 0.12, y + th * 0.12, tw * 0.76, th); x.fillRect(ox + tw * 0.26, y, tw * 0.48, th);
        if (spire) { x.beginPath(); x.moveTo(ox + tw * 0.36, y); x.lineTo(ox + tw * 0.5, y - th * 0.24); x.lineTo(ox + tw * 0.64, y); x.fill(); }
        for (let r = 0; r < th / 11; r++) for (let k = 0; k < tw / 7; k++) { const q = rng.next(); if (q > 0.62) continue; const wx = ox + 3 + k * 7, wy = y + th * 0.32 + r * 11; if (wx > ox + tw - 5) continue; x.fillStyle = q < 0.07 ? '#ffd98c' : 'rgba(30,30,56,0.22)'; x.fillRect(wx, wy, 3.4, 6); }
      };
      if (kind === 'far') { each(24, 80, (ox, i) => tower(ox, rng.range(34, 78), rng.range(H * 0.36, H * 0.74), rng.pick(['#7f8ba0', '#8d90a4', '#75869a']), i % 4 === 0)); x.save(); x.translate(W * 0.42, H + 20); x.rotate(0.24); tower(-34, 68, H * 0.86, '#77839a', false); x.restore(); fog(0.34, 0.74); }
      else if (kind === 'dist') { blocks(110, 225, 60, 105, -4, 34, 0, (bw, bh) => { if (rng.chance(0.3)) waterTower(bw, bh); }); fog(0.42, 0.66); }
      else if (kind === 'mid') {
        blocks(110, 245, 80, 130, 14, 90, 0.9, (bw, bh) => { const q = rng.next(); if (q < 0.3) waterTower(bw, bh); else if (q < 0.45) pen.begin().m(bw * 0.3, -bh).l(bw * 0.3, -bh - 44).m(bw * 0.3 - 9, -bh - 32).l(bw * 0.3 + 9, -bh - 32).m(bw * 0.3 - 6, -bh - 24).l(bw * 0.3 + 6, -bh - 24).stroke(2); });
        x.save(); x.translate(W * 0.52, H - 214); // the brand that outlived the city
        pen.begin().m(24, 0).l(24, 220).m(140, 0).l(140, 220).stroke(5); for (let k = 0; k < 5; k++) pen.begin().m(24, k * 44).l(140, k * 44 + 40).stroke(1.6); pen.begin().rect(0, -84, 166, 88).ink(P.parchment, 2); x.fillStyle = P.red; x.fillRect(5, -79, 156, 34); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '31px "Luckiest Guy", Impact, sans-serif'; x.fillStyle = P.parchment; x.fillText('FIZZO', 83, -60); x.font = '15px "Patrick Hand", sans-serif'; x.fillStyle = P.ink; x.fillText('the fizz that never quits!', 83, -30); x.fillStyle = P.teal; x.fillRect(5, -14, 156, 6); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(170, -90); x.lineTo(118, -90); x.lineTo(132, -64); x.lineTo(150, -60); x.lineTo(170, -36); x.fill(); x.globalCompositeOperation = 'source-over'; x.restore();
        fog(0.16, 0.44);
      } else if (kind === 'near') {
        // the elevated line, snapped off mid-street
        const ey = H - 104, x0 = W * 0.08, x1 = W * 0.5;
        for (let px = x0; px < x1; px += 104) { x.fillStyle = 'rgba(20,8,18,0.25)'; x.fillRect(px + 12, ey, 10, 120); pen.begin().m(px, H + 4).l(px + 3, ey + 14).l(px + 13, ey + 14).l(px + 16, H + 4).close().ink('#54463f', 2); pen.begin().m(px + 4, ey + 40).l(px - 26, ey + 12).m(px + 12, ey + 40).l(px + 42, ey + 12).stroke(4, '#54463f'); }
        pen.begin().poly([[x0 - 20, ey], [x1 - 10, ey], [x1 + 18, ey + 26], [x1 + 4, ey + 30], [x1 - 24, ey + 15], [x0 - 20, ey + 15]]).ink('#6a564a', 2); x.fillStyle = 'rgba(255,232,180,0.4)'; x.fillRect(x0 - 18, ey + 1.5, x1 - x0, 3); for (let k = x0 - 10; k < x1 - 24; k += 15) { x.fillStyle = 'rgba(20,8,18,0.3)'; x.fillRect(k, ey + 7, 8, 5); }
        x.save(); x.translate(x1 - 130, ey - 2); pen.begin().rrect(-84, -38, 168, 38, 7).ink(P.tealDark, 2); for (let k = 0; k < 7; k++) pen.begin().rect(-76 + k * 22, -30, 15, 14).ink('#1f1c24', 1.2); x.fillStyle = P.parchmentShade; x.fillRect(-83, -12, 166, 4); x.restore();
        each(12, 140, (ox) => { const mw = rng.range(80, 140), mh = rng.range(18, 52); pen.begin().m(ox, H + 2).l(ox + mw * 0.2, H - mh * 0.6).l(ox + mw * 0.45, H - mh).l(ox + mw * 0.7, H - mh * 0.7).l(ox + mw, H + 2).close().ink(rng.pick(['#4d3e3a', '#5a4840', '#443838']), 1.8); for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? 'rgba(255,232,190,0.2)' : 'rgba(20,8,18,0.3)'; x.fillRect(ox + rng.range(mw * 0.25, mw * 0.7), H - rng.range(4, mh * 0.6), rng.range(5, 14), 4); } });
        fog(0.05, 0.2);
      }
      break;
    }
    // ------------------------------------------------------------ QUARANTINE ZONE
    case 'frozen': {
      const pine = (tx: number, ty: number, s: number, ink: number) => {
        pen.begin().rect(tx - 2.5 * s, ty - 10 * s, 5 * s, 14 * s).ink('#3a2c28', ink);
        for (let k = 0; k < 4; k++) { const w = (25 - k * 5) * s, y0 = ty - 4 * s - k * 15 * s; pen.begin().m(tx - w, y0).q(tx - w * 0.4, y0 - 6 * s, tx, y0 - 28 * s).q(tx + w * 0.4, y0 - 6 * s, tx + w, y0).q(tx, y0 + 5 * s, tx - w, y0).close().ink('#2f4c48', ink); pen.begin().m(tx - w * 0.92, y0 - 1).q(tx - w * 0.4, y0 - 7 * s, tx, y0 - 27 * s).q(tx - w * 0.05, y0 - 10 * s, tx + w * 0.1, y0 - 6 * s).q(tx - w * 0.3, y0 - 7 * s, tx - w * 0.92, y0 - 1).close().fill('#eef4f8'); }
      };
      if (kind === 'far') {
        for (const [n, hMin, hMax, col] of [[4, 0.6, 0.94, '#8a9cb4'], [5, 0.36, 0.6, '#7c90aa']] as [number, number, number, string][]) each(n, 460, (ox) => {
          const mw = rng.range(300, 460), mh = rng.range(H * hMin, H * hMax), px = ox + mw * rng.range(0.42, 0.56), py = H - mh;
          flat([[ox, H], [ox + mw * 0.2, H - mh * 0.42], [ox + mw * 0.3, H - mh * 0.5], [px, py], [ox + mw * 0.72, H - mh * 0.55], [ox + mw * 0.84, H - mh * 0.3], [ox + mw, H]], col);
          flat([[px, py], [ox + mw * 0.72, H - mh * 0.55], [ox + mw * 0.84, H - mh * 0.3], [ox + mw, H], [px + mw * 0.05, H], [px - mw * 0.03, H - mh * 0.5], [px + mw * 0.04, H - mh * 0.72]], mix(col, '#3c4c70', 0.42));
          flat([[px, py], [ox + mw * 0.3, H - mh * 0.5], [ox + mw * 0.34, H - mh * 0.46], [px - mw * 0.09, H - mh * 0.6], [px - mw * 0.06, H - mh * 0.48], [px - mw * 0.02, H - mh * 0.62], [px + mw * 0.03, H - mh * 0.72]], '#fbfdff');
          flat([[px, py], [px + mw * 0.03, H - mh * 0.72], [px + mw * 0.08, H - mh * 0.64], [px + mw * 0.12, H - mh * 0.7], [ox + mw * 0.72, H - mh * 0.55]], '#c3d2e4');
        });
        fog(0.24, 0.74);
      } else if (kind === 'dist') { each(26, 50, (ox) => pine(ox + 25, H + 2, rng.range(0.8, 1.3), 0)); blocks(50, 110, 80, 130, 60, 190, 0); fog(0.4, 0.68); }
      else if (kind === 'mid') {
        blocks(70, 150, 95, 150, 70, 170, 0.9);
        each(2, 170, (ox) => { pen.begin().m(ox, H).q(ox, H - 104, ox + 74, H - 108).q(ox + 148, H - 104, ox + 148, H).close().ink('#cfd9e4', 1.4); for (let k = 0; k < 4; k++) pen.begin().m(ox + 74, H - 108).q(ox + 20 + k * 36, H - 84, ox + 12 + k * 41, H).stroke(1, '#8c9db2'); for (const y of [34, 70]) pen.begin().m(ox + 3, H - y).q(ox + 74, H - y - 12, ox + 145, H - y).stroke(1, '#8c9db2'); x.fillStyle = 'rgba(60,76,112,0.24)'; x.beginPath(); x.ellipse(ox + 118, H - 34, 34, 64, 0, 0, 7); x.fill(); }); // radomes
        each(3, 60, (ox) => { for (const s of [0, 34]) pen.begin().m(ox + s + (s ? 6 : -6), H).l(ox + 6 + s * 0.66, H - 122).stroke(3.4, '#46505a'); for (let k = 0; k < 4; k++) pen.begin().m(ox - 4 + k * 2, H - k * 30).l(ox + 38 - k * 2, H - k * 30 - 26).stroke(1.3, '#46505a'); pen.begin().rect(ox - 4, H - 156, 42, 32).ink('#5c6a5c', 1.5); x.fillStyle = '#ffd58a'; x.fillRect(ox + 3, H - 149, 28, 11); pen.begin().m(ox - 10, H - 155).l(ox + 17, H - 172).l(ox + 44, H - 155).close().ink('#eef4f8', 1.4); });
        each(10, 60, (ox) => pine(ox + 30, H + 2, rng.range(1, 1.5), 0.7)); fog(0.12, 0.44);
      } else if (kind === 'near') {
        each(9, 100, (ox) => pine(ox + 50, H + 2, rng.range(1.5, 2.3), 1.6));
        const fy = H - 52; for (let px = 0; px < W; px += 80) { pen.begin().rect(px, fy, 4, 60).ink('#4a5560', 1.2); pen.begin().m(px + 2, fy).l(px + 12, fy - 11).stroke(2.4, '#4a5560'); } x.strokeStyle = 'rgba(60,72,88,0.4)'; x.lineWidth = 0.9; for (let px = -60; px < W; px += 9) { x.beginPath(); x.moveTo(px, fy + 2); x.lineTo(px + 52, H); x.moveTo(px + 52, fy + 2); x.lineTo(px, H); x.stroke(); }
        ridge(H * 1.04, H * 0.24, 3, '#dfe8f0', 3, 1.2); fog(0.02, 0.14);
      }
      break;
    }
    // ------------------------------------------------------------ THE DEAD ZONE
    case 'flood': {
      const water = (y: number, col: string, a: number) => {
        const g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, alpha(mix(col, sky.sun, 0.4), a)); g.addColorStop(0.3, alpha(col, a)); g.addColorStop(1, alpha(mix(col, '#0c0a18', 0.5), a)); x.fillStyle = g; x.fillRect(0, y, W, H - y);
        each(60, 60, (ox) => { const wy = y + 3 + Math.pow(rng.next(), 1.6) * (H - y); x.fillStyle = alpha(sky.sun, rng.range(0.1, 0.4)); x.fillRect(ox, wy, rng.range(10, 60), 1.4); });
      };
      const spire = (ox: number, tw: number, th: number, col: string) => {
        const y = H - th; const g = x.createLinearGradient(ox, 0, ox + tw, 0); g.addColorStop(0, mix(col, sky.sun, 0.36)); g.addColorStop(0.3, col); g.addColorStop(1, mix(col, '#0e0a1c', 0.45)); x.fillStyle = g;
        x.beginPath(); x.moveTo(ox, H); x.lineTo(ox, y + th * 0.24); x.lineTo(ox + tw * 0.18, y + th * 0.16); x.lineTo(ox + tw * 0.24, y + th * 0.24); x.lineTo(ox + tw * 0.4, y + th * 0.2); x.lineTo(ox + tw * 0.5, y); x.lineTo(ox + tw * 0.6, y + th * 0.2); x.lineTo(ox + tw * 0.78, y + th * 0.26); x.lineTo(ox + tw * 0.86, y + th * 0.17); x.lineTo(ox + tw, y + th * 0.26); x.lineTo(ox + tw, H); x.fill();
        for (let r = 0; r < th / 14; r++) for (let k = 0; k < tw / 9; k++) if (rng.chance(0.08)) { x.fillStyle = '#c6ee86'; x.fillRect(ox + 4 + k * 9, y + th * 0.34 + r * 14, 3, 6); }
      };
      if (kind === 'far') { each(20, 90, (ox) => spire(ox, rng.range(36, 90), rng.range(H * 0.4, H * 0.96), rng.pick(['#514a72', '#5a5078', '#474468']))); fog(0.24, 0.62); water(H * 0.88, '#5a5480', 0.95); }
      else if (kind === 'dist') {
        blocks(100, 210, 60, 110, 4, 60, 0);
        const cx = W * 0.44, cy = H - 116, r = 92; x.strokeStyle = '#2c2744'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.lineWidth = 1.6; x.beginPath(); x.arc(cx, cy, r * 0.82, 0, 7); x.stroke(); // drowned fairground
        for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.stroke(); if (k !== 4 && k !== 9) { x.fillStyle = k % 2 ? '#7a3e50' : '#8a7448'; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r + 6, 7.5, 0, Math.PI); x.fill(); } } x.lineWidth = 5; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx - 48, H); x.moveTo(cx, cy); x.lineTo(cx + 48, H); x.stroke();
        fog(0.22, 0.5); water(H * 0.88, '#433e66', 0.9);
      } else if (kind === 'mid') {
        blocks(120, 250, 80, 130, 30, 120, 0.9);
        x.save(); x.translate(W * 0.7, H); for (const s of [0, 210]) { pen.begin().poly([[s, 0], [s + 6, -230], [s + 24, -230], [s + 30, 0]]).ink('#4a4260', 1.6); pen.begin().rect(s + 2, -186, 26, 8).ink('#5a5070', 1.2); } pen.begin().m(-150, -70).q(-60, -90, 15, -226).q(110, -40, 225, -226).stroke(3, '#352f4a'); for (let k = 0; k < 9; k++) { const u = k / 8, yy = -226 + 4 * u * (1 - u) * 128; pen.begin().m(15 + u * 210, yy).l(15 + u * 210, -62).stroke(1.1, '#352f4a'); } pen.begin().poly([[-160, -64], [160, -64], [176, -44], [150, -50], [-160, -50]]).ink('#4a4260', 1.6); x.restore(); // half a suspension bridge
        fog(0.08, 0.34); water(H * 0.9, '#38345a', 0.92);
      } else if (kind === 'near') {
        x.fillStyle = 'rgba(30,28,52,0.9)'; x.fillRect(0, H * 0.72, W, H); water(H * 0.72, '#2c2a4a', 0.85);
        each(5, 60, (ox) => { const tx = ox + 30, s = rng.range(0.9, 1.4); const br = (bx: number, by: number, a: number, l: number, t: number) => { const ex = bx + Math.cos(a) * l, ey = by + Math.sin(a) * l; pen.begin().m(bx, by).q((bx + ex) / 2 + rng.range(-4, 4), (by + ey) / 2, ex, ey).stroke(t, '#1c1628'); if (t > 1.6) { br(ex, ey, a - rng.range(0.3, 0.7), l * 0.7, t * 0.62); br(ex, ey, a + rng.range(0.2, 0.7), l * 0.66, t * 0.62); } }; br(tx, H * 0.86, -1.57 + rng.range(-0.15, 0.15), 44 * s, 8 * s); });
        each(8, 90, (ox) => { const dy = rng.range(H * 0.78, H * 0.95), q = rng.next(); if (q < 0.35) { pen.begin().rect(ox, dy - 8, 60, 9).ink(P.brown, 1.8); pen.begin().m(ox + 15, dy - 8).l(ox + 15, dy + 1).m(ox + 40, dy - 8).l(ox + 40, dy + 1).stroke(1.2, P.brownDark); } else if (q < 0.7) { x.save(); x.translate(ox + 14, dy - 4); x.rotate(0.3); pen.begin().rrect(-10, -13, 20, 24, 4).ink(rng.pick([P.redDark, P.tealDark, P.oliveDark]), 1.8); x.restore(); } else { pen.begin().m(ox - 6, dy + 2).l(ox + 4, dy - 15).q(ox + 38, dy - 24, ox + 68, dy - 10).l(ox + 78, dy + 2).close().ink('#5a3a48', 1.8); pen.begin().rect(ox + 20, dy - 14, 24, 9).fill('#1a1424'); } });
        fog(0.02, 0.1);
      }
      break;
    }
  }
  if (kind === 'fore') paintForeground(x, b, W, H, rng, each);
  return c;
}

/** Out-of-focus shapes gliding past just in front of the lens. Low and dark, so they never hide the street. */
function paintForeground(x: Ctx, b: Biome, W: number, H: number, rng: RNG, each: (n: number, w: number, fn: (ox: number, i: number) => void) => void) {
  const col = mix(b.ground.deep, '#120a10', 0.62);
  x.fillStyle = col; x.strokeStyle = col; x.lineCap = 'round'; x.lineJoin = 'round';
  each(9, 180, (ox) => { const w = rng.range(90, 180); x.beginPath(); x.moveTo(ox, H + 2); x.quadraticCurveTo(ox + w * 0.5, H - rng.range(14, 30), ox + w, H + 2); x.fill(); });
  const blade = (bx: number, h: number, lean: number, w: number) => { x.beginPath(); x.moveTo(bx - w, H + 2); x.quadraticCurveTo(bx, H - h * 0.6, bx + lean, H - h); x.quadraticCurveTo(bx + w * 0.8, H - h * 0.5, bx + w, H + 2); x.fill(); };
  if (b.art === 'green' || b.art === 'dust' || b.art === 'flood') each(b.art === 'dust' ? 12 : 20, 50, (ox) => { for (let k = 0; k < 7; k++) blade(ox + k * 6, rng.range(18, 46), rng.range(-14, 14), 2.6); });
  if (b.art === 'green') each(3, 130, (ox) => { for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(ox + k * 22, H); x.lineTo(ox + k * 22, H - 36); x.lineTo(ox + 6 + k * 22, H - 43); x.lineTo(ox + 12 + k * 22, H - 36); x.lineTo(ox + 12 + k * 22, H); x.fill(); } x.fillRect(ox - 4, H - 29, 112, 6); });
  if (b.art === 'ash' || b.art === 'city' || b.art === 'frozen') each(6, 90, (ox) => { x.lineWidth = rng.range(3, 6); x.beginPath(); x.moveTo(ox, H); x.lineTo(ox + rng.range(10, 60), H - rng.range(26, 50)); x.moveTo(ox + 40, H); x.lineTo(ox + rng.range(0, 40), H - rng.range(20, 42)); x.stroke(); });
  if (b.art === 'frozen') each(2, 260, (ox) => { x.lineWidth = 1.6; for (let k = 0; k < 13; k++) { x.beginPath(); x.ellipse(ox + k * 18, H - 26, 13, 12, 0, 0, 7); x.stroke(); } });
}

/** What the weather did to a building: snow caps, sand drifts, creepers, tide marks, soot. */
export function overlayBuilding(x: Ctx, b: Biome, w: number, h: number, seed: number, lod: 1 | 2 = 2) {
  const rng = new RNG(seed), D = lod === 2, ink = D ? 2 : 0;
  pen.use(x, 0);
  switch (b.overlay) {
    case 'snow': {
      const pts: number[][] = [[-8, -h - 1]]; for (let i = 0; i <= 8; i++) pts.push([-6 + (i * (w + 12)) / 8, -h - 9 - rng.range(0, 7)]); pts.push([w + 8, -h - 1]);
      const n = Math.max(4, Math.floor(w / 16)); for (let i = n; i >= 0; i--) pts.push([(i * w) / n, -h + (i % 2 ? rng.range(6, 13) : 2)]);
      pen.begin().smooth(pts).ink('#f7fbff', ink);
      x.save(); pen.begin().smooth(pts).clip(); x.fillStyle = 'rgba(110,140,190,0.32)'; x.fillRect(-8, -h - 2, w + 16, 20); x.fillRect(w * 0.84, -h - 20, 40, 40); x.restore();
      if (D) for (let i = 0; i < n; i++) if (rng.chance(0.6)) { const ix = 6 + (i * w) / n, il = rng.range(7, 20); pen.begin().m(ix - 2.6, -h + 4).l(ix, -h + 5 + il).l(ix + 2.6, -h + 4).close().ink('#d8eef8', 1); }
      if (D) for (let y = -h + 46; y < -30; y += 44) { x.fillStyle = 'rgba(247,251,255,0.6)'; x.beginPath(); x.ellipse(rng.range(10, w - 24), y, rng.range(8, 20), 2.4, 0, 0, 7); x.fill(); }
      break;
    }
    case 'sand': {
      pen.begin().m(-22, 4).q(w * 0.1, -h * 0.16 - 8, w * 0.42, -h * 0.08 - 5).q(w * 0.75, -3, w + 18, 4).close().ink('#dcae70', ink);
      if (D) { pen.begin().m(-14, 0).q(w * 0.1, -h * 0.15 - 5, w * 0.4, -h * 0.07 - 4).stroke(2.4, 'rgba(255,236,180,0.75)'); for (let i = 0; i < 4; i++) { x.strokeStyle = 'rgba(140,84,48,0.35)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(i * 12, -4 - i * 2); x.quadraticCurveTo(w * 0.22 + i * 8, -10 - i * 2, w * 0.4 + i * 10, -3); x.stroke(); } }
      break;
    }
    case 'vines': {
      const cols = ['#3f6a34', '#5a8838', '#7fa84a', '#9cc05c'];
      const clump = (cx: number, cy: number, r: number, n: number) => { for (let k = 0; k < n; k++) { x.fillStyle = cols[Math.min(3, Math.floor((k / n) * 4))]; const a = rng.range(0, 6.28), q = Math.sqrt(rng.next()) * r * (1 - (k / n) * 0.45); x.beginPath(); x.ellipse(cx + Math.cos(a) * q - (k / n) * r * 0.2, cy + Math.sin(a) * q * 0.72 - (k / n) * r * 0.22, 4.2, 2.7, rng.range(0, 3), 0, 7); x.fill(); } };
      if (!D) { for (let i = 0; i < 3; i++) clump(rng.range(0, w), -h + rng.range(0, 30), rng.range(12, 22), 22); break; }
      for (let i = 0; i < 1 + Math.floor(w / 62); i++) {
        const vx = rng.chance(0.5) ? rng.range(2, w * 0.3) : rng.range(w * 0.7, w - 4), len = rng.range(h * 0.3, h * 0.85); let px = vx;
        x.strokeStyle = '#33502a'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(px, -h); const nodes: number[][] = [];
        for (let y = 0; y < len; y += 10) { px += rng.range(-4, 4); x.lineTo(px, -h + y); nodes.push([px, -h + y]); } x.stroke();
        nodes.forEach(([nx, ny], k) => clump(nx, ny, 9 * (1 - (k / nodes.length) * 0.6) + 2, 7));
      }
      for (let i = 0; i < 2; i++) clump(rng.pick([rng.range(0, w * 0.2), rng.range(w * 0.8, w)]), -h - 2, rng.range(11, 17), 34);
      break;
    }
    case 'water': {
      const y = -h * 0.24; const g = x.createLinearGradient(0, y, 0, 0); g.addColorStop(0, 'rgba(30,26,54,0.25)'); g.addColorStop(1, 'rgba(20,18,44,0.6)'); x.fillStyle = g; x.fillRect(0, y, w, -y);
      x.fillStyle = 'rgba(196,206,170,0.4)'; x.fillRect(0, y, w, 1.8); x.fillStyle = 'rgba(196,206,170,0.2)'; x.fillRect(0, y - 9, w, 1.4);
      if (D) for (let i = 0; i < 9; i++) { x.fillStyle = rng.pick(['rgba(70,110,84,0.65)', 'rgba(50,84,74,0.65)']); const wx = rng.range(0, w - 8); x.beginPath(); x.moveTo(wx, y); x.quadraticCurveTo(wx + 3, y + rng.range(14, 34), wx + 5, y); x.fill(); }
      break;
    }
    case 'scorch':
      for (let i = 0; i < (D ? 6 : 3); i++) daub(x, rng.range(12, w - 12), rng.range(-h + 10, -h * 0.4), rng.range(10, 22), '#1a1014', 0.3, seed + i);
      break;
  }
}
