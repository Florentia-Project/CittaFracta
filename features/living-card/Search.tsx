import React, { useRef, useState } from 'react';
import { CardFamily, FLORENTINE } from './model';

const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f']/g, '').toLowerCase().trim();
/** Find a family by typing a few letters. On a phone it waits behind a lens and then takes the whole heading. */
export const Search: React.FC<{ open: boolean; onOpen: (v: boolean) => void; onFind: (f: CardFamily) => void }> = ({ open, onOpen, onFind }) => {
  const [q, setQ] = useState(''), [live, setLive] = useState(false), [at, setAt] = useState(0), box = useRef<HTMLInputElement>(null), k = plain(q);
  const hits = k ? [...FLORENTINE.filter(f => plain(f.name).startsWith(k)), ...FLORENTINE.filter(f => !plain(f.name).startsWith(k) && plain(f.name).includes(k))].slice(0, 7) : [], shown = live && !!k;
  const end = (): void => { setQ(''); setLive(false); onOpen(false); box.current?.blur(); }, take = (f: CardFamily): void => { end(); onFind(f); };
  return (
    <div className={`cf-search${open ? ' open' : ''}`} role="search">
      <button className="cf-lens" aria-label="Find a family" onClick={() => { onOpen(true); box.current?.focus(); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.200 3.400c4-.1 6.900 2.900 6.800 6.800-.1 3.900-3 6.700-6.900 6.700S3.300 13.900 3.400 10s2.900-6.500 6.800-6.600M15.300 15.200c1.900 1.700 3.700 3.600 5.500 5.600" /></svg></button>
      <input ref={box} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="Find a family" aria-label="Find a family" role="combobox" aria-expanded={shown} aria-controls="cf-hits" value={q}
        onFocus={() => setLive(true)} onBlur={() => setLive(false)} onChange={e => { setQ(e.target.value); setAt(0); setLive(true); }}
        onKeyDown={e => { if (e.key === 'Enter' && hits[at]) take(hits[at]); else if (e.key === 'Escape') { e.stopPropagation(); end(); } else if (e.key === 'ArrowDown') { e.preventDefault(); setAt(i => Math.min(hits.length - 1, i + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(0, i - 1)); } }} />
      <button className="cf-stop" onPointerDown={e => e.preventDefault()} onClick={end}>Cancel</button>
      {shown && <ul id="cf-hits" role="listbox">{hits.map((f, i) => <li key={f.id} role="option" aria-selected={i === at} onPointerDown={e => e.preventDefault()} onClick={() => take(f)}>{f.name}</li>)}{!hits.length && <li className="none">No family with this name</li>}</ul>}
    </div>
  );
};
