import { CardNode, NodeState, Party } from './model';

export type ColumnKey = Party | 'X';
export interface Column { key: ColumnKey; x: number; w: number; y: number; h: number; count: number }
export interface PartyLayout { cols: Column[]; rows: { y: number; h: number }[]; box: { w: number; h: number }; place: Map<string, [number, number]>; tall: { height: number; marks: { key: ColumnKey; cls: number; y: number }[] } | null }

const ORDER: ColumnKey[] = ['X', 'H', 'G', 'W', 'B', 'T', 'N'];

/** Columns take the width their families need, rows the height, so nothing overlaps in any year. */
export const layoutParties = (nodes: { n: CardNode; s: NodeState }[], area: { x: number; y: number; w: number; h: number }): PartyLayout => {
  const live = nodes.filter(q => q.s.present);
  const colOf = (s: NodeState): ColumnKey => (s.exiled ? 'X' : s.party);
  const keys = ORDER.filter(k => live.some(q => colOf(q.s) === k));
  const cell = (k: ColumnKey, c: number) => live.filter(q => colOf(q.s) === k && q.n.family.cls === c);
  const counts = keys.map(k => [0, 1, 2].map(c => cell(k, c).length));
  const gap = 32, K = Math.max(keys.length, Math.min(13, Math.floor((area.w - gap * (keys.length - 1)) / 100)));
  let best: number[] = [], score = Infinity;
  const walk = (i: number, left: number, acc: number[]): void => {
    if (i === keys.length - 1) {
      const k = [...acc, left], need = [0, 1, 2].map(c => Math.max(1, ...counts.map((q, j) => Math.ceil(q[c] / k[j]))));
      const v = need[0] + need[1] + need[2] + k.reduce((a, q, j) => a + q / (1 + counts[j][0] + counts[j][1] + counts[j][2]), 0) * .01;
      if (v < score) { score = v; best = k; }
      return;
    }
    for (let q = 1; q <= left - (keys.length - 1 - i); q++) walk(i + 1, left - q, [...acc, q]);
  };
  walk(0, K, []);
  const need = [0, 1, 2].map(c => Math.max(1, ...counts.map((q, j) => Math.ceil(q[c] / best[j]))));
  const total = need[0] + need[1] + need[2], rowGap = 20;
  const slotW = (area.w - gap * (keys.length - 1)) / K, slotH = Math.min(33, (area.h - rowGap * 2) / total);
  const spare = Math.max(0, area.h - rowGap * 2 - slotH * total) / 3;
  const rows: { y: number; h: number }[] = []; let y = area.y;
  need.forEach(q => { rows.push({ y, h: q * slotH + spare }); y += q * slotH + spare + rowGap; });
  const cols: Column[] = [], place = new Map<string, [number, number]>(); let x = area.x;
  keys.forEach((k, j) => {
    cols.push({ key: k, x, y: area.y, w: best[j] * slotW, h: area.h, count: counts[j][0] + counts[j][1] + counts[j][2] });
    [0, 1, 2].forEach(c => {
      const items = cell(k, c), lines = Math.ceil(items.length / best[j]), top = rows[c].y + (rows[c].h - lines * slotH) / 2;
      items.forEach((q, i) => place.set(q.n.key, [x + (i % best[j] + .5) * slotW, top + (Math.floor(i / best[j]) + .5) * slotH]));
    });
    x += best[j] * slotW + gap;
  });
  return { cols, rows, box: { w: slotW - 6, h: slotH - 2 }, place, tall: null };
};

/** On a tall, narrow sheet the parties stand one below the other, and whoever is driven out stands below the gate. */
const DOWN: ColumnKey[] = ['H', 'G', 'W', 'B', 'T', 'N', 'X'];
export const columnOf = (s: NodeState): ColumnKey => (s.exiled ? 'X' : s.party);
export const partyCounts = (states: NodeState[]): { key: ColumnKey; n: number }[] => DOWN.map(key => ({ key, n: states.filter(s => s.present && columnOf(s) === key).length })).filter(q => q.n);
export const layoutTall = (nodes: { n: CardNode; s: NodeState }[], width: number): PartyLayout => {
  const live = nodes.filter(q => q.s.present), side = 21, per = Math.max(3, Math.floor((width - side * 2) / 116)), slotW = (width - side * 2) / per, slotH = 31;
  const cols: Column[] = [], place = new Map<string, [number, number]>(), marks: { key: ColumnKey; cls: number; y: number }[] = []; let y = 30;
  DOWN.forEach(key => {
    const mine = live.filter(q => columnOf(q.s) === key); if (!mine.length) return; if (key === 'X') y += 34; const top = y; y += 40;
    [0, 1, 2].forEach(cls => {
      const items = mine.filter(q => q.n.family.cls === cls); if (!items.length) return; marks.push({ key, cls, y }); y += 19;
      items.forEach((q, i) => place.set(q.n.key, [side + (i % per + .5) * slotW, y + (Math.floor(i / per) + .5) * slotH])); y += Math.ceil(items.length / per) * slotH + 7;
    });
    cols.push({ key, x: side, w: width - side * 2, y: top, h: y - top, count: mine.length }); y += 22;
  });
  return { cols, rows: [], box: { w: slotW - 4, h: slotH - 3 }, place, tall: { height: y + 14, marks } };
};
