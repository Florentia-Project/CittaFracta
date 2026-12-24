import React, { useEffect, useRef } from 'react';
import type { Party, TieType } from './model';
import { drawShield, PAL } from './ink';

export const Sign: React.FC<{ p: Party; inferred?: boolean; exiled?: boolean; magnate?: boolean; size?: number }> = ({ p, inferred = false, exiled = false, magnate = false, size = 19 }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current, g = c?.getContext('2d'); if (!c || !g) return; c.width = c.height = size * 2; g.scale(2, 2); drawShield(g, size / 2, size / 2, size * .74, p, { inferred, exiled, magnate }); }, [p, inferred, exiled, magnate, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} className="cf-sign" aria-hidden="true" />;
};

export const TieSample: React.FC<{ t: TieType }> = ({ t }) => {
  const zig = Array.from({ length: 11 }, (_, i) => `${i ? 'L' : 'M'}${2 + i * 3} ${7 + (i % 2 ? 3 : -3)}`).join(' '), sine = (o: number) => Array.from({ length: 17 }, (_, i) => `${i ? 'L' : 'M'}${2 + i * 1.9} ${7 + o * 3 * Math.sin(i * .75)}`).join(' ');
  return <svg width="35" height="14" fill="none" stroke={PAL.tie[t]} strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">{t === 'vendetta' ? <path d={zig} /> : t === 'consorteria' ? <path d="M2 4.8H33M2 9.2H33" /> : t === 'marriage' ? <><path d={sine(1)} /><path d={sine(-1)} /></> : t === 'economic' ? <path d="M3 7H33" strokeDasharray="1 6" strokeWidth="3.4" /> : <path d="M2 7H33" />}</svg>;
};

export const Tick: React.FC<{ on: boolean }> = ({ on }) => <svg className="cf-tick" viewBox="0 0 22 22" aria-hidden="true"><path d="M3.200 4.100C8 3.400 13.500 3.600 18.300 3.300c.4 5 .2 10.200.5 15-5 .5-10.300.2-15.300.5C3.800 14 3.100 9 3.200 4.100z" />{on && <path className="t" d="M6.500 11c1.500 1.600 2.700 3.400 3.900 5.500C13 11 16 6 20.500 1.500" />}</svg>;

/** Words you choose between; the pen underlines the one in use. */
export const Words = <T extends string>({ label, value, options, onChange, big }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; big?: boolean }): React.ReactElement => (
  <div className={`cf-words${big ? ' big' : ''}`} role="group" aria-label={label}>{options.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}<svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><path d="M1 3.6C18 1.4 31 4.8 50 3S82 2 99 3.4" /></svg></button>)}</div>
);
