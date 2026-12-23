import React, { useEffect, useState } from 'react';
import {
  Clock,
  Landmark,
  LayoutDashboard,
  PieChart,
  PlusCircle,
  Wrench,
} from 'lucide-react';
import {
  AlertBanner,
  AppHeader,
  AppShell,
  BottomNav,
  Button,
  LoadingState,
  PwaUpdateBanner,
  SessionExpiredBanner,
  clearBrowserCaches,
  isSessionExpiredError,
  usePwaUpdate,
} from '@yggdrasil-lab/ui';
import { AccountView } from './components/AccountView';
import { CategorySpendingBreakdown } from './components/CategorySpendingBreakdown';
import { CreditBackstopPill } from './components/CreditBackstopPill';
import { DataManagementModal } from './components/DataManagementModal';
import { QuickLogModal } from './components/QuickLogModal';
import { ReceiptsHubModal } from './components/ReceiptsHubModal';
import { RunwayClock } from './components/RunwayClock';
import { TagSpendingBreakdown } from './components/TagSpendingBreakdown';
import { ToolsHubView } from './components/ToolsHubView';
import { WeeklyBurnTracker } from './components/WeeklyBurnTracker';
import { useCategories } from './taxonomy';
import { fetchReceipts, fetchRunway } from './transport';
import { Receipt, RunwayData } from './types';
import { isReceiptPending } from './utils/receipts';

export type MidasTab = 'overview' | 'accounts' | 'budgets' | 'tools';

const DESKTOP_TABS = [
  { id: 'overview', label: 'Full Dashboard', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { id: 'accounts', label: 'Accounts', icon: <Landmark className="w-3.5 h-3.5" /> },
  { id: 'budgets', label: 'Spending & Budgets', icon: <PieChart className="w-3.5 h-3.5" /> },
  { id: 'tools', label: 'Tools', icon: <Wrench className="w-3.5 h-3.5" /> },
];

const MOBILE_NAV_TABS = [
  { id: 'overview', label: 'Freedom', icon: <Clock className="w-4 h-4" /> },
  { id: 'accounts', label: 'Accounts', icon: <Landmark className="w-4 h-4" /> },
  { id: 'budgets', label: 'Budgets', icon: <PieChart className="w-4 h-4" /> },
  { id: 'tools', label: 'Tools', icon: <Wrench className="w-4 h-4" /> },
];

export interface LoadDataOptions {
  includeCategories?: boolean;
}

export const INITIAL_LOAD_OPTIONS: LoadDataOptions = {
  includeCategories: false,
};

export const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

export interface MidasLoadDeps {
  fetchRunwayFn: () => Promise<RunwayData>;
  fetchReceiptsFn: () => Promise<Receipt[]>;
  refreshCategoriesFn: () => Promise<void> | void;
  clearCachesFn: () => Promise<unknown>;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setData: (data: RunwayData | null) => void;
  setNeedsReviewReceiptsCount: (count: number) => void;
  setPendingReceiptsCount: (count: number) => void;
  setSessionExpired: (expired: boolean) => void;
  bumpBudgetRefreshKey: () => void;
}

function getIsDesktopMatch(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

/**
 * Tracks whether the viewport matches the desktop breakpoint so responsive views
 * mount a single widget instance instead of duplicating hidden/visible trees.
 */
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(getIsDesktopMatch);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    setIsDesktop(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return isDesktop;
}

/**
 * Loads runway metrics and receipt attention counts, optionally skipping category
 * refresh on initial mount because CategoryProvider already fetches categories once.
 */
export async function runMidasLoad(
  deps: MidasLoadDeps,
  options: LoadDataOptions = {}
): Promise<void> {
  const { includeCategories = true } = options;
  deps.setLoading(true);
  deps.setError(null);
  try {
    const [res, receiptRows] = await Promise.all([
      deps.fetchRunwayFn(),
      deps.fetchReceiptsFn().catch((receiptErr) => {
        console.warn('Failed to fetch receipt attention counts:', receiptErr);
        return [] as Receipt[];
      }),
    ]);
    deps.setData(res);
    deps.setNeedsReviewReceiptsCount(receiptRows.filter((r) => r.status === 'needs_review').length);
    deps.setPendingReceiptsCount(receiptRows.filter((r) => isReceiptPending(r)).length);
    deps.setSessionExpired(false);
    deps.bumpBudgetRefreshKey();
    if (includeCategories) {
      void deps.refreshCategoriesFn();
    }
  } catch (err) {
    console.error(err);
    if (isSessionExpiredError(err)) {
      deps.setSessionExpired(true);
    } else {
      deps.setError(err instanceof Error ? err.message : 'Failed to load runway metrics');
    }
    deps.setData(null);
  } finally {
    deps.setLoading(false);
  }
}

/**
 * Clears browser caches before reloading runway metrics and category taxonomy.
 */
export async function runMidasManualRefresh(deps: MidasLoadDeps): Promise<void> {
  deps.setLoading(true);
  await deps.clearCachesFn();
  await runMidasLoad(deps);
}

function useMidasAppState() {
  const { refreshCategories } = useCategories();
  const [data, setData] = useState<RunwayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MidasTab>('overview');
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(false);
  const [isDataModalOpen, setIsDataModalOpen] = useState(false);
  const [isReceiptsModalOpen, setIsReceiptsModalOpen] = useState(false);
  const [budgetRefreshKey, setBudgetRefreshKey] = useState(0);
  const [pendingReceiptsCount, setPendingReceiptsCount] = useState(0);
  const [needsReviewReceiptsCount, setNeedsReviewReceiptsCount] = useState(0);

  const makeLoadDeps = (): MidasLoadDeps => ({
    fetchRunwayFn: fetchRunway,
    fetchReceiptsFn: fetchReceipts,
    refreshCategoriesFn: refreshCategories,
    clearCachesFn: clearBrowserCaches,
    setLoading,
    setError,
    setData,
    setNeedsReviewReceiptsCount,
    setPendingReceiptsCount,
    setSessionExpired,
    bumpBudgetRefreshKey: () => setBudgetRefreshKey((prev) => prev + 1),
  });

  const loadData = (options?: LoadDataOptions) => runMidasLoad(makeLoadDeps(), options);

  useEffect(() => {
    void loadData(INITIAL_LOAD_OPTIONS);
  }, []);

  const handleRefresh = () => runMidasManualRefresh(makeLoadDeps());

  return {
    data, loading, sessionExpired, error, activeTab, setActiveTab,
    isQuickLogOpen, setIsQuickLogOpen, isDataModalOpen, setIsDataModalOpen,
    isReceiptsModalOpen, setIsReceiptsModalOpen, budgetRefreshKey,
    pendingReceiptsCount, needsReviewReceiptsCount, loadData, handleRefresh,
  };
}

export const MidasTabContent: React.FC<{
  activeTab: MidasTab;
  isDesktop: boolean;
  runway: RunwayData;
  budgetRefreshKey: number;
  pendingReceiptsCount: number;
  needsReviewReceiptsCount: number;
  onRefresh: () => void;
  onSelectTab: (tab: MidasTab) => void;
  onOpenQuickLog: () => void;
  onOpenReceipts: () => void;
  onOpenData: () => void;
}> = ({
  activeTab, isDesktop, runway, budgetRefreshKey, pendingReceiptsCount, needsReviewReceiptsCount,
  onRefresh, onSelectTab, onOpenQuickLog, onOpenReceipts, onOpenData,
}) => {
  switch (activeTab) {
    case 'overview':
      return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start max-w-lg lg:max-w-7xl mx-auto pb-24 lg:pb-0">
          <div className="lg:col-span-5 space-y-4 lg:space-y-6">
            <RunwayClock data={runway} />
            {Boolean(runway.breakdown.credit_backstop && runway.breakdown.credit_backstop.account_count > 0) && (
              <CreditBackstopPill
                summary={runway.breakdown.credit_backstop!}
                onClick={() => onSelectTab('accounts')}
              />
            )}
            <WeeklyBurnTracker data={runway} onQuickLogClick={onOpenQuickLog} onBudgetChanged={onRefresh} />
          </div>
          <div className="lg:col-span-7 space-y-4 lg:space-y-6">
            <CategorySpendingBreakdown
              compact={!isDesktop}
              onRefreshRunway={onRefresh}
              onViewAllBudgetsClick={isDesktop ? undefined : () => onSelectTab('budgets')}
            />
          </div>
        </div>
      );
    case 'accounts':
      return (
        <div className="max-w-lg lg:max-w-7xl mx-auto pb-24 lg:pb-0">
          <AccountView onRefreshRunway={onRefresh} />
        </div>
      );
    case 'budgets':
      return (
        <div className="max-w-lg lg:max-w-3xl mx-auto space-y-4 lg:space-y-6 pb-24 lg:pb-0">
          <WeeklyBurnTracker data={runway} onQuickLogClick={onOpenQuickLog} onBudgetChanged={onRefresh} />
          <CategorySpendingBreakdown onRefreshRunway={onRefresh} />
          <TagSpendingBreakdown onRefreshRunway={onRefresh} refreshKey={budgetRefreshKey} />
        </div>
      );
    case 'tools':
      return (
        <div className="max-w-lg lg:max-w-3xl mx-auto pb-24 lg:pb-0">
          <ToolsHubView
            baselineBurn={runway.breakdown.weekly_burn_rate}
            pendingReceiptsCount={pendingReceiptsCount}
            needsReviewReceiptsCount={needsReviewReceiptsCount}
            onRefreshRunway={onRefresh}
            onOpenReceiptsClick={onOpenReceipts}
            onOpenDataClick={onOpenData}
          />
        </div>
      );
  }
};

const MidasStatusBanners: React.FC<{
  sessionExpired: boolean;
  needRefresh: boolean;
  error: string | null;
  loading: boolean;
  hasData: boolean;
  onApplyUpdate: () => void;
  onDismissUpdate: () => void;
  onRefresh: () => void;
}> = ({ sessionExpired, needRefresh, error, loading, hasData, onApplyUpdate, onDismissUpdate, onRefresh }) => (
  <>
    {sessionExpired && <div className="mb-6"><SessionExpiredBanner /></div>}
    {needRefresh && <PwaUpdateBanner onReload={onApplyUpdate} onDismiss={onDismissUpdate} className="mb-6" />}
    {Boolean(error) && !sessionExpired && (
      <AlertBanner
        variant="error"
        title="Failed to load financial metrics"
        className="mb-6 p-4 shadow-lg"
        action={<Button variant="rose" size="sm" onClick={onRefresh} className="shrink-0">Retry</Button>}
      >
        {error}
      </AlertBanner>
    )}
    {loading && !hasData && <LoadingState label="Loading runway metrics..." variant="brand" className="py-24" />}
  </>
);

/**
 * Passively unregisters any stale service worker registrations without registering
 * a new worker or wiping CacheStorage on mount.
 */
export async function unregisterStaleServiceWorkers(): Promise<number> {
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    typeof navigator.serviceWorker?.getRegistrations !== 'function'
  ) {
    return 0;
  }
  const regs = await navigator.serviceWorker.getRegistrations();
  const results = await Promise.allSettled(regs.map((reg) => reg.unregister()));
  return results.filter((res) => res.status === 'fulfilled' && res.value === true).length;
}

function useMidasSwUpdate() {
  useEffect(() => {
    void unregisterStaleServiceWorkers().catch((err) => {
      console.error('Stale service worker unregister error:', err);
    });
  }, []);
  return usePwaUpdate();
}

/**
 * Root Midas application shell orchestrating runway telemetry, unified responsive
 * tab views, PWA update prompts, and global action modals.
 */
export const App: React.FC = () => {
  const s = useMidasAppState();
  const isDesktop = useIsDesktop();
  const { needRefresh, applyUpdate, dismissUpdate } = useMidasSwUpdate();

  return (
    <AppShell
      header={
        <AppHeader
          className="!bg-card !border-border/80 shadow-md"
          variant="brand"
          brandIcon={<img src="/favicon.svg" alt="Midas" className="w-full h-full object-contain rounded-xl" />}
          brandColor="overflow-hidden p-0 border border-accent/30"
          title="MIDAS"
          subtitle="Freedom Clock"
          tabs={DESKTOP_TABS}
          activeTab={s.activeTab}
          onChangeTab={(tabId) => s.setActiveTab(tabId as MidasTab)}
          onRefresh={() => void s.handleRefresh()}
          isRefreshing={s.loading}
          actions={
            <Button variant="brand" size="sm" icon={<PlusCircle className="w-3.5 h-3.5" />} onClick={() => s.setIsQuickLogOpen(true)} className="hidden sm:inline-flex">
              Log Expense
            </Button>
          }
        />
      }
      bottomNav={
        <BottomNav variant="brand" hideOnDesktop tabs={MOBILE_NAV_TABS} activeTab={s.activeTab} onChangeTab={(tabId) => s.setActiveTab(tabId as MidasTab)} className="!bg-card/95 !border-border" />
      }
    >
      <MidasStatusBanners
        sessionExpired={s.sessionExpired}
        needRefresh={needRefresh}
        error={s.error}
        loading={s.loading}
        hasData={Boolean(s.data)}
        onApplyUpdate={() => void applyUpdate()}
        onDismissUpdate={dismissUpdate}
        onRefresh={() => void s.handleRefresh()}
      />
      {s.data && (
        <>
          {s.data.breakdown.total_liquid_balance === 0 && (
            <AlertBanner
              variant="warning"
              title="Clean Ledger Ready"
              className="mb-6 p-4 rounded-2xl shadow"
              action={<Button variant="brand" size="sm" onClick={() => s.setActiveTab('tools')} className="shrink-0">Open Statement Hub</Button>}
            >
              Your ledger has zero balances. Upload a bank statement in the Tools tab to get started.
            </AlertBanner>
          )}
          <MidasTabContent
            activeTab={s.activeTab}
            isDesktop={isDesktop}
            runway={s.data}
            budgetRefreshKey={s.budgetRefreshKey}
            pendingReceiptsCount={s.pendingReceiptsCount}
            needsReviewReceiptsCount={s.needsReviewReceiptsCount}
            onRefresh={() => void s.loadData()}
            onSelectTab={s.setActiveTab}
            onOpenQuickLog={() => s.setIsQuickLogOpen(true)}
            onOpenReceipts={() => s.setIsReceiptsModalOpen(true)}
            onOpenData={() => s.setIsDataModalOpen(true)}
          />
        </>
      )}
      <QuickLogModal isOpen={s.isQuickLogOpen} onClose={() => s.setIsQuickLogOpen(false)} onSuccess={() => void s.loadData()} />
      <DataManagementModal isOpen={s.isDataModalOpen} onClose={() => s.setIsDataModalOpen(false)} onSuccess={() => void s.loadData()} />
      <ReceiptsHubModal isOpen={s.isReceiptsModalOpen} onClose={() => s.setIsReceiptsModalOpen(false)} onReceiptLinked={() => void s.loadData()} />
    </AppShell>
  );
};
