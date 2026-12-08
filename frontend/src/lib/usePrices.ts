import { createContext, useContext, useEffect, useState } from 'react';
import type { Area, DayView } from './prices';

const QUARTER = 15 * 60_000;

/** Nuværende tid, opdateret præcis når et nyt kvarter starter (og når appen kommer i forgrunden). */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timer = 0;
    const delay = () => Math.min(QUARTER - (Date.now() % QUARTER) + 50, 60_000);
    const tick = () => {
      setNow(Date.now());
      timer = window.setTimeout(tick, delay());
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        window.clearTimeout(timer);
        tick();
      }
    };
    timer = window.setTimeout(tick, delay());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return now;
}

export interface PricesState {
  area: Area;
  setArea: (area: Area) => void;
  now: number;
  today: DayView | null;
  tomorrow: DayView | null;
  updatedAt: number | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

export const PricesContext = createContext<PricesState | null>(null);

export function usePrices(): PricesState {
  const ctx = useContext(PricesContext);
  if (!ctx) throw new Error('usePrices skal bruges inden i <PricesProvider>');
  return ctx;
}

export type DayChoice = 'today' | 'tomorrow';

/** Den valgte dag – falder tilbage til i dag, hvis morgendagens priser ikke findes (endnu). */
export function useChosenDay(choice: DayChoice): { day: DayView | null; isTomorrow: boolean } {
  const { today, tomorrow } = usePrices();
  return choice === 'tomorrow' && tomorrow ? { day: tomorrow, isTomorrow: true } : { day: today, isTomorrow: false };
}
