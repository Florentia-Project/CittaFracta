import React, { useEffect, useMemo, useRef, useState } from 'react';
import treesData from '../../data/trees.json';
import { FAMILY } from './model';
import type { Pick } from './engine';
import { hash, rng } from './ink';
import { Parchment } from './Scroll';
import { Cite } from './Sources';
import { ARMS_OF, armsFile } from './Arms';

/** One person: n name, f place of the father in the list, i number in the Digital Sepoltuario, t title, k nickname, s 1 for a woman,
    l years in words, y first and last year on record, o offices, w husband, wf his family here, m wives [name, year, family, number, place in her family's tree or source], wx the husband's place in his tree, ws source of the marriage,
    e years reckoned from his kin, r where the years come from (1 priors, 2 this project, 3 other lists, 4 chronicles), u placed by this project (1) or from the lists of priors (2), b branch, g grade of the link. */
export interface Kin { n: string; f: number; i?: number; t?: string; k?: string; s?: 1; l?: string; y?: [number, number]; o?: string[]; w?: string; wf?: string; m?: [string, number, string, number, (number | string)?][]; wx?: number; ws?: string; e?: number; r?: 1 | 2 | 3 | 4; u?: 1 | 2; b?: string; g?: string }
export interface FamilyTree { src: number; people: Kin[]; loose: number; names?: 1; own?: 1 }
export const TREES = treesData as unknown as Record<string, FamilyTree>;
export const pageOf = (i: number, what: 'individuals' | 'groups' = 'individuals'): string => `https://sepoltuario.iath.virginia.edu/${what}/${i}`;

const ROW = 44, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
interface Place { x: number; y: number; depth: number; size: number }
/** Each generation one step to the right; a father stands level with the middle of his children. */
const lay = (people: Kin[], col: number, steps: boolean): { at: Place[]; w: number; h: number; deep: number } => {
  const kids: number[][] = people.map(() => []); people.forEach((p, i) => { if (p.f >= 0) kids[p.f].push(i); });
  const at: Place[] = people.map(() => ({ x: 0, y: 0, depth: 0, size: 1 })); let row = 0, deep = 0;
  const walk = (i: number, depth: number): void => {
    const a = at[i]; a.depth = depth; a.x = 26 + depth * col; deep = Math.max(deep, depth);
    if (steps) { a.y = 26 + row++ * ROW; kids[i].forEach(k => walk(k, depth + 1)); a.size = 1 + kids[i].reduce((s, k) => s + at[k].size, 0); return; }   // on a phone: like the steps of a stair, father above his children
    if (!kids[i].length) { a.y = 34 + row++ * ROW; return; }
    kids[i].forEach(k => walk(k, depth + 1)); a.size = 1 + kids[i].reduce((s, k) => s + at[k].size, 0); a.y = (at[kids[i][0]].y + at[kids[i][kids[i].length - 1]].y) / 2;
  };
  people.forEach((p, i) => { if (p.f < 0) { if (row) row += .7; walk(i, 0); } });
  return { at, w: steps ? 26 + deep * col + 190 : 26 + (deep + 1) * col + 50, h: 34 + row * ROW + 20, deep };
};
/** A branch that grows thinner, never quite straight. */
const limb = (a: Place, b: Place, from: number, seed: number, steps: boolean): string => {
  if (steps) { const w = Math.min(2.6, .7 + Math.sqrt(b.size) * .4), x = a.x - 8, y = a.y + 9, q = rng(seed)() * 2 - 1; return `M${x - w} ${y}C${x - w + q} ${(y + b.y) / 2} ${x - w} ${b.y + w} ${b.x - 15} ${b.y + w}L${b.x - 15} ${b.y - w}C${x + w + 2} ${b.y - w} ${x + w + q} ${(y + b.y) / 2} ${x + w} ${y}Z`; }
  const r = rng(seed), x0 = a.x + from, x1 = b.x - 15, m = (x0 + x1) / 2, w0 = Math.min(6, 1.1 + Math.sqrt(a.size) * .75), w1 = Math.min(5.2, .7 + Math.sqrt(b.size) * .62), j = (): number => (r() - .5) * 5, c0 = m + j(), c1 = m + j(), bow = j();
  return `M${x0} ${a.y - w0}C${c0} ${a.y - w0 + bow} ${c1} ${b.y - w1} ${x1} ${b.y - w1}L${x1} ${b.y + w1}C${c1} ${b.y + w1} ${c0} ${a.y + w0 + bow} ${x0} ${a.y + w0}Z`;
};
/** Years as they stand under a name: what the records give, or a reckoning from his kin. */
const span = (p: Kin): string => { if (!p.y) return p.e ? `about ${p.e}` : ''; const [a, b] = p.y, end = /died (?!after)/.test(p.l ?? '') ? `†${b}` : `${b}`; return a === b ? end : `${a}–${end}`; };
/** The families a person married into: id, words, place in that tree. */
const weddings = (p: Kin): { id: string; at?: number }[] => [...(p.wf ? [{ id: p.wf, at: p.wx }] : []), ...(p.m ?? []).filter(m => m[2]).map(m => ({ id: m[2], at: typeof m[4] === 'number' ? m[4] : undefined }))].filter(q => FAMILY.get(q.id));
/** About how wide a name and the line under it are. */
const wide = (p: Kin, w: { id: string }[]): number => Math.max(full(p).length * 8.2, span(p).length * 6.6 + (w.length ? w.slice(0, 3).reduce((a, q) => a + 27 + (FAMILY.get(q.id)?.name.length ?? 0) * 7.4, 0) : p.w ? 10 + p.w.split(',')[0].length * 6.6 : p.m?.length ? 30 + p.m[0][0].length * 6.6 : 0));
/** Marriages that only the other family's tree knows, by the family they lead into. */
const OUTSIDE = new Map<string, { id: string; at: number }[]>(); Object.entries(TREES).forEach(([id, t]) => t.people.forEach((p, at) => weddings(p).forEach(q => { if (q.at === undefined) OUTSIDE.set(q.id, [...(OUTSIDE.get(q.id) ?? []), { id, at }]); })));
const YEARS_FROM = { 1: 'His years come from the lists of priors (Raveggi).', 2: 'His years were put together by this project from the lists of priors and companies and the genealogies.', 3: 'His years come from records of the councils, the companies and the notaries.', 4: 'His years are those in which the chronicles name him.' };
const full = (p: Kin): string => [p.t, p.n, p.k && `“${p.k}”`].filter(Boolean).join(' ');

export const TreePage: React.FC<{ id: string; at?: number; from?: string; year: number; upright: boolean; onClose: () => void; onPick: (p: Pick) => void; onTree: (id: string, at?: number, from?: string) => void }> = ({ id, at: focus, from, year, upright, onClose, onPick, onTree }) => {
  const t = TREES[id], f = FAMILY.get(id), col = upright ? 27 : 218, { at, w, h, deep } = useMemo(() => lay(t.people, col, upright), [t, col, upright]), [who, setWho] = useState<number | null>(focus ?? null), [whole, setWhole] = useState(false), [kin, setKin] = useState<string | null>(null), [scale, setScale] = useState(1);
  const box = useRef<HTMLDivElement>(null), shut = useRef<HTMLButtonElement>(null), drag = useRef<{ x: number; y: number; l: number; t: number; far: boolean } | null>(null), roots = t.people.filter(p => p.f < 0).length;
  useEffect(() => { shut.current?.focus({ preventScroll: true }); }, [id, focus]);
  useEffect(() => { const b = box.current; if (!b) return; const fit = (): void => setScale(whole ? Math.max(.16, Math.min(1, b.clientWidth / w, b.clientHeight / h)) : 1); fit(); const ro = new ResizeObserver(fit); ro.observe(b); return () => ro.disconnect(); }, [whole, w, h]);
  useEffect(() => { const b = box.current; if (b && !whole) { const first = at[focus ?? 0]; b.scrollTo({ left: focus === undefined ? 0 : Math.max(0, first.x - b.clientWidth / 2), top: upright && focus === undefined ? 0 : Math.max(0, first.y - b.clientHeight / (upright ? 4 : 2)) }); } }, [id, whole, at, upright, focus]);
  useEffect(() => { const k = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [onClose]);
  const line = useMemo(() => { const s = new Set<number>(); for (let i = who ?? -1; i >= 0; i = t.people[i].f) s.add(i); return s; }, [who, t]);
  const living = (p: Kin): boolean => !!p.y && p.y[0] <= year && year <= p.y[1], alive = t.people.filter(living).length, dated = t.people.some(p => p.y), p = who === null ? null : t.people[who], arms = armsFile(id);
  const wed = useMemo(() => t.people.map(weddings), [t]), houses = useMemo(() => { const c = new Map<string, number>(); wed.flat().forEach(q => c.set(q.id, (c.get(q.id) ?? 0) + 1)); OUTSIDE.get(id)?.forEach(q => c.set(q.id, (c.get(q.id) ?? 0) + 1)); return [...c].sort((a, b) => b[1] - a[1]); }, [wed, id]);
  const cross = (q: { id: string; at?: number }): void => { if (TREES[q.id]) onTree(q.id, q.at, id); else visit(q.id); };
  const show = (h: string): void => { const out = OUTSIDE.get(id)?.find(q => q.id === h); if (out && !wed.some(q => q.some(x => x.id === h))) { onTree(h, out.at, id); return; } setKin(k => (k === h ? null : h)); const i = wed.findIndex(q => q.some(x => x.id === h)), b = box.current; if (kin !== h && i >= 0 && b && !whole) b.scrollTo({ left: Math.max(0, at[i].x - b.clientWidth / 2), top: Math.max(0, at[i].y - b.clientHeight / 2), behavior: calm ? 'auto' : 'smooth' }); };
  const visit = (x: string): void => { onClose(); onPick({ kind: 'family', id: x }); };
  if (!f) return null;
  return (
    <section className="cf-tree" role="dialog" aria-modal="true" aria-label={`Family tree of the ${f.name}`}><Parchment seed={31 + hash(id) % 50} sides />
      <header>{arms && <img src={arms} alt="" />}<div><h2>The {f.name}</h2><p>{t.people.length} people, {deep + 1} generations{roots > 1 ? `, in ${roots} lines whose link is not on record` : ''}. {dated && (alive ? `Gold: on record in ${year} (${alive}).` : `No one here has a dated record in ${year}.`)} {from && FAMILY.get(from) && TREES[from] && <button className="lc-link" onClick={() => onTree(from)}>Back to the {FAMILY.get(from)?.name}</button>}</p>
        {houses.length > 0 && <p className="cf-wed">Married with: {houses.map(([h, n]) => <button key={h} aria-pressed={kin === h} onClick={() => show(h)}>{armsFile(h) && <img src={armsFile(h)} alt="" />}{FAMILY.get(h)?.name}{n > 1 && ` ${n}`}</button>)}</p>}</div>
        {!upright && <button className="cf-whole" aria-pressed={whole} onClick={() => setWhole(v => !v)}>{whole ? 'Read closely' : 'Whole tree'}</button>}
        <button className="lc-close" ref={shut} onClick={onClose} aria-label="Close the tree"><svg viewBox="0 0 24 24"><path d="M5 5.500c4 4 9 9.500 14 13.500M18.500 5c-4 4.500-9 9-13.500 14" /></svg></button></header>
      <div className={`cf-wood${whole ? ' far' : ''}`} ref={box} tabIndex={0}
        onPointerDown={e => { if (e.pointerType === 'mouse' && box.current) drag.current = { x: e.clientX, y: e.clientY, l: box.current.scrollLeft, t: box.current.scrollTop, far: false }; }}
        onPointerMove={e => { const d = drag.current, b = box.current; if (!d || !b) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) d.far = true; if (d.far) b.scrollTo(d.l - e.clientX + d.x, d.t - e.clientY + d.y); }}
        onPointerUp={() => setTimeout(() => { drag.current = null; }, 0)} onPointerLeave={() => { drag.current = null; }}>
        <div style={{ width: w * scale, height: h * scale, minHeight: '100%' }}><div className="trunk" style={{ width: w, height: h, transform: `scale(${scale})` }}>
          <svg width={w} height={h} aria-hidden="true">{t.people.map((q, i) => (q.f < 0 ? null : <path key={i} className={`${line.has(i) ? 'line' : ''}${q.g ? ' maybe' : ''}`} d={limb(at[q.f], at[i], Math.min(col - 34, 12 + wide(t.people[q.f], wed[q.f])), hash(id) + i, upright)} style={calm ? undefined : { animationDelay: `${at[i].depth * 130}ms` }} />))}
            {t.people.map((q, i) => { const { x, y } = at[i], on = living(q); return q.s
              ? <g key={i} className={on ? 'on' : ''} transform={`translate(${x - 9} ${y})`}>{[0, 72, 144, 216, 288].map(a => <ellipse key={a} rx="2.300" ry="3.500" cy="-3.800" transform={`rotate(${a})`} />)}<circle r="1.500" className="eye" /></g>
              : <path key={i} className={`leaf${on ? ' on' : ''}`} d={`M${x - 16} ${y + 1}C${x - 13} ${y - 7} ${x - 5} ${y - 7} ${x - 1} ${y - 1}C${x - 6} ${y + 6} ${x - 12} ${y + 6} ${x - 16} ${y + 1}Z`} />; })}</svg>
          {t.people.map((q, i) => { const on = kin !== null && wed[i].some(x => x.id === kin), other = !wed[i].length && (q.w ? `m. ${q.w.split(',')[0]}` : q.m?.length ? `m. ${q.m[0][0]}${q.m.length > 1 ? ' and others' : ''}` : ''); return (
            <div key={i} className={`kin${living(q) ? ' on' : ''}${line.has(i) ? ' line' : ''}${on ? ' wed' : ''}${kin !== null && !on ? ' dim' : ''}`} style={{ left: at[i].x + 3, top: at[i].y, maxWidth: upright ? 230 : at[i].size > 1 ? col - 30 : col + 34, ...(calm ? {} : { animationDelay: `${at[i].depth * 130 + 120}ms` }) }}>
              <button className="n" aria-pressed={who === i} onClick={() => { if (!drag.current?.far) setWho(i === who ? null : i); }}>{full(q)}</button>
              {(span(q) || other || wed[i].length > 0) && <small>{span(q) && <span className={q.y ? '' : 'guess'}>{span(q)}</span>}{wed[i].slice(0, 3).map((x, k) => <button key={k} className="w" title={`Married into the ${FAMILY.get(x.id)?.name}. ${TREES[x.id] ? 'Open their tree' : 'Open their note'}`} onClick={() => { if (!drag.current?.far) cross(x); }}><svg viewBox="0 0 22 14" aria-hidden="true"><circle cx="7.500" cy="7" r="5" /><circle cx="14.500" cy="7" r="5" /></svg>{FAMILY.get(x.id)?.name}</button>)}{other && <span>{other}</span>}</small>}
            </div>); })}
        </div></div>
      </div>
      {p && who !== null && <aside className="cf-scrap cf-who"><Parchment seed={who + 3} sides /><button className="lc-close" onClick={() => setWho(null)} aria-label="Close"><svg viewBox="0 0 24 24"><path d="M5 5.500c4 4 9 9.500 14 13.500M18.500 5c-4 4.500-9 9-13.500 14" /></svg></button>
        <h3>{full(p)}{p.b && p.b !== f.name ? ` ${p.b}` : ''}</h3>
        {p.f >= 0 && <p>{p.s ? 'Daughter' : 'Son'} of {full(t.people[p.f])}{p.g ? (p.u === 2 ? ' (probable: the lists of priors give his father’s name)' : p.u ? ' (probable)' : ' (probable: the page links them, but the name does not repeat it)') : ''}.</p>}
        {p.l && <p>{p.l[0].toUpperCase() + p.l.slice(1)}.</p>}
        {!p.y && p.e && <p>No record gives {p.s ? 'her' : 'his'} years. About {p.e} is reckoned from the family, at 32 years to a generation.</p>}
        {p.o && <p>{p.o.join('; ')}.</p>}
        {p.w && <p>Married {p.w}. {p.ws && <em><Cite s={p.ws} />. </em>}{p.wf && FAMILY.get(p.wf) && <button className="lc-link" onClick={() => cross({ id: p.wf as string, at: p.wx })}>{TREES[p.wf] ? 'Tree of' : 'To'} the {FAMILY.get(p.wf)?.name}</button>}</p>}
        {p.m?.map(([n, y, fam, , x]) => <p key={n}>Married {n}{y ? ` in ${y}` : ''}{x === 'own possible' ? ' (possible)' : ''}. {typeof x === 'string' && !x.startsWith('own') && <em><Cite s={x} />. </em>}{fam && FAMILY.get(fam) && <button className="lc-link" onClick={() => cross({ id: fam, at: typeof x === 'number' ? x : undefined })}>{TREES[fam] ? 'Tree of' : 'To'} the {FAMILY.get(fam)?.name}</button>}</p>)}
        <p className="lc-src">{p.i ? <a href={pageOf(p.i)} target="_blank" rel="noreferrer">Digital Sepoltuario, person {p.i}</a> : p.u === 1 ? 'Placed here by this project’s own research.' : p.u === 2 ? 'Added from the lists of priors.' : 'Known only from the names of his children.'}{p.r && ` ${YEARS_FROM[p.r]}`}</p></aside>}
      <footer>A leaf is a man, a flower a woman, two rings a marriage into another family: press them to go there. Years are those on record, † the year of death; “about” is reckoned from the family. {t.own ? 'This tree was put together by this project from the lists of priors and the genealogies.' : <>Father and child {t.names ? 'read from the names in' : 'as given by'} the <a href={pageOf(t.src, 'groups')} target="_blank" rel="noreferrer">Digital Sepoltuario</a>, ed. Anne Leader, University of Virginia, with people and years added by this project.</>}{t.loose > 0 && ` ${t.loose} more people of this name have no known place in the tree.`}</footer>
    </section>
  );
};

/** Coat of arms and tree, as they stand in the note on a family. */
export const ArmsNote: React.FC<{ id: string }> = ({ id }) => { const a = ARMS_OF[id]; return a ? <details className="lc-works lc-blazon"><summary>About the coat of arms</summary><p><i lang="it">{a.blazon}.</i>{a.note && ` ${a.note}`} Drawn for this site from that description{a.ceramelli && <>, no. {a.ceramelli} of the Ceramelli Papiani collection in the State Archive of Florence</>}, as given by the <a href={pageOf(a.group, 'groups')} target="_blank" rel="noreferrer">Digital Sepoltuario</a>. Families changed their arms over time; this is the first form listed.</p></details> : null; };
/** The gold tree in the corner of a family's note. */
export const TreeButton: React.FC<{ id: string; name: string; onOpen: () => void }> = ({ id, name, onOpen }) => (TREES[id] ? <button className="lc-treebtn" onClick={onOpen} title={`Family tree of the ${name}`} aria-label={`Open the family tree of the ${name}`}>
  <svg viewBox="0 0 48 52" aria-hidden="true"><g className="crown"><path d="M24 3C29 3 32 6 32.500 10 37 9 41 12 41 17 45 19 46.500 24 43.500 28 43 33 37 35.500 33 33 29.500 36.500 18.500 36.500 15 33 11 35.500 5 33 4.500 28 1.500 24 3 19 7 17 7 12 11 9 15.500 10 16 6 19 3 24 3Z" /></g>
    <path className="wood" d="M21.500 49C23 43 22.800 37 22.500 31L14 24.500 15 23.200 22.300 27.300 22 18H25.500L25.300 24.500 32 18.600 33.200 19.800 25.500 29.500C25.300 37 25.800 43 27.500 49 30 49.500 33 50.200 35.500 51.500H12.500C15 50.200 18.500 49.500 21.500 49Z" />
    <path className="leaves" d="M11 17c2-3 5-3 7 0M29 10c2-2.500 4.500-2.500 6 0M9 27c1.500-2.500 4-2.500 6 0M33 27c2-2.500 4.500-2.500 6 0M20 9c1.500-2.500 4-2.500 5.500 0" /></svg></button> : null);
