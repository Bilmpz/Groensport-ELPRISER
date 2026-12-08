import PriceChart from '../components/PriceChart';
import HourList from '../components/HourList';
import { Card, LevelLegend } from '../components/ui';
import { fmtDay } from '../lib/display';
import { usePrices } from '../lib/usePrices';

export default function TodayPage() {
  const { today, now } = usePrices();
  if (!today) return null;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="text-lg font-extrabold tracking-tight">Spotpris i dag</h2>
          <span className="text-sm font-semibold text-muted">{fmtDay(today.date)}</span>
        </div>
        <p className="mt-0.5 text-xs text-muted">kr/kWh pr. kvarter · stiplet linje er gennemsnit</p>
        <div className="mt-2">
          <PriceChart slots={today.slots} levelOf={today.levelOf} avg={today.avg} now={now} />
        </div>
        <LevelLegend />
      </Card>
      <HourList day={today} now={now} />
    </div>
  );
}
