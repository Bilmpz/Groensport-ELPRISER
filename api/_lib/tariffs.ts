/**
 * Tariffer og afgifter fra DataHubs prisliste (Energi Data Service, datasættet DatahubPricelist):
 * elafgift, Energinets transmissions- og systemtarif samt nettariffen hos det største netselskab
 * i hvert prisområde (N1 i vest, Radius i øst).
 *
 * Appen lægger dem oven på spotprisen og regner moms på – se frontend/src/lib/tariffs.ts, som har
 * samme forespørgsel til brug, hvis dette API ikke svarer. Ret begge steder, hvis den ændres.
 */

export interface Charge {
  /** Hvem der opkræver den (GLN-nummer) og hvilken tarif (kode). */
  gln: string;
  code: string;
  /** Gyldighed i dansk tid, fx "2026-10-01T00:00:00". `to` er null, hvis der ikke er en slutdato. */
  from: string;
  to: string | null;
  /** kr/kWh uden moms: 24 værdier (én pr. time i døgnet) eller én fast værdi. */
  prices: number[];
}

type UpstreamCharge = Record<string, string | number | null | undefined>;

const ENERGINET = '5790000432752';
const N1 = '5790001089030';
const RADIUS = '5790000705689';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Satserne ændres højst nogle få gange om året, så de behøver ikke hentes ved hvert kald. */
const MEMO_TTL_MS = 6 * 60 * 60 * 1000;

let memo: { today: string; at: number; charges: Charge[] } | null = null;

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  return new Date(d.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** Skærer svaret ned til de satser, der gælder i dag eller i morgen. */
function toCharges(records: UpstreamCharge[], today: string): Charge[] {
  const start = `${today}T00:00:00`;
  const end = `${addDays(today, 2)}T00:00:00`;
  const charges: Charge[] = [];

  for (const r of records) {
    const first = r.Price1;
    if (typeof r.ValidFrom !== 'string' || typeof first !== 'number') continue;
    const from = r.ValidFrom.slice(0, 19);
    const to = typeof r.ValidTo === 'string' ? r.ValidTo.slice(0, 19) : null;
    if (from >= end || (to !== null && to <= start)) continue;

    // Timetariffer har 24 priser. Faste satser har kun Price1.
    const prices: number[] = [first];
    if (typeof r.Price2 === 'number') {
      for (let hour = 1; hour < 24; hour++) {
        const price = r[`Price${hour + 1}`];
        prices.push(typeof price === 'number' ? price : first);
      }
    }
    charges.push({ gln: String(r.GLN_Number), code: String(r.ChargeTypeCode), from, to, prices });
  }
  return charges;
}

/** Alle satser, der kan gælde på `today` eller dagen efter (dansk dato, YYYY-MM-DD). */
export async function fetchCharges(today: string): Promise<Charge[]> {
  if (memo && memo.today === today && Date.now() - memo.at < MEMO_TTL_MS) {
    return memo.charges;
  }

  const priceColumns = Array.from({ length: 24 }, (_, i) => `Price${i + 1}`);
  const params = new URLSearchParams({
    // Kun satser, der er trådt i kraft senest i morgen – de nyeste først.
    end: `${addDays(today, 2)}T00:00`,
    filter: JSON.stringify({
      ChargeType: ['D03'],
      GLN_Number: [ENERGINET, N1, RADIUS],
      ChargeTypeCode: ['EA-001', '40000', '41000', 'CD', 'DT_C_01'],
    }),
    columns: ['GLN_Number', 'ChargeTypeCode', 'ValidFrom', 'ValidTo', ...priceColumns].join(','),
    sort: 'ValidFrom desc',
    limit: '200',
  });
  const response = await fetch(`https://api.energidataservice.dk/dataset/DatahubPricelist?${params}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Energi Data Service svarede ${response.status} (tariffer)`);
  }

  const data = (await response.json()) as { records?: UpstreamCharge[] };
  const charges = toCharges(data.records ?? [], today);
  if (!charges.length) {
    throw new Error('Energi Data Service leverede ingen tariffer');
  }
  memo = { today, at: Date.now(), charges };
  return charges;
}
