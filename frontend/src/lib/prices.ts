// Alle priser hentes i ét kald og regnes om lokalt. Skift mellem sider og mellem øst/vest
// kræver derfor ingen nye kald – det er det, der gør appen øjeblikkelig.

import { chargeQuery, toCharges, totalPrice, type Charge, type UpstreamCharge } from './tariffs';

export type Area = 'DK1' | 'DK2';

export const AREAS: Record<Area, { short: string; long: string }> = {
  DK1: { short: 'Vest', long: 'Vestdanmark' },
  DK2: { short: 'Øst', long: 'Østdanmark' },
};

/** Et tidsrum med én pris. Tider er epoch-ms, pris er kr/kWh inkl. afgifter, nettarif og moms. */
export interface Slot {
  start: number;
  end: number;
  price: number;
}

export interface PriceData {
  updatedAt: number;
  /** Nøgle: dato i dansk tid (YYYY-MM-DD) */
  days: Record<string, Record<Area, Slot[]>>;
}

interface ApiPoint {
  start: string;
  /** Spotpris i kr/kWh – uden afgifter, nettarif og moms. */
  price: number;
}
interface ApiResponse {
  updatedAt: string;
  days: Record<string, Record<Area, ApiPoint[]>>;
  /** Tariffer og afgifter, der lægges oven på spotprisen. */
  charges?: Charge[];
}

declare global {
  interface Window {
    /** Startet af index.html, før appens JavaScript overhovedet er hentet. */
    __gsPrices?: { date: string; promise: Promise<ApiResponse> };
  }
}

// ---------------------------------------------------------------------------
// Tid og formatering
// ---------------------------------------------------------------------------

const TZ = 'Europe/Copenhagen';
const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFmt = new Intl.DateTimeFormat('da-DK', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const krFmt = new Intl.NumberFormat('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Dato i dansk tid, fx "2026-12-08". */
export function dkDate(ms: number): string {
  const parts = dateFmt.formatToParts(ms);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  return new Date(d.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

/** Klokkeslæt i dansk tid, fx "14:15". */
export function fmtTime(ms: number): string {
  return timeFmt.format(ms).replace('.', ':');
}

/** Pris med dansk komma, fx "1,23". */
export function fmtKr(kr: number): string {
  return krFmt.format(kr);
}

export function fmtRange(slot: Slot): string {
  return `${fmtTime(slot.start)}–${fmtTime(slot.end)}`;
}

/** "i gang nu", "om 25 min", "om 3 t 10 min" */
export function fmtUntil(start: number, now: number): string {
  const min = Math.round((start - now) / 60_000);
  if (min <= 0) return 'i gang nu';
  if (min < 60) return `om ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `om ${h} t ${m} min` : `om ${h} t`;
}

// ---------------------------------------------------------------------------
// Hentning: API'et (CDN-cachet) → Energi Data Service direkte som reserve.
// Det seneste svar gemmes på enheden, så appen viser priser med det samme næste gang.
// ---------------------------------------------------------------------------

// v2: priserne er nu samlet pris. v1 gemte ren spotpris og må ikke vises som samlet pris.
const CACHE_KEY = 'gronspot:prices:v2';

function toSlots(points: { start: number; price: number }[]): Slot[] {
  const sorted = [...points].sort((a, b) => a.start - b.start);
  const step = sorted.length > 1 ? sorted[1].start - sorted[0].start : 15 * 60_000;
  return sorted.map((p, i) => ({
    start: p.start,
    end: i + 1 < sorted.length ? sorted[i + 1].start : p.start + step,
    price: p.price,
  }));
}

function fromApi(body: ApiResponse): PriceData {
  const charges = body.charges;
  if (!charges?.length) throw new Error('Tarifferne mangler i svaret.');

  // Spotpris → samlet pris (afgifter, tariffer og moms lagt på).
  const total = (points: ApiPoint[] | undefined, area: Area) =>
    toSlots(
      (points ?? []).map((p) => {
        const start = Date.parse(p.start);
        return { start, price: totalPrice(p.price, start, area, charges) };
      }),
    );

  const days: PriceData['days'] = {};
  for (const [date, areas] of Object.entries(body.days)) {
    days[date] = { DK1: total(areas.DK1, 'DK1'), DK2: total(areas.DK2, 'DK2') };
  }
  return { updatedAt: Date.parse(body.updatedAt) || Date.now(), days };
}

async function fetchFromApi(date: string): Promise<PriceData> {
  const res = await fetch(`/api/power/prices?date=${date}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return fromApi(await res.json());
}

/** Reserve hvis vores eget API fejler: Energi Data Service tillader kald direkte fra browseren. */
async function fetchDirect(date: string): Promise<PriceData> {
  const params = new URLSearchParams({
    start: `${date}T00:00`,
    end: `${addDays(date, 2)}T00:00`,
    filter: JSON.stringify({ PriceArea: ['DK1', 'DK2'] }),
    columns: 'TimeUTC,TimeDK,PriceArea,DayAheadPriceDKK',
    sort: 'TimeUTC asc',
    limit: '1000',
  });
  const base = 'https://api.energidataservice.dk/dataset';
  const [res, chargeRes] = await Promise.all([
    fetch(`${base}/DayAheadPrices?${params}`),
    fetch(`${base}/DatahubPricelist?${chargeQuery(date)}`),
  ]);
  if (!res.ok) throw new Error(`Energi Data Service svarede ${res.status}`);
  if (!chargeRes.ok) throw new Error(`Energi Data Service svarede ${chargeRes.status} (tariffer)`);
  const data = (await res.json()) as {
    records?: { TimeUTC: string; TimeDK: string; PriceArea: string; DayAheadPriceDKK: number | null }[];
  };
  const chargeData = (await chargeRes.json()) as { records?: UpstreamCharge[] };
  const body: ApiResponse = {
    updatedAt: new Date().toISOString(),
    days: {},
    charges: toCharges(chargeData.records ?? [], date),
  };
  for (const r of data.records ?? []) {
    if (r.DayAheadPriceDKK == null || (r.PriceArea !== 'DK1' && r.PriceArea !== 'DK2')) continue;
    const day = (body.days[r.TimeDK.slice(0, 10)] ??= { DK1: [], DK2: [] });
    day[r.PriceArea].push({ start: `${r.TimeUTC.slice(0, 19)}Z`, price: r.DayAheadPriceDKK / 1000 });
  }
  return fromApi(body);
}

export async function loadPrices(date: string): Promise<PriceData> {
  let data: PriceData;
  const preload = window.__gsPrices;
  window.__gsPrices = undefined;

  try {
    data = preload && preload.date === date ? fromApi(await preload.promise) : await fetchFromApi(date);
  } catch {
    data = await fetchDirect(date);
  }
  if (!data.days[date]?.DK1.length) {
    throw new Error('Dagens priser er ikke tilgængelige lige nu.');
  }
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    localStorage.removeItem('gronspot:prices:v1');
  } catch {
    // Fuld eller blokeret lagring – appen virker stadig, bare uden cache.
  }
  return data;
}

/** Det gemte svar – men kun hvis det indeholder den ønskede dag. */
export function readCachedPrices(date: string): PriceData | undefined {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return undefined;
    const data = JSON.parse(raw) as PriceData;
    return data.days?.[date]?.DK1?.length ? data : undefined;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Beregninger
// ---------------------------------------------------------------------------

export type Level = 'cheap' | 'mid' | 'high';

export interface DayView {
  date: string;
  /** Priserne i den opløsning de findes (15 min). */
  slots: Slot[];
  /** Gennemsnit pr. time. */
  hours: Slot[];
  min: Slot;
  max: Slot;
  avg: number;
  levelOf: (price: number) => Level;
}

/** Gennemsnit pr. hel time. Danske tidszoner er hele timer fra UTC, så UTC-timer = danske timer. */
export function toHours(slots: Slot[]): Slot[] {
  const groups = new Map<number, Slot[]>();
  for (const s of slots) {
    const key = Math.floor(s.start / 3_600_000);
    const g = groups.get(key);
    if (g) g.push(s);
    else groups.set(key, [s]);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, g]) => ({
      start: key * 3_600_000,
      end: (key + 1) * 3_600_000,
      price: g.reduce((sum, s) => sum + s.price, 0) / g.length,
    }));
}

function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function makeDayView(date: string, slots: Slot[]): DayView | null {
  if (!slots.length) return null;
  const prices = slots.map((s) => s.price).sort((a, b) => a - b);
  const low = quantile(prices, 1 / 3);
  const high = quantile(prices, 2 / 3);
  let min = slots[0];
  let max = slots[0];
  for (const s of slots) {
    if (s.price < min.price) min = s;
    if (s.price > max.price) max = s;
  }
  return {
    date,
    slots,
    hours: toHours(slots),
    min,
    max,
    avg: prices.reduce((a, b) => a + b, 0) / prices.length,
    // Billig = dagens billigste tredjedel, dyr = dagens dyreste tredjedel.
    levelOf: (price) => (price <= low ? 'cheap' : price >= high ? 'high' : 'mid'),
  };
}

export function indexAt(slots: Slot[], ms: number): number {
  return slots.findIndex((s) => s.start <= ms && ms < s.end);
}

/** De `count` billigste timer, sorteret efter pris. */
export function cheapestHours(hours: Slot[], count: number): Slot[] {
  return [...hours].sort((a, b) => a.price - b.price).slice(0, count);
}

export interface PriceWindow {
  start: number;
  end: number;
  avg: number;
  /** Indeks i den liste af slots, vinduet blev fundet i. */
  from: number;
  to: number;
}

/** Den sammenhængende periode af `minutes` minutter med lavest gennemsnitspris. */
export function bestWindow(slots: Slot[], minutes: number): PriceWindow | null {
  if (!slots.length) return null;
  const step = slots[0].end - slots[0].start;
  const n = Math.round((minutes * 60_000) / step);
  if (n < 1 || n > slots.length) return null;

  let sum = 0;
  for (let i = 0; i < n; i++) sum += slots[i].price;
  let best = sum;
  let bestStart = 0;
  for (let i = n; i < slots.length; i++) {
    sum += slots[i].price - slots[i - n].price;
    if (sum < best - 1e-9) {
      best = sum;
      bestStart = i - n + 1;
    }
  }
  return {
    start: slots[bestStart].start,
    end: slots[bestStart + n - 1].end,
    avg: best / n,
    from: bestStart,
    to: bestStart + n - 1,
  };
}
