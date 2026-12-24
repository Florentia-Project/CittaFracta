import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Parchment } from './Scroll';
import book from '../../data/sources.json';

/** One work: m the words by which a footnote names it, a author, t title, d where it was printed, u address, n what it was used for. */
interface Work { id: string; m: string; a: string; t?: string; d?: string; u?: string; n?: string }
interface Shelf { title: string; items: Work[]; wiki?: string[][] }
const SHELVES = book as Shelf[];
const WORKS = SHELVES.slice(0, -1).flatMap(s => s.items).map(w => ({ w, r: new RegExp(w.m) }));

/** The works that a piece of text names. */
export const worksIn = (text: string): Work[] => WORKS.filter(q => q.r.test(text)).map(q => q.w);
/** Opens the list of sources, at one work if a name is given. */
export const OpenSources = createContext<(id: string) => void>(() => undefined);

const short = (s: string): string => s.replace(/(Compagni|Villani) \d{4},? ?/g, '$1 ');
/** A citation. Each work in it leads to its full title in the list of sources. */
export const Cite: React.FC<{ s: string }> = ({ s }) => {
  const open = useContext(OpenSources);
  return <>{s.split(/;\s*/).filter(Boolean).map((part, i) => { const w = worksIn(part)[0]; return <React.Fragment key={i}>{i > 0 && '; '}{w ? <button className="lc-cite" title="Show the full title" onClick={() => open(w.id)}>{short(part)}</button> : short(part)}</React.Fragment>; })}</>;
};

const Title: React.FC<{ w: Work }> = ({ w }) => { const t = w.t && (w.t.startsWith('“') || /^(the|pages|articles) /.test(w.t) ? w.t : <i>{w.t}</i>), all = <>{w.t ? w.a : <i>{w.a}</i>}{t && <>, {t}</>}</>; return <>{w.u ? <a href={w.u} target="_blank" rel="noreferrer">{all}</a> : all}.{w.d && ` ${w.d}`}</>; };
export const FullTitles: React.FC<{ works: Work[] }> = ({ works }) => { const open = useContext(OpenSources); return works.length ? <details className="lc-works"><summary>Full titles</summary><ul>{works.map(w => <li key={w.id}><Title w={w} /></li>)}</ul><button className="lc-link" onClick={() => open('')}>All sources</button></details> : null; };

/** The bibliography, and thanks to everyone whose work the scroll uses. */
export const SourcesPage: React.FC<{ at: string; onClose: () => void }> = ({ at, onClose }) => {
  const shut = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => { shut.current?.focus({ preventScroll: true }); if (at) box.current?.querySelector(`#src-${at}`)?.scrollIntoView({ block: 'center' }); }, [at]);
  useEffect(() => { const k = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [onClose]);
  return (
    <section className="cf-tree cf-books" role="dialog" aria-modal="true" aria-label="Sources and credits"><Parchment seed={44} sides />
      <header><div><h2>Sources and credits</h2><p>Every statement on the scroll names its source. Here are the full titles, and the people whose maps, trees, drawings and letters it uses.</p></div>
        <button className="lc-close" ref={shut} onClick={onClose} aria-label="Close the sources"><svg viewBox="0 0 24 24"><path d="M5 5.500c4 4 9 9.500 14 13.500M18.500 5c-4 4.500-9 9-13.500 14" /></svg></button></header>
      <div className="cf-shelves" ref={box} tabIndex={0}><div>{SHELVES.map(s => <section key={s.title}><h3>{s.title}</h3>
        <ul>{s.items.map(w => <li key={w.id} id={`src-${w.id}`} className={w.id === at ? 'at' : ''}><Title w={w} />{w.n && <small>{w.n}</small>}</li>)}</ul>
        {s.wiki && <details className="lc-works"><summary>The {s.wiki.length} Wikipedia articles</summary><p>{s.wiki.map(([l, t], i) => <React.Fragment key={l + t}>{i > 0 && ', '}<a href={`https://${l}.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, '_'))}`} target="_blank" rel="noreferrer">{t}</a></React.Fragment>)}</p></details>}
      </section>)}</div></div>
    </section>
  );
};
