import { armsFile } from './Arms';
import { ArmsNote, TreeNote } from './Tree';
import React, { useMemo } from 'react';
import { CardFamily, CLASS_NAME, DATA, DISTRICTS, districtOf, FAMILY, FIRST_YEAR, FLORENTINE, LAST_YEAR, NODES, PARTIES, Party, PARTY_NAME, PARTY_UNTIL, Segment, Show, stateAt, STEPS, TIE_NAME, TIE_TYPES, Tie, tieActive, tiesDrawn, isLocated } from './model';
import type { Pick } from './engine';
import { Sign, Tick } from './Bits';
import { Parchment } from './Scroll';
import { useSheet } from './Phone';

const years = (h: Segment): string => (h.b > LAST_YEAR ? `from ${h.a}` : h.a === h.b ? `${h.a}` : `${h.a}–${h.b}`);
const cite = (s: string): string => s.replace(/Compagni 19\d\d, /g, 'Compagni ').replace('Compagni 1986; general', 'Compagni, general reading').replace(/Villani 2007, /g, 'Villani ').replace('Villani 2007; general', 'Villani, general reading');

const FamilySigns: React.FC<{ f: CardFamily; year: number }> = ({ f, year }) => <>{NODES.filter(n => n.family === f).map(n => ({ n, s: stateAt(n, year) })).filter(q => q.s.present).slice(0, 2).map(({ n, s }) => <Sign key={n.key} p={s.party} exiled={s.exiled} inferred={s.inferred} magnate={s.magnate} size={18} />)}</>;

/** Where the shorthand in the notes leads. */
const WORKS: [RegExp, string, string?][] = [
  [/Carocci/, 'Guido Carocci, Il centro di Firenze nel 1427 (1889)', 'https://it.wikisource.org/wiki/Studi_storici_sul_centro_di_Firenze/Il_centro_di_Firenze_nel_1427'],
  [/Faini/, 'Enrico Faini, Uomini e famiglie nella Firenze consolare (2009)', 'https://www.storiadifirenze.org/pdf_ex_eprints/11-Faini.pdf'],
  [/Repertorio/, 'Claudio Paolini, Repertorio delle architetture civili di Firenze', 'http://www.palazzospinelli.org/architetture/'],
  [/Compagni/, 'Dino Compagni, Cronica'], [/Villani/, 'Giovanni Villani, Nuova Cronica, ed. Giuseppe Porta'],
  [/Montaperti/, 'Il Libro di Montaperti, ed. Cesare Paoli (1889)'],
  [/Raveggi|[Pp]rior/, 'The lists of priors, 1282–1343, ed. Sergio Raveggi'], [/magnate list/i, 'Magnate lists of 1293 and 1295, in Gaetano Salvemini, Magnati e popolani (1899)'],
  [/Davidsohn/, 'Robert Davidsohn, Storia di Firenze'], [/Lansing/, 'Carol Lansing, The Florentine Magnates (1991)'], [/Diacciati/, 'Silvia Diacciati, Consiglieri e consigli (2008)'], [/Velluti/, 'Donato Velluti, Memoirs'], [/Consulte/, 'Le Consulte della Repubblica fiorentina, 1280–1298'],
];
const Mark: React.FC<{ n: number }> = ({ n }) => <sup><a href={`#fn${n}`} aria-label={`Footnote ${n}`} onClick={e => { e.preventDefault(); document.getElementById(`fn${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }}>{n}</a></sup>;
const House: React.FC<{ f: CardFamily; onPick: (p: Pick) => void }> = ({ f, onPick }) => {
  const k = f.foot, named = `${k.place} ${k.district}`, works = WORKS.filter(([r]) => r.test(named)), located = isLocated(f);
  return (
    <>
      <h3>House</h3>
      <p>{f.address || 'No house found yet.'}{k.place && <Mark n={1} />}{f.sesto && <> <button className="lc-link" onClick={() => onPick({ kind: 'sesto', name: f.sesto })}>Sesto: {f.sesto}</button>{(k.district || !k.place) && <Mark n={2} />}</>}</p>
      <ol className="lc-foot">
        {k.place && <li id="fn1" value={1}>{k.place}.{k.evidence.length > 0 && <> Strength of the evidence: {k.evidence.join('; ')}.</>}{k.note && <> {k.note}</>}</li>}
        {(k.district || !k.place) && f.sesto && <li id="fn2" value={2}>For the sesto: {k.district || 'no source entered'}.</li>}
        {located && <li id="fn3" value={3}>The pin: {f.precision === 'exact' ? 'exact building' : 'approximate, not a known building'}. Coordinates from {k.coord || 'the project notes'}.</li>}
      </ol>
      {works.length > 0 && <details className="lc-works"><summary>Full titles</summary><ul>{works.map(([, t, u]) => <li key={t}>{u ? <a href={u} target="_blank" rel="noreferrer">{t}</a> : t}</li>)}</ul></details>}
    </>
  );
};

/** The family's whole life on one line, so it can be studied without pressing play. */
const LifeLine: React.FC<{ rows: { label: string; history: Segment[] }[]; year: number; onYear: (y: number) => void }> = ({ rows, year, onYear }) => {
  const W = 300, x = (y: number): number => (Math.min(LAST_YEAR, Math.max(FIRST_YEAR, y)) - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR) * W;
  return (
    <svg className="lc-life" viewBox={`0 0 ${W} ${rows.length * 22 + 20}`} role="img" aria-label="Party by year"
      onClick={e => { const r = e.currentTarget.getBoundingClientRect(); onYear(Math.round(FIRST_YEAR + (e.clientX - r.left) / r.width * (LAST_YEAR - FIRST_YEAR))); }}>
      {rows.map((row, i) => row.history.map((h, k) => {
        const next = row.history.filter(q => q.a > h.a).sort((a, b) => a.a - b.a)[0], end = next ? Math.min(h.b + 1, next.a) : h.b;
        const past = h.x && h.p === 'N' ? row.history.filter(q => q.a < h.a && q.p !== 'N').sort((a, b) => b.a - a.a)[0]?.p ?? 'N' : h.p;
        return <rect key={`${i}-${k}`} x={x(h.a)} y={i * 22 + 3} width={Math.max(1.5, x(end) - x(h.a) - 1)} height={14} className={`lc-seg p-${past}${h.i ? ' inferred' : ''}${h.x ? ' out' : ''}`}><title>{`${row.label ? row.label + ': ' : ''}${h.x ? 'outside the walls' : PARTY_NAME[h.p]}, ${years(h)}${h.i ? ' (inferred)' : ''}`}</title></rect>;
      }))}
      <line x1={x(year)} x2={x(year)} y1={0} y2={rows.length * 22} className="lc-now" />
      {[1215, 1260, 1300].map(y => <text key={y} x={x(y)} y={rows.length * 22 + 14} textAnchor={y === 1215 ? 'start' : 'middle'}>{y}</text>)}
    </svg>
  );
};

/** Every tie of the house, grouped by the other family, each with the words of its source and the printed page. */
const Ties: React.FC<{ f: CardFamily; ties: Tie[]; year: number; onPick: (p: Pick) => void }> = ({ f, ties, year, onPick }) => {
  const groups = new Map<string, Tie[]>(); ties.forEach(t => { const o = t.a === f.id ? t.b : t.a; groups.set(o, [...(groups.get(o) ?? []), t]); });
  if (!groups.size) return null;
  const when = (t: Tie): string => (!t.year || t.year <= FIRST_YEAR ? '' : `${t.circa ? 'about ' : ''}${t.year}${t.until && t.until !== t.year ? `–${t.until}` : ''}`);
  return <><h3>Ties</h3><ul className="lc-ties">{[...groups].map(([id, list]) => {
    const o = FAMILY.get(id), own = id === f.id;
    return <li key={id}>{o && !o.external && !own ? <button className="lc-link" onClick={() => onPick({ kind: 'family', id })}>{o.name}</button> : <b className="lc-off">{own ? 'Within the house' : o?.name ?? list[0].bn ?? id}</b>}
      <ul>{list.map((t, i) => <li key={i} className={tieActive(t, year) ? '' : 'later'}><details><summary>{TIE_NAME[t.type]}{t.what && t.what !== t.type && t.what !== 'kinship' ? `: ${t.what}` : ''}{when(t) && `, ${when(t)}`}{t.doubt ? ' (doubtful, not drawn)' : ''}</summary>
        {t.doubt && <p>{t.doubt}</p>}{t.quote && <p className="lc-quote">“{t.quote}”</p>}{!t.doubt && t.text && <p>{t.text}</p>}<p><em>{cite(t.cite)}</em></p></details></li>)}</ul></li>;
  })}</ul></>;
};

const FamilyPage: React.FC<{ f: CardFamily; year: number; arms?: string; onPick: (p: Pick) => void; onYear: (y: number) => void; onStep: (i: number) => void; show: Show; onShow: (s: Show) => void; onTree: (id: string) => void }> = ({ f, year, arms, onTree, onPick, onYear, onStep, show, onShow }) => {
  const nodes = NODES.filter(n => n.family === f), now = nodes.map(n => ({ n, s: stateAt(n, year) })).filter(q => q.s.present);
  const ties = DATA.relations.filter(t => t.a === f.id || t.b === f.id), people = DATA.people.filter(p => p.family === f.id);
  const scenes = STEPS.map((s, i) => ({ s, i })).filter(q => q.s.event?.families.includes(f.id));
  const rows = f.branches.length ? [{ label: '', history: f.history.filter(h => h.a < f.branches[0].year) }, ...f.branches.map(b => ({ label: b.full, history: b.history }))] : [{ label: '', history: f.history }];
  return (
    <>
      <div className="lc-head">{arms && <img src={arms} alt={`Coat of arms of the ${f.name}`} />}<div><h2>{f.name}</h2><p>{CLASS_NAME[f.cls]}{f.magnate ? ', magnate from 1293' : ''}</p></div></div>
      <button className="cf-check keep" aria-pressed={show.kept.includes(f.id)} onClick={() => onShow({ ...show, kept: show.kept.includes(f.id) ? show.kept.filter(i => i !== f.id) : [...show.kept, f.id] })}><Tick on={show.kept.includes(f.id)} />Keep this family’s ties on the page</button>
      <ul className="lc-state">{now.map(({ n, s }) => (
        <li key={n.key}><Sign p={s.party} exiled={s.exiled} inferred={s.inferred} magnate={s.magnate} size={24} />
          <span>{n.branch ? <b>{n.branch.full}: </b> : null}{PARTY_NAME[s.party]}{s.party === 'N' ? '.' : `${s.exiled ? ', outside the walls' : ''} in ${year}.`} <em>{s.party === 'N' ? 'It is still to be studied, so this does not mean neutral.' : year > PARTY_UNTIL ? `Last party known, carried on. The party records stop at ${PARTY_UNTIL}.` : s.inferred ? 'Inferred, not cited' : cite(s.seg?.s ?? '')}</em></span></li>))}</ul>
      <ArmsNote id={f.id} />
      <LifeLine rows={rows} year={year} onYear={onYear} />
      <House f={f} onPick={onPick} />
      <TreeNote id={f.id} onOpen={() => onTree(f.id)} />
      <Ties f={f} ties={ties} year={year} onPick={onPick} />
      {scenes.length > 0 && <><h3>In the chronicle</h3><ul className="lc-scenes">{scenes.map(({ s, i }) => <li key={i}><button className="lc-link" onClick={() => onStep(i)}><b>{s.year}</b> {s.event?.title}</button></li>)}</ul></>}
      {people.length > 0 && <><h3>People</h3><ul className="lc-people">{people.map((p, i) => <li key={i}>{p.text ? <details><summary>{p.name}</summary><p>{p.text} <em>{cite(p.cite)}</em></p></details> : p.name}</li>)}</ul></>}
    </>
  );
};

const SestoPage: React.FC<{ s: string; year: number; arms?: string; onPick: (p: Pick) => void }> = ({ s, year, arms, onPick }) => {
  const div = DISTRICTS.find(d => d.name === s)?.division ?? 'sesti', of = (f: CardFamily) => districtOf(f, div), fam = FLORENTINE.filter(f => of(f) === s), here = NODES.filter(n => of(n.family) === s).map(n => stateAt(n, year)).filter(q => q.present);
  const parties = PARTIES.map(p => ({ p, n: here.filter(q => q.party === p).length })).filter(q => q.n), out = here.filter(q => q.exiled).length;
  const drawn = tiesDrawn(year, TIE_TYPES), to = DISTRICTS.filter(d => d.division === div).map(({ name: o }) => ({ o, n: drawn.filter(t => { const a = FAMILY.get(t.a), b = FAMILY.get(t.b); if (!a || !b) return false; const x = of(a), y = of(b); return (x === s && y === o) || (y === s && x === o); }).length })).filter(q => q.n).sort((a, b) => b.n - a.n);
  const list = (rows: CardFamily[]) => <ul className="lc-list">{rows.map(f => { return <li key={f.id}><button className="lc-link" onClick={() => onPick({ kind: 'family', id: f.id })}><FamilySigns f={f} year={year} />{f.name}</button></li>; })}</ul>;
  return (
    <>
      <div className="lc-head">{arms && <img src={arms} alt="" />}<div><h2>{s}</h2><p>{div === 'quarters' ? `One of the four quarters that replaced the sesti in 1343. ${fam.length} families placed here by where their house stands.` : `${fam.length} families in the records`}</p></div></div>
      <div className="lc-bar">{parties.map(q => <i key={q.p} className={`p-${q.p}`} style={{ flex: q.n }} title={`${PARTY_NAME[q.p]}: ${q.n}`} />)}</div>
      <p className="lc-src">{parties.map(q => `${PARTY_NAME[q.p]} ${q.n}`).join(', ')} in {year}{out ? `; ${out} outside the walls` : ''}.</p>
      {to.length > 0 && <><h3>Ties by {year}</h3><ul className="lc-to">{to.map(q => <li key={q.o}><span style={{ width: `${q.n / to[0].n * 100}%` }} /><button className="lc-link" onClick={() => onPick({ kind: 'sesto', name: q.o })}>{q.o === s ? 'Within its own borders' : q.o}</button><b>{q.n}</b></li>)}</ul></>}
      <h3>On the map</h3>{list(fam.filter(isLocated))}
      {fam.some(f => !isLocated(f)) && <><h3>House not found yet</h3>{list(fam.filter(f => !isLocated(f)))}</>}
    </>
  );
};

const EventPage: React.FC<{ step: number; onPick: (p: Pick) => void }> = ({ step, onPick }) => {
  const { year, event } = STEPS[step]; if (!event) return null;
  const local = event.families.map(i => FAMILY.get(i)).filter((f): f is CardFamily => !!f);
  return (
    <>
      <div className="lc-head"><div><h2>{event.title}</h2><p>{year}. {cite(event.cite)}</p></div></div>
      <p className="lc-body">{event.text}</p>
      {event.quote && <blockquote lang="it">{event.quote}</blockquote>}
      {local.length > 0 && <><h3>Families in this scene</h3><ul className="lc-list">{local.map(f => { return <li key={f.id}>{f.external ? <span>{f.name}</span> : <button className="lc-link" onClick={() => onPick({ kind: 'family', id: f.id })}><FamilySigns f={f} year={year} />{f.name}</button>}</li>; })}</ul></>}
    </>
  );
};

export const Panel: React.FC<{ upright: boolean; pick: Pick; year: number; arms: Record<string, string>; onPick: (p: Pick) => void; onYear: (y: number) => void; onStep: (i: number) => void; show: Show; onShow: (s: Show) => void; onTree: (id: string) => void }> = ({ upright, pick, year, arms, onTree, onPick, onYear, onStep, show, onShow }) => {
  const sheet = useSheet(upright, !!pick, () => onPick(null), JSON.stringify(pick)), f = useMemo(() => (pick?.kind === 'family' ? FAMILY.get(pick.id) : undefined), [pick]);
  return (
    <aside ref={sheet.ref} className={`lc-panel${pick ? ' open' : ''}`} aria-hidden={!pick} inert={!pick}>
      <Parchment seed={21} sides />{sheet.grab}
      <button className="lc-close" onClick={() => onPick(null)} aria-label="Close"><svg viewBox="0 0 24 24"><path d="M5 5.500c4 4 9 9.500 14 13.500M18.500 5c-4 4.500-9 9-13.500 14" /></svg></button>
      <div className="lc-page" key={!pick ? 'none' : pick.kind === 'family' ? pick.id : pick.kind === 'sesto' ? pick.name : pick.step}>
        {f && <FamilyPage f={f} year={year} arms={armsFile(f.id)} onTree={onTree} onPick={onPick} onYear={onYear} onStep={onStep} show={show} onShow={onShow} />}
        {pick?.kind === 'event' && <EventPage step={pick.step} onPick={onPick} />}
        {pick?.kind === 'sesto' && <SestoPage s={pick.name} year={year} arms={arms[pick.name]} onPick={onPick} />}
      </div>
    </aside>
  );
};
