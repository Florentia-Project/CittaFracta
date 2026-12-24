import React from 'react';
import { FAMILY, NODES, PARTIES, Party, Show, SHOW_CLEAR, SHOW_DEFAULT, TIE_NAME, TIE_TYPES } from './model';
import type { View } from './engine';
import { Sign, Tick, TieSample, Words } from './Bits';
import { Parchment } from './Scroll';
import { useSheet } from './Phone';

const NAME: Record<Party, string> = { H: 'Ghibellines', G: 'Guelphs', W: 'Whites', B: 'Blacks', T: 'Neutral', N: 'No party on record' };
const HAS_NEUTRAL = NODES.some(n => [...n.family.history, ...(n.branch?.history ?? [])].some(h => h.p === 'T'));
/** How many things the reader has changed, so the word "Filters" can say so. */
export const changes = (s: Show): number => (Object.keys(SHOW_DEFAULT) as (keyof Show)[]).filter(k => JSON.stringify([s[k]].flat().sort()) !== JSON.stringify([SHOW_DEFAULT[k]].flat().sort())).length;

export const Filters: React.FC<{ upright: boolean; open: boolean; view: View; show: Show; onShow: (s: Show) => void; onClose: () => void; onSources: () => void }> = ({ upright, open, view, show, onShow, onClose, onSources }) => {
  const set = (p: Partial<Show>): void => onShow({ ...show, ...p }), flip = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter(q => q !== v) : [...list, v]), city = view === 'city', sheet = useSheet(upright, open, onClose, view);
  const Check: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => <button className="cf-check" aria-pressed={on} onClick={onClick}><Tick on={on} />{children}</button>;
  return (
    <aside ref={sheet.ref} className={`cf-filters${open ? ' open' : ''}`} aria-label="Filters" aria-hidden={!open} inert={!open}><Parchment seed={33} sides />{sheet.grab}
      <button className="lc-close" onClick={onClose} aria-label="Close filters"><svg viewBox="0 0 24 24"><path d="M5 5.500c4 4 9 9.500 14 13.500M18.500 5c-4 4.500-9 9-13.500 14" /></svg></button>
      <div className="cf-list">
        <div className="cf-quick"><button className="lc-link" onClick={() => onShow({ ...SHOW_CLEAR, kept: show.kept, ties: show.ties, tieTypes: show.tieTypes })}>Clear the page</button><button className="lc-link" onClick={() => onShow(SHOW_DEFAULT)}>Start again</button>{upright && <button className="lc-link" onClick={onSources}>Sources</button>}</div>
        {city && <section><h3>The city</h3>
          <Words label="Divisions" value={show.division} options={[['sesti', 'Sesti'], ['quarters', 'Quarters'], ['none', 'None']]} onChange={division => set({ division, districtNames: division === 'none' ? show.districtNames : true })} />
          {show.division === 'quarters' && <p className="note">The quarters replaced the sesti in 1343.</p>}
          {show.division !== 'none' && <Check on={show.districtNames} onClick={() => set({ districtNames: !show.districtNames })}>Their names</Check>}
          <h4>Names of the families</h4><Words label="Names of the families" value={show.familyNames} options={[['near', 'As I zoom in'], ['all', 'All'], ['none', 'None']]} onChange={familyNames => set({ familyNames })} /></section>}
        <section><h3>Ties between families</h3>
          <Words label="Ties" value={show.ties} options={[['touched', 'One I touch'], ['all', 'All'], ...(city ? [['districts', show.division === 'quarters' ? 'Quarters' : 'Sesti'] as [Show['ties'], string]] : []), ['none', 'None']]} onChange={ties => set({ ties, division: ties === 'districts' && show.division === 'none' ? 'sesti' : show.division })} />
          {show.ties !== 'none' && <div className="two">{TIE_TYPES.map(t => <Check key={t} on={show.tieTypes.includes(t)} onClick={() => set({ tieTypes: flip(show.tieTypes, t) })}><TieSample t={t} />{TIE_NAME[t]}</Check>)}</div>}
          {show.ties !== 'none' && show.tieTypes.includes('vendetta') && <p className="note">A feud drawn as a plain line with a ring has been closed by a peace.</p>}
          {show.kept.length > 0 ? <div className="kept"><p className="note">Kept on the page:</p>{show.kept.map(i => <button key={i} onClick={() => set({ kept: show.kept.filter(q => q !== i) })} aria-label={`Stop keeping ${FAMILY.get(i)?.name}`}>{FAMILY.get(i)?.name} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.500c4 4 9 9.500 14 13.500M18.500 5c-4 4.500-9 9-13.500 14" /></svg></button>)}
            {show.kept.length > 1 && <Check on={show.between} onClick={() => set({ between: !show.between })}>Only the ties between these</Check>}</div>
            : show.ties !== 'none' && <p className="note">To follow several families at once, open each one and tick “Keep this family’s ties”.</p>}</section>
        <section><h3>Families</h3>
          <div className="two">{PARTIES.filter(p => p !== 'T' || HAS_NEUTRAL).map(p => <Check key={p} on={show.parties.includes(p)} onClick={() => set({ parties: flip(show.parties, p) })}><Sign p={p} />{NAME[p]}</Check>)}</div>
          <Check on={show.exiled} onClick={() => set({ exiled: !show.exiled })}><Sign p="H" exiled />Families driven out</Check>
          <Check on={show.magnatesOnly} onClick={() => set({ magnatesOnly: !show.magnatesOnly })}><Sign p="H" magnate />Magnates only</Check>
          <Check on={show.sceneOnly} onClick={() => set({ sceneOnly: !show.sceneOnly })}><i className="cf-under">Abc</i>Only families named in this event</Check></section>
      </div>
    </aside>
  );
};
