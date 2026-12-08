import { useState, type CSSProperties } from 'react';
import DayToggle from '../components/DayToggle';
import { fmtDay } from '../lib/display';
import { AREAS, fmtKr, fmtTime } from '../lib/prices';
import { useChosenDay, usePrices, type DayChoice } from '../lib/usePrices';

function Stat({ label, value, sub, tone, i }: { label: string; value: string; sub?: string; tone?: string; i: number }) {
  return (
    <div
      className="rounded-[22px] p-4 ring-1 ring-line"
      style={{ background: tone ?? '#fff', '--i': i } as CSSProperties}
    >
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className="tal mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
      {sub && <p className="tal mt-0.5 text-sm text-muted">{sub}</p>}
    </div>
  );
}

export default function SummaryPage() {
  const [choice, setChoice] = useState<DayChoice>('today');
  const { area } = usePrices();
  const { day } = useChosenDay(choice);
  if (!day) return null;

  const sortedHours = [...day.hours].sort((a, b) => a.price - b.price);
  const cheapestHour = sortedHours[0];
  const priciestHour = sortedHours[sortedHours.length - 1];
  const below = day.hours.filter((h) => h.price < day.avg).length;

  return (
    <div className="space-y-4">
      <DayToggle value={choice} onChange={setChoice} todayLabel="I dag" />

      <section className="relative overflow-hidden rounded-[32px] bg-ink p-5 text-white sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-20 -left-10 size-60 rounded-full opacity-35 blur-2xl"
          style={{ background: 'radial-gradient(circle, #22c55e, transparent 70%)' }}
        />
        <p className="relative text-[11px] font-bold uppercase tracking-[0.12em] text-cheap">
          Oversigt · {AREAS[area].long}
        </p>
        <p className="relative mt-1 font-semibold text-white/75">{fmtDay(day.date)}</p>
        <p key={`${area}-${day.date}`} className="pop relative mt-3 flex items-baseline gap-2">
          <span className="tal text-5xl font-black tracking-tight">{fmtKr(day.avg)}</span>
          <span className="font-bold text-white/60">kr/kWh i gennemsnit</span>
        </p>
      </section>

      <div className="stagger grid grid-cols-2 gap-2.5">
        <Stat i={0} label="Laveste pris" value={`${fmtKr(day.min.price)} kr`} sub={`kl. ${fmtTime(day.min.start)}`} tone="var(--color-cheap-tone)" />
        <Stat i={1} label="Højeste pris" value={`${fmtKr(day.max.price)} kr`} sub={`kl. ${fmtTime(day.max.start)}`} tone="var(--color-high-tone)" />
        <Stat i={2} label="Billigste time" value={`kl. ${fmtTime(cheapestHour.start)}`} sub={`${fmtKr(cheapestHour.price)} kr/kWh`} />
        <Stat i={3} label="Dyreste time" value={`kl. ${fmtTime(priciestHour.start)}`} sub={`${fmtKr(priciestHour.price)} kr/kWh`} />
        <Stat i={4} label="Timer under gennemsnit" value={`${below} af ${day.hours.length}`} />
        <Stat i={5} label="Prisspænd" value={`${fmtKr(day.max.price - day.min.price)} kr`} sub="fra laveste til højeste" />
      </div>
    </div>
  );
}
