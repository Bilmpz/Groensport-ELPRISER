import type { CSSProperties } from 'react';
import { fmtKr, fmtTime, type DayView } from '../lib/prices';
import { LEVEL } from '../lib/display';

/** Time for time: gennemsnit pr. time med en lille søjle, så man kan skimme dagen. */
export default function HourList({ day, now }: { day: DayView; now?: number }) {
  const maxAbs = Math.max(...day.hours.map((h) => Math.abs(h.price)), 0.01);

  return (
    <section className="overflow-hidden rounded-[26px] bg-white ring-1 ring-line">
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <h2 className="font-extrabold tracking-tight">Time for time</h2>
        <span className="tal text-xs font-semibold text-muted">gns. {fmtKr(day.avg)} kr/kWh</span>
      </div>
      <ul className="stagger pb-2">
        {day.hours.map((h, i) => {
          const level = LEVEL[day.levelOf(h.price)];
          const current = now != null && h.start <= now && now < h.end;
          const past = now != null && h.end <= now;
          return (
            <li
              key={h.start}
              style={{ '--i': i, opacity: past ? 0.45 : 1 } as CSSProperties}
              className={`flex items-center gap-3 px-5 py-2 ${current ? 'bg-mint' : ''}`}
            >
              <span className="tal w-14 shrink-0 whitespace-nowrap text-sm font-semibold">
                {fmtTime(h.start).slice(0, 2)}–{fmtTime(h.end).slice(0, 2)}
              </span>
              <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-surface">
                <span
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${(Math.abs(h.price) / maxAbs) * 100}%`, background: level.bar }}
                />
              </span>
              <span className="tal w-12 shrink-0 text-right text-sm font-extrabold" style={{ color: level.ink }}>
                {fmtKr(h.price)}
              </span>
              {current ? (
                <span className="w-8 shrink-0 rounded-full bg-ink py-0.5 text-center text-[10px] font-bold text-white">NU</span>
              ) : (
                <span className="w-8 shrink-0" />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
