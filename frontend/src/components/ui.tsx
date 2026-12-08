import { useId, type CSSProperties, type ReactNode } from 'react';
import type { Level } from '../lib/prices';
import { LEVEL } from '../lib/display';


export function Card({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <section className={`rounded-[26px] bg-white p-5 ring-1 ring-line ${className}`} style={style}>
      {children}
    </section>
  );
}

export function Bolt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={className}>
      <path d="M11.5 2L4 11h6l-1.5 7L16 8h-6L11.5 2Z" fill="currentColor" />
    </svg>
  );
}

export function Logo({ size = 38 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-xl text-white"
      style={{ width: size, height: size, background: 'linear-gradient(135deg, #22c55e, #15803d)' }}
    >
      <Bolt className="size-[58%]" />
    </span>
  );
}

/** Pille-vælger med en glidende markering (bruges til øst/vest og i dag/i morgen). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = 'md',
}: {
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (value: T) => void;
  label: string;
  size?: 'sm' | 'md';
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="group" aria-label={label} className="relative flex rounded-full bg-surface p-1">
      <span
        aria-hidden
        className="absolute bottom-1 top-1 rounded-full bg-ink shadow-sm transition-transform duration-300 ease-out"
        style={{ left: 4, width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`relative z-10 flex-1 whitespace-nowrap rounded-full font-semibold transition-colors duration-200 disabled:opacity-35 ${
              size === 'sm' ? 'h-9 px-3.5 text-sm' : 'h-10 px-4'
            } ${active ? 'text-white' : 'text-ink'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: (n: number) => string;
  onChange: (n: number) => void;
}) {
  const id = useId();
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="font-bold">
          {label}
        </label>
        <span key={value} className="pop tal rounded-full bg-ink px-3.5 py-1.5 text-sm font-bold text-white">
          {value} {unit(value)}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-4 w-full cursor-pointer"
        style={{ accentColor: 'var(--color-brand)' }}
      />
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>
          {min} {unit(min)}
        </span>
        <span>
          {max} {unit(max)}
        </span>
      </div>
    </Card>
  );
}

export function LevelLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-muted">
      {(Object.keys(LEVEL) as Level[]).map((l) => (
        <li key={l} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-full" style={{ background: LEVEL[l].bar }} />
          {LEVEL[l].label}
        </li>
      ))}
    </ul>
  );
}
