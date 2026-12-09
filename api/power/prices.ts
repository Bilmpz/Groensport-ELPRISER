import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchCharges, type Charge } from '../_lib/tariffs';

/**
 * Alt hvad appen skal bruge i ét kald: spotpriser for i dag og i morgen (når de er offentliggjort)
 * for både DK1 og DK2, i den opløsning Energi Data Service leverer (15 min) – og de tariffer og
 * afgifter, appen lægger oveni for at vise den samlede pris.
 *
 * Svaret caches på Vercels CDN (nøglen indeholder datoen), så langt de fleste kald
 * aldrig rammer Energi Data Service – det er både hurtigere og undgår deres rate limit.
 */

type Area = 'DK1' | 'DK2';

interface UpstreamRecord {
  TimeUTC: string;
  TimeDK: string;
  PriceArea: string;
  DayAheadPriceDKK: number | null;
}

export interface PricePoint {
  /** Starttidspunkt i UTC, fx "2026-12-08T13:15:00Z" */
  start: string;
  /** Spotpris i kr/kWh (uden afgifter, nettarif og moms) */
  price: number;
}

export interface PricesResponse {
  updatedAt: string;
  /** Nøgle: dato i dansk tid (YYYY-MM-DD) */
  days: Record<string, Record<Area, PricePoint[]>>;
  /** Elafgift, Energinets tariffer og nettarif (kr/kWh uden moms), som gælder de to dage */
  charges: Charge[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MEMO_TTL_MS = 60 * 1000;

/** Instansen genbruges mellem kald (Fluid Compute), så et kort hukommelses-cache sparer opslag. */
let memo: { date: string; at: number; body: PricesResponse } | null = null;

function dkToday(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  return new Date(d.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

async function fetchUpstream(today: string): Promise<PricesResponse> {
  const params = new URLSearchParams({
    start: `${today}T00:00`,
    end: `${addDays(today, 2)}T00:00`,
    filter: JSON.stringify({ PriceArea: ['DK1', 'DK2'] }),
    columns: 'TimeUTC,TimeDK,PriceArea,DayAheadPriceDKK',
    sort: 'TimeUTC asc',
    limit: '1000',
  });
  const [response, charges] = await Promise.all([
    fetch(`https://api.energidataservice.dk/dataset/DayAheadPrices?${params}`, {
      signal: AbortSignal.timeout(8000),
    }),
    fetchCharges(today),
  ]);
  if (!response.ok) {
    throw new Error(`Energi Data Service svarede ${response.status}`);
  }

  const data = (await response.json()) as { records?: UpstreamRecord[] };
  const days: PricesResponse['days'] = {};

  for (const r of data.records ?? []) {
    if (r.DayAheadPriceDKK == null) continue;
    if (r.PriceArea !== 'DK1' && r.PriceArea !== 'DK2') continue;
    const date = r.TimeDK.slice(0, 10);
    const day = (days[date] ??= { DK1: [], DK2: [] });
    day[r.PriceArea].push({
      start: `${r.TimeUTC.slice(0, 19)}Z`,
      // DKK/MWh → kr/kWh
      price: Math.round((r.DayAheadPriceDKK / 1000) * 10000) / 10000,
    });
  }

  return { updatedAt: new Date().toISOString(), days, charges };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const serverToday = dkToday();
  const requested = typeof req.query.date === 'string' ? req.query.date : serverToday;

  // Klienten sender sin egen dato (så CDN-cachen skifter ved midnat). Kun i dag ± 1 dag er tilladt.
  const allowed = [addDays(serverToday, -1), serverToday, addDays(serverToday, 1)];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(requested) || !allowed.includes(requested)) {
    return res.status(400).json({ message: 'date skal være dagens dato (YYYY-MM-DD)' });
  }

  if (memo && memo.date === requested && Date.now() - memo.at < MEMO_TTL_MS) {
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).json(memo.body);
  }

  try {
    const body = await fetchUpstream(requested);
    memo = { date: requested, at: Date.now(), body };
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).json(body);
  } catch (err: unknown) {
    // Hellere lidt gamle priser end ingen priser (fx hvis Energi Data Service rate-limiter).
    if (memo && memo.date === requested) {
      res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60');
      return res.status(200).json(memo.body);
    }
    const message = err instanceof Error ? err.message : 'Intern fejl';
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ message });
  }
}
