import React, { useEffect, useRef } from 'react';
import { clamp, Ctx, rng } from './ink';
import parchment from './art/parchment.webp';

/** Cuts a piece of parchment: uneven edge, darkened where hands have held it. */
const cut = (c: HTMLCanvasElement, img: HTMLImageElement, seed: number, sides: boolean): void => {
  const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; c.width = w * d; c.height = h * d;
  const g = c.getContext('2d') as Ctx, r = rng(seed); g.scale(d, d);
  const edge = (len: number): number[] => { const n = Math.ceil(len / 9) + 2, a = Array.from({ length: Math.ceil(n / 9) + 3 }, () => r() * 7), out: number[] = []; let nick = 0; for (let i = 0; i < n; i++) { const k = i / 9, j = Math.floor(k), f = k - j; if (r() < .018) nick = 5 + r() * 8; nick *= .5; out.push(1 + a[j] * (1 - f) + a[j + 1] * f + r() * 1.5 + nick); } return out; };
  const top = edge(w), bot = edge(w), lef = edge(h), rig = edge(h);
  const path = (): void => { g.beginPath(); top.forEach((v, i) => g.lineTo(Math.min(w, i * 9), v)); if (sides) rig.forEach((v, i) => g.lineTo(w - v, Math.min(h, i * 9))); [...bot].reverse().forEach((v, i) => g.lineTo(clamp((bot.length - 1 - i) * 9, 0, w), h - v)); if (sides) [...lef].reverse().forEach((v, i) => g.lineTo(v, clamp((lef.length - 1 - i) * 9, 0, h))); g.closePath(); };
  g.save(); path(); g.clip(); const k = Math.max(w / img.naturalWidth, h / img.naturalHeight); g.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  g.lineJoin = 'round'; const big = Math.min(1, h / 420); const soft = 'filter' in CanvasRenderingContext2D.prototype;
  if (!soft) for (let i = 0; i < 26; i++) { path(); g.strokeStyle = 'rgba(92,62,24,.045)'; g.lineWidth = (3 + (i / 25) ** 1.7 * 150) * big; g.stroke(); }   // Safari cannot blur here, so the shade is laid on in thin washes
  else ([[120, .3, 30], [52, .26, 13], [16, .3, 4], [4, .5, .8]] as [number, number, number][]).forEach(([lw, a, soft]) => { g.filter = `blur(${soft * big * d}px)`; path(); g.strokeStyle = `rgba(92,62,24,${a})`; g.lineWidth = lw * big; g.stroke(); }); if (soft) g.filter = 'none';
  path(); g.strokeStyle = 'rgba(255,246,214,.55)'; g.lineWidth = 1.2; g.stroke(); g.restore();
};

export const Parchment: React.FC<{ seed: number; sides?: boolean }> = ({ seed, sides = false }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return; const img = new Image(), draw = (): void => { if (img.naturalWidth) cut(c, img, seed, sides); };
    img.onload = draw; img.src = parchment; const ro = new ResizeObserver(draw); ro.observe(c); return () => ro.disconnect();
  }, [seed, sides]);
  return <canvas ref={ref} className="cf-skin" aria-hidden="true" />;
};

/** One end of the scroll. It turns a little whenever the year moves. */
export const Roll: React.FC<{ side: 'l' | 'r'; turn: number }> = ({ side, turn }) => (
  <div className={`cf-roll ${side}`} aria-hidden="true"><i className="knob t" /><i className="knob b" /><div className="body"><div className="skin" style={{ backgroundImage: `url(${parchment})`, backgroundPositionX: `${turn * (side === 'l' ? 5 : -5)}px` }} /></div></div>
);
