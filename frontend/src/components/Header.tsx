import { usePrices } from '../lib/usePrices';
import type { Area } from '../lib/prices';
import { Logo, Segmented } from './ui';

export default function Header() {
  const { area, setArea } = usePrices();

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4">
        <a href="/" className="flex items-center gap-2.5" aria-label="GrønSpot – forside">
          <Logo />
          <span className="leading-none">
            <span className="block text-lg font-extrabold tracking-tight">GrønSpot</span>
            <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-brand">Dansk elspot</span>
          </span>
        </a>
        <Segmented<Area>
          label="Prisområde"
          size="sm"
          value={area}
          onChange={setArea}
          options={[
            { value: 'DK1', label: 'Vest' },
            { value: 'DK2', label: 'Øst' },
          ]}
        />
      </div>
    </header>
  );
}
