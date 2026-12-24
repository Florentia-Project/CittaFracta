import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NODES, Party, stateAt, STEPS } from './model';
import { ColumnKey, columnOf, partyCounts } from './layout';
import { Sign } from './Bits';
import { clamp } from './ink';

/** True on a sheet held upright: a phone, or a small tablet. */
export const useUpright = (): boolean => {
  const q = useMemo(() => matchMedia('(max-width:900px) and (min-height:521px)'), []), [on, set] = useState(q.matches);
  useEffect(() => { const f = (): void => set(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, [q]); return on;
};

const SHORT: Record<ColumnKey, string> = { H: 'Ghibellines', G: 'Guelphs', W: 'Whites', B: 'Blacks', T: 'Neutral', N: 'Not researched', X: 'Outside' };
/** The parties of the year, how many families each has, and a way to jump to them. It is also the key to the signs. */
export const Strip: React.FC<{ year: number; named: string[]; at: ColumnKey | null; onGo: (k: ColumnKey) => void }> = ({ year, named, at, onGo }) => {
  const list = useMemo(() => partyCounts(NODES.map(n => stateAt(n, year))), [year]), box = useRef<HTMLDivElement>(null);
  const here = useMemo(() => new Set(NODES.filter(n => named.includes(n.family.id)).map(n => stateAt(n, year)).filter(s => s.present).map(columnOf)), [year, named]);
  useEffect(() => { const b = box.current, e = b?.querySelector<HTMLElement>('[aria-current=true]'); if (b && e) b.scrollTo({ left: e.offsetLeft - (b.clientWidth - e.offsetWidth) / 2, behavior: 'smooth' }); }, [at, list]);
  return <nav className="cf-strip" ref={box} aria-label="Parties in this year">{list.map(({ key, n }) => <button key={key} aria-current={key === at} onClick={() => onGo(key)}><Sign p={(key === 'X' ? 'H' : key) as Party} exiled={key === 'X'} size={18} />{SHORT[key]} <small>{n}</small>{here.has(key) && <i title="Named in this event" />}</button>)}</nav>;
};

const GAP = 13;
/** Which years get a figure: the decades first, then whatever still has room. */
const FIGURES = ((): { i: number; y: number }[] => {
  const first = STEPS.map((s, i) => ({ i, y: s.year })).filter(({ i }) => !i || STEPS[i - 1].year !== STEPS[i].year), out: { i: number; y: number }[] = [];
  [10, 5, 1].forEach(m => first.filter(q => q.y % m === 0).forEach(q => { if (out.every(o => Math.abs(o.i - q.i) >= (m === 1 ? 5 : 4))) out.push(q); })); return out;
})();
const TICKS = STEPS.map((s, i) => ({ d: `M${i * GAP + .5} 2V${s.event ? 17 : s.year % 10 === 0 ? 12 : 8}`, ev: !!s.event }));
/** The rule of years as a tape: it runs under the finger while the dragon stands still. */
export const Tape: React.FC<{ step: number; back: boolean; walking: boolean; dragon: string; onStep: (i: number) => void; onKey: (e: React.KeyboardEvent) => void }> = ({ step, back, walking, dragon, onStep, onKey }) => {
  const el = useRef<HTMLDivElement>(null), hand = useRef(false), touch = useRef(false), rest = useRef(0), raf = useRef(0), now = useRef(step); now.current = step;
  const glide = useCallback((to: number) => {
    const e = el.current; if (!e) return; cancelAnimationFrame(raf.current); let last = performance.now();
    const go = (t: number): void => { const d = to - e.scrollLeft, k = 1 - Math.exp(-(t - last) / 110); last = t; if (Math.abs(d) < 1.2) { e.scrollLeft = to; return; } e.scrollLeft += d > 0 ? Math.max(1, d * k) : Math.min(-1, d * k); raf.current = requestAnimationFrame(go); };
    raf.current = requestAnimationFrame(go);
  }, []);
  useEffect(() => { if (!hand.current) glide(step * GAP); }, [step, glide]);
  useEffect(() => { const e = el.current; if (!e) return; e.scrollLeft = now.current * GAP; const ro = new ResizeObserver(() => { if (!hand.current) e.scrollLeft = now.current * GAP; }); ro.observe(e); return () => { ro.disconnect(); cancelAnimationFrame(raf.current); clearTimeout(rest.current); }; }, []);
  const settle = (): void => { clearTimeout(rest.current); rest.current = window.setTimeout(() => { if (touch.current) return; hand.current = false; glide(now.current * GAP); }, 170); };
  const take = (): void => { hand.current = true; cancelAnimationFrame(raf.current); };
  return (
    <div className="cf-tape">
      <div className="run" ref={el} role="slider" tabIndex={0} aria-label="Year" aria-valuemin={STEPS[0].year} aria-valuemax={STEPS[STEPS.length - 1].year} aria-valuenow={STEPS[step].year} aria-valuetext={`${STEPS[step].year}${STEPS[step].event ? ': ' + STEPS[step].event?.title : ''}`} onKeyDown={onKey}
        onTouchStart={() => { touch.current = true; take(); }} onTouchEnd={() => { touch.current = false; settle(); }} onTouchCancel={() => { touch.current = false; settle(); }} onWheel={() => { take(); settle(); }}
        onScroll={e => { if (!hand.current) return; const i = clamp(Math.round(e.currentTarget.scrollLeft / GAP), 0, STEPS.length - 1); if (i !== now.current) onStep(i); settle(); }}
        onClick={e => { const r = e.currentTarget.getBoundingClientRect(); onStep(clamp(now.current + Math.round((e.clientX - r.left - r.width / 2) / GAP), 0, STEPS.length - 1)); }}>
        <div className="years" style={{ width: (STEPS.length - 1) * GAP }}>
          <svg width={(STEPS.length - 1) * GAP + 1} height="20" aria-hidden="true"><path className="b" d={`M0 2H${(STEPS.length - 1) * GAP}`} /><path className="t" d={TICKS.filter(t => !t.ev).map(t => t.d).join('')} /><path className="e" d={TICKS.filter(t => t.ev).map(t => t.d).join('')} /></svg>
          {FIGURES.map(f => <span key={f.i} style={{ left: f.i * GAP }}>{f.y}</span>)}
        </div>
      </div>
      <b className={`${back ? 'back' : ''}${walking ? ' walk' : ''}`} aria-hidden="true"><img src={dragon} alt="" /></b><i className="mark" aria-hidden="true" />
    </div>
  );
};

/** A note that rises from the foot of the page. Drag it up to read it whole, down to put it away. */
export const useSheet = (upright: boolean, open: boolean, onClose: () => void, about: string): { ref: React.RefObject<HTMLElement | null>; grab: React.ReactNode } => {
  const ref = useRef<HTMLElement>(null), [full, setFull] = useState(false), from = useRef<{ y: number; off: number; moved: boolean } | null>(null), half = useRef(0);
  useEffect(() => { setFull(false); }, [open, about]);
  useEffect(() => {
    const e = ref.current; if (!e) return; if (!upright) { e.style.removeProperty('--off'); return; } if (!open) return;
    const H = e.offsetHeight, page = e.querySelector<HTMLElement>('.lc-page,.cf-list'), last = page?.lastElementChild as HTMLElement | null, need = last && page ? last.offsetTop + last.offsetHeight + 46 : H;
    half.current = Math.max(0, H - Math.min(need, innerHeight * .55)); e.style.setProperty('--off', `${full ? 0 : half.current}px`); if (page && !full) page.scrollTop = 0;
  }, [upright, open, full, about]);
  const down = (e: React.PointerEvent): void => { const s = ref.current; if (!s) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); from.current = { y: e.clientY, off: parseFloat(s.style.getPropertyValue('--off')) || 0, moved: false }; s.classList.add('held'); };
  const move = (e: React.PointerEvent): void => { const f = from.current, s = ref.current; if (!f || !s) return; const d = e.clientY - f.y; if (Math.abs(d) > 6) f.moved = true; s.style.setProperty('--off', `${Math.max(0, f.off + d)}px`); };
  const up = (e: React.PointerEvent): void => {
    const f = from.current, s = ref.current; from.current = null; if (!f || !s) return; s.classList.remove('held'); if (!f.moved) { s.style.setProperty('--off', `${f.off}px`); return; }
    const off = f.off + e.clientY - f.y, H = s.offsetHeight; if (off > half.current + (H - half.current) * .35) { onClose(); return; }
    const next = off < half.current * .55; s.style.setProperty('--off', `${next ? 0 : half.current}px`); setFull(next);
  };
  const grab = upright ? <button className="cf-grab" aria-label={full ? 'Make the note smaller' : 'Open the note fully'} aria-expanded={full} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={e => { if (e.detail === 0 || !from.current) setFull(v => !v); }}><i /></button> : null;
  return { ref, grab };
};
