// Fra spotpris til den pris, man reelt betaler pr. kWh – samme opskrift som bolius.dk/elpriser:
// spotpris + elafgift + Energinets tariffer + netselskabets nettarif, og til sidst 25 % moms.
// Elselskabets eget tillæg og abonnement er ikke med (de afhænger af ens aftale).
//
// Satserne står ikke i koden. De hentes fra DataHubs prisliste (Energi Data Service,
// datasættet DatahubPricelist), så de følger med, når en tarif eller afgift ændres.
// api/_lib/tariffs.ts har samme forespørgsel – ret begge steder, hvis den ændres.

import type { Area } from './prices';

/** Én tarif/afgift i en gyldighedsperiode. */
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

/** En række, som Energi Data Service leverer den. */
export interface UpstreamCharge {
  GLN_Number: string;
  ChargeTypeCode: string;
  ValidFrom: string;
  ValidTo: string | null;
  [price: `Price${number}`]: number | null | undefined;
}

const ENERGINET = '5790000432752';
/** Elafgift, transmissionsnettarif og systemtarif – ens i hele landet. */
const NATIONAL_CODES = ['EA-001', '40000', '41000'];

/** Nettarif for almindelige husstande (C-kunder) hos det største netselskab i hvert prisområde. */
export const GRID: Record<Area, { name: string; gln: string; code: string }> = {
  DK1: { name: 'N1', gln: '5790001089030', code: 'CD' },
  DK2: { name: 'Radius', gln: '5790000705689', code: 'DT_C_01' },
};

const VAT = 1.25;

/** Parametre til DatahubPricelist: alle satser, der kan gælde i dag eller i morgen. */
export function chargeQuery(today: string): URLSearchParams {
  const priceColumns = Array.from({ length: 24 }, (_, i) => `Price${i + 1}`);
  return new URLSearchParams({
    // Kun satser, der er trådt i kraft senest i morgen – de nyeste først.
    end: `${addDays(today, 2)}T00:00`,
    filter: JSON.stringify({
      ChargeType: ['D03'],
      GLN_Number: [ENERGINET, GRID.DK1.gln, GRID.DK2.gln],
      ChargeTypeCode: [...NATIONAL_CODES, GRID.DK1.code, GRID.DK2.code],
    }),
    columns: ['GLN_Number', 'ChargeTypeCode', 'ValidFrom', 'ValidTo', ...priceColumns].join(','),
    sort: 'ValidFrom desc',
    limit: '200',
  });
}

/** Skærer svaret fra Energi Data Service ned til de satser, der gælder i dag eller i morgen. */
export function toCharges(records: UpstreamCharge[], today: string): Charge[] {
  const start = `${today}T00:00:00`;
  const end = `${addDays(today, 2)}T00:00:00`;
  const charges: Charge[] = [];

  for (const r of records) {
    const from = r.ValidFrom.slice(0, 19);
    const to = r.ValidTo ? r.ValidTo.slice(0, 19) : null;
    if (from >= end || (to !== null && to <= start)) continue;

    const first = r.Price1;
    if (first == null) continue;
    // Timetariffer har 24 priser. Faste satser har kun Price1.
    const hourly = r.Price2 != null;
    const prices = hourly ? Array.from({ length: 24 }, (_, i) => r[`Price${i + 1}`] ?? first) : [first];
    charges.push({ gln: r.GLN_Number, code: r.ChargeTypeCode, from, to, prices });
  }
  return charges;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  return new Date(d.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

const stampFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Copenhagen',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** Tidspunkt i dansk tid i samme form som prislistens datoer, fx "2026-12-09T16:00:00". */
function dkStamp(ms: number): string {
  const parts = stampFmt.formatToParts(ms);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`;
}

/** Satsen (kr/kWh uden moms) for én tarif på et tidspunkt i dansk tid. */
function chargeAt(charges: Charge[], gln: string, code: string, stamp: string): number {
  let current: Charge | undefined;
  for (const c of charges) {
    if (c.gln !== gln || c.code !== code) continue;
    if (c.from > stamp || (c.to !== null && c.to <= stamp)) continue;
    // Overlapper to perioder, gælder den, der er trådt i kraft senest.
    if (!current || c.from > current.from) current = c;
  }
  // Hellere en fejl end en pris, hvor en del mangler.
  if (!current) throw new Error(`Tariffen ${code} mangler i prislisten.`);
  const hour = Number(stamp.slice(11, 13));
  return current.prices[hour] ?? current.prices[0];
}

/** Samlet pris i kr/kWh inkl. afgifter, tariffer og moms for et tidsrum, der starter `startMs`. */
export function totalPrice(spot: number, startMs: number, area: Area, charges: Charge[]): number {
  const stamp = dkStamp(startMs);
  let sum = spot;
  for (const code of NATIONAL_CODES) sum += chargeAt(charges, ENERGINET, code, stamp);
  sum += chargeAt(charges, GRID[area].gln, GRID[area].code, stamp);
  return sum * VAT;
}
