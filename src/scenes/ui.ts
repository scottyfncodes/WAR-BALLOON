import { P } from '../render/palette';
import { pen, inkText, bodyText, FONT_TITLE } from '../render/ink';
import { mix, alpha } from '../render/paint';
import { parchment, leather, buttonFace } from '../render/plates';
import { Input } from '../core/input';
import { Audio } from '../core/audio';
import { Engine } from '../core/engine';
import { clamp, easeOutBack } from '../core/math';

export type BtnStyle = 'brass' | 'paper' | 'red' | 'teal' | 'olive' | 'ghost' | 'none';
interface Btn { id: string; x: number; y: number; w: number; h: number; onClick: () => void; enabled: boolean; keys?: string[]; }

class UIImpl {
  private cur: Btn[] = [];
  private prev: Btn[] = [];
  pressed: string | null = null;
  focus = -1;
  private pressT: Record<string, number> = {};
  /** call at start of a scene's update */
  update() {
    for (const d of Input.downs) {
      if (d.claimed) continue;
      const b = this.prev.find((b) => b.enabled && d.x >= b.x && d.x <= b.x + b.w && d.y >= b.y && d.y <= b.y + b.h);
      if (b) { this.pressed = b.id; d.claimed = 'ui:' + b.id; }
    }
    for (const u of Input.ups) {
      if (u.claimed === 'ui:' + this.pressed) {
        const b = this.prev.find((b) => b.id === this.pressed);
        if (b && b.enabled && u.x >= b.x - 10 && u.x <= b.x + b.w + 10 && u.y >= b.y - 10 && u.y <= b.y + b.h + 10) this.fire(b);
        this.pressed = null;
      }
    }
    // keyboard
    for (const b of this.prev) if (b.enabled && b.keys && b.keys.some((k) => Input.pressed.has(k))) { this.fire(b); return; }
    const nav = this.prev.filter((b) => b.enabled);
    if (nav.length) {
      if (Input.hit('ArrowRight', 'ArrowDown', 'Tab')) { this.focus = (this.focus + 1) % nav.length; Audio.click(); }
      else if (Input.hit('ArrowLeft', 'ArrowUp')) { this.focus = (this.focus - 1 + nav.length) % nav.length; Audio.click(); }
      else if (Input.hit('Enter', 'Space') && this.focus >= 0 && nav[this.focus]) this.fire(nav[this.focus]);
    }
  }
  private fire(b: Btn) { this.pressT[b.id] = Engine.time; Audio.click(); b.onClick(); }
  /** call at start of render */
  begin() { this.prev = this.cur; this.cur = []; }
  reset() { this.prev = []; this.cur = []; this.pressed = null; this.focus = -1; }
  isFocused(id: string) { const nav = this.prev.filter((b) => b.enabled); return this.focus >= 0 && nav[this.focus]?.id === id; }

  button(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, w: number, h: number, label: string, onClick: () => void, opts: { style?: BtnStyle; enabled?: boolean; size?: number; keys?: string[]; icon?: (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void; sub?: string } = {}) {
    const enabled = opts.enabled ?? true;
    this.cur.push({ id, x, y, w, h, onClick, enabled, keys: opts.keys });
    if (opts.style === 'none') return;
    const down = this.pressed === id;
    const hover = !Input.usingTouch && Input.lastPointer.x >= x && Input.lastPointer.x <= x + w && Input.lastPointer.y >= y && Input.lastPointer.y <= y + h;
    const focused = this.isFocused(id);
    const since = Engine.time - (this.pressT[id] ?? -9);
    const pop = since < 0.25 ? 1 + 0.08 * Math.sin((since / 0.25) * Math.PI) : 1;
    const style = (opts.style ?? 'brass') as Exclude<BtnStyle, 'none'>;
    const dark = style === 'brass' || style === 'paper'; // light enamel carries ink-dark captions
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2); ctx.scale(pop * (hover && enabled ? 1.03 : 1), pop * (hover && enabled ? 1.03 : 1)); ctx.translate(-w / 2, -h / 2);
    const dy = down ? 3 : 0;
    buttonFace(ctx, w, h, enabled ? style : 'off', down);
    if (focused) { ctx.strokeStyle = P.goldLight; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.strokeRect(-4, dy - 4, w + 8, h + 8); ctx.setLineDash([]); }
    const size = opts.size ?? Math.min(26, h * 0.46);
    let tx = w / 2;
    if (opts.icon) { opts.icon(ctx, 26, dy + h / 2 - 2); tx = w / 2 + 12; }
    const ty = opts.sub ? dy + h * 0.38 : dy + h / 2 - 1;
    if (style === 'paper' && enabled) inkText(ctx, label, tx, ty, size, P.ink, { outline: 0, shadow: false });
    else inkText(ctx, label, tx, ty, size, enabled ? P.paper : '#e6d8b8', { outline: Math.max(2.5, size * 0.15), shadow: false, outlineColor: enabled ? P.ink : '#7a6650' });
    if (opts.sub) bodyText(ctx, opts.sub, tx, dy + h * 0.72, Math.min(16, size * 0.7), dark || !enabled ? P.ink : P.paper, 'center');
    ctx.restore();
  }
}
export const UI = new UIImpl();

const LEATHER = '#3b2a20';
/** Paper sheet, or a leather instrument plate when asked for in the dark colour. */
export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, opts: { color?: string; tape?: boolean } = {}) {
  ctx.save();
  if (opts.color === LEATHER) leather(ctx, x, y, w, h); else parchment(ctx, x, y, w, h, opts.color);
  if (opts.tape) {
    for (const [tx, rot] of [[x + 18, -0.5], [x + w - 18, 0.5]]) {
      ctx.save(); ctx.translate(tx, y + 2); ctx.rotate(rot);
      ctx.fillStyle = 'rgba(40,20,12,0.25)'; ctx.fillRect(-18, -5, 38, 15);
      ctx.fillStyle = 'rgba(238,222,174,0.86)'; ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(20, -8); ctx.lineTo(17, -4); ctx.lineTo(20, 0); ctx.lineTo(17, 4); ctx.lineTo(20, 8); ctx.lineTo(-20, 8); ctx.lineTo(-17, 4); ctx.lineTo(-20, 0); ctx.lineTo(-17, -4); ctx.fill();
      ctx.fillStyle = 'rgba(255,252,236,0.4)'; ctx.fillRect(-17, -6, 34, 3);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Banner ribbon with text. */
export function ribbon(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, text: string, color: string = P.red, size = 28) {
  pen.use(ctx, 0.4);
  const h = size * 1.6, tail = mix(color, '#1c0c10', 0.42);
  for (const s of [-1, 1]) {
    pen.begin().m(cx + s * w / 2 - s * 18, cy - h / 2 + 9).l(cx + s * (w / 2 + 34), cy - h / 2 + 9).l(cx + s * (w / 2 + 20), cy + 9).l(cx + s * (w / 2 + 34), cy + h / 2 + 9).l(cx + s * w / 2 - s * 18, cy + h / 2 + 9).close().ink(tail, 3);
    pen.begin().m(cx + s * w / 2, cy + h / 2).l(cx + s * (w / 2 - 18), cy + h / 2 + 9).l(cx + s * (w / 2 - 18), cy + h / 2).close().ink(mix(color, '#10060a', 0.7), 2);
  }
  const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); g.addColorStop(0, mix(color, '#fff0d0', 0.22)); g.addColorStop(0.45, color); g.addColorStop(1, mix(color, '#1c0c10', 0.25));
  pen.begin().rrect(cx - w / 2, cy - h / 2, w, h, 3).ink(g, 3);
  ctx.strokeStyle = alpha(P.goldLight, 0.7); ctx.lineWidth = 1.4; ctx.strokeRect(cx - w / 2 + 6, cy - h / 2 + 5, w - 12, h - 10);
  inkText(ctx, text, cx, cy + 2, size, P.paper, { outline: size * 0.15 });
}

export function fadeIn(ctx: CanvasRenderingContext2D, t: number, W: number, H: number, dur = 0.5) {
  if (t >= dur) return;
  // iris-in (classic cartoon circle wipe)
  const k = clamp(t / dur, 0, 1);
  const r = easeOutBack(k) * Math.hypot(W, H) * 0.6;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, Math.max(0.1, r), 0, Math.PI * 2, true);
  ctx.fillStyle = '#140c08'; ctx.fill('evenodd');
  ctx.restore();
}
export function irisOut(ctx: CanvasRenderingContext2D, k: number, W: number, H: number, cx = W / 2, cy = H / 2) {
  const r = (1 - clamp(k, 0, 1)) * Math.hypot(W, H) * 0.7;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(cx, cy, Math.max(0.1, r), 0, Math.PI * 2, true);
  ctx.fillStyle = '#140c08'; ctx.fill('evenodd');
  ctx.restore();
}
export { FONT_TITLE };
