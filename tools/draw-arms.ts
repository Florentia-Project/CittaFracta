/** Draws the coats of arms as SVG files, one for each family, from the written descriptions in data/arms.json.
    A shield that was edited by hand is kept: put its id in KEEP, or simply do not run this for it.
    Run: npx tsx tools/draw-arms.ts            all missing files
         npx tsx tools/draw-arms.ts --all      all files again (hand-edited ones are overwritten)
         npx tsx tools/draw-arms.ts donati     one family */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

interface ArmsEntry { name: string; blazon: string; ceramelli: string; group: number; draw: string }
const INK = '#22150b', T: Record<string, string> = { o: '#d9a72b', a: '#f4ecd6', r: '#a8322b', b: '#2b4f93', g: '#3f7a4c', n: '#2a211b', p: '#6f8a4c' };
const here = dirname(fileURLToPath(import.meta.url)), loaded = new Map<string, string>(readdirSync(join(here, 'charges')).filter(f => f.endsWith('.svg')).map(f => [f.slice(0, -4), readFileSync(join(here, 'charges', f), 'utf8').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '')]));
const SHIELD = 'M3 3H97V52C97 84 74 104 50 116 26 104 3 84 3 52Z', W = 100, H = 118;

const star = (n: number, R: number, r: number): string => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, k = i % 2 ? r : R; return `${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`; }).join('L');
/** Simple figures of our own, drawn around 0,0 and 100 units high. */
const OWN: Record<string, (c: string) => string> = {
  ball: c => `<circle r="50" fill="${c}"/>`,
  ring: c => `<circle r="43" fill="none" stroke="${INK}" stroke-width="17"/><circle r="43" fill="none" stroke="${c}" stroke-width="11"/>`,
  mullet8: c => `<path d="M${star(8, 50, 22)}Z" fill="${c}"/>`,
  crescent: c => `<path d="M-32 -38C-62 -18 -54 42 0 42S62 -18 32 -38C48 -8 30 14 0 14S-48 -8 -32 -38Z" fill="${c}"/>`,
  lozenge: c => `<path d="M0 -50L32 0 0 50-32 0Z" fill="${c}"/>`,
  crosslet: c => `<path d="M-6 -46H6V-34H18V-22H6V-6H34V-18H46V18H34V6H6V22H18V34H6V46H-6V34H-18V22H-6V6H-34V18H-46V-18H-34V-6H-6V-22H-18V-34H-6Z" fill="${c}"/>`,
  rook: c => `<path d="M-26 48V36H-18L-12 0C-34 -2 -44 -20 -40 -44 -30 -26 -18 -20 0 -20S30 -26 40 -44C44 -20 34 -2 12 0L18 36H26V48Z" fill="${c}"/>`,
  mount: c => [[0, -30], [-23, 2], [23, 2], [-46, 34], [0, 34], [46, 34]].map(([x, y]) => `<path d="M${x - 21} ${y + 17}V${y}C${x - 21} ${y - 24} ${x + 21} ${y - 24} ${x + 21} ${y}V${y + 17}Z" fill="${c}"/>`).join(''),
  staff: c => `<path d="M-4 50V-30H4V50Z" fill="${c}"/><circle cy="-38" r="10" fill="${c}"/><circle cy="-14" r="7" fill="${c}"/>`,
  mace: c => `<path d="M-5 50L-5 -4C-18 -18 -14 -50 0 -50S18 -18 5 -4L5 50Z" fill="${c}"/>`,
  label: c => `<path d="M-50 -12H50V-2H45L49 22H33L37 -2H8L12 22H-12L-8 -2H-37L-33 22H-49L-45 -2H-50Z" fill="${c}"/>`,
  paw: c => `<path d="M29 -18L42 -31 38 -14ZM42 -12L59 -20 50 -4ZM46 0L62 7 47 11ZM38 12L49 25 32 18Z" fill="${T.a}" stroke-width="1.600"/><path d="M-50 -13C-44 -9 -40 -16 -34 -14 -28 -12 -24 -18 -17 -16 -10 -14 -8 -20 0 -19 8 -24 16 -25 21 -20 27 -26 37 -24 38 -16 46 -18 52 -10 47 -4 53 0 52 9 45 10 46 18 36 22 30 16 24 22 14 20 10 14 2 18 -4 13 -10 16 -16 19 -22 12 -28 15 -34 17 -40 12 -50 15Z" fill="${c}"/><path d="M20 -20C24 -14 28 -13 33 -12M38 -16C36 -10 36 -7 40 -5M45 10C40 8 38 5 40 2M30 16C28 10 30 7 34 6M-40 -4C-34 -2 -30 -5 -24 -3M-28 5C-22 7 -18 3 -10 5M-14 -6C-8 -4 -4 -8 2 -6" fill="none" stroke-width="1.600"/>`,
  bridge: c => `<path d="M-50 40V-30H-42V-40H-28V-30H-14V-40H0V-30H14V-40H28V-30H42V-40H50V40H39V14C39 0 20 0 20 14V40H9V14C9 0 -9 0 -9 14V40H-20V14C-20 0 -39 0 -39 14V40Z" fill="${c}"/><path d="M-50 -14H50M-50 -22H50M-30 -22V-14M-10 -22V-14M10 -22V-14M30 -22V-14M-40 -30V-22M-20 -30V-22M0 -30V-22M20 -30V-22M40 -30V-22" fill="none" stroke-width="1.400"/>`,
  water: c => `<path d="${[0, 13].map(y => `M-52 ${y}q6.500 -7 13 0t13 0 13 0 13 0 13 0 13 0 13 0 13 0V${y + 7}q-6.500 7 -13 0t-13 0 -13 0 -13 0 -13 0 -13 0 -13 0 -13 0Z`).join('')}" fill="${c}"/>`,
  baptistery: () => { const w = T.a, g = T.g, win = (x: number, y: number, k = 1): string => `<path d="M${x - 3 * k} ${y + 7}V${y}a${3 * k} 3 0 0 1 ${6 * k} 0V${y + 7}Z" fill="${INK}" stroke="none"/>`; return `<path d="M-44 44V-6L-20 -10H20L44 -6V44L20 49H-20Z" fill="${w}"/><path d="M-20 -10V49M20 -10V49M-44 18L-20 16H20L44 18" fill="none"/><path d="M-46 -6L-20 -10H20L46 -6 6 -38H-6Z" fill="${w}"/><path d="M-20 -10L-6 -38M20 -10L6 -38" fill="none"/><path d="M-6 -38V-46H6V-38ZM-8 -46H8L0 -54Z" fill="${w}"/><path d="M0 -54V-64M-3.500 -60H3.500" fill="none"/><path d="M-20 -4H20M-20 21H20M-44 0L-20 -4M44 0L20 -4M-44 23L-20 21M44 23L20 21" stroke="${g}" stroke-width="2.200" fill="none"/>${[-12, 0, 12].map(x => win(x, 5) + (x ? win(x, 31) : `<path d="M-5 49V34a5 5 0 0 1 10 0V49Z" fill="${INK}" stroke="none"/>`)).join('')}${[-36, -28, 28, 36].map(x => win(x, 7, .7) + win(x, 33, .7)).join('')}`; },
  people: () => `<circle r="48" fill="${T.a}"/><path d="M-9 -47H9V-9H47V9H9V47H-9V9H-47V-9H-9Z" fill="${T.r}" stroke="none"/><circle r="48" fill="none"/>`,
  tolosa: c => { const arm = 'M0 0L-7 -22C-12 -30 -20 -34 -30 -34L0 -52 30 -34C20 -34 12 -30 7 -22Z'; return [0, 90, 180, 270].map(a => `<path d="${arm}" transform="rotate(${a})" fill="${c}"/>`).join('') + `<rect x="-7" y="-7" width="14" height="14" fill="${c}" stroke="none"/>` + [0, 90, 180, 270].map(a => `<g transform="rotate(${a})"><circle cy="-55" r="4.500" fill="${c}"/><circle cx="-34" cy="-34" r="4.500" fill="${c}"/><circle cx="34" cy="-34" r="4.500" fill="${c}"/></g>`).join(''); },
};
const charge = (n: string, tint: string, x: number, y: number, s: number, rot = 0, flip = false): string => {
  const c = T[tint] ?? tint, own = OWN[n], place = `translate(${x} ${y}) rotate(${rot}) scale(${(flip ? -1 : 1) * s / 100} ${s / 100})`;
  if (own) return `<g transform="${place}" stroke="${INK}" stroke-width="${(130 / s * Math.min(1, .35 + s / 45)).toFixed(2)}" stroke-linejoin="round">${own(c)}</g>`;
  const second = ['lionRampant', 'wolfRampant', 'eagle'].includes(n) && tint !== 'r' ? T.r : c;
  const two = n === 'sword' ? c : n === 'pear' ? T.g : second, main = n === 'sword' && tint === 'a' ? T.o : c;
  const body = (loaded.get(n) ?? '').replace(/<metadata[^>]*\/>/g, '').replace(/<(path|g|polygon|circle|ellipse)([^>]*?)(\/?)>/g, (_, el: string, at: string, end: string) => {
    const k = (at.match(/class="([^"]*)"/) ?? [])[1] ?? '', paint = /secondary|tertiary/.test(k) ? two : /pseudostroke/.test(k) && !/background/.test(k) ? INK : '';
    return `<${el}${(paint ? at.replace(/ fill="(?!none)[^"]*"/, '') : at).replace(/ (class|stroke-width|id)="[^"]*"/g, '')}${paint && !/ fill="none"/.test(at) ? ` fill="${paint}"` : ''}${end}>`;
  });
  return `<g transform="${place} translate(-100 -100)" fill="${main}" stroke="${INK}" stroke-width=".7">${body}</g>`;
};

/** Patterned tinctures (vair, chequy, lozengy) are painted as pattern fills. */
const defs = (id: string): string => `<clipPath id="${id}s"><path d="${SHIELD}"/></clipPath>
<pattern id="${id}v" width="16" height="22" patternUnits="userSpaceOnUse"><rect width="16" height="22" fill="${T.a}"/><path d="M0 11C3 11 4 8 4 5.5C4 2 6 0 8 0C10 0 12 2 12 5.5C12 8 13 11 16 11ZM-8 22C-5 22 -4 19 -4 16.5C-4 13 -2 11 0 11C2 11 4 13 4 16.5C4 19 5 22 8 22ZM8 22C11 22 12 19 12 16.5C12 13 14 11 16 11C18 11 20 13 20 16.5C20 19 21 22 24 22Z" fill="${T.b}" stroke="${INK}" stroke-width=".5"/></pattern>
<pattern id="${id}vr" width="16" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="16" height="22" fill="${T.a}"/><path d="M0 11C3 11 4 8 4 5.5C4 2 6 0 8 0C10 0 12 2 12 5.5C12 8 13 11 16 11ZM-8 22C-5 22 -4 19 -4 16.5C-4 13 -2 11 0 11C2 11 4 13 4 16.5C4 19 5 22 8 22ZM8 22C11 22 12 19 12 16.5C12 13 14 11 16 11C18 11 20 13 20 16.5C20 19 21 22 24 22Z" fill="${T.b}" stroke="${INK}" stroke-width=".5"/></pattern>`;
const cheq = (id: string, a: string, b: string, s = 13): string => `<pattern id="${id}" width="${s * 2}" height="${s * 2}" patternUnits="userSpaceOnUse"><rect width="${s * 2}" height="${s * 2}" fill="${T[a]}"/><path d="M${s} 0H${s * 2}V${s}H${s}ZM0 ${s}H${s}V${s * 2}H0Z" fill="${T[b]}" stroke="${INK}" stroke-width=".4"/></pattern>`;
const loz = (id: string, a: string, b: string, w = 20, h = 28, extra = ''): string => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"><rect width="${w}" height="${h}" fill="${T[a]}"/><path d="M${w / 2} 0L${w} ${h / 2} ${w / 2} ${h} 0 ${h / 2}Z" fill="${T[b]}" stroke="${INK}" stroke-width=".5"/>${extra}</pattern>`;
const wave = (y: number, h: number, amp = 4, n = 4): string => { const w = W / n; let d = `M0 ${y}`; for (let i = 0; i < n; i++) d += `q${w / 4} ${-amp * 2} ${w / 2} 0t${w / 2} 0`; d += `V${y + h}`; for (let i = 0; i < n; i++) d += `q${-w / 4} ${amp * 2} ${-w / 2} 0t${-w / 2} 0`; return d + 'Z'; };
const zig = (y: number, h: number, amp = 5, n = 6): string => { const w = W / n / 2, up = Array.from({ length: n * 2 + 1 }, (_, i) => `${i * w} ${y + (i % 2 ? -amp : 0)}`), dn = Array.from({ length: n * 2 + 1 }, (_, i) => `${W - i * w} ${y + h + (i % 2 ? -amp : 0)}`); return `M${[...up, ...dn].join('L')}Z`; };

const armsSvg = (draw: string, id: string, title: string, desc: string): string => {
  let d = defs(id), o = ''; const fill = (t: string): string => (t === 'v' ? `url(#${id}v)` : t === 'vr' ? `url(#${id}vr)` : T[t] ?? T.a), box = (x: number, y: number, w: number, h: number, t: string): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill(t)}" stroke="${INK}" stroke-width=".9"/>`, path = (p: string, t: string, more = ''): string => `<path d="${p}" fill="${fill(t)}" stroke="${INK}" stroke-width=".9" ${more}/>`;
  draw.split(';').map(s => s.trim()).filter(Boolean).forEach((layer, k) => {
    o += `\n<g id="layer-${k + 1}-${layer.split(':').slice(0, 2).join('-').replace(/[^a-zA-Z0-9]+/g, '-')}">`;
    const [op, ...rest] = layer.split(':'), a = rest[0] ?? '', c = a.split(','), at = (rest[2] ?? '').split(',').map(Number);
    if (op === 'f') o += box(0, 0, W, H, a);
    else if (op === 'fess2') o += box(0, 0, W, 55, c[0]) + box(0, 55, W, 63, c[1]);
    else if (op === 'fesswavy') o += box(0, 0, W, H, c[0]) + path(wave(56, 70, 5, 4), c[1]);
    else if (op === 'fessemb') o += box(0, 0, W, H, c[0]) + path('M0 118V56H8V46H24V56H42V46H58V56H76V46H92V56H100V118Z', c[1]);
    else if (op === 'pale2') o += box(0, 0, 50, H, c[0]) + box(50, 0, 50, H, c[1]);
    else if (op === 'teeth') o += box(0, 0, W, H, c[0]) + path(`M100 0H50${[0, 1, 2, 3].map(i => `L18 ${i * 26 + 13}L82 ${i * 26 + 26}`).join('')}L50 118H100Z`, c[1]);
    else if (op === 'bend2') o += box(0, 0, W, H, c[0]) + path('M0 0L100 112V118H0Z', c[1]);
    else if (op === 'quart') o += box(0, 0, 50, 54, c[0]) + box(50, 0, 50, 54, c[1]) + box(0, 54, 50, 64, c[2]) + box(50, 54, 50, 64, c[3]);
    else if (op === 'barry' || op === 'paly') { const n = Number(a), t = rest[1].split(','); for (let i = 0; i < n; i++) o += op === 'barry' ? box(0, 2 + i * 114 / n, W, 114 / n, t[i % 2]) : box(3 + i * 94 / n, 0, 94 / n, H, t[i % 2]); }
    else if (op === 'barrywavy' || op === 'barryind') { const n = Number(a), t = rest[1].split(','); o += box(0, 0, W, H, t[0]); for (let i = 1; i < n; i++) o += path((op === 'barrywavy' ? wave : zig)(i * 116 / n, 116 / n + 8), t[i % 2]); }
    else if (op === 'bars') { const n = Number(a), h = 116 / (n * 2 + 1); for (let i = 0; i < n; i++) o += box(0, 2 + h * (i * 2 + 1), W, h, rest[1]); }
    else if (op === 'pales') { const n = Number(a), h = 94 / (n * 2 + 1); for (let i = 0; i < n; i++) o += box(3 + h * (i * 2 + 1), 0, h, H, rest[1]); }
    else if (op === 'bends') { const n = Number(a), s = 150 / (n * 2 + 1); for (let i = 0; i < n; i++) { const q = -75 + s * (i * 2 + 1); o += `<rect x="-90" y="${q}" width="180" height="${s}" transform="translate(50 54) rotate(46)" fill="${fill(rest[1])}" stroke="${INK}" stroke-width=".9"/>`; } }
    else if (op === 'bend' || op === 'bendloz') { const h = Number(rest[1] ?? 24), g = 'translate(50 54) rotate(46)'; if (op === 'bend') o += `<rect x="-95" y="${-h / 2}" width="190" height="${h}" transform="${g}" fill="${fill(a === 'v' ? 'v' : a)}" stroke="${INK}" stroke-width=".9"/>`; else o += `<g transform="${g}" fill="${fill(a)}" stroke="${INK}" stroke-width=".9">${[-3, -2, -1, 0, 1, 2, 3].map(i => `<path d="M${i * 23 - 11.5} 0L${i * 23} -17 ${i * 23 + 11.5} 0 ${i * 23} 17Z"/>`).join('')}</g>`; }
    else if (op === 'fess') o += box(0, 40, W, 31, a);
    else if (op === 'fessloz') o += [0, 1, 2, 3, 4].map(i => path(`M${3 + i * 18.8} 55l9.400 -18 9.400 18 -9.400 18Z`, a)).join('');
    else if (op === 'pale') o += box(34, 0, 32, H, a);
    else if (op === 'chief') o += box(0, 0, W, 33, a);
    else if (op === 'saltire') o += path('M-6 8L8 -6 50 41 92 -6 106 8 63 54 106 100 92 114 50 68 8 114 -6 100 37 54Z', a);
    else if (op === 'crossloz') { d += loz(`${id}l${k}`, c[0], c[1], 10, 14); o += `<path d="M39 0H61V43H100V65H61V118H39V65H0V43H39Z" fill="url(#${id}l${k})" stroke="${INK}" stroke-width=".9"/>`; }
    else if (op === 'crossthorn') { const e = (x0: number, y0: number, x1: number, y1: number): string => { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7)), dx = (x1 - x0) / n, dy = (y1 - y0) / n, l = Math.hypot(dx, dy); return Array.from({ length: n }, (_, i) => `L${x0 + dx * (i + .5) + dy / l * 5} ${y0 + dy * (i + .5) - dx / l * 5}L${x0 + dx * (i + 1)} ${y0 + dy * (i + 1)}`).join(''); }; o += path(`M42 0L58 0${e(58, 0, 58, 46)}${e(58, 46, 100, 46)}L100 62${e(100, 62, 58, 62)}${e(58, 62, 58, 118)}L42 118${e(42, 118, 42, 62)}${e(42, 62, 0, 62)}L0 46${e(0, 46, 42, 46)}${e(42, 46, 42, 0)}Z`, a); }
    else if (op === 'cheq') { d += cheq(`${id}c${k}`, c[0], c[1]); o += `<rect ${rest[1] === 'half' ? 'x="50" ' : ''}width="100" height="118" fill="url(#${id}c${k})"/>`; }
    else if (op === 'loz' || op === 'lozring') { d += loz(`${id}l${k}`, c[0], c[1], 20, 28, op === 'lozring' ? `<circle cx="10" cy="14" r="4" fill="none" stroke="${T[c[0]]}" stroke-width="2"/>` : ''); o += `<rect width="100" height="118" fill="url(#${id}l${k})"/>`; }
    else if (op === 'bord') o += c.length > 1 ? `<path d="${SHIELD}" fill="none" stroke="${T[c[0]]}" stroke-width="22"/><path d="${SHIELD}" fill="none" stroke="${T[c[1]]}" stroke-width="22" stroke-dasharray="17 17"/>` : `<path d="${SHIELD}" fill="none" stroke="${INK}" stroke-width="22.500"/><path d="${SHIELD}" fill="none" stroke="${fill(a)}" stroke-width="20.500"/>`;
    else if (op === 'garlic') o += [[8, 8], [24, 7.500], [41, 7.500], [59, 7.500], [76, 7.500], [92, 8], [92.500, 26], [92, 45], [90, 63], [82, 80], [69, 95], [50, 108], [31, 95], [18, 80], [10, 63], [8, 45], [7.500, 26]].map(([x, y]) => `<path d="M${x} ${y - 4.500}c1 2 4 3 4 5.500 0 3.500-8 3.500-8 0 0-2.500 3-3.500 4-5.500Z" fill="${T.a}" stroke="${INK}" stroke-width=".6"/>`).join('');
    else if (op === 'chains') o += `<g fill="none" stroke-linecap="round">${[[4, 4], [96, 4], [18, 88], [82, 88]].map(([x, y]) => { const L = Math.hypot(50 - x, 50 - y) - 9, r = Math.atan2(50 - y, 50 - x) * 180 / Math.PI, n = Math.round(L / 8.500); return Array.from({ length: n }, (_, i) => `<ellipse cx="${(i + .5) * L / n}" rx="5" ry="${i % 2 ? 1.2 : 3}" transform="translate(${x} ${y}) rotate(${r})"/>`).join(''); }).map(g => `<g stroke="${INK}" stroke-width="3.800">${g}</g><g stroke="${T[a]}" stroke-width="2.300">${g}</g>`).join('')}<circle cx="50" cy="50" r="8" stroke="${INK}" stroke-width="5.400"/><circle cx="50" cy="50" r="8" stroke="${T[a]}" stroke-width="3.600"/></g>`;
    else if (op === 'ladder') { const cq = c.length > 1 ? (d += cheq(`${id}q${k}`, c[0], c[1], 4), `url(#${id}q${k})`) : T[a]; o += `<path d="M30 18H39V38H61V18H70V96H61V84H39V96H30ZM39 46V57H61V46ZM39 65V76H61V65Z" fill="${cq}" fill-rule="evenodd" stroke="${INK}" stroke-width="1"/>`; }
    else if (op === 'demieagle') o += `<g clip-path="url(#${id}h)">${charge('eagle', a, 50, 54, 96)}</g>`;
    else if (op === 'pearls') o += [[50, 14], [24, 22], [76, 22], [17, 48], [83, 48], [27, 74], [73, 74], [50, 92]].map(([x, y]) => charge('ball', a, x, y, 17)).join('');
    else if (op === 'orle5') o += [[50, 14], [15, 46], [50, 52], [85, 46], [50, 100]].map(([x, y]) => charge('crosslet', a, x, y, 13)).join('');
    else if (op === '321' || op === '21' || op === '22' || op === 'sem') { const s = Number(rest[2] ?? 20), pts = op === '321' ? [[22, 24], [50, 24], [78, 24], [36, 54], [64, 54], [50, 84]] : op === '21' ? [[28, 34], [72, 34], [50, 76]] : op === '22' ? [[29, 30], [71, 30], [34, 70], [66, 70]] : [0, 1, 2, 3, 4, 5].flatMap(r => [0, 1, 2, 3, 4, 5].map(q => [q * 20 + (r % 2 ? 10 : 0), 10 + r * 20])); const gem = a === 'gemring'; o += pts.map(([x, y]) => charge(gem ? 'ring' : a, rest[1], x, y, s) + (gem ? `<path d="M${x - 5} ${y - s * .56}h10l-2 5h-6Z" fill="${T.r}" stroke="${INK}" stroke-width=".8"/>` : '')).join(''); }
    else if (op === 'c') { const [n, flag] = a.split('!'); o += charge(n, rest[1], at[0], at[1], at[2], at[3] || 0, flag === 'f'); }
    else throw new Error(`unknown layer ${layer}`);
    o += '</g>';
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="312" height="366" viewBox="-2 -2 104 122">\n<title>${title}</title>\n<desc>${desc}</desc>\n<defs>${d}<clipPath id="${id}h"><rect width="50" height="118"/></clipPath></defs><g clip-path="url(#${id}s)">${o}</g>\n<g id="light-and-shade" clip-path="url(#${id}s)"><path d="M3 3H26C10 40 20 82 50 116 26 104 3 84 3 52Z" fill="#fff8df" opacity=".13"/><path d="M97 3H84C94 44 82 88 50 116 74 104 97 84 97 52Z" fill="#2a1604" opacity=".15"/></g>\n<g id="outline"><path d="${SHIELD}" fill="none" stroke="${INK}" stroke-width="2.600" stroke-linejoin="round"/><path d="M1.500 5.500C1 30 2 50 2.500 58M98.600 4C99 24 98.600 44 98 54" fill="none" stroke="${INK}" stroke-width=".9" opacity=".7"/></g>\n</svg>\n`;
};


/** The signs of the six sesti. */
const SESTI: Record<string, [string, string]> = {
  borgo: ['Sesto of Borgo: a black goat on silver', 'f:a;c:goat:n:50,50,98,42'], duomo: ['Sesto of Porta del Duomo: the Baptistery of San Giovanni', 'f:a;c:baptistery:a:50,60,66'], oltrarno: ['Sesto of Oltrarno: a red bridge over the river', 'f:a;c:water:b:50,72,96;c:bridge:r:50,46,84'],
  porta_piero: ['Sesto of Porta San Piero: two red keys', 'f:a;c:key:r:34,52,92;c:key!f:r:66,52,92'], san_pancrazio: ["Sesto of Porta San Pancrazio: a red lion's paw", 'f:a;c:paw!f:r:52,50,80,32'], san_piero: ['Sesto of San Piero Scheraggio: a blue cart wheel', 'f:a;c:wheel:b:50,50,96'],
};
const all = JSON.parse(readFileSync(join(here, '../data/arms.json'), 'utf8')) as Record<string, ArmsEntry>, out = join(here, '../features/living-card/arms/families'), args = process.argv.slice(2);
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
mkdirSync(out, { recursive: true }); let n = 0;
for (const [id, e] of Object.entries(all)) {
  const file = join(out, `${id}.svg`); if (!e.draw || (args.length && args[0] !== '--all' && !args.includes(id)) || (!args.length && existsSync(file))) continue;
  writeFileSync(file, armsSvg(e.draw, id, `Arms of the ${esc(e.name)}`, esc(e.blazon))); n++;
}
const sesti = join(here, '../features/living-card/arms/sesti'); mkdirSync(sesti, { recursive: true });
for (const [id, [title, draw]] of Object.entries(SESTI)) { const file = join(sesti, `${id}.svg`); if (args[0] === '--all' || args.includes(id) || (!args.length && !existsSync(file))) { writeFileSync(file, armsSvg(draw, id, title, title)); n++; } }
console.log(n, 'shields drawn');
