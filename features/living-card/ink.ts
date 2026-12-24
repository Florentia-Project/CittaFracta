import type { Party, TieType } from './model';

/** Parchment, iron-gall ink, and the pigments of a Florentine workshop: lapis, verdigris, lead white, folium violet, shell gold. */
export interface Palette {
  sheet: string; pale: string; ink: string; faint: string; table: string; gold: string; lapis: string;
  party: Record<Party, string>; tie: Record<TieType, string>;
}
export const PAL: Palette = {
  sheet: '#e4cf9d', pale: '#f2e4bd', ink: '#22150b', faint: '#5b4529', table: '#150e08', gold: '#b48a16', lapis: '#22468f',
  party: { H: '#23489a', G: '#2b7657', W: '#fbf6e6', B: '#1d1209', T: '#8d8268', N: 'transparent' },
  tie: { alliance: '#22468f', vendetta: '#642a73', consorteria: '#22150b', marriage: '#1e6a62', economic: '#86660c' },
};

export const HAND = 'Fondamento, "IM Fell Great Primer", Georgia, serif';
export const FELL = '"IM Fell Great Primer", Georgia, serif';
export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

export const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
export const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x));
export const ease = (t: number): number => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const canvas = (w: number, h: number): [HTMLCanvasElement, Ctx] => {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d') as Ctx];
};

/** A heater shield, w wide and h high, centred on x,y. */
export const shield = (g: Ctx, x: number, y: number, w: number, h: number): void => {
  const l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2;
  g.beginPath(); g.moveTo(l, t); g.lineTo(r, t); g.lineTo(r, y + h * .02); g.quadraticCurveTo(r, y + h * .3, x, b); g.quadraticCurveTo(l, y + h * .3, l, y + h * .02); g.closePath();
};
/** The family's sign: filled when cited, hatched when inferred, turned over when the family is driven out, gold-rimmed for magnates. */
export const drawShield = (g: Ctx, x: number, y: number, h: number, party: Party, o: { inferred: boolean; exiled: boolean; magnate: boolean }): void => {
  const w = h * .84; g.save(); g.translate(x, y); if (o.exiled) g.rotate(Math.PI); g.lineJoin = 'round';
  shield(g, 0, 0, w, h); g.fillStyle = PAL.pale; g.fill();
  if (party !== 'N') {
    if (o.inferred && !o.exiled) { g.save(); g.clip(); g.fillStyle = PAL.party[party]; g.globalAlpha *= .25; g.fillRect(-h, -h, 2 * h, 2 * h); g.globalAlpha *= 4; g.strokeStyle = PAL.party[party]; g.lineWidth = h * .085; g.beginPath(); for (let i = -h; i < h * 1.5; i += h * .24) { g.moveTo(i - h * .6, h * .6); g.lineTo(i + h * .6, -h * .6); } g.stroke(); g.restore(); shield(g, 0, 0, w, h); }
    else { g.fillStyle = PAL.party[party]; g.globalAlpha *= o.exiled ? .62 : 1; g.fill(); g.globalAlpha /= o.exiled ? .62 : 1; }
  }
  if (o.magnate) { g.strokeStyle = PAL.gold; g.lineWidth = h * .24; g.stroke(); shield(g, 0, 0, w + h * .2, h * 1.2); }
  g.strokeStyle = PAL.ink; g.lineWidth = Math.max(.8, h * .065); g.globalAlpha *= party === 'N' ? .6 : 1; g.stroke(); g.restore();
};

/** A pen line that is never quite straight. */
export const penPath = (pts: Pt[], seed: number, wobble = 1.1, step = 14): Pt[] => {
  const r = rng(seed), out: Pt[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(d / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n, off = (r() - .5) * 2 * wobble * (k && k < n ? 1 : .4);
      out.push([ax + (bx - ax) * t - (by - ay) / (d || 1) * off, ay + (by - ay) * t + (bx - ax) / (d || 1) * off]);
    }
  }
  return out;
};
export const trace = (g: Ctx, pts: Pt[], close = false): void => {
  g.beginPath(); g.moveTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) { const m: Pt = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; g.quadraticCurveTo(...pts[i], ...m); }
  g.lineTo(...pts[pts.length - 1]); if (close) g.closePath();
};

/* --- ink that soaks in and out of the paper --- */
const LEVELS = 10;
let masks: HTMLCanvasElement[] | null = null;
const noiseMasks = (): HTMLCanvasElement[] => {
  if (masks) return masks;
  const n = 160, r = rng(5), grid = (s: number): number[] => Array.from({ length: s * s }, () => r());
  const at = (gr: number[], s: number, x: number, y: number): number => {
    const X = x / n * s, Y = y / n * s, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, q = (a: number, b: number) => gr[(b % s) * s + (a % s)];
    return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
  };
  const A = grid(12), B = grid(40), v: number[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) v.push(at(A, 12, x, y) * .62 + at(B, 40, x, y) * .38);
  const sorted = [...v].sort((a, b) => a - b), rank = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  masks = Array.from({ length: LEVELS }, (_, l) => {
    const [c, g] = canvas(n, n), im = g.createImageData(n, n), t = rank((l + .5) / LEVELS);
    v.forEach((q, i) => { im.data[i * 4 + 3] = 255 * clamp((t - q) / .05 + .5); });
    g.putImageData(im, 0, 0); return c;
  });
  return masks;
};
export interface Sprite { img: HTMLCanvasElement; w: number; h: number; pad: number; text: number; base: number; lead: number; faded: (HTMLCanvasElement | null)[] }
/** amount: 0 = not there, 1 = fully inked. */
export const soaked = (s: Sprite, amount: number): HTMLCanvasElement => {
  if (amount >= .99) return s.img;
  const l = Math.floor(clamp(1 - amount, 0, .999) * LEVELS), hit = s.faded[l];
  if (hit) return hit;
  const [c, g] = canvas(s.img.width, s.img.height);
  g.drawImage(s.img, 0, 0); g.globalCompositeOperation = 'destination-out';
  g.fillStyle = g.createPattern(noiseMasks()[l], 'repeat') as CanvasPattern; g.fillRect(0, 0, c.width, c.height);
  s.faded[l] = c; return c;
};
