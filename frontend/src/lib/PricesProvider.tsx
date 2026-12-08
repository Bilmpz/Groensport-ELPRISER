import { useMemo, useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { addDays, dkDate, loadPrices, makeDayView, readCachedPrices, type Area, type PriceData } from './prices';
import { PricesContext, useNow, type PricesState } from './usePrices';

function readArea(): Area {
  try {
    const stored = localStorage.getItem('area');
    return stored === 'DK1' || stored === 'DK2' ? stored : 'DK2';
  } catch {
    return 'DK2';
  }
}

/**
 * Henter alle priser (i dag + i morgen, øst + vest) i ét kald og deler dem med hele appen.
 * Sider og prisområde regnes lokalt ud fra dem, så skift er øjeblikkelige.
 */
export function PricesProvider({ children }: { children: ReactNode }) {
  const [area, setAreaState] = useState<Area>(readArea);
  const now = useNow();
  const todayDate = dkDate(now);
  const tomorrowDate = addDays(todayDate, 1);

  const query = useQuery<PriceData>({
    queryKey: ['prices', todayDate],
    queryFn: () => loadPrices(todayDate),
    // Vis det gemte med det samme, og hent nyt i baggrunden.
    initialData: () => readCachedPrices(todayDate),
    initialDataUpdatedAt: () => readCachedPrices(todayDate)?.updatedAt,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
    retry: 2,
  });

  const data = query.data;
  const today = useMemo(
    () => (data ? makeDayView(todayDate, data.days[todayDate]?.[area] ?? []) : null),
    [data, todayDate, area],
  );
  const tomorrow = useMemo(
    () => (data ? makeDayView(tomorrowDate, data.days[tomorrowDate]?.[area] ?? []) : null),
    [data, tomorrowDate, area],
  );

  const value: PricesState = {
    area,
    setArea: (a) => {
      setAreaState(a);
      try {
        localStorage.setItem('area', a);
      } catch {
        // Ikke gemt – valget gælder stadig, så længe appen er åben.
      }
    },
    now,
    today,
    tomorrow,
    updatedAt: data?.updatedAt ?? null,
    isLoading: !today && (query.isFetching || !query.error),
    error: !today && !query.isFetching ? (query.error as Error | null) : null,
    refetch: () => void query.refetch(),
  };

  return <PricesContext.Provider value={value}>{children}</PricesContext.Provider>;
}
