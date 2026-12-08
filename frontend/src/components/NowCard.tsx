import { fmtKr, fmtRange, fmtTime, indexAt, type DayView } from '../lib/prices';
import { usePrices } from '../lib/usePrices';
import { LEVEL } from '../lib/display';
import { Bolt } from './ui';

/** En kort sætning om hvornår strømmen bliver (eller holder op med at være) billig. */
function outlook(today: DayView, idx: number, tomorrow: DayView | null): string {
  const { slots, levelOf } = today;
  if (levelOf(slots[idx].price) === 'cheap') {
    let j = idx;
    while (j + 1 < slots.length && levelOf(slots[j + 1].price) === 'cheap') j++;
    return j === slots.length - 1 ? 'Billig strøm resten af dagen' : `Billig strøm indtil kl. ${fmtTime(slots[j].end)}`;
  }
  const next = slots.findIndex((s, i) => i > idx && levelOf(s.price) === 'cheap');
  if (next >= 0) return `Billigere fra kl. ${fmtTime(slots[next].start)}`;
  const tmr = tomorrow?.slots.find((s) => tomorrow.levelOf(s.price) === 'cheap');
  if (tmr) return `Dagens billigste tid er forbi – billigere i morgen kl. ${fmtTime(tmr.start)}`;
  return 'Dagens billigste tid er forbi';
}

export default function NowCard() {
  const { today, tomorrow, now, area } = usePrices();
  if (!today) return null;

  const idx = indexAt(today.slots, now);
  if (idx < 0) return null;
  const slot = today.slots[idx];
  const level = today.levelOf(slot.price);
  const style = LEVEL[level];
  const next = today.slots[idx + 1] ?? tomorrow?.slots[0];
  const diff = next ? next.price - slot.price : 0;

  return (
    <section
      aria-label="Prisen lige nu"
      className="relative mt-5 overflow-hidden rounded-[32px] p-5 ring-1 ring-line sm:p-6"
      style={{ background: `linear-gradient(140deg, ${style.tone} 0%, #fff 78%)` }}
    >
      {/* Stort, svagt lyn i hjørnet */}
      <Bolt className="pointer-events-none absolute -right-6 -top-4 size-44 opacity-[0.07]" />

      <div className="relative flex flex-wrap items-center gap-2">
        <span className="flex h-8 items-center gap-2 rounded-full bg-white px-3 text-sm font-semibold ring-1 ring-line">
          <span className="live-dot size-2 rounded-full" style={{ color: style.bar, background: style.bar }} />
          Lige nu · kl. {fmtRange(slot)}
        </span>
        <span
          className="flex h-8 items-center rounded-full px-3 text-sm font-bold"
          style={{ background: style.bar, color: level === 'mid' ? 'var(--color-ink)' : '#fff' }}
        >
          {style.label}
        </span>
      </div>

      <p key={`${area}-${slot.start}`} className="pop relative mt-4 flex items-baseline gap-2">
        <span className="tal text-[3.75rem] font-black leading-none tracking-tight sm:text-7xl">{fmtKr(slot.price)}</span>
        <span className="text-lg font-bold text-muted">kr/kWh</span>
      </p>

      <p className="relative mt-2 font-semibold" style={{ color: style.ink }}>
        {outlook(today, idx, tomorrow)}
      </p>

      <dl className="relative mt-4 grid grid-cols-2 gap-2 text-sm">
        {next && (
          <div className="rounded-2xl bg-white/80 px-3.5 py-2.5 ring-1 ring-line">
            <dt className="text-xs font-semibold text-muted">Næste kvarter</dt>
            <dd className="tal mt-0.5 font-bold">
              {fmtKr(next.price)} kr{' '}
              <span style={{ color: diff < 0 ? 'var(--color-cheap-ink)' : diff > 0 ? 'var(--color-high-ink)' : undefined }}>
                {diff < 0 ? '↓' : diff > 0 ? '↑' : '→'}
              </span>
            </dd>
          </div>
        )}
        <div className="rounded-2xl bg-white/80 px-3.5 py-2.5 ring-1 ring-line">
          <dt className="text-xs font-semibold text-muted">Dagens laveste</dt>
          <dd className="tal mt-0.5 font-bold">
            {fmtKr(today.min.price)} kr <span className="font-semibold text-muted">kl. {fmtTime(today.min.start)}</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
