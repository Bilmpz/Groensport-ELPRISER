import { useState } from 'react';
import DayToggle from '../components/DayToggle';
import PriceChart from '../components/PriceChart';
import { Card, LevelLegend, Slider } from '../components/ui';
import { bestWindow, fmtKr, fmtTime, fmtUntil, indexAt } from '../lib/prices';
import { useChosenDay, usePrices, type DayChoice } from '../lib/usePrices';

export default function BestWindowPage() {
  const [duration, setDuration] = useState(3);
  const [choice, setChoice] = useState<DayChoice>('today');
  const { now } = usePrices();
  const { day, isTomorrow } = useChosenDay(choice);
  if (!day) return null;

  // I dag søges kun fra det nuværende kvarter og frem.
  const offset = isTomorrow ? 0 : Math.max(0, indexAt(day.slots, now));
  const candidates = day.slots.slice(offset);
  const win = bestWindow(candidates, duration * 60);

  // Hvad koster det at starte med det samme i stedet?
  const n = win ? win.to - win.from + 1 : 0;
  const startNowAvg =
    !isTomorrow && win && candidates.length >= n ? candidates.slice(0, n).reduce((s, x) => s + x.price, 0) / n : null;
  const saving = startNowAvg != null && win ? startNowAvg - win.avg : 0;
  const unit = (d: number) => (d === 1 ? 'time' : 'timer');

  return (
    <div className="space-y-4">
      <DayToggle value={choice} onChange={setChoice} />
      <Slider label="Hvor længe skal det køre?" value={duration} min={1} max={8} unit={unit} onChange={setDuration} />

      {!win ? (
        <Card>
          <p className="font-semibold">Der er ikke {duration} {unit(duration)} tilbage af i dag.</p>
          <p className="mt-1 text-sm text-muted">Vælg en kortere varighed, eller se morgendagens priser, når de kommer ved 13-tiden.</p>
        </Card>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-[32px] bg-ink p-5 text-white sm:p-6">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full opacity-40 blur-2xl"
              style={{ background: 'radial-gradient(circle, #22c55e, transparent 70%)' }}
            />
            <p className="relative text-[11px] font-bold uppercase tracking-[0.12em] text-cheap">
              Bedste {duration}-timers vindue · {isTomorrow ? 'i morgen' : 'resten af i dag'}
            </p>
            <div key={`${win.start}-${duration}`} className="pop relative mt-3 flex items-baseline gap-3">
              <span className="tal text-5xl font-black tracking-tight">{fmtTime(win.start)}</span>
              <span className="text-2xl font-bold text-white/50">→</span>
              <span className="tal text-5xl font-black tracking-tight">{fmtTime(win.end)}</span>
            </div>
            <p className="relative mt-2 text-white/75">
              {isTomorrow ? 'i morgen' : fmtUntil(win.start, now)} · gns.{' '}
              <span className="tal font-bold text-cheap">{fmtKr(win.avg)} kr/kWh</span>
            </p>
            {startNowAvg != null && (
              <p className="relative mt-4 rounded-2xl bg-white/10 px-4 py-3 text-sm">
                {saving > 0.005 ? (
                  <>
                    <span className="tal font-bold text-cheap">{fmtKr(saving)} kr/kWh billigere</span> end at starte nu (
                    <span className="tal">{fmtKr(startNowAvg)}</span> kr/kWh).
                  </>
                ) : (
                  <span className="font-bold text-cheap">Det bedste tidspunkt er lige nu.</span>
                )}
              </p>
            )}
          </section>

          <Card>
            <h2 className="text-lg font-extrabold tracking-tight">Vinduet er markeret mørkegrønt</h2>
            <p className="mt-0.5 text-xs text-muted">kr/kWh pr. kvarter</p>
            <div className="mt-2">
              <PriceChart
                slots={day.slots}
                levelOf={day.levelOf}
                avg={day.avg}
                highlight={{ from: win.from + offset, to: win.to + offset }}
              />
            </div>
            <LevelLegend />
          </Card>
        </>
      )}
    </div>
  );
}
