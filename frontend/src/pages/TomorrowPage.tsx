import PriceChart from '../components/PriceChart';
import HourList from '../components/HourList';
import { Card, LevelLegend } from '../components/ui';
import { fmtDay } from '../lib/display';
import { fmtKr, fmtTime } from '../lib/prices';
import { usePrices } from '../lib/usePrices';

export default function TomorrowPage() {
  const { tomorrow, today, refetch } = usePrices();

  if (!tomorrow) {
    return (
      <Card className="flex flex-col items-center py-10 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-surface">
          <svg viewBox="0 0 24 24" fill="none" width="26" height="26" aria-hidden>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" className="text-muted" />
            <path d="M12 7v5l3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="text-muted" />
          </svg>
        </span>
        <h2 className="mt-4 text-lg font-extrabold tracking-tight">Morgendagens priser er ikke klar endnu</h2>
        <p className="mt-1 max-w-xs text-sm text-muted">
          Nord Pool offentliggør dem normalt omkring kl. 13. Appen henter dem automatisk, når de kommer.
        </p>
        <button
          type="button"
          onClick={refetch}
          className="mt-5 h-11 rounded-full bg-ink px-5 font-semibold text-white"
        >
          Tjek igen
        </button>
      </Card>
    );
  }

  const diff = today ? tomorrow.avg - today.avg : null;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="text-lg font-extrabold tracking-tight">Spotpris i morgen</h2>
          <span className="text-sm font-semibold text-muted">{fmtDay(tomorrow.date)}</span>
        </div>
        <p className="mt-0.5 text-xs text-muted">kr/kWh pr. kvarter · stiplet linje er gennemsnit</p>
        <div className="mt-2">
          <PriceChart slots={tomorrow.slots} levelOf={tomorrow.levelOf} avg={tomorrow.avg} />
        </div>
        <LevelLegend />
      </Card>

      <div className="stagger grid grid-cols-3 gap-2">
        {[
          { label: 'Laveste', value: fmtKr(tomorrow.min.price), sub: `kl. ${fmtTime(tomorrow.min.start)}` },
          { label: 'Gennemsnit', value: fmtKr(tomorrow.avg), sub: diff == null ? 'kr/kWh' : `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${fmtKr(Math.abs(diff))} ift. i dag` },
          { label: 'Højeste', value: fmtKr(tomorrow.max.price), sub: `kl. ${fmtTime(tomorrow.max.start)}` },
        ].map((s, i) => (
          <div key={s.label} style={{ ['--i' as string]: i }} className="rounded-[22px] bg-white p-3.5 ring-1 ring-line">
            <p className="text-xs font-semibold text-muted">{s.label}</p>
            <p className="tal mt-1 text-xl font-extrabold tracking-tight">{s.value}</p>
            <p className="tal text-xs text-muted">{s.sub}</p>
          </div>
        ))}
      </div>

      <HourList day={tomorrow} />
    </div>
  );
}
