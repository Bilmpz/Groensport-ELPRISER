import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fmtKr, fmtRange, fmtTime, indexAt, type Level, type Slot } from '../lib/prices';
import { LEVEL } from '../lib/display';

interface Props {
  slots: Slot[];
  levelOf: (price: number) => Level;
  avg?: number;
  /** Hvis tidspunktet ligger i perioden: vis "nu", vælg det som standard og dæmp det forbigangne. */
  now?: number;
  /** Indeks (inkl.) der skal fremhæves, fx bedste vindue. */
  highlight?: { from: number; to: number };
  height?: number;
}

const GUTTER = 36; // plads til y-aksens tal

function niceStep(range: number): number {
  const raw = range / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const r = raw / mag;
  return (r > 5 ? 10 : r > 2 ? 5 : r > 1 ? 2 : 1) * mag;
}

/**
 * Søjlediagram, hvor man kan køre fingeren eller musen hen over søjlerne:
 * klokkeslæt og pris popper op over den søjle, man peger på.
 */
export default function PriceChart({ slots, levelOf, avg, now, highlight, height = 190 }: Props) {
  const n = slots.length;
  const nowIdx = now != null ? indexAt(slots, now) : -1;
  const [active, setActive] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const releaseTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(releaseTimer.current), []);

  const shown = active ?? (nowIdx >= 0 ? nowIdx : null);

  // Akse: altid med 0, så negative priser vises under nul-linjen.
  const prices = slots.map((s) => s.price);
  const minP = Math.min(0, ...prices);
  const maxP = Math.max(0, ...prices);
  const step = niceStep(maxP - minP || 1);
  const lo = Math.floor(minP / step) * step;
  const hi = Math.max(lo + step, Math.ceil(maxP / step) * step);
  const y = (v: number) => ((hi - v) / (hi - lo)) * height;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000);

  const gap = n > 48 ? 1 : 3;
  const radius = n > 48 ? 1.5 : 4;

  const pick = (clientX: number) => {
    const el = plotRef.current;
    if (!el || !n) return;
    const r = el.getBoundingClientRect();
    setActive(Math.min(n - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * n))));
  };

  const onPointerDown = (e: PointerEvent) => {
    window.clearTimeout(releaseTimer.current);
    pick(e.clientX);
  };
  const onPointerMove = (e: PointerEvent) => pick(e.clientX);
  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    // Lad prisen blive stående et øjeblik, så man kan nå at læse den.
    window.clearTimeout(releaseTimer.current);
    releaseTimer.current = window.setTimeout(() => setActive(null), 2500);
  };
  const onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') setActive(null);
  };
  // Browseren overtager, når man scroller lodret – så skal prisen ikke hænge.
  const onPointerCancel = () => setActive(null);

  const onKeyDown = (e: KeyboardEvent) => {
    const cur = shown ?? 0;
    const next =
      e.key === 'ArrowRight' ? cur + 1
      : e.key === 'ArrowLeft' ? cur - 1
      : e.key === 'Home' ? 0
      : e.key === 'End' ? n - 1
      : null;
    if (next == null) return;
    e.preventDefault();
    setActive(Math.min(n - 1, Math.max(0, next)));
  };

  const sel = shown != null ? slots[shown] : null;
  const selX = shown != null ? ((shown + 0.5) / n) * 100 : 0;
  const isNow = shown != null && shown === nowIdx;
  const valueText = sel ? `kl. ${fmtRange(sel)}, ${fmtKr(sel.price)} kr. pr. kWh` : undefined;

  return (
    <div className="select-none">
      {/* Prisboblen */}
      <div className="relative h-[52px]" style={{ marginLeft: GUTTER }}>
        {sel ? (
          <div
            className="chart-tip absolute top-0 -translate-x-1/2"
            style={{ left: `clamp(58px, ${selX}%, calc(100% - 58px))` }}
          >
            <div className="whitespace-nowrap rounded-2xl bg-ink px-3 py-1.5 text-center text-white shadow-lg shadow-ink/20">
              <div className="text-[11px] font-semibold text-white/70">
                {isNow ? 'Nu · ' : 'kl. '}
                {fmtRange(sel)}
              </div>
              <div className="tal text-[15px] font-extrabold leading-tight">
                {fmtKr(sel.price)} <span className="text-[11px] font-semibold text-white/70">kr/kWh</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="flex h-full items-center justify-center text-center text-xs font-semibold text-muted">
            Træk fingeren eller musen hen over søjlerne
          </p>
        )}
      </div>

      <div className="flex">
        {/* Y-akse */}
        <div className="relative shrink-0" style={{ width: GUTTER, height }} aria-hidden>
          {ticks.map((t) => (
            <span
              key={t}
              className="tal absolute right-2 -translate-y-1/2 text-[10px] text-muted"
              style={{ top: y(t) }}
            >
              {fmtKr(t)}
            </span>
          ))}
        </div>

        <div className="relative flex-1" style={{ height }}>
          {/* Gitterlinjer, nul-linje og gennemsnit */}
          {ticks.map((t) => (
            <div
              key={t}
              aria-hidden
              className="absolute inset-x-0 border-t"
              style={{ top: y(t), borderColor: t === 0 ? 'rgb(14 36 23 / 0.25)' : 'var(--color-line)' }}
            />
          ))}
          {avg != null && (
            <div
              aria-hidden
              className="absolute inset-x-0 border-t-[1.5px] border-dashed"
              style={{ top: y(avg), borderColor: 'rgb(14 36 23 / 0.35)' }}
            />
          )}

          <div
            ref={plotRef}
            role="slider"
            tabIndex={0}
            aria-label="Pris over døgnet – brug piletasterne for at gå gennem tidspunkterne"
            aria-valuemin={0}
            aria-valuemax={Math.max(0, n - 1)}
            aria-valuenow={shown ?? 0}
            aria-valuetext={valueText}
            className="chart-plot bars-grow absolute inset-0 rounded-sm"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerLeave}
            onPointerCancel={onPointerCancel}
            onKeyDown={onKeyDown}
            onBlur={() => setActive(null)}
          >
            {slots.map((s, i) => {
              const top = y(Math.max(s.price, 0));
              const bottom = y(Math.min(s.price, 0));
              const negative = s.price < 0;
              const inWindow = highlight ? i >= highlight.from && i <= highlight.to : false;
              const past = nowIdx >= 0 && i < nowIdx;
              const color = inWindow ? 'var(--color-brand-dark)' : LEVEL[levelOf(s.price)].bar;
              const opacity = highlight && !inWindow ? 0.28 : past ? 0.32 : 1;
              return (
                <div
                  key={i}
                  aria-hidden
                  className="bar"
                  style={{
                    left: `${(i / n) * 100}%`,
                    width: `calc(${100 / n}% - ${gap}px)`,
                    marginLeft: gap / 2,
                    top: negative ? top : Math.min(top, bottom - 2),
                    height: Math.max(2, bottom - top),
                    background: color,
                    opacity: i === shown ? 1 : opacity,
                    borderRadius: negative ? `0 0 ${radius}px ${radius}px` : `${radius}px ${radius}px 0 0`,
                    transformOrigin: negative ? 'top' : 'bottom',
                    boxShadow: i === shown ? '0 0 0 1.5px var(--color-ink)' : undefined,
                    ['--i' as string]: i,
                  }}
                />
              );
            })}

            {/* Lodret hjælpelinje op til boblen */}
            {sel && (
              <div
                aria-hidden
                className="chart-tip pointer-events-none absolute w-px bg-ink/40"
                style={{ left: `${selX}%`, top: -8, height: Math.max(0, y(Math.max(sel.price, 0)) + 6) }}
              />
            )}
          </div>
        </div>
      </div>

      {/* X-akse: hver 3. time */}
      <div className="relative h-6" style={{ marginLeft: GUTTER }} aria-hidden>
        {slots.map((s, i) => {
          const label = fmtTime(s.start);
          if (!label.endsWith(':00') || Number(label.slice(0, 2)) % 3 !== 0) return null;
          return (
            <span
              key={i}
              className="tal absolute top-1.5 -translate-x-1/2 text-[10px] text-muted"
              style={{ left: `${(i / n) * 100}%` }}
            >
              {label.slice(0, 2)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
