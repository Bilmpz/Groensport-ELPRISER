import type { Level } from './prices';

/** Farver og navne for de tre prisniveauer (farverne er defineret i index.css). */
export const LEVEL: Record<Level, { label: string; bar: string; tone: string; ink: string }> = {
  cheap: { label: 'Billig', bar: 'var(--color-cheap)', tone: 'var(--color-cheap-tone)', ink: 'var(--color-cheap-ink)' },
  mid: { label: 'Middel', bar: 'var(--color-mid)', tone: 'var(--color-mid-tone)', ink: 'var(--color-mid-ink)' },
  high: { label: 'Dyr', bar: 'var(--color-high)', tone: 'var(--color-high-tone)', ink: 'var(--color-high-ink)' },
};

const dayFmt = new Intl.DateTimeFormat('da-DK', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

/** "Tirsdag 8. december" (kun første bogstav stort, som på dansk) */
export function fmtDay(date: string): string {
  const s = dayFmt.format(Date.parse(`${date}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
