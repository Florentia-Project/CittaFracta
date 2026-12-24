import L from 'leaflet';
import { CardNode, DATA, FAMILY, NODES, NodeState, CLASS_NAME, STEPS, Show, SHOW_DEFAULT, District, DISTRICTS, districtOf, Tie, TieType, isLocated, stateAt, tiesDrawn, isPeace } from './model';
import { ColumnKey, layoutParties, layoutTall, PartyLayout } from './layout';
import { Ctx, drawShield, FELL, HAND, PAL, Pt, Sprite, canvas, clamp, ease, hash, penPath, rng, soaked, trace } from './ink';
import oldFar from './art/florence-1584.webp';

export type View = 'parties' | 'city';
export type Base = 'old' | 'satellite' | 'compare';
export type Pick = { kind: 'family'; id: string } | { kind: 'sesto'; name: string } | { kind: 'event'; step: number } | null;

interface Live { x: number; y: number; ink: number; fx: number; fy: number; fink: number; tx: number; ty: number; tink: number; t0: number; dur: number; bend: number; look: string; prev: Sprite | null; sprite: Sprite | null; state: NodeState; w: number; h: number }
interface Trail { a: Pt; b: Pt; bend: number; t0: number; dur: number; color: string }
interface Walker { key: string; out: boolean; t0: number; dur: number; color: string }
interface ColLive { x: number; w: number; y: number; h: number; a: number }
interface Label { x: number; y: number; w: number; side: number }

const OLD_URL = 'https://tiles.arcgis.com/tiles/9NvE8jKNWWlDGsUJ/arcgis/rest/services/BuonsignoriGeoRef2016/MapServer/tile/{z}/{y}/{x}';
const SAT_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
/** The two banks of the Arno, read off the Esri satellite image. */
const BANKS: [number, number][][] = [[[43.78700, 11.20000], [43.77624, 11.23133], [43.77528, 11.23500], [43.77408, 11.23925], [43.77257, 11.24342], [43.77098, 11.24758], [43.76953, 11.25050], [43.76848, 11.25342], [43.76758, 11.25633], [43.76698, 11.25904], [43.76671, 11.26217], [43.76623, 11.26842], [43.76571, 11.27112], [43.76505, 11.27500], [43.76421, 11.28133], [43.75900, 11.31500]],
  [[43.78550, 11.20000], [43.77498, 11.23133], [43.77398, 11.23500], [43.77293, 11.23883], [43.77143, 11.24258], [43.76992, 11.24696], [43.76866, 11.25008], [43.76767, 11.25292], [43.76656, 11.25592], [43.76571, 11.25842], [43.76532, 11.26217], [43.76496, 11.26633], [43.76427, 11.27092], [43.76418, 11.27500], [43.76325, 11.28133], [43.75780, 11.31500]]];
const TOP = 56, LEFT = 106;
/** Stills of the same two published maps, at the same coordinates, so both can be seen where the live ones are blocked. */
const NEAR: L.LatLngBoundsLiteral = [[43.762822904341846, 11.246427297592163], [43.77605194348483, 11.262906789779663]];
/** The sharp stills are only in the offline preview. The site uses the live tiles of both maps. */
// @ts-ignore Vite fills this in when it builds
const SHARP = import.meta.glob('./art/still-*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const STILLS: { k: 'old' | 'sat'; src: string; at: L.LatLngBoundsLiteral }[] = [
  { k: 'old', src: oldFar, at: [[43.75403472603201, 11.218414306640625], [43.78894114656215, 11.281860351562528]] },
  ...([['old', 'old-near', NEAR], ['sat', 'sat-far', [[43.75511656070021, 11.217041015625], [43.7869583731156, 11.282958984375]]], ['sat', 'sat-near', NEAR]] as ['old' | 'sat', string, L.LatLngBoundsLiteral][])
    .filter(([, n]) => SHARP[`./art/still-${n}.webp`]).map(([k, n, at]) => ({ k, src: SHARP[`./art/still-${n}.webp`], at }))];
const DEEP = 18.25, DEEPEST = 19.5;

const inside = (p: Pt, poly: Pt[]): boolean => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

export class LivingCardEngine {
  private mapEl: HTMLDivElement; private ink: HTMLCanvasElement; private g: Ctx;
  private map: L.Map; private oldPane: HTMLElement; private skinPane: HTMLElement; private backing: HTMLDivElement; private tiles: { old: L.TileLayer; sat: L.TileLayer }; private stills: { k: 'old' | 'sat'; im: L.ImageOverlay }[]; private homeZoom = 15.5; private near = 0;
  private grid = { from: { cols: new Map<ColumnKey, ColLive>(), rows: [] as { y: number; h: number }[], wall: [0, 0] as Pt }, t0: 0, dur: 1, sig: '' }; private wall: Pt = [0, 0];
  private W = 0; private H = 0; private dpr = 1;
  private view: View = 'parties'; private mix = 0; private base: Base = 'old'; private curtain = .5;
  private step = 0; private lay: PartyLayout | null = null; private live = new Map<string, Live>(); private trails: Trail[] = []; private walkers: Walker[] = [];
  private cols = new Map<ColumnKey, ColLive>(); private rowsLive: { y: number; h: number }[] = []; private cracks = new Map<ColumnKey, number>();
  private pick: Pick = null; private hover: string | null = null; private hoverSesto: string | null = null;
  private show: Show = SHOW_DEFAULT;
  private zoomAnim: { from: Map<string, Pt>; to: Map<string, Pt>; t0: number } | null = null; private spread = new Map<string, Pt>(); private labels = new Map<string, Label>();
  private nameSize = 17; private gridCanvas = document.createElement('canvas'); private gridSig = ''; private raf = 0; private busy = 0; private last = 0; private eventAt = 0; private pan: Pt = [0, 0]; private world: Pt = [0, 0]; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** A phone or a tablet held upright. */
  private small = false; private glide = 0; private panGoal: number | null = null; private seen = 0; private section: ColumnKey | null = null; onSection: ((k: ColumnKey) => void) | null = null;
  private ro: ResizeObserver; private emblems = new Map<string, HTMLImageElement>(); private loaded = { old: 0, sat: 0 };

  constructor(private host: HTMLDivElement, private onPick: (p: Pick) => void, arms: Record<string, string>) {
    this.mapEl = document.createElement('div'); this.ink = document.createElement('canvas');
    this.mapEl.className = 'lc-map'; this.ink.className = 'lc-ink';
    host.append(this.mapEl, this.ink); this.g = this.ink.getContext('2d') as Ctx;
    this.map = L.map(this.mapEl, { zoomControl: false, zoomSnap: .25, zoomDelta: .5, wheelPxPerZoomLevel: 140, minZoom: 14.5, maxZoom: DEEP, attributionControl: false, maxBounds: [[43.745, 11.21], [43.795, 11.305]] }).setView([43.7703, 11.2556], 15.5);
    const satPane = this.map.createPane('sat'); satPane.style.zIndex = '200';
    this.oldPane = this.map.createPane('old'); this.oldPane.style.zIndex = '210';
    const skin = this.map.createPane('skin'); skin.style.zIndex = '205'; this.skinPane = skin; this.backing = document.createElement('div'); this.backing.className = 'lc-backing'; skin.append(this.backing);
    this.stills = STILLS.map(q => ({ k: q.k, im: L.imageOverlay(q.src, q.at, { pane: q.k, zIndex: 0 }) }));
    this.tiles = {
      old: L.tileLayer(OLD_URL, { pane: 'old', maxZoom: 20, maxNativeZoom: 18, tileSize: 128, zoomOffset: 1, keepBuffer: 4 }),
      sat: L.tileLayer(SAT_URL, { pane: 'sat', maxZoom: 20, maxNativeZoom: 19 }),
    };
    (['old', 'sat'] as const).forEach(k => {
      this.tiles[k].on('tileload', () => { this.loaded[k]++; if (this.loaded[k] !== 8) return; this.map.setMaxZoom(DEEPEST); if (k === 'old') this.stills.forEach(q => { if (q.k === 'old') q.im.setOpacity(0); }); });
    });
    this.map.on('move', () => { this.clipOld(); this.wake(); });
    this.map.on('zoomanim', (e: L.ZoomAnimEvent) => {
      const from = new Map<string, Pt>(), to = new Map<string, Pt>();
      const old = new Map(this.spread); this.anchors().forEach(([k, ll]) => { const p = this.map.latLngToContainerPoint(ll), o = old.get(k) ?? [0, 0]; from.set(k, [p.x + o[0], p.y + o[1]]); });
      this.computeSpread(e.zoom);
      const half = this.map.getSize().divideBy(2), c = this.map.project(e.center, e.zoom);
      this.anchors().forEach(([k, ll]) => { const p = this.map.project(ll, e.zoom).subtract(c).add(half), o = this.spread.get(k) ?? [0, 0]; to.set(k, [p.x + o[0], p.y + o[1]]); });
      this.zoomAnim = { from, to, t0: performance.now() }; this.wake(400);
    });
    this.map.on('zoomend', () => { this.zoomAnim = null; this.computeSpread(this.map.getZoom()); this.clipOld(); this.wake(300); });
    Object.entries(arms).forEach(([k, src]) => { const i = new Image(); i.onload = () => this.wake(); i.src = src; this.emblems.set(k, i); });
    this.bindPointer(); document.addEventListener('visibilitychange', this.onShow);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize();
    this.setBase('old');
  }

  private onShow = (): void => { if (!document.hidden) this.wake(); };
  destroy(): void { document.removeEventListener('visibilitychange', this.onShow); cancelAnimationFrame(this.raf); this.ro.disconnect(); this.map.remove(); this.host.replaceChildren(); }

  /* ---------- what the page can ask for ---------- */
  setView(v: View): void { if (v === this.view) return; this.view = v; this.glide = 0; this.panGoal = null; this.mapEl.classList.toggle('on', v === 'city'); this.pan = [0, 0]; this.retarget(false, 1500); }
  setStep(i: number, instant = false): void {
    const back = i < this.step, y0 = STEPS[this.step].year; this.step = i; this.eventAt = performance.now();
    this.retarget(instant || this.calm, back && Math.abs(STEPS[i].year - y0) > 3 ? 700 : 1250);
    const ev = STEPS[i].event; if (this.small && ev && this.view === 'parties' && this.pick?.kind !== 'family') this.lookAt(NODES.filter(n => ev.families.includes(n.family.id) && this.live.get(n.key)?.state.present).map(n => (this.live.get(n.key) as Live).ty));
  }
  /** How much of the drawing the open sheet leaves free, counted from the top. */
  setSeen(px: number): void { this.seen = px; }
  /** Bring these heights into view, moving only as far as needed. */
  private lookAt(ys: number[]): void {
    if (!ys.length) return; const see = this.seen || this.H, s = [...ys].sort((a, b) => a - b), top = s[0] - 46, end = s[s.length - 1] + 40; if (top + this.pan[1] >= 0 && end + this.pan[1] <= see) return;
    const y = end - top <= see ? (top + end) / 2 : s[Math.floor(s.length / 2)]; this.glide = 0; this.panGoal = clamp(see / 2 - y, see - this.world[1], 0); this.wake(1200);
  }
  goTo(k: ColumnKey): void { const c = this.lay?.cols.find(q => q.key === k); if (!c) return; this.glide = 0; this.panGoal = clamp(4 - c.y, Math.min(0, this.H - this.world[1]), 0); this.wake(1200); }
  setPick(p: Pick): void {
    this.pick = p; this.computeLabels(); this.wake(600);
    const f = p?.kind === 'family' ? FAMILY.get(p.id) : null;
    if (this.small && f && this.view === 'parties') this.lookAt(NODES.filter(n => n.family === f && this.live.get(n.key)?.state.present).map(n => (this.live.get(n.key) as Live).ty));
    if (this.small && this.view === 'city') { const q = f && isLocated(f) ? this.map.latLngToContainerPoint([f.lat as number, f.lng as number]) : null; if (q && (q.y > (this.seen || this.H) - 40 || q.y < 60 || q.x < 40 || q.x > this.W - 90)) this.map.panBy([q.x - this.W * .42, q.y - (this.seen || this.H) * .55]); }
    else if (this.view === 'city' && f && isLocated(f)) {
      const q = this.map.latLngToContainerPoint([f.lat as number, f.lng as number]);
      if (q.x < 60 || q.y < 60 || q.x > this.W - (this.W > 800 ? 390 : 40) || q.y > this.H - 50) this.map.panTo([f.lat as number, f.lng as number]);
    }
  }
  setShow(show: Show): void { const d = show.division !== this.show.division || show.familyNames !== this.show.familyNames; this.show = show; this.hoverSesto = null; if (d) this.computeSpread(this.map.getZoom()); else this.computeLabels(); this.wake(400); }
  setCurtain(x: number): void { this.curtain = x; this.clipOld(); }
  /** Live maps lie over the stills, and simply never arrive where the page may not reach them. */
  setBase(b: Base): void {
    this.base = b; const sat = b !== 'old', old = b !== 'satellite'; this.loaded = { old: 0, sat: 0 };
    (['old', 'sat'] as const).forEach(k => { this.tiles[k].remove(); });
    this.stills.forEach(q => { const on = q.k === 'sat' ? sat : old; q.im.setOpacity(1); if (on) q.im.addTo(this.map); else q.im.remove(); });
    if (sat) this.tiles.sat.addTo(this.map); if (old) this.tiles.old.addTo(this.map);
    this.skinPane.style.display = old ? '' : 'none'; this.mapEl.classList.toggle('sat', b === 'satellite'); this.clipOld(); this.wake(400);
  }
  zoom(d: number): void { this.map.setZoom(this.map.getZoom() + d); }
  private isNear(z: number): boolean { return z >= this.homeZoom + .7; }
  home(): void { const h = DATA.families.filter(isLocated).filter(f => !f.external).map((f): [number, number] => [f.lat as number, f.lng as number]); this.homeZoom = this.map.getBoundsZoom(L.latLngBounds(h).pad(.02), false, L.point(80, 70)); this.map.fitBounds(L.latLngBounds(h).pad(.02), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 30] }); }
  /** Blot the whole card out and let it write itself again. */
  rewrite(): void { const n = performance.now(); this.live.forEach((l, k) => { l.fink = 0; l.ink = 0; l.t0 = n + 250 + (Math.abs(l.x / (this.W || 1) - .5)) * 2 * 1200 + (hash(k) % 300); l.dur = 900; }); this.cracks.forEach((_, k) => this.cracks.set(k, 0)); this.wake(3200); }

  /* ---------- set-up ---------- */
  private resize(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    const first = !this.W; this.W = w; this.H = h; this.dpr = Math.min(2, devicePixelRatio || 1);
    this.small = w < 860 && h > w * .7; this.panGoal = null; this.glide = 0;
    if (!this.small) this.world = [Math.max(w, 940), Math.max(h, w < 700 ? 640 : 430)];
    this.ink.width = w * this.dpr; this.ink.height = h * this.dpr; this.map.invalidateSize({ animate: false });
    if (first) this.home();
    this.computeSpread(this.map.getZoom()); this.clipOld(); this.retarget(true);
  }
  private clipOld(): void {
    const tl = this.map.containerPointToLayerPoint([0, 0]), x = tl.x + this.W * this.curtain, clip = this.base !== 'compare' ? 'auto' : `rect(${tl.y - 400}px,${x}px,${tl.y + this.H + 400}px,${tl.x - 400}px)`;
    this.oldPane.style.opacity = String(.5 + .26 * clamp((this.map.getZoom() - this.homeZoom) / 1.6)); this.oldPane.style.clip = clip; this.skinPane.style.clip = clip;
    Object.assign(this.backing.style, { left: `${tl.x - 400}px`, top: `${tl.y - 400}px`, width: `${this.W + 800}px`, height: `${this.H + 800}px` });
  }

  /* ---------- where everything belongs ---------- */
  private get year(): number { return STEPS[this.step].year; }
  private anchors(): [string, L.LatLngExpression][] {
    const a: [string, L.LatLngExpression][] = NODES.filter(n => isLocated(n.family)).map(n => [n.key, [n.family.lat as number, n.family.lng as number]]);
    DISTRICTS.forEach(d => a.push(['§' + d.name, d.at])); return a;
  }
  /** A district's name stays whole: it slides in from the edge and out from under the map buttons. */
  private districtAt(d: District): Pt {
    if (!this.small) return this.districtHome(d);
    const put: { n: string; x: number; y: number; w: number }[] = [];                         // on a phone the names step out of each other's way
    this.districts().map(q => ({ n: q.name, p: this.districtHome(q), w: this.sestoWidth(q) })).sort((a, b) => a.p[1] - b.p[1]).forEach(q => { let y = q.p[1]; put.forEach(o => { if (Math.abs(o.x - q.p[0]) < (o.w + q.w) / 2 + 8 && Math.abs(o.y - y) < 25) y = o.y + 25; }); put.push({ n: q.n, x: q.p[0], y, w: q.w }); });
    const o = put.find(q => q.n === d.name); return o ? [o.x, o.y] : this.districtHome(d);
  }
  private districtHome(d: District): Pt {
    const [x, y] = this.screen('§' + d.name, d.at), w = this.sestoWidth(d) / 2 + 12; if (x < -20 || x > this.W + 20 || y < -10 || y > this.H + 10) return [x, y];
    const q: Pt = [clamp(x, w, Math.max(w, this.W - w)), clamp(y, 26, this.H - 52)]; if (q[0] - w < 235 && q[1] < 78) q[1] = 84; return q;
  }
  private screen(key: string, ll: L.LatLngExpression): Pt {
    const z = this.zoomAnim;
    if (z) { const t = clamp((performance.now() - z.t0) / 250), e = 1 - Math.pow(1 - t, 3), a = z.from.get(key), b = z.to.get(key); if (a && b) return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]; }
    const p = this.map.latLngToContainerPoint(ll), o = this.spread.get(key) ?? [0, 0]; return [p.x + o[0], p.y + o[1]];
  }
  /** Houses that share a street corner are nudged apart, just enough to tell them apart at this zoom. */
  private computeSpread(zoom: number): void {
    const list = NODES.filter(n => isLocated(n.family) && !n.branch).map(n => { const p = this.map.project([n.family.lat as number, n.family.lng as number], zoom); return { n, ox: p.x, oy: p.y, x: p.x, y: p.y }; });
    const need = this.isNear(zoom) || this.show.familyNames === 'all' ? 18 : 11;
    for (let k = 0; k < 70; k++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= need) continue;
      if (d < .5) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; } const m = (need - d) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m;
    }
    this.spread.clear(); list.forEach(q => { const o: Pt = [q.x - q.ox, q.y - q.oy]; this.spread.set(q.n.key, o); q.n.family.branches.forEach((b, i) => this.spread.set(b.id, [o[0] + (i % 2 ? 6.5 : -6.5), o[1] + (i > 1 ? 9 : 0)])); });
    // each sesto's name finds the nearest clear ground beside its houses
    const taken: [number, number, number, number][] = list.map(q => [q.x - 13, q.y - 13, q.x + 13, q.y + 13]);
    this.districts().forEach(d => {
      const s = d.name, c = this.map.project(d.at, zoom), w = this.sestoWidth(d) / 2 + 8; let best: Pt = [0, 0], cost = 1e9;
      for (let dx = -300; dx <= 300; dx += 20) for (let dy = -160; dy <= 160; dy += 16) {
        const x = c.x + dx, y = c.y + dy, hits = taken.filter(b => x + w > b[0] && x - w < b[2] && y + 18 > b[1] && y - 20 < b[3]).length, v = hits * 220 + Math.hypot(dx, dy * 1.5); if (v < cost) { cost = v; best = [dx, dy]; }
      }
      this.spread.set('§' + s, best); taken.push([c.x + best[0] - w, c.y + best[1] - 20, c.x + best[0] + w, c.y + best[1] + 18]);
    });
    this.computeLabels();
  }
  private districts(): District[] { return DISTRICTS.filter(d => d.division === this.show.division); }
  private sestoText(d: District): [string, string] {
    const all = DATA.families.filter(f => districtOf(f, d.division) === d.name), missing = all.filter(f => !isLocated(f)).length;
    return [d.name.replace('Porta San Pancrazio', 'San Pancrazio'), `${all.length} families${missing ? `, ${missing} not located` : ''}`];
  }
  private sestoWidth(d: District): number { this.g.font = `${this.small ? 18 : 21}px ${HAND}`; return this.g.measureText(this.sestoText(d)[0]).width + (this.emblems.has(d.name) ? 29 : 0); }
  /** Does the reader want this one on the page? Whoever is chosen or kept always is. */
  private wanted(n: CardNode, st: NodeState): boolean {
    const s = this.show, id = n.family.id; if (s.kept.includes(id) || (this.pick?.kind === 'family' && this.pick.id === id)) return true;
    return s.parties.includes(st.party) && (s.exiled || !st.exiled) && (!s.magnatesOnly || n.family.magnate) && (!s.sceneOnly || !!STEPS[this.step].event?.families.includes(id));
  }
  /** Families whose ties are being followed. */
  private followed(): string[] { const p = this.pick; return [...new Set([...this.show.kept, ...(p?.kind === 'family' ? [p.id] : []), ...(this.hover ? [this.hover] : [])])]; }
  private pickedFamilies(): Set<string> {
    const s = new Set<string>(), p = this.pick, core = [...this.show.kept, ...(p?.kind === 'family' ? [p.id] : [])]; core.forEach(i => s.add(i));
    if (core.length && this.show.ties !== 'none' && !this.show.between) this.ties().forEach(t => { { if (core.includes(t.a)) s.add(t.b); if (core.includes(t.b)) s.add(t.a); } });
    if (p?.kind === 'event') STEPS[p.step].event?.families.forEach(f => s.add(f));
    if (p?.kind === 'sesto') DATA.families.forEach(f => { if (districtOf(f, this.show.division) === p.name) s.add(f.id); });
    return s;
  }
  private tieMemo: { k: string; v: Tie[] } = { k: '', v: [] };
  private ties(): Tie[] { const k = `${this.year}|${this.show.tieTypes.join()}`; if (this.tieMemo.k !== k) this.tieMemo = { k, v: tiesDrawn(this.year, this.show.tieTypes) }; return this.tieMemo.v; }
  private familyWanted(id: string): boolean { return NODES.some(n => { if (n.family.id !== id) return false; const st = this.live.get(n.key)?.state; return !!st?.present && this.wanted(n, st); }); }
  private computeLabels(): void {
    this.labels.clear(); if (!this.W) return;
    const z = this.map.getZoom(), focus = this.pickedFamilies(), ev = new Set(STEPS[this.step].event?.families ?? []), first = this.pick?.kind === 'family' ? this.pick.id : '';
    const people = new Map<string, number>(); DATA.people.forEach(p => people.set(p.family, (people.get(p.family) ?? 0) + 1));
    const pos = NODES.filter(n => !n.branch && isLocated(n.family) && this.familyWanted(n.family.id)).map(n => { const p = this.map.project([n.family.lat as number, n.family.lng as number], z), o = this.spread.get(n.key) ?? [0, 0]; return { n, x: p.x + o[0], y: p.y + o[1] }; });
    const kept = this.show.kept, rank = (id: string) => (id === first || kept.includes(id) ? 1e4 : 0) + (focus.has(id) ? 1e3 : 0) + (ev.has(id) ? 500 : 0) + (people.get(id) ?? 0);
    pos.sort((a, b) => rank(b.n.family.id) - rank(a.n.family.id));
    const boxes: [number, number, number, number][] = pos.filter(p => !focus.size || focus.has(p.n.family.id)).map(p => { const r = this.isNear(z) || ev.has(p.n.family.id) || focus.has(p.n.family.id) ? 9 : 4; return [p.x - r, p.y - r, p.x + r, p.y + r]; }); this.g.font = `18px ${HAND}`;
    if (this.show.districtNames) this.districts().forEach(d => { const p = this.map.project(d.at, z), o = this.spread.get('§' + d.name) ?? [0, 0], w = this.sestoWidth(d) / 2 + 8; boxes.push([p.x + o[0] - w, p.y + o[1] - 18, p.x + o[0] + w, p.y + o[1] + 16]); }); this.g.font = `18px ${HAND}`;
    pos.forEach(p => {
      const must = p.n.family.id === first || kept.includes(p.n.family.id); const names = this.show.familyNames, called = focus.has(p.n.family.id) || (!focus.size && ev.has(p.n.family.id));
      if (!must && (names === 'none' || (focus.size > 0 && !called) || (names === 'near' && !this.isNear(z) && !called))) return;
      const sure = must || (ev.has(p.n.family.id) && !focus.size), w = this.g.measureText(p.n.label).width + 4, h = 19, twin = p.n.family.branches.length ? 8 : 0;
      const spots: Pt[] = [[p.x + 11 + twin, p.y - h / 2], [p.x - 11 - twin - w, p.y - h / 2], [p.x - w / 2, p.y - 12 - h], [p.x - w / 2, p.y + 12], [p.x + 8, p.y - 11 - h], [p.x + 8, p.y + 11], [p.x - 8 - w, p.y - 11 - h], [p.x - 8 - w, p.y + 11]];
      const free = spots.findIndex(([x, y]) => boxes.every(b => x > b[2] || x + w < b[0] || y > b[3] || y + h < b[1]));
      const clash = ([x, y]: Pt): number => [...this.labels].filter(([id, b]) => { const q = pos.find(o => o.n.family.id === id); return !!q && x < q.x + b.x + b.w && x + w > q.x + b.x && y < q.y + b.y + 18 && y + h > q.y + b.y; }).length;
      const i = free < 0 ? (sure ? spots.map(clash).reduce((best, v, k, all) => (v < all[best] ? k : best), 0) : -1) : free; if (i < 0) return;
      const [x, y] = spots[i]; boxes.push([x, y, x + w, y + h]); this.labels.set(p.n.family.id, { x: x - p.x, y: y - p.y, w, side: i });
    });
  }
  private retarget(instant: boolean, dur = 1250): void {
    if (!this.W) return;
    const now = performance.now(), nodes = NODES.map(n => ({ n, s: stateAt(n, this.year) })), top = TOP;
    this.lay = this.small ? layoutTall(nodes, this.W) : layoutParties(nodes, { x: LEFT, y: top, w: this.world[0] - LEFT - 30, h: this.world[1] - top - 26 });
    if (this.lay.tall) this.world = [this.W, Math.max(this.H, this.lay.tall.height)]; this.pan = [clamp(this.pan[0], this.W - this.world[0], 0), clamp(this.pan[1], this.H - this.world[1], 0)];
    let fit = Math.min(19, this.lay.box.h * .86); const room = this.lay.box.w - Math.min(17, this.lay.box.h * .72) - 5; this.g.font = `100px ${HAND}`;
    nodes.forEach(({ n, s }) => { if (s.present && !n.branch) fit = Math.min(fit, room / this.g.measureText(n.label).width * 100); }); this.nameSize = Math.min(19, this.lay.box.h * .86, fit * (this.small ? 1.05 : 1.16));
    nodes.forEach(({ n, s }) => {
      let l = this.live.get(n.key);
      const place = this.lay?.place.get(n.key), parent = n.branch ? this.live.get(n.family.id) : null;
      if (!l) { l = { x: 0, y: 0, ink: 0, fx: 0, fy: 0, fink: 0, tx: 0, ty: 0, tink: 0, t0: 0, dur: 1, bend: 0, look: '', prev: null, sprite: null, state: s, w: 0, h: 0 }; this.live.set(n.key, l); if (place) [l.x, l.y] = place; }
      const was = l.state.present;
      if (s.present && !was && parent) { l.x = parent.x; l.y = parent.y; l.ink = 1; }                       // a branch tears away from its house
      if (!s.present && was && !n.branch) l.ink = Math.min(l.ink, .6);
      let tx = l.x, ty = l.y; if (place) [tx, ty] = place;
      else if (n.branch && !s.present) { const p = this.lay?.place.get(n.family.id); if (p) [tx, ty] = p; }
      const look = [s.party, s.exiled, s.inferred, s.magnate].join();
      const steady = !s.present || look === l.look;
      if (s.present && (look !== l.look || !l.sprite || l.w !== this.lay?.box.w || l.h !== this.lay?.box.h)) {
        l.prev = look !== l.look && l.sprite && !instant ? l.sprite : null; l.w = this.lay?.box.w ?? 90; l.h = this.lay?.box.h ?? 26; l.sprite = this.slip(n, s, l.w, l.h); l.look = look;
      }
      if (!instant && this.view === 'city' && isLocated(n.family) && s.present && (was || n.branch) && s.exiled !== l.state.exiled)
        this.walkers.push({ key: n.key, out: s.exiled, t0: now + hash(n.key + 'w') % 1500, dur: 3000 + hash(n.key) % 1400, color: s.party === 'W' ? PAL.faint : PAL.party[s.party] });
      if (!instant && steady && l.tx === tx && l.ty === ty && l.tink === (s.present ? 1 : 0)) { l.state = s; return; }
      l.fx = l.x; l.fy = l.y; l.fink = l.ink; l.tx = tx; l.ty = ty; l.tink = s.present ? 1 : 0; l.state = s;
      const far = Math.hypot(tx - l.x, ty - l.y); l.bend = (hash(n.key) % 2 ? 1 : -1) * Math.min(60, far * .16);
      l.t0 = now + (instant ? 0 : hash(n.key) % 160); l.dur = instant ? 1 : dur;
      if (instant) { l.x = tx; l.y = ty; l.ink = l.tink; }
      else if (far > 70 && s.present && this.view === 'parties') this.trails.push({ a: [l.x, l.y], b: [tx, ty], bend: l.bend, t0: l.t0, dur: l.dur, color: s.party === 'W' || s.party === 'N' ? PAL.faint : PAL.party[s.party] });
    });
    if (instant) this.walkers = []; else this.moveGrid(now, dur + 250);
    this.computeLabels(); if (instant) this.settleFrame(); this.wake(this.walkers.length ? 6200 : dur + 2600);
  }
  /** The wall stands round the parties that are in the city, wherever they are going. */
  private wallGoal(): Pt { if (this.lay?.tall) { const q = this.lay.cols.filter(c => c.key !== 'X'), e = q[q.length - 1]; return e ? [24, e.y + e.h + 10] : [24, 40]; } const c = this.lay?.cols ?? [], a = c.find(q => q.key !== 'X') ?? c[0], z = c[c.length - 1]; return a ? [a.x - 19, z.x + z.w + 13] : [0, 0]; }
  private moveGrid(now: number, dur: number): void {
    if (!this.lay) return; const sig = JSON.stringify([this.lay.cols.map(c => [c.key, c.x, c.w, c.y, c.h]), this.lay.rows]); if (sig === this.grid.sig) return;
    this.grid = { from: { cols: new Map([...this.cols].map(([k, c]) => [k, { ...c }])), rows: this.rowsLive.map(r => ({ ...r })), wall: [...this.wall] }, t0: now, dur, sig };
  }
  private settleFrame(): void {
    if (!this.lay) return; this.wall = this.wallGoal(); this.grid.sig = ''; this.moveGrid(0, 1); this.cols.clear(); this.lay.cols.forEach(c => this.cols.set(c.key, { x: c.x, w: c.w, y: c.y, h: c.h, a: 1 })); this.rowsLive = this.lay.rows.map(r => ({ ...r }));
    this.mix = this.view === 'city' ? 1 : 0; this.crackTargets().forEach((v, k) => this.cracks.set(k, v));
  }
  /** How far each party has broken from the next: a hairline when the data first dates the split, open once it is war. */
  private crackTargets(): Map<ColumnKey, number> {
    const m = new Map<ColumnKey, number>(), y = this.year;
    this.lay?.cols.forEach((c, i) => { if (!i) return; const prev = this.lay?.cols[i - 1].key; if (prev === 'X' || c.key === 'X' || c.key === 'N' || c.key === 'T') return; m.set(c.key, prev === 'H' ? clamp((y - 1215) / 2, 0, 1) * (y >= 1260 ? 1 : .7) : prev === 'W' || c.key === 'W' ? (y >= 1300 ? (c.key === 'W' ? .3 : 1) : .32) : .7); });
    return m;
  }

  /* ---------- drawing ---------- */
  private slip(n: CardNode, s: NodeState, w: number, h: number): Sprite {
    const d = this.dpr, pad = 5, [c, g] = canvas((w + pad * 2) * d, (h + pad * 2) * d), sh = Math.min(17, h * .72); g.scale(d, d);
    const cited = !s.inferred && s.party !== 'N', room = w - sh - 5, slant = s.exiled ? 'italic ' : ''; let fs = this.nameSize; const sub = n.sub ? ' ' + n.sub : '';
    const width = () => { g.font = `${slant}${fs}px ${HAND}`; const q = g.measureText(n.label).width, a = sub ? q : Math.min(q, room); g.font = `italic ${fs * .8}px ${HAND}`; return [a, sub ? g.measureText(sub).width : 0]; };
    if (sub && this.small) {                                                                  // a narrow slip carries the branch under the name
      const f1 = Math.min(this.nameSize, 16.5), f2 = 12.5, x = pad + sh + 5, y = pad + h / 2; drawShield(g, pad + sh / 2, y, sh, s.party, s); g.fillStyle = cited ? PAL.ink : PAL.faint;
      g.font = `${slant}${f1}px ${HAND}`; const a = Math.min(room, g.measureText(n.label).width); g.fillText(n.label, x, y, room); g.font = `italic ${f2}px ${HAND}`; const b = Math.min(room, g.measureText(n.sub).width); g.fillText(n.sub, x, y + 12, room);
      return { img: c, w: w + pad * 2, h: h + pad * 2, pad, text: Math.max(a, b), base: 10, lead: sh + 5, faded: Array.from({ length: 10 }, () => null) };
    }
    let [a, b] = width(); while (a + b > room && fs > 9.5) { fs -= .5; [a, b] = width(); }
    const x = pad + sh + 5, y = pad + h / 2 + fs * .31; drawShield(g, pad + sh / 2, pad + h / 2, sh, s.party, s);
    g.fillStyle = cited ? PAL.ink : PAL.faint; g.font = `${slant}${fs}px ${HAND}`; g.fillText(n.label, x, y, a + .5); if (cited && !s.exiled) { g.strokeStyle = PAL.ink; g.lineWidth = .25; g.strokeText(n.label, x, y, a + .5); }
    if (sub) { g.font = `italic ${fs * .8}px ${HAND}`; g.fillText(sub, x + a, y); }
    return { img: c, w: w + pad * 2, h: h + pad * 2, pad, text: a + b, base: y - pad - h / 2, lead: sh + 5, faded: Array.from({ length: 10 }, () => null) };
  }

  private wake(ms = 60): void { this.busy = Math.max(this.busy, performance.now() + ms); if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }

  private frame = (now: number): void => {
    this.raf = 0; if (now > this.busy && now - this.last < (this.small ? 90 : 38) && now - this.eventAt > 6500) { this.raf = requestAnimationFrame(this.frame); return; }
    const dt = Math.min(60, now - this.last); this.last = now;
    const k = this.calm ? 1 : 1 - Math.exp(-dt / 260), goal = this.view === 'city' ? 1 : 0;
    const ng = this.isNear(this.map.getZoom()) || this.show.familyNames === 'all' ? 1 : 0; this.near = Math.abs(ng - this.near) < .01 ? ng : this.near + (ng - this.near) * k;
    this.mix = Math.abs(goal - this.mix) < .003 ? goal : this.mix + (goal - this.mix) * (this.calm ? 1 : 1 - Math.exp(-dt / 330));
    if (this.panGoal !== null) { const d = this.panGoal - this.pan[1]; this.pan = [this.pan[0], Math.abs(d) < .6 ? this.panGoal : this.pan[1] + d * (this.calm ? 1 : 1 - Math.exp(-dt / 170))]; if (Math.abs(d) < .6) this.panGoal = null; else this.busy = Math.max(this.busy, now + 80); }
    else if (this.glide) { const y = clamp(this.pan[1] + this.glide * dt, this.H - this.world[1], 0); if (y === this.pan[1]) this.glide = 0; this.pan = [this.pan[0], y]; this.glide *= Math.exp(-dt / 340); if (Math.abs(this.glide) < .015) this.glide = 0; else this.busy = Math.max(this.busy, now + 80); }
    if (this.lay?.tall && this.onSection) { const c = [...this.lay.cols].reverse().find(q => q.y + this.pan[1] < this.H * .3) ?? this.lay.cols[0]; if (c && c.key !== this.section) { this.section = c.key; this.onSection(c.key); } }
    this.live.forEach(l => { const t = clamp((now - l.t0) / l.dur), e = ease(t), bx = -(l.ty - l.fy), by = l.tx - l.fx, d = Math.hypot(bx, by) || 1, s = Math.sin(Math.PI * e) * l.bend; l.x = l.fx + (l.tx - l.fx) * e + bx / d * s; l.y = l.fy + (l.ty - l.fy) * e + by / d * s; l.ink = l.fink + (l.tink - l.fink) * (l.tink < l.fink ? clamp(t * 2.2) : e); if (t >= 1) l.prev = null; });
    if (this.lay) {
      const f = this.grid.from, e = ease(clamp((now - this.grid.t0) / this.grid.dur)), mid = (a: number, b: number): number => a + (b - a) * e;
      this.lay.cols.forEach(c => { const q = f.cols.get(c.key); this.cols.set(c.key, q ? { x: mid(q.x, c.x), w: mid(q.w, c.w), y: mid(q.y, c.y), h: mid(q.h, c.h), a: mid(q.a, 1) } : { x: c.x, w: c.w, y: c.y, h: c.h, a: clamp(e * 2 - 1) }); });
      f.cols.forEach((q, key) => { if (this.lay?.cols.some(c => c.key === key)) return; const a = q.a * (1 - clamp(e * 2)); if (a < .02) this.cols.delete(key); else this.cols.set(key, { ...q, a }); });
      this.rowsLive = this.lay.rows.map((r, i) => { const q = f.rows[i] ?? r; return { y: mid(q.y, r.y), h: mid(q.h, r.h) }; });
      const wg = this.wallGoal(); this.wall = [mid(f.wall[0], wg[0]), mid(f.wall[1], wg[1])];
      const goalCracks = this.crackTargets(), kc = this.calm ? 1 : 1 - Math.exp(-dt / 700);
      goalCracks.forEach((v, key) => { const c = this.cracks.get(key) ?? 0; this.cracks.set(key, c + (v - c) * kc); }); this.cracks.forEach((v, key) => { if (goalCracks.has(key)) return; const c = v * (this.calm ? 0 : Math.exp(-dt / 180)); if (c < .02) this.cracks.delete(key); else this.cracks.set(key, c); });
    }
    this.draw(now);
    const still = this.small && this.view === 'parties' && now - this.eventAt > 6500;                                   // a phone at rest should rest
    if (now < this.busy || (!this.calm && !document.hidden && !still) || Math.abs(goal - this.mix) > .001 || this.near !== ng) this.raf = requestAnimationFrame(this.frame);
  };

  private draw(now: number): void {
    const g = this.g, m = this.mix; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.W, this.H);
    if (m < .99) this.gridLayer(g, 1 - m);
    if (m > .01) { g.save(); g.globalAlpha = m; this.drawCity(g, now); g.restore(); }
    // ink trails: wet where the family has just been, dry and gone a moment later
    if (m < .5) this.trails = this.trails.filter(t => {
      const head = ease(clamp((now - t.t0) / t.dur)), tail = ease(clamp((now - t.t0 - 380) / (t.dur + 1500))); if (tail >= .995) return false; if (head <= 0) return true;
      const at = (e: number): Pt => { const bx = -(t.b[1] - t.a[1]), by = t.b[0] - t.a[0], d = Math.hypot(bx, by) || 1, s = Math.sin(Math.PI * e) * t.bend; return [t.a[0] + (t.b[0] - t.a[0]) * e + bx / d * s, t.a[1] + (t.b[1] - t.a[1]) * e + by / d * s]; };
      g.save(); g.translate(...this.pan); g.strokeStyle = t.color; g.lineCap = 'round'; const n = 22;
      for (let i = 0; i < n; i++) { const u = tail + (head - tail) * i / n, v = tail + (head - tail) * (i + 1) / n; g.globalAlpha = .34 * (i / n) * (1 - m) * (1 - tail); g.lineWidth = .8 + 3.4 * i / n; g.beginPath(); g.moveTo(...at(u)); g.lineTo(...at(v)); g.stroke(); }
      g.restore(); return true;
    }); else this.trails = [];
    this.drawTies(g); this.drawSestoNames(g); this.drawNodes(g, now); this.drawWalkers(g, now);
  }

  private pos(n: CardNode, l: Live): Pt {
    const a: Pt = [l.x + this.pan[0], l.y + this.pan[1]]; if (this.mix < .002 || !isLocated(n.family)) return a;
    const b = this.screen(n.key, [n.family.lat as number, n.family.lng as number]), e = ease(this.mix); return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
  }

  /** The wall, rows and tears are only redrawn while they move. */
  private gridLayer(g: Ctx, alpha: number): void {
    const now = performance.now(), sig = [this.W, this.H, this.dpr, this.pan, JSON.stringify(this.pick), this.show.kept.join(), [...this.cols].map(([k, c]) => `${k}${c.x.toFixed(1)},${c.w.toFixed(1)},${c.y.toFixed(1)},${c.h.toFixed(1)},${c.a.toFixed(2)}`), this.rowsLive.map(r => r.y.toFixed(1)), [...this.cracks].map(([k, v]) => k + v.toFixed(3)), this.wall.map(v => v.toFixed(1)), [...this.live.values()].some(l => now < l.t0 + l.dur + 60) ? now : 0].join('|');
    if (sig !== this.gridSig) {
      this.gridSig = sig; const c = this.gridCanvas; c.width = this.ink.width; c.height = this.ink.height; const q = c.getContext('2d') as Ctx; q.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); q.translate(...this.pan); this.drawGrid(q);
    }
    g.save(); g.globalAlpha = alpha; g.drawImage(this.gridCanvas, 0, 0, this.W, this.H); g.restore();
  }
  private drawGrid(g: Ctx): void {
    const cols = [...this.cols.entries()].sort((a, b) => a[1].x - b[1].x), A = g.globalAlpha, bottom = this.world[1] - 9, first = this.lay?.cols.find(c => c.key !== 'X')?.key; if (!cols.length) return;
    if (this.lay?.tall) { this.drawTall(g, cols, A); this.drawThreads(g, A); return; }
    const [wl, wr] = this.wall; this.drawWall(g, wl, 9, wr, bottom, A, this.cols.get('X')?.a ?? 0);
    g.textBaseline = 'alphabetic';
    this.rowsLive.forEach((r, i) => {
      if (i) { trace(g, penPath([[14, r.y - 10], [wr - 14, r.y - 10]], 90 + i, 1.5, 34)); g.strokeStyle = PAL.ink; g.lineWidth = 1; g.globalAlpha = A * .32; g.stroke(); }
      g.globalAlpha = A * .9; g.fillStyle = PAL.ink; g.font = `italic 18px ${HAND}`; const words = CLASS_NAME[i].split(' '); words.forEach((w, k) => g.fillText(k ? w : w[0].toUpperCase() + w.slice(1), 8, r.y + r.h / 2 + 5 + (k - (words.length - 1) / 2) * 18));
    });
    cols.forEach(([key, c]) => {
      const n = this.lay?.cols.find(q => q.key === key)?.count ?? 0, wide = c.w > 200; g.globalAlpha = A * c.a; g.fillStyle = PAL.ink;
      const name = key === 'X' ? (wide ? 'Outside the walls' : 'Outside') : key === 'N' ? 'Not researched yet' : key === 'T' ? 'Neutral' : key === 'G' ? 'Guelphs' : key === 'H' ? 'Ghibellines' : key === 'W' ? (wide ? 'White Guelphs' : 'Whites') : wide ? 'Black Guelphs' : 'Blacks';
      let fs = 26; g.font = `${fs}px ${HAND}`; let tw = g.measureText(name).width; while (tw > c.w - 4 && fs > 13) { fs--; g.font = `${fs}px ${HAND}`; tw = g.measureText(name).width; }
      g.fillText(name, c.x + 2, 42); if (n && tw + 32 < c.w) { g.font = `italic 17px ${HAND}`; g.globalAlpha = A * c.a * .75; g.fillText(String(n), c.x + tw + 11, 42); }
      if (key === 'X' || (key === first && !this.cracks.has(key))) return; const x = c.x - 14;
      if (key === 'N' || key === 'T') { trace(g, penPath([[x, 24], [x, bottom - 14]], 7, 1.6, 30)); g.strokeStyle = PAL.ink; g.lineWidth = 1; g.globalAlpha = A * c.a * .4; g.stroke(); } else this.drawRip(g, x, bottom + 4, this.cracks.get(key) ?? 0, hash(key + 'crack'), A * c.a);
    });
    this.drawThreads(g, A);
  }
  /** The thread between branches of one house. */
  private drawThreads(g: Ctx, A: number): void {
    const focus = this.pickedFamilies();
    NODES.filter(n => !n.branch && n.family.branches.length && (!focus.size || focus.has(n.family.id))).forEach(n => {
      const b = n.family.branches.map(q => this.live.get(q.id)).filter((l): l is Live => !!l && l.ink > .3);
      for (let i = 1; i < b.length; i++) { const a = b[0], c = b[i], ax = a.x - a.w / 2 + 8, cx = c.x - c.w / 2 + 8, y = (a.y + c.y) / 2 + 16 + Math.min(26, Math.abs(ax - cx) * .1); g.beginPath(); g.moveTo(ax, a.y + 10); g.quadraticCurveTo((ax + cx) / 2, y + 10, cx, c.y + 10); g.setLineDash([1, 5]); g.lineCap = 'round'; g.lineWidth = 1.7; g.strokeStyle = PAL.ink; g.globalAlpha = A * .55 * Math.min(a.ink, c.ink); g.stroke(); g.setLineDash([]); }
    });
    g.globalAlpha = A;
  }
  /** The same city on a tall sheet: parties one below the other, tears across, the gate at the foot. */
  private drawTall(g: Ctx, cols: [ColumnKey, ColLive][], A: number): void {
    const [top, end] = this.wall, W = this.W, first = this.lay?.cols[0]?.key, lay = this.lay as PartyLayout, age = ease(clamp((performance.now() - this.grid.t0) / Math.max(1, this.grid.dur))); this.drawWall(g, 9, top, W - 9, end, A, this.cols.get('X')?.a ?? 0, true);
    g.textBaseline = 'alphabetic';
    cols.forEach(([key, c]) => {
      const n = lay.cols.find(q => q.key === key)?.count ?? 0, name = { X: 'Outside the walls', N: 'Not researched yet', T: 'Neutral', G: 'Guelphs', H: 'Ghibellines', W: 'White Guelphs', B: 'Black Guelphs' }[key];
      g.globalAlpha = A * c.a; g.fillStyle = PAL.ink; g.font = `25px ${HAND}`; g.fillText(name, c.x + 1, c.y + 29); const w = g.measureText(name).width; if (n) { g.font = `italic 17px ${HAND}`; g.globalAlpha = A * c.a * .75; g.fillText(String(n), c.x + w + 10, c.y + 29); }
      if (key === 'X' || key === first) return; const y = c.y - 10;
      if (key === 'N' || key === 'T') { trace(g, penPath([[20, y], [W - 20, y]], 7, 1.6, 30)); g.strokeStyle = PAL.ink; g.lineWidth = 1; g.globalAlpha = A * c.a * .4; g.stroke(); }
      else { g.save(); g.transform(0, 1, 1, 0, 0, 0); this.drawRip(g, y, W, this.cracks.get(key) ?? 0, hash(key + 'crack'), A * c.a); g.restore(); }
    });
    lay.tall?.marks.forEach(q => {
      const y = q.y + 13, label = CLASS_NAME[q.cls]; g.globalAlpha = A * .8 * age * (this.cols.get(q.key)?.a ?? 1); g.fillStyle = PAL.faint; g.font = `italic 15.5px ${HAND}`; g.fillText(label, 23, y); const w = g.measureText(label).width;
      trace(g, penPath([[31 + w, y - 4], [W - 25, y - 4]], q.cls + 40, 1, 30)); g.strokeStyle = PAL.ink; g.lineWidth = .9; g.globalAlpha *= .4; g.stroke();
    });
    g.globalAlpha = A;
  }
  /** The città fracta: the parchment itself tears between the parties, and the dark table shows through. */
  private drawRip(g: Ctx, x: number, bottom: number, s: number, seed: number, A: number): void {
    if (s < .02) return; const r = rng(seed), L_: Pt[] = [], R_: Pt[] = [], fl: Pt[] = [], fr: Pt[] = [], end = bottom * clamp(s * 1.5), n = 34, open = 1 + s * 9;
    for (let i = 0; i <= n; i++) {
      const y = 4 + (end - 4) * i / n, w = open * (.4 + r() * .7) * Math.sin(Math.PI * clamp(i / n * .9 + .1)) ** .5, q = x + (r() - .5) * 11;
      L_.push([q - w / 2, y]); R_.push([q + w / 2, y]); fl.push([q - w / 2 - 1.5 - r() * 3.6 * s, y + r() * 4]); fr.push([q + w / 2 + 1.5 + r() * 3.6 * s, y + r() * 4]);
    }
    const line = (pts: Pt[], start: boolean) => pts.forEach((t, i) => (i || !start ? g.lineTo(...t) : g.moveTo(...t)));
    g.save(); g.beginPath(); line(fl, true); line([...fr].reverse(), false); g.closePath(); g.globalAlpha = A; g.strokeStyle = 'rgba(70,42,12,.16)'; g.lineWidth = 7; g.stroke(); g.lineWidth = 3; g.stroke(); g.fillStyle = '#f7ecca'; g.fill(); g.restore();
    g.beginPath(); line(L_, true); line([...R_].reverse(), false); g.closePath(); g.globalAlpha = A; g.fillStyle = PAL.table; g.fill();
  }
  /** Florence inside its wall. Whoever is driven out stands beyond the gate. */
  private drawWall(g: Ctx, x0: number, y0: number, x1: number, y1: number, A: number, gate: number, foot = false): void {
    const t = 7, m = 4.5, pitch = 15, side = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number): void => {
      const len = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / len, dy = (by - ay) / len, n = Math.max(1, Math.round(len / pitch)), st = len / n;
      g.beginPath(); g.moveTo(ax, ay);
      for (let i = 0; i < n; i++) { const a = i * st + st * .22, b = i * st + st * .78; ([[a, 0], [a, m], [b, m], [b, 0]] as Pt[]).forEach(([q, o]) => g.lineTo(ax + dx * q + nx * o, ay + dy * q + ny * o)); }
      g.lineTo(bx, by); g.lineTo(bx - nx * t, by - ny * t); g.lineTo(ax - nx * t, ay - ny * t); g.closePath(); g.fillStyle = '#efdfb4'; g.fill(); g.stroke();
      for (let i = 0; i < len; i += 11) { g.moveTo(ax + dx * i - nx * t * .5, ay + dy * i - ny * t * .5); g.lineTo(ax + dx * (i + 5) - nx * t * .5, ay + dy * (i + 5) - ny * t * .5); } g.save(); g.globalAlpha = A * .3; g.stroke(); g.restore();
    };
    g.save(); g.globalAlpha = A; g.strokeStyle = PAL.ink; g.lineWidth = 1.1; g.lineJoin = 'miter'; 
    side(x0, y0, x1, y0, 0, -1); side(x1, y0, x1, y1, 1, 0); side(x1, y1, x0, y1, 0, 1); side(x0, y1, x0, y0, -1, 0);
    const tower = (x: number, foot: number, w: number, h: number): void => {                   // a Florentine tower, seen from the front
      const t = foot - h, c = w / 2 + 2.5, k = (c * 2) / 5; g.beginPath(); g.moveTo(x - w / 2, foot); g.lineTo(x - w / 2, t + 9); g.lineTo(x - c, t + 6); for (let i = 0; i < 5; i++) { const l = x - c + i * k, y = i % 2 ? t + 3.6 : t; g.lineTo(l, y); g.lineTo(l + k, y); } g.lineTo(x + c, t + 6); g.lineTo(x + w / 2, t + 9); g.lineTo(x + w / 2, foot); g.closePath(); g.fillStyle = '#f0e1b8'; g.fill(); g.stroke();
      g.save(); g.shadowBlur = 0; g.fillStyle = PAL.ink; g.beginPath(); g.roundRect(x - 1.5, t + 13, 3, 6, [2, 2, 0, 0]); g.fill(); g.globalAlpha = A * .4; g.lineWidth = .7; g.beginPath(); for (let i = t + 22, r = 0; i < foot - 2; i += 4.5, r++) { g.moveTo(x - w / 2 + 2 + (r % 2) * 3, i); g.lineTo(x - w / 2 + 6 + (r % 2) * 3, i); } for (let i = 0; i < 5; i++) { g.moveTo(x + w / 2 - 1 - i * 1.3, t + 11 + i * .5); g.lineTo(x + w / 2 - 1 - i * 1.3, foot - 1); } g.stroke(); g.restore();
    };
    const w = x1 - x0, gy = y0 + (y1 - y0) * .5;
    (foot ? [.2, .8] : [.34, .67]).forEach(f => { tower(x0 + w * f, y0 + 7, 13, 24); tower(x0 + w * f, y1 + 2, 13, 24); }); [x0 + 2, x1 - 2].forEach(x => { tower(x, y0 + 14, 17, 34); tower(x, y1 + 3, 17, 34); });
    if (foot) { const c = (x0 + x1) / 2; if (gate > .02) { g.save(); g.globalAlpha = A * gate; g.fillStyle = PAL.table; g.beginPath(); g.roundRect(c - 12, y1 - 12, 24, 20, [10, 10, 0, 0]); g.fill(); g.restore(); } tower(c - 21, y1 + 6, 14, 34); tower(c + 21, y1 + 6, 14, 34); g.restore(); return; }
    if (gate > .02) { g.save(); g.globalAlpha = A * gate; g.shadowBlur = 0; g.fillStyle = PAL.table; g.beginPath(); g.roundRect(x0 - 6, gy - 11, 15, 25, [7, 7, 0, 0]); g.fill(); g.restore(); } tower(x0 + 1, gy - 13, 14, 32); tower(x0 + 1, gy + 41, 14, 27); g.restore();
  }

  private drawCity(g: Ctx, now: number): void {
    const A = g.globalAlpha, sat = this.base === 'satellite', pt = (ll: [number, number]): Pt => { if (this.zoomAnim) return this.zoomed(ll); const q = this.map.latLngToContainerPoint(ll); return [q.x, q.y]; };
    if (!sat) {                                                                               // the Arno, washed in blue, with the water moving
      const [north, south] = BANKS.map(b => b.map(pt)); g.save(); if (this.base === 'compare') { g.beginPath(); g.rect(0, 0, this.W * this.curtain, this.H); g.clip(); }
      const ex = (lng: number): number => pt([43.77, lng])[0], wash = g.createLinearGradient(ex(11.2225), 0, ex(11.2775), 0); [[0, 0], [.12, 1], [.88, 1], [1, 0]].forEach(([o, v]) => wash.addColorStop(o, `rgba(34,70,143,${v * .24})`)); trace(g, [...north, ...[...south].reverse()], true); g.fillStyle = wash; g.globalAlpha = A; g.fill(); g.clip();
      const at = (b: Pt[], u: number): Pt => { const k = u * (b.length - 1), i = Math.min(b.length - 2, Math.floor(k)), f = k - i; return [b[i][0] + (b[i + 1][0] - b[i][0]) * f, b[i][1] + (b[i + 1][1] - b[i][1]) * f]; };
      g.strokeStyle = PAL.lapis; g.lineWidth = 1.2; g.lineCap = 'round';
      for (let i = 0; i < 150; i++) { const u = 1 - ((i * .6180339 + (this.calm ? 0 : now / 210000)) % 1), v = .12 + .76 * ((i * .7548776) % 1), P = at(north, u), Q = at(south, u), x = P[0] + (Q[0] - P[0]) * v, y = P[1] + (Q[1] - P[1]) * v; if (x < Math.max(-20, ex(11.226)) || x > Math.min(this.W + 20, ex(11.273))) continue; const w = 7 + i % 5; g.globalAlpha = A * (.35 + .3 * Math.sin(now / 900 + i)); g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - 3.4, x, y); g.quadraticCurveTo(x + w / 2, y + 3.4, x + w, y); g.stroke(); }
      g.restore();
    }
    const sel = this.pick?.kind === 'sesto' ? this.pick.name : null; g.lineJoin = 'round';
    this.districts().forEach(s => {                                                                       // each sesto coloured along its border, as hand-tinted maps are
      const pts = s.pts.map(pt), on = s.name === sel, hot = s.name === this.hoverSesto, path = (): void => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); };
      g.save(); path(); g.clip(); if (sel && !on) { g.globalAlpha = A * .45; g.fillStyle = PAL.sheet; g.fill(); } if (on || hot) { g.globalAlpha = A * .2; g.fillStyle = s.color; g.fill(); }
      g.strokeStyle = s.color; [[15, .16], [6, .3]].forEach(([w, a]) => { path(); g.lineWidth = w * (on ? 1.5 : 1); g.globalAlpha = A * a * (sat ? 1.8 : 1.15); g.stroke(); }); g.restore();
      path(); if (sat) { g.globalAlpha = A * .8; g.strokeStyle = PAL.pale; g.lineWidth = 3.6; g.stroke(); } g.globalAlpha = A * .85; g.strokeStyle = PAL.ink; g.lineWidth = on ? 2.2 : 1.2; g.setLineDash([1.5, 5]); g.lineCap = 'round'; g.stroke(); g.setLineDash([]);
    });
    if (this.base === 'compare') { const x = this.W * this.curtain; g.globalAlpha = A; g.fillStyle = PAL.ink; g.fillRect(x - 1, 0, 2, this.H); }
    g.globalAlpha = A;
  }
  /** Walks with the names: ink with a breath of parchment behind it, so it reads over the engraving. */
  private write(g: Ctx, text: string, x: number, y: number, halo = 5, color = PAL.ink): void { g.lineJoin = 'round'; g.strokeStyle = PAL.pale; g.lineWidth = halo; const a = g.globalAlpha; g.globalAlpha = a * .5; g.lineWidth = halo * 1.9; g.strokeText(text, x, y); g.globalAlpha = a * .92; g.lineWidth = halo; g.strokeText(text, x, y); g.globalAlpha = a; g.fillStyle = color; g.fillText(text, x, y); }
  /** Driven out, or coming home: the name leaves its house and walks through the walls, its ink drying behind it. */
  private drawWalkers(g: Ctx, now: number): void {
    if (this.view !== 'city') { this.walkers = []; return; }
    const c = this.map.latLngToContainerPoint([43.7702, 11.2555]), reach = Math.hypot(this.W, this.H) * .56; g.textAlign = 'center';
    this.walkers = this.walkers.filter(w => {
      const n = NODES.find(q => q.key === w.key), t = clamp((now - w.t0) / w.dur); if (!n || t >= 1) return false; if (t <= 0) return true;
      const [hx, hy] = this.screen(w.key, [n.family.lat as number, n.family.lng as number]), a = Math.atan2(hy - c.y, hx - c.x) + ((hash(w.key) % 100) / 100 - .5) * .7, ex = c.x + Math.cos(a) * reach, ey = c.y + Math.sin(a) * reach, d = Math.hypot(ex - hx, ey - hy) || 1, sway = (hash(w.key) % 2 ? 1 : -1) * 26;
      const at = (q: number): Pt => { const u = w.out ? q * q * (1.6 - .6 * q) : 1 - (1 - (1 - q) * (1 - q)), v = clamp(u), b = Math.sin(v * Math.PI * 2.2) * sway * Math.min(1, v * 3); return [hx + (ex - hx) * v - (ey - hy) / d * b, hy + (ey - hy) * v + (ex - hx) / d * b]; };
      const [x, y] = at(t), show = Math.min(1, t * 6, (1 - t) * 5); g.strokeStyle = w.color; g.lineCap = 'round';
      for (let i = 0; i < 16; i++) { g.globalAlpha = show * .6 * (1 - i / 16); g.lineWidth = 3.4 * (1 - i / 16) + .4; g.beginPath(); g.moveTo(...at(clamp(t - i * .016))); g.lineTo(...at(clamp(t - (i + 1) * .016))); g.stroke(); }
      g.font = `italic 19px ${HAND}`; g.globalAlpha = show; this.write(g, n.sub ? `${n.label} ${n.sub}` : n.label, x, y - 7); return true;
    });
    g.textAlign = 'left'; g.globalAlpha = 1;
  }
  private drawSestoNames(g: Ctx): void {
    const A = clamp((this.mix - .5) * 2), sel = this.pick?.kind === 'sesto' ? this.pick.name : null; if (A <= 0) return;
    if (!this.show.districtNames) return;
    this.districts().forEach(d => {
      const s = d.name, [x, y] = this.districtAt(d), im = this.emblems.get(s), [name, sub] = this.sestoText(d), w = this.sestoWidth(d), x0 = x - w / 2, on = s === sel || s === this.hoverSesto, lead = im ? 29 : 0; g.globalAlpha = A;
      if (im?.complete && im.naturalWidth) g.drawImage(im, x0, y - 15, 23, 23 * im.naturalHeight / im.naturalWidth); g.font = `${this.small ? 18 : 21}px ${HAND}`; this.write(g, name, x0 + lead, y + 4, 5);
      if (on) { trace(g, penPath([[x0 + lead, y + 9], [x0 + w, y + 8]], hash(s), 1, 18)); g.strokeStyle = d.color; g.lineWidth = 2.4; g.stroke(); g.font = `italic 16px ${FELL}`; this.write(g, sub, x0 + lead, y + 26, 4); }
    });
    g.globalAlpha = 1;
  }
  private zoomed(ll: [number, number]): Pt {
    // during a zoom the outlines travel with the nearest anchors: solve the same scale and shift
    const z = this.zoomAnim as NonNullable<typeof this.zoomAnim>, ks = ['§Oltrarno', '§Porta San Piero'], f = ks.map(k => z.from.get(k) as Pt), t = ks.map(k => z.to.get(k) as Pt);
    const q = this.map.latLngToContainerPoint(ll), sc = (t[1][0] - t[0][0]) / (f[1][0] - f[0][0]), e = 1 - Math.pow(1 - clamp((performance.now() - z.t0) / 250), 3), to: Pt = [t[0][0] + (q.x - f[0][0]) * sc, t[0][1] + (q.y - f[0][1]) * sc];
    return [q.x + (to[0] - q.x) * e, q.y + (to[1] - q.y) * e];
  }

  private liveOf(id: string): { n: CardNode; l: Live } | null {
    const f = FAMILY.get(id); if (!f || f.external) return null;
    for (const n of NODES) if (n.family === f) { const l = this.live.get(n.key); if (l && l.state.present) return { n, l }; } return null;
  }
  private drawTies(g: Ctx): void {
    const y = this.year, p = this.pick, city = this.mix > .5, ev = STEPS[this.step].event, focus = this.followed().length > 0;
    const settle = city ? clamp((this.mix - .8) * 5) : 1; if (settle <= 0) return;
    const mode = this.show.ties; if (mode === 'none') return;
    const follow = this.followed(), all = this.ties(); let list: Tie[];
    if (this.show.between && this.show.kept.length > 1) { const k = [...this.show.kept, ...(p?.kind === 'family' ? [p.id] : [])]; list = all.filter(t => k.includes(t.a) && k.includes(t.b)); }
    else if (follow.length) list = all.filter(t => follow.includes(t.a) || follow.includes(t.b));
    else if (city && mode === 'districts') { this.drawSestoTies(g, all, settle); return; }
    else if (city && p?.kind === 'sesto') list = all.filter(t => [t.a, t.b].some(i => { const f = FAMILY.get(i); return f && districtOf(f, this.show.division) === p.name; }));
    else if (mode === 'all') list = all;
    else list = ev && !city ? all.filter(t => t.year === y && ev.families.includes(t.a) && ev.families.includes(t.b)) : [];
    const seen = new Map<string, number>();
    list.forEach(t => {
      const a = this.liveOf(t.a), b = this.liveOf(t.b); if (!a || !b || (!focus && (!this.wanted(a.n, a.l.state) || !this.wanted(b.n, b.l.state))) || (city && (!isLocated(a.n.family) || !isLocated(b.n.family)))) return;
      const key = [t.a, t.b].sort().join(), k = seen.get(key) ?? 0; seen.set(key, k + 1);
      const from = (q: { n: CardNode; l: Live }): Pt => { const [x, y] = this.pos(q.n, q.l); return city ? [x, y] : [x - q.l.w / 2 + 7, y]; }, P = from(a), Q = from(b), hot = focus || t.year === y;
      this.tie(g, P, Q, t, (.16 + k * .13) * (hash(key) % 2 ? 1 : -1), settle * (city ? (hot ? .95 : .55) : focus ? .85 : .55), hot);
    });
  }
  private drawSestoTies(g: Ctx, list: Tie[], a: number): void {
    const n = new Map<string, number>(), sel = this.pick?.kind === 'sesto' ? this.pick.name : null;
    list.forEach(t => { const x = FAMILY.get(t.a), y = FAMILY.get(t.b), s = x && districtOf(x, this.show.division), q = y && districtOf(y, this.show.division); if (s && q && s !== q && (!sel || s === sel || q === sel)) { const k = [s, q].sort().join('|'); n.set(k, (n.get(k) ?? 0) + 1); } });
    const top = Math.max(1, ...n.values());
    [...n.entries()].sort((x, y) => x[1] - y[1]).forEach(([k, c]) => {
      const [s, q] = k.split('|'), at = (name: string): Pt => { const d = DISTRICTS.find(z => z.name === name) as District; return this.districtAt(d); }, A = at(s), B = at(q), C: Pt = [(A[0] + B[0]) / 2 - (B[1] - A[1]) * .17, (A[1] + B[1]) / 2 + (B[0] - A[0]) * .17], w = 1.6 + 6 * c / top;
      ([[w + 5, PAL.pale, .8], [w, PAL.lapis, .85]] as [number, string, number][]).forEach(([lw, col, al]) => { g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...C, ...B); g.lineWidth = lw; g.strokeStyle = col; g.globalAlpha = al * a; g.lineCap = 'round'; g.stroke(); });
      const X = (A[0] + 2 * C[0] + B[0]) / 4, Y = (A[1] + 2 * C[1] + B[1]) / 4; g.globalAlpha = a; g.beginPath(); g.arc(X, Y, 12, 0, 7); g.fillStyle = PAL.pale; g.fill(); g.lineWidth = 1.6; g.strokeStyle = PAL.lapis; g.stroke(); g.fillStyle = PAL.ink; g.font = `18px ${FELL}`; g.textAlign = 'center'; g.fillText(String(c), X, Y + 5.5); g.textAlign = 'left';
    });
    g.globalAlpha = 1;
  }
  /** Each kind of tie has its own hand, so it reads without the colour. */
  private tie(g: Ctx, P: Pt, Q: Pt, t: Tie, bulge: number, a: number, hot: boolean): void {
    const type = t.type, C: Pt = [(P[0] + Q[0]) / 2 - (Q[1] - P[1]) * bulge, (P[1] + Q[1]) / 2 + (Q[0] - P[0]) * bulge], len = Math.hypot(Q[0] - P[0], Q[1] - P[1]), n = Math.max(6, Math.round(len / 7));
    const at = (t: number, off = 0): Pt => { const u = 1 - t, x = u * u * P[0] + 2 * u * t * C[0] + t * t * Q[0], y = u * u * P[1] + 2 * u * t * C[1] + t * t * Q[1], dx = 2 * u * (C[0] - P[0]) + 2 * t * (Q[0] - C[0]), dy = 2 * u * (C[1] - P[1]) + 2 * t * (Q[1] - C[1]), d = Math.hypot(dx, dy) || 1; return [x - dy / d * off, y + dx / d * off]; };
    const run = (off: (i: number) => number): void => { g.beginPath(); for (let i = 0; i <= n; i++) { const q = at(i / n, off(i)); if (i) g.lineTo(...q); else g.moveTo(...q); } };
    const col = PAL.tie[type], w = hot ? 2.3 : 1.5; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = a * .85; g.strokeStyle = PAL.pale; g.lineWidth = w + 5; run(() => 0); g.stroke(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w;
    if (isPeace(t)) { run(() => 0); g.stroke(); const m = at(.5); g.beginPath(); g.arc(m[0], m[1], 5.5, 0, 7); g.fillStyle = PAL.pale; g.fill(); g.stroke(); }
    else if (type === 'vendetta') { run(i => (i && i < n ? (i % 2 ? 3.4 : -3.4) : 0)); g.stroke(); }
    else if (type === 'consorteria') { [-2.3, 2.3].forEach(o => { run(() => o); g.stroke(); }); }
    else if (type === 'marriage') { [1, -1].forEach(o => { run(i => o * 3 * Math.sin(i * .9)); g.stroke(); }); }
    else if (type === 'economic') { g.setLineDash([1, 7]); g.lineWidth = w + 2; run(() => 0); g.stroke(); g.setLineDash([]); }
    else { run(() => 0); g.stroke(); }
    g.globalAlpha = 1;
  }

  private drawNodes(g: Ctx, now: number): void {
    const m = ease(this.mix), ev = STEPS[this.step].event, focus = this.pickedFamilies(), dim = focus.size > 0, sel = this.pick?.kind === 'family' ? this.pick.id : null;
    const order = NODES.filter(n => (this.live.get(n.key)?.ink ?? 0) > .01).sort((a, b) => Number(focus.has(a.family.id)) - Number(focus.has(b.family.id)));
    order.forEach(n => {
      const l = this.live.get(n.key) as Live, id = n.family.id, [px, py] = this.pos(n, l), here = isLocated(n.family), want = this.wanted(n, l.state); if (this.small && m < .002 && (py < -40 || py > this.H + 40)) return; const faint = !want && !focus.has(id) ? (m > .5 ? 0 : .13) : dim && !focus.has(id) ? .28 : 1, hot = ev?.families.includes(id) ?? false, on = id === sel || id === this.hover || this.show.kept.includes(id); if (faint === 0) return;
      const seed = hash(n.key) % 628 / 100, live = this.calm || this.small ? 0 : 1 - m, x = px + Math.sin(now / 1900 + seed) * 1.3 * live, y = py + Math.cos(now / 2300 + seed * 1.7) * .9 * live;   // wet ink never quite sits still
      const nameA = here ? clamp(1 - m * 1.6) : clamp(1 - m * 2.4), signA = here ? clamp((m - .35) * 2) : 0;
      if (hot && want && !this.calm && l.ink > .5) {                                                                                                   // who is in this scene
        const age = now - this.eventAt, cx = signA > .5 || !l.sprite ? x : x - l.w / 2 + l.sprite.lead / 2 - 2; for (let i = 0; i < 3; i++) { const t = (age - i * 900) / 2100; if (t <= 0 || t >= 1) continue; g.globalAlpha = (1 - t) * .8 * faint; g.strokeStyle = PAL.ink; g.lineWidth = 2.6 * (1 - t) + .4; g.beginPath(); g.arc(cx, y, 9 + t * 24, 0, 7); g.stroke(); }
      }
      if (nameA > 0 && l.sprite) {
        const s = l.sprite, t = clamp((now - l.t0) / l.dur), left = x - l.w / 2 + s.lead, right = left + s.text, by = y + s.base + 5;
        if (id === sel || this.show.kept.includes(id)) { g.globalAlpha = nameA * .5; g.strokeStyle = PAL.gold; g.lineWidth = l.h * .74; g.lineCap = 'round'; trace(g, penPath([[left + 4, y + 1], [right - 3, y]], hash(n.key), 1.4, 26)); g.stroke(); }
        g.globalAlpha = nameA * faint;
        if (l.prev) { if (t < .75) { g.globalAlpha *= 1 - t / .75; g.drawImage(soaked(l.prev, 1 - t * .6), x - s.w / 2, y - s.h / 2, l.prev.w, l.prev.h); g.globalAlpha = nameA * faint; } g.drawImage(soaked(s, clamp(t * 1.3)), x - s.w / 2, y - s.h / 2, s.w, s.h); }
        else g.drawImage(soaked(s, l.ink), x - s.w / 2, y - s.h / 2, s.w, s.h);
        if ((on || (hot && want)) && l.ink > .9) { g.globalAlpha = nameA; g.strokeStyle = on ? PAL.lapis : PAL.ink; g.lineWidth = on ? 2.4 : 1.7; trace(g, penPath([[left, by], [right, by - 1]], hash(n.key + 'u'), .9, 15)); g.stroke(); }
      }
      if (signA > 0 && l.ink > .05) {
        const quiet = l.state.party === 'N', big = on || hot || focus.has(id), h = (id === sel ? 23 : on || hot ? 19 : big ? 15 : (quiet ? 10 : 15) * (.55 + .45 * this.near)), dot = big ? 0 : 1 - this.near; g.globalAlpha = signA * faint * l.ink; 
        if (dot < 1) { g.globalAlpha *= 1 - dot; g.beginPath(); g.arc(x, y, h * .78, 0, 7); g.fillStyle = 'rgba(242,228,189,.75)'; g.fill(); drawShield(g, x, y, h, l.state.party, l.state); }
        if (dot > 0) { g.globalAlpha = signA * faint * l.ink * dot; g.beginPath(); g.arc(x, y, 4.1, 0, 7); g.lineWidth = 3.4; g.strokeStyle = PAL.pale; g.stroke(); g.fillStyle = quiet ? PAL.pale : PAL.party[l.state.party]; g.fill(); g.lineWidth = 1.1; g.strokeStyle = quiet ? PAL.faint : PAL.ink; g.stroke(); }
      }
    });
    if (m > .5) order.forEach(n => {
      const id = n.family.id, lb = this.labels.get(id) ?? (id === this.hover ? { x: 12, y: -10, w: 0, side: 0 } : null); if (!lb || !isLocated(n.family) || (!this.familyWanted(id) && !focus.has(id)) || (n.branch && n !== order.find(o => o.family === n.family))) return;
      const base = NODES.find(o => o.family === n.family && !o.branch) as CardNode, [x, y] = this.screen(base.key, [n.family.lat as number, n.family.lng as number]), on = id === sel || id === this.hover || this.show.kept.includes(id), hot = on || (ev?.families.includes(id) ?? false), y1 = y + lb.y + 15;
      g.font = `18px ${HAND}`; g.globalAlpha = clamp((m - .7) * 3.4) * (dim && !focus.has(id) ? .3 : 1); this.write(g, n.label, x + lb.x + 2, y1, hot ? 6 : 4.6);
      if (hot) { const w = g.measureText(n.label).width; g.strokeStyle = on ? PAL.lapis : PAL.ink; g.lineWidth = on ? 2.4 : 1.7; trace(g, penPath([[x + lb.x + 2, y1 + 4], [x + lb.x + 2 + w, y1 + 3]], hash(id), .9, 15)); g.stroke(); }
    });
    g.globalAlpha = 1;
  }

  /* ---------- pointer ---------- */
  private hit(p: Pt, finger = false): Pick {
    let best: string | null = null, d = 1e9; const reach = finger ? 24 : 14;
    NODES.forEach(n => {
      const l = this.live.get(n.key); if (!l?.state.present || !this.wanted(n, l.state)) return; const [x, y] = this.pos(n, l);
      if (this.view === 'parties') { if (Math.abs(p[0] - x) <= l.w / 2 + 3 && Math.abs(p[1] - y) <= l.h / 2 + 2) best = n.family.id; return; }
      if (!isLocated(n.family)) return; const q = Math.hypot(p[0] - x, p[1] - y); if (q < reach && q < d) { d = q; best = n.family.id; }
      const lb = this.labels.get(n.family.id); if (lb && !n.branch && d > 14 && p[0] >= x + lb.x && p[0] <= x + lb.x + lb.w && p[1] >= y + lb.y && p[1] <= y + lb.y + 20) best = n.family.id;
    });
    if (best) return { kind: 'family', id: best }; if (this.view === 'parties') return null;
    if (this.show.districtNames) for (const d of this.districts()) { const [x, y] = this.districtAt(d); if (Math.abs(p[0] - x) < this.sestoWidth(d) / 2 + 8 && Math.abs(p[1] - y) < 19) return { kind: 'sesto', name: d.name }; }
    const hitPoly = this.districts().find(s => inside(p, s.pts.map((ll): Pt => { const q = this.map.latLngToContainerPoint(ll); return [q.x, q.y]; }))); return hitPoly ? { kind: 'sesto', name: hitPoly.name } : null;
  }
  private bindPointer(): void {
    let down: { x: number; y: number; px: number; py: number; moved: boolean; caught?: boolean } | null = null, speed = 0, lastY = 0, lastT = 0, fingers = 0; const h = this.host;
    h.addEventListener('touchstart', e => { fingers = e.touches.length; if (fingers > 1 && down) down.moved = true; }, { passive: true });
    const at = (e: PointerEvent): Pt => { const r = h.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    h.addEventListener('pointerdown', e => { const p = at(e); down = { x: p[0], y: p[1], px: this.pan[0], py: this.pan[1], moved: false }; if (this.glide || this.panGoal !== null) { this.glide = 0; this.panGoal = null; down.caught = true; } speed = 0; lastY = p[1]; lastT = e.timeStamp; });
    h.addEventListener('pointermove', e => {
      const p = at(e);
      if (down && Math.hypot(p[0] - down.x, p[1] - down.y) > (e.pointerType === 'mouse' ? 5 : 9)) down.moved = true;
      if (down && e.timeStamp > lastT) { speed = speed * .4 + (p[1] - lastY) / (e.timeStamp - lastT) * .6; lastY = p[1]; lastT = e.timeStamp; }
      if (down?.moved && this.view === 'parties') { this.pan = [clamp(down.px + p[0] - down.x, this.W - this.world[0], 0), clamp(down.py + p[1] - down.y, this.H - this.world[1], 0)]; this.wake(); return; }
      if (e.pointerType !== 'mouse') return;
      const q = this.hit(p), id = q?.kind === 'family' ? q.id : null, s = q?.kind === 'sesto' ? q.name : null;
      if (id !== this.hover || s !== this.hoverSesto) { this.hover = id; this.hoverSesto = s; h.style.cursor = q ? 'pointer' : ''; this.wake(120); }
    });
    h.addEventListener('pointerleave', () => { this.hover = null; this.hoverSesto = null; this.wake(); });
    h.addEventListener('pointerup', e => { if (down && !down.moved && !down.caught) this.onPick(this.hit(at(e), e.pointerType !== 'mouse')); else if (down?.moved && this.small && this.view === 'parties' && e.timeStamp - lastT < 60 && Math.abs(speed) > .15) { this.glide = clamp(speed, -3.5, 3.5); this.wake(); } down = null; });
    h.addEventListener('pointercancel', () => { down = null; });
  }
}

