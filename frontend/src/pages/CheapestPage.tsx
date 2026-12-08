import { useState, type CSSProperties } from 'react';
import DayToggle from '../components/DayToggle';
import { Card, Slider } from '../components/ui';
import { LEVEL } from '../lib/display';
import { cheapestHours, fmtKr, fmtTime, fmtUntil } from '../lib/prices';
import { useChosenDay, usePrices, type DayChoice } from '../lib/usePrices';

export default function CheapestPage() {
  const [count, setCount] = useState(5);
  const [choice, setChoice] = useState<DayChoice>('today');
  const { now } = usePrices();
  const { day, isTomorrow } = useChosenDay(choice);
  if (!day) return null;

  // I dag tæller kun timer, der ikke er forbi endnu.
  const hours = isTomorrow ? day.hours : day.hours.filter((h) => h.end > now);
  const list = cheapestHours(hours, count);

  return (
    <div className="space-y-4">
      <DayToggle value={choice} onChange={setChoice} />
      <Slider label="Antal billige timer" value={count} min={1} max={10} unit={(n) => (n === 1 ? 'time' : 'timer')} onChange={setCount} />

      {list.length === 0 ? (
        <Card>
          <p>Der er ingen timer tilbage i dag. Se morgendagens priser, når de kommer ved 13-tiden.</p>
        </Card>
      ) : (
        <ol className="stagger space-y-2">
          {list.map((h, i) => {
            const first = i === 0;
            const level = LEVEL[day.levelOf(h.price)];
            return (
              <li
                key={`${choice}-${h.start}`}
                style={
                  {
                    '--i': i,
                    background: first ? 'linear-gradient(135deg, #22c55e, #15803d)' : undefined,
                  } as CSSProperties
                }
                className={`flex items-center gap-4 rounded-[22px] p-4 ${first ? 'text-white shadow-lg shadow-brand/25' : 'bg-white ring-1 ring-line'}`}
              >
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${first ? 'bg-white/20' : 'bg-surface text-muted'}`}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="tal font-bold">
                    kl. {fmtTime(h.start)}–{fmtTime(h.end)}
                  </p>
                  <p className={`text-xs ${first ? 'text-white/80' : 'text-muted'}`}>
                    {isTomorrow ? 'i morgen' : fmtUntil(h.start, now)}
                  </p>
                </div>
                <p className="text-right">
                  <span className="tal text-xl font-extrabold tracking-tight" style={first ? undefined : { color: level.ink }}>
                    {fmtKr(h.price)}
                  </span>
                  <span className={`ml-1 text-xs ${first ? 'text-white/80' : 'text-muted'}`}>kr/kWh</span>
                </p>
              </li>
            );
          })}
        </ol>
      )}
      {list.length > 0 && list.length < count && (
        <p className="text-center text-sm text-muted">Der er kun {list.length} timer tilbage i dag.</p>
      )}
    </div>
  );
}
