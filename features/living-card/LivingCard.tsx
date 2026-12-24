import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import '@fontsource/fondamento/400.css';
import '@fontsource/fondamento/400-italic.css';
import '@fontsource/im-fell-great-primer/400.css';
import '@fontsource/im-fell-great-primer/400-italic.css';
import './living-card.css';
import { Base, LivingCardEngine, Pick, View } from './engine';
import { DISTRICTS, FAMILY, FLORENTINE, Show, SHOW_DEFAULT, STEPS } from './model';
import { Sign, Words } from './Bits';
import { changes, Filters } from './Filters';
import { Panel } from './Panel';
import { Parchment, Roll } from './Scroll';
import { Strip, Tape, useUpright } from './Phone';
import { Search } from './Search';
import type { ColumnKey } from './layout';
import dragon from './art/dragon.webp'; import lion from './art/lion.webp';
import borgo from './arms/sesti/borgo.svg'; import duomo from './arms/sesti/duomo.svg'; import oltrarno from './arms/sesti/oltrarno.svg'; import piero from './arms/sesti/porta_piero.svg'; import pancrazio from './arms/sesti/san_pancrazio.svg'; import scheraggio from './arms/sesti/san_piero.svg';
import { TREES, TreePage } from './Tree';
import { Cite, OpenSources, SourcesPage } from './Sources';

const SESTO_ARMS = { Borgo: borgo, 'Porta del Duomo': duomo, Oltrarno: oltrarno, 'Porta San Piero': piero, 'Porta San Pancrazio': pancrazio, 'San Piero Scheraggio': scheraggio };
const ARMS: Record<string, string> = SESTO_ARMS;
const NOBODY: string[] = [];
const START = STEPS.findIndex(s => s.year === 1216);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Whose maps these are. On a phone the names wait behind one word. */
const Credit: React.FC<{ upright: boolean; children: React.ReactNode }> = ({ upright, children }) => (upright ? <details className="cf-credit"><summary>Map sources</summary>{children}</details> : <p className="cf-credit">{children}</p>);

export const LivingCard: React.FC = () => {
  const host = useRef<HTMLDivElement>(null), light = useRef<HTMLDivElement>(null), engine = useRef<LivingCardEngine | null>(null);
  const [step, setStep] = useState(START), [view, setView] = useState<View>('parties'), [pick, setPick] = useState<Pick>(null), [playing, setPlaying] = useState(false);
  const [base, setBase] = useState<Base>('old'), [curtain, setCurtain] = useState(.5), [open, setOpen] = useState(calm), [touched, setTouched] = useState(false);
  const [show, setShow] = useState<Show>(SHOW_DEFAULT), [filters, setFilters] = useState(false), [seek, setSeek] = useState(false), [back, setBack] = useState(false), [walking, setWalking] = useState(false);
  const cur = STEPS[step], prev = useRef(step), upright = useUpright(), [part, setPart] = useState<ColumnKey | null>(null), [tree, setTree] = useState<{ id: string; at?: number; from?: string } | null>(null), shut = useCallback(() => setTree(null), []), [source, setSource] = useState<string | null>(null), closeBook = useCallback(() => setSource(null), []);

  useEffect(() => {
    if (!host.current) return; let gone = false; const el = host.current;
    const start = (): void => { if (gone || engine.current) return; const e = new LivingCardEngine(el, p => { setTouched(true); setFilters(false); setSeek(false); setPick(p); }, SESTO_ARMS); engine.current = e; e.onSection = setPart; e.setStep(START, true); setTimeout(() => { if (!gone) { setOpen(true); if (!calm) e.rewrite(); } }, 650); };
    Promise.race([Promise.all(['16px Fondamento', 'italic 16px Fondamento', '16px "IM Fell Great Primer"', 'italic 16px "IM Fell Great Primer"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).then(start, start);
    return () => { gone = true; engine.current?.destroy(); engine.current = null; };
  }, []);
  useEffect(() => {
    engine.current?.setStep(step); setPick(p => (p?.kind === 'event' ? (STEPS[step].event ? { kind: 'event', step } : null) : p));
    if (prev.current !== step) { setBack(step < prev.current); setWalking(true); prev.current = step; } const t = setTimeout(() => setWalking(false), 900); return () => clearTimeout(t);
  }, [step]);
  useEffect(() => { engine.current?.setView(view); }, [view]);
  useEffect(() => {                                                                          // on a phone the open note covers the lower half
    const e = engine.current, top = host.current?.getBoundingClientRect().top ?? 0; e?.setSeen(upright && pick ? Math.max(90, innerHeight * .45 - top) : 0); e?.setPick(pick); if (upright && pick) setFilters(false);
  }, [pick, upright]);
  useEffect(() => { engine.current?.setShow(show); setPick(p => (p?.kind === 'sesto' && DISTRICTS.find(d => d.name === p.name)?.division !== show.division ? null : p)); }, [show]);
  useEffect(() => { engine.current?.setBase(base); }, [base]);
  useEffect(() => { engine.current?.setCurtain(curtain); }, [curtain]);
  useEffect(() => {                                                                          // candlelight follows the hand
    const m = (e: PointerEvent): void => { if (e.pointerType !== 'touch') light.current?.style.setProperty('transform', `translate(${e.clientX}px,${e.clientY}px)`); }; addEventListener('pointermove', m, { passive: true }); return () => removeEventListener('pointermove', m);
  }, []);
  useEffect(() => {
    if (!playing) return; if (step >= STEPS.length - 1) { setPlaying(false); return; }
    const t = setTimeout(() => setStep(s => Math.min(s + 1, STEPS.length - 1)), cur.event ? 5000 : STEPS[step + 1].event ? 420 : 170); return () => clearTimeout(t);
  }, [playing, step, cur]);
  const go = useCallback((d: number) => { setPlaying(false); setTouched(true); setStep(s => Math.max(0, Math.min(STEPS.length - 1, s + d))); }, []);
  const scene = useCallback((d: 1 | -1) => { setPlaying(false); setTouched(true); setStep(s => { for (let i = s + d; i >= 0 && i < STEPS.length; i += d) if (STEPS[i].event) return i; return s; }); }, []);
  const play = useCallback(() => { setTouched(true); if (step >= STEPS.length - 1) setStep(0); setPlaying(p => !p); }, [step]);
  useEffect(() => {
    const k = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement; if (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); if (e.shiftKey) scene(1); else go(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); if (e.shiftKey) scene(-1); else go(-1); }
      else if (e.key === ' ' && t.tagName !== 'BUTTON') { e.preventDefault(); play(); } else if (e.key === 'Escape') { setPick(null); setFilters(false); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [go, scene, play]);
  const openBook = useCallback((id: string) => { setPlaying(false); setSource(id); }, []);
  const toYear = useCallback((y: number) => { setPlaying(false); setStep(Math.max(0, STEPS.findIndex(s => s.year === y))); }, []);
  const reroll = (): void => { setPick(null); setPlaying(false); if (calm) return; setOpen(false); setTimeout(() => { setOpen(true); engine.current?.rewrite(); }, 2100); };
  const ticks = useMemo(() => STEPS.map((s, i) => ({ i, y: s.year, ev: !!s.event, first: i === 0 || STEPS[i - 1].year !== s.year })), []), pct = (i: number): number => i / (STEPS.length - 1) * 100;

  return (
    <OpenSources.Provider value={openBook}><div className={`cf${open ? ' open' : ''}${upright ? ' upright' : ''}${seek ? ' seeking' : ''}${pick ? ' noted' : ''}${filters ? ' drawn' : ''}`}>
      <div className="cf-sheet"><Parchment seed={11} />
        <header className="cf-top">
          <h1><button onClick={reroll} title="Roll up the scroll and open it again">Città Fracta</button></h1>
          <Words<View> big label="View" value={view} options={[['parties', 'The families'], ['city', 'The city']]} onChange={v => { setTouched(true); setView(v); }} />
          <div className="cf-right">{!upright && <button className="cf-filterbtn cf-bookbtn" onClick={() => openBook('')}>Sources</button>}<button className="cf-filterbtn" aria-expanded={filters} onClick={() => { setTouched(true); if (upright) setPick(null); setFilters(f => !f); }}>Filters{changes(show) > 0 && <small> {changes(show)}</small>}</button><Search open={seek} onOpen={setSeek} onFind={f => { setTouched(true); setPick({ kind: 'family', id: f.id }); }} /></div>
        </header>

        {upright && view === 'parties' && <Strip year={cur.year} named={cur.event?.families ?? NOBODY} at={part} onGo={k => { setPick(null); engine.current?.goTo(k); }} />}
        <main className="cf-main">
          <div className="cf-host" ref={host} role="img" aria-label={view === 'parties' ? `Families by party and class in ${cur.year}` : `Family houses in Florence in ${cur.year}`} />
          {view === 'city' && <div className="cf-tools">
            <div className="cf-scrap"><Parchment seed={3} sides /><Words<Base> label="Map" value={base} options={[['old', '1584'], ['satellite', 'Today'], ['compare', 'Both']]} onChange={setBase} /></div>
          </div>}
          {view === 'city' && <div className="cf-scrap cf-zoom"><Parchment seed={7} sides /><button aria-label="Zoom in" onClick={() => engine.current?.zoom(.75)}>+</button><button aria-label="Zoom out" onClick={() => engine.current?.zoom(-.75)}>−</button><button onClick={() => engine.current?.home()}>Whole city</button></div>}
          {view === 'city' && base === 'compare' && <input className="cf-curtain" type="range" min={0} max={1} step={.002} value={curtain} aria-label="Slide between 1584 and today" onChange={e => setCurtain(Number(e.target.value))} />}
          {view === 'city' && <Credit upright={upright}>{base !== 'satellite' && 'Stefano Buonsignori, 1584. Georeferenced by Colin Rose; image: Harvard Map Library. '}{base !== 'old' && 'Satellite: Esri World Imagery.'}</Credit>}
        </main>

        <footer className="cf-foot">
          <div className="cf-year" aria-live="polite">{cur.year}</div>
          <div className="cf-play">
            <button onClick={() => scene(-1)} aria-label="Previous event"><svg viewBox="0 0 24 24"><path d="M15.5 4.5c-3 2.300-6 5-8 7.500 2 2.600 5 5.300 8 7.500" /></svg></button>
            <button className="p" onClick={play} aria-label={playing ? 'Pause' : 'Play'}><svg viewBox="0 0 48 48"><path className="ring" d="M24 3.500c12 0 20.500 8.800 20.500 20.300S36 44.600 24.300 44.600 3.400 36 3.500 24.200 12 3.700 25.500 3.800" />{playing ? <path className="f" d="M16.500 14l5 .3-.2 19.600-5-.2zM27 14.200l5-.3.2 19.900-5 .1z" /> : <path className="f" d="M18.300 13.400c5.500 3 11 6.600 16 10.500-5 4-10.500 7.500-16.200 10.700.5-7 .6-14 .2-21.200z" />}</svg></button>
            <button onClick={() => scene(1)} aria-label="Next event"><svg viewBox="0 0 24 24"><path d="M8.500 4.500c3 2.300 6 5 8 7.500-2 2.600-5 5.300-8 7.500" /></svg></button>
          </div>
          <div className="cf-scene" key={cur.event ? step : 'quiet'}>{cur.event ? <><h2><button onClick={() => { setTouched(true); setPick({ kind: 'event', step }); }}>{cur.event.title}</button> <em><Cite s={cur.event.cite} /></em></h2><p>{cur.event.text}</p></> : <p className="quiet">The sources record nothing for this year.</p>}
            {!touched && <p className="cf-hint">Press play, or walk the dragon along the years. Touch any name to read about it.</p>}</div>
          <ul className="cf-key">{view === 'parties'
            ? <><li><Sign p="H" />Cited</li><li><Sign p="H" inferred />Inferred</li><li><Sign p="H" exiled />Driven out</li><li><Sign p="H" magnate />Magnate</li><li><Sign p="N" />No party on record</li><li><i className="cf-under">Abc</i>Named in this event</li></>
            : <><li><Sign p="H" />Ghibelline</li><li><Sign p="G" />Guelph</li><li><Sign p="W" />White</li><li><Sign p="B" />Black</li><li><Sign p="N" />No party on record</li><li><i className="cf-under">Abc</i>Named in this event</li></>}</ul>
          <img className="cf-lion" src={lion} alt="" />
          {upright ? <Tape step={step} back={back} walking={walking || playing} dragon={dragon} onStep={i => { setPlaying(false); setTouched(true); setStep(i); }} onKey={e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); go(d); } }} /> : <div className="cf-rule">
            <svg preserveAspectRatio="none" viewBox="0 0 1000 14" aria-hidden="true"><path d="M0 3.500C120 2.600 260 4.300 420 3.300S760 4.100 1000 3.200" className="b" />{ticks.map(t => <path key={t.i} d={`M${pct(t.i) * 10} 3V${t.ev ? 12 : t.y % 10 === 0 ? 8 : 5.5}`} className={t.ev ? 'e' : 't'} />)}</svg>
            {ticks.filter(t => t.first && [1220, 1230, 1240, 1250, 1260, 1270, 1280, 1290, 1300, 1301, 1302, 1304, 1306, 1308, 1310, 1312, 1320, 1330, 1340].includes(t.y)).map(t => <span key={t.y} className={[1301, 1302, 1306, 1310].includes(t.y) ? 'opt' : ''} style={{ left: `${pct(t.i)}%` }}>{t.y}</span>)}
            <b className={`${back ? 'back' : ''}${walking || playing ? ' walk' : ''}`} style={{ left: `${pct(step)}%` }}><img src={dragon} alt="" /></b>
            <input type="range" min={0} max={STEPS.length - 1} value={step} aria-label="Year" aria-valuetext={`${cur.year}${cur.event ? ': ' + cur.event.title : ''}`} onChange={e => { setPlaying(false); setTouched(true); setStep(Number(e.target.value)); }} />
          </div>}
        </footer>
        <Filters upright={upright} open={filters} view={view} show={show} onShow={setShow} onClose={() => setFilters(false)} onSources={() => { setFilters(false); openBook(''); }} />
        <Panel upright={upright} show={show} onShow={setShow} pick={pick} year={cur.year} arms={ARMS} onTree={id => { setPlaying(false); setTree({ id }); }} onPick={setPick} onYear={toYear} onStep={i => { setPlaying(false); setStep(i); }} />
        {tree && TREES[tree.id] && <TreePage key={`${tree.id} ${tree.at}`} {...tree} onTree={(id, at, from) => setTree({ id, at, from })} year={cur.year} upright={upright} onClose={shut} onPick={setPick} />}
        {source !== null && <SourcesPage at={source} onClose={closeBook} />}
      </div>
      <Roll side="l" turn={step} /><Roll side="r" turn={step} />
      <div className="cf-ribbon" aria-hidden="true" />
      <div className="cf-candle" ref={light} aria-hidden="true" />
      
      <span className="sr" aria-live="polite">{pick?.kind === 'family' ? FAMILY.get(pick.id)?.name : pick?.kind === 'sesto' ? pick.name : ''}</span>
    </div></OpenSources.Provider>
  );
};
