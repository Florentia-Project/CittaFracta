import raw from '../../data/research.json';
import { QUARTIERI_DATA, SESTI_DATA } from '../../data/districts';

/** N: no source entered for the family's party yet. T: a source says it stood neutral. They are not the same thing. */
export type Party = 'G' | 'H' | 'W' | 'B' | 'T' | 'N';
export type TieType = 'alliance' | 'vendetta' | 'consorteria' | 'marriage' | 'economic';

/** One line of FACTION_HISTORY: party, from year, to year, citation, inferred?, exile?, note. */
export interface Segment { p: Party; a: number; b: number; s: string; i: boolean; x: boolean; n: string }
export interface Branch { id: string; name: string; full: string; year: number; history: Segment[] }
export interface CardFamily {
  id: string; name: string; cls: 0 | 1 | 2; magnate: boolean; external: boolean;
  sesto: string; popolo: string; address: string; lat: number | null; lng: number | null;
  precision: string; tier: string; foot: { place: string; district: string; coord: string; evidence: string[]; note: string };
  history: Segment[]; branches: Branch[];
}
export interface CardEvent { year: number; title: string; text: string; families: string[]; quote: string; cite: string }
/** what: what happened (killing, peace, partnership). bn: name of a house that has no entry of its own. doubt: why the source does not prove the tie. */
export interface Tie { a: string; b: string; type: TieType; year: number | null; text: string; quote: string; cite: string; what?: string; bn?: string; until?: number; circa?: boolean; doubt?: string }
export interface Person { name: string; family: string; text: string; cite: string }
interface Research { families: CardFamily[]; events: CardEvent[]; relations: Tie[]; people: Person[] }

export const DATA = raw as unknown as Research;
export const FAMILY = new Map(DATA.families.map(f => [f.id, f]));
export const FLORENTINE = DATA.families.filter(f => !f.external).sort((a, b) => a.name.localeCompare(b.name));
export const isLocated = (f: CardFamily): boolean => f.lat !== null && f.lng !== null;
export const FIRST_YEAR = 1215;
export const LAST_YEAR = 1343;
/** The party histories were researched up to here. Later years carry the last known party on, and say so. */
export const PARTY_UNTIL = 1312;

export const PARTY_NAME: Record<Party, string> = {
  G: 'Guelph', H: 'Ghibelline', W: 'White Guelph', B: 'Black Guelph', T: 'Neutral', N: 'Party not researched yet',
};
export const CLASS_NAME = ['Grandi', 'Popolo grasso', 'Popolo'] as const;
export const TIE_NAME: Record<TieType, string> = {
  alliance: 'Alliance', vendetta: 'Vendetta', consorteria: 'Consorteria', marriage: 'Marriage', economic: 'Business',
};
export const TIE_TYPES = Object.keys(TIE_NAME) as TieType[];

/** What the reader wants to see. */
export interface Show {
  division: Division; districtNames: boolean; familyNames: 'near' | 'all' | 'none'; parties: Party[]; exiled: boolean; magnatesOnly: boolean; sceneOnly: boolean;
  ties: 'touched' | 'all' | 'districts' | 'none'; tieTypes: TieType[]; kept: string[]; between: boolean;
}
export const PARTIES: Party[] = ['H', 'G', 'W', 'B', 'T', 'N'];
export const SHOW_DEFAULT: Show = { division: 'sesti', districtNames: true, familyNames: 'near', parties: PARTIES, exiled: true, magnatesOnly: false, sceneOnly: false, ties: 'touched', tieTypes: ['alliance', 'vendetta', 'consorteria', 'marriage', 'economic'], kept: [], between: false };
export const SHOW_CLEAR: Show = { ...SHOW_DEFAULT, division: 'none', districtNames: false, familyNames: 'none' };

/** One family, or one branch of a family once the sources say it split. */
export interface CardNode { key: string; family: CardFamily; branch: Branch | null; label: string; sub: string; from: number; until: number }
export interface NodeState { present: boolean; party: Party; exiled: boolean; inferred: boolean; magnate: boolean; seg: Segment | null }

const branchStart = (b: Branch): number => Math.max(b.year, Math.min(...b.history.map(h => h.a)));

export const NODES: CardNode[] = FLORENTINE.flatMap(f => {
  const split = f.branches.length ? Math.min(...f.branches.map(branchStart)) : 9999;
  const base: CardNode = { key: f.id, family: f, branch: null, label: f.name, sub: '', from: 0, until: split };
  return [base, ...f.branches.map((b): CardNode => ({
    key: b.id, family: f, branch: b, label: f.name,
    sub: b.name.replace(/^(\w+) (?:Bianchi|Neri) branch$/, '$1').replace(/^(Bianchi|Neri) branch$/, '$1'),
    from: branchStart(b), until: 9999,
  }))];
});

export const segmentAt = (history: Segment[], year: number): Segment | null => {
  const now = history.filter(h => h.a <= year && year <= h.b);
  const pool = now.length ? now : history.filter(h => h.a <= year);
  return pool.reduce<Segment | null>((best, h) =>
    !best || h.a > best.a || (h.a === best.a && best.i && !h.i) ? h : best, null);
};

export const stateAt = (n: CardNode, year: number): NodeState => {
  const history = n.branch ? n.branch.history : n.family.history;
  const seg = segmentAt(history, year);
  let party: Party = seg ? seg.p : 'N';
  let exiled = !!seg?.x;
  if (seg && exiled && party === 'N') {
    // the data say "None" for a family once it is driven out: keep the party it was driven out for
    const before = history.filter(h => h.a < seg.a && h.p !== 'N').sort((a, b) => b.a - a.a)[0];
    if (before) party = before.p;
  }
  // After Montaperti the Guelphs leave the city; they return after Benevento
  if (party === 'G' && year >= 1260 && year < 1266) exiled = true;
  return { present: year >= n.from && year < n.until, party, exiled, inferred: !seg || seg.i || year > PARTY_UNTIL, magnate: n.family.magnate && year >= 1293, seg };
};

/** The chronicle rule: every year once, and every dated event in its year, in order. */
export interface Step { year: number; event: CardEvent | null }
export const STEPS: Step[] = [];
for (let y = FIRST_YEAR; y <= LAST_YEAR; y++) {
  const evs = DATA.events.filter(e => e.year === y);
  if (evs.length) evs.forEach(event => STEPS.push({ year: y, event }));
  else STEPS.push({ year: y, event: null });
}


/* ---- the city's divisions: six sesti until 1343, four quarters after ---- */
export type Division = 'sesti' | 'quarters' | 'none';
export interface District { name: string; division: Division; pts: [number, number][]; at: [number, number]; color: string }
const shape = (list: typeof SESTI_DATA, id: string): [number, number][] => (list.find(d => d.id === id)?.points ?? []) as [number, number][];
export const DISTRICTS: District[] = [
  { name: 'Oltrarno', division: 'sesti', pts: shape(SESTI_DATA, 'sesto_oltrarno'), at: [43.7664, 11.2458], color: '#2b7657' },
  { name: 'Borgo', division: 'sesti', pts: shape(SESTI_DATA, 'sesto_borgo'), at: [43.7729, 11.2447], color: '#8b6c14' },
  { name: 'San Piero Scheraggio', division: 'sesti', pts: shape(SESTI_DATA, 'sesto_san_piero'), at: [43.7672, 11.2648], color: '#23489a' },
  { name: 'Porta del Duomo', division: 'sesti', pts: shape(SESTI_DATA, 'sesto_duomo'), at: [43.7757, 11.2566], color: '#66752a' },
  { name: 'Porta San Piero', division: 'sesti', pts: shape(SESTI_DATA, 'sesto_porta_piero'), at: [43.7741, 11.2651], color: '#6a3479' },
  { name: 'Porta San Pancrazio', division: 'sesti', pts: shape(SESTI_DATA, 'sesto_san_pancrazio'), at: [43.7758, 11.2484], color: '#3b7686' },
  { name: 'Santo Spirito', division: 'quarters', pts: shape(QUARTIERI_DATA, 'q_spirito'), at: [43.7664, 11.2458], color: '#2b7657' },
  { name: 'Santa Maria Novella', division: 'quarters', pts: shape(QUARTIERI_DATA, 'q_smn'), at: [43.7735, 11.2466], color: '#8b6c14' },
  { name: 'San Giovanni', division: 'quarters', pts: shape(QUARTIERI_DATA, 'q_giovanni'), at: [43.7757, 11.2590], color: '#6a3479' },
  { name: 'Santa Croce', division: 'quarters', pts: shape(QUARTIERI_DATA, 'q_croce'), at: [43.7680, 11.2648], color: '#23489a' },
];
const within = (lat: number, lng: number, poly: [number, number][]): boolean => {
  let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if (b > lng !== d > lng && lat < (c - a) * (lng - b) / (d - b) + a) hit = !hit; } return hit;
};
const QUARTER = new Map<string, string | null>(DATA.families.map(f => [f.id, f.external ? null : isLocated(f) ? DISTRICTS.find(d => d.division === 'quarters' && within(f.lat as number, f.lng as number, d.pts))?.name ?? null : f.sesto === 'Oltrarno' ? 'Santo Spirito' : null]));
/** Sesto from the documents; quarter from where the house stands, because the sources here predate the quarters. */
export const districtOf = (f: CardFamily, division: Division): string | null => (f.external || division === 'none' ? null : division === 'quarters' ? QUARTER.get(f.id) ?? null : DISTRICTS.find(d => d.division === 'sesti' && d.name === f.sesto)?.name ?? null);
export const tieActive = (t: Tie, year: number): boolean => (t.year ?? FIRST_YEAR) <= year && (!t.until || year <= t.until);
/** A tie is drawn only when its source holds, and a feud only in its latest state: once peace is made, the old blood is not drawn under it. */
export const tiesDrawn = (year: number, types: TieType[]): Tie[] => {
  const now = DATA.relations.filter(t => !t.doubt && !t.bn && types.includes(t.type) && tieActive(t, year)), last = new Map<string, Tie>();
  now.forEach(t => { const k = `${[t.a, t.b].sort().join()}|${t.type}`, o = last.get(k); if (!o || (t.year ?? 0) >= (o.year ?? 0)) last.set(k, t); });
  return [...last.values()];
};
export const isPeace = (t: Tie): boolean => t.type === 'vendetta' && t.what === 'peace';
