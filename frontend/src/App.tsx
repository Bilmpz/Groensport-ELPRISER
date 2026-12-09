import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Header from './components/Header';
import NowCard from './components/NowCard';
import { Card } from './components/ui';
import { AREAS, fmtTime } from './lib/prices';
import { PricesProvider } from './lib/PricesProvider';
import { GRID } from './lib/tariffs';
import { usePrices } from './lib/usePrices';
import TodayPage from './pages/TodayPage';
import TomorrowPage from './pages/TomorrowPage';
import CheapestPage from './pages/CheapestPage';
import BestWindowPage from './pages/BestWindowPage';
import SummaryPage from './pages/SummaryPage';

const queryClient = new QueryClient();

const TABS = [
  { path: '/today', label: 'I dag' },
  { path: '/tomorrow', label: 'I morgen' },
  { path: '/cheapest', label: 'Billigste timer' },
  { path: '/best-window', label: 'Bedste vindue' },
  { path: '/summary', label: 'Oversigt' },
];

function Skeleton() {
  return (
    <div aria-hidden className="mt-5 animate-pulse space-y-4">
      <div className="h-64 rounded-[32px] bg-surface" />
      <div className="flex gap-2">
        {TABS.map((t) => (
          <div key={t.path} className="h-10 w-24 rounded-full bg-surface" />
        ))}
      </div>
      <div className="h-72 rounded-[26px] bg-surface" />
    </div>
  );
}

function Shell() {
  const { pathname } = useLocation();
  const { area, today, isLoading, error, refetch, updatedAt } = usePrices();

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16">
        <h1 className="mt-6 text-[2.1rem] leading-[1.08] tracking-tight sm:text-5xl">
          Elprisen i
          <br />
          <span className="font-extrabold">{AREAS[area].long}</span>
        </h1>
        <p className="mt-2 text-muted">
          Samlet pris inkl. afgifter, nettarif og moms
          {updatedAt ? ` · opdateret kl. ${fmtTime(updatedAt)}` : ''}
        </p>

        {today ? (
          <>
            <NowCard />

            <nav aria-label="Sider" className="no-scrollbar -mx-4 mt-6 flex gap-1.5 overflow-x-auto px-4 py-1">
              {TABS.map((tab) => (
                <NavLink
                  key={tab.path}
                  to={tab.path}
                  className={({ isActive }) =>
                    `flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors duration-200 ${
                      isActive ? 'bg-ink text-white' : 'bg-white ring-1 ring-line hover:bg-surface'
                    }`
                  }
                >
                  {tab.label}
                </NavLink>
              ))}
            </nav>

            {/* Nøglen får hver side til at glide ind, når man skifter. */}
            <div key={pathname} className="ind mt-4">
              <Routes>
                <Route path="/" element={<Navigate to="/today" replace />} />
                <Route path="/today" element={<TodayPage />} />
                <Route path="/tomorrow" element={<TomorrowPage />} />
                <Route path="/cheapest" element={<CheapestPage />} />
                <Route path="/best-window" element={<BestWindowPage />} />
                <Route path="/summary" element={<SummaryPage />} />
                <Route path="*" element={<Navigate to="/today" replace />} />
              </Routes>
            </div>
          </>
        ) : error && !isLoading ? (
          <Card className="mt-5">
            <p role="alert" className="font-semibold">
              Priserne kunne ikke hentes lige nu.
            </p>
            <p className="mt-1 text-sm text-muted">{error.message}</p>
            <button type="button" onClick={refetch} className="mt-4 h-11 rounded-full bg-ink px-5 font-semibold text-white">
              Prøv igen
            </button>
          </Card>
        ) : (
          <Skeleton />
        )}
      </main>

      <footer className="mx-auto w-full max-w-3xl px-4 pb-10">
        <p className="border-t border-line pt-5 text-sm text-muted">
          Spotpriser fra Nord Pool og tariffer fra DataHub via{' '}
          <a
            href="https://www.energidataservice.dk/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4"
          >
            Energi Data Service
          </a>
          . Prisen er spotpris plus elafgift, Energinets tariffer, nettarif ({GRID[area].name}) og moms. Dit elselskabs
          tillæg og abonnement er ikke med.
        </p>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PricesProvider>
        <BrowserRouter>
          <Shell />
        </BrowserRouter>
      </PricesProvider>
    </QueryClientProvider>
  );
}
