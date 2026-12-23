import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Receipt, RunwayData } from './types';

interface BreakdownCall {
  compact?: boolean;
  hasViewAllHandler: boolean;
}

const breakdownCalls: BreakdownCall[] = [];

vi.mock('@yggdrasil-lab/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@yggdrasil-lab/ui')>();
  const passthrough: React.FC<{ children?: React.ReactNode }> = ({ children }) =>
    React.createElement('div', null, children);
  return {
    ...actual,
    AlertBanner: passthrough,
    AppHeader: () => React.createElement('header'),
    AppShell: ({ children }: { children?: React.ReactNode }) =>
      React.createElement('main', null, children),
    BottomNav: () => React.createElement('nav'),
    Button: passthrough,
    LoadingState: () => React.createElement('div'),
    PwaUpdateBanner: () => React.createElement('div'),
    SessionExpiredBanner: () => React.createElement('div'),
    clearBrowserCaches: vi.fn(async () => {}),
    usePwaUpdate: () => ({
      needRefresh: false,
      applyUpdate: async () => {},
      dismissUpdate: () => {},
    }),
  };
});

vi.mock('./components/AccountView', () => ({
  AccountView: () => React.createElement('div', { 'data-mock': 'AccountView' }),
}));
vi.mock('./components/CategorySpendingBreakdown', () => ({
  CategorySpendingBreakdown: (props: {
    compact?: boolean;
    onViewAllBudgetsClick?: () => void;
  }) => {
    breakdownCalls.push({
      compact: props.compact,
      hasViewAllHandler: typeof props.onViewAllBudgetsClick === 'function',
    });
    return React.createElement('div', {
      'data-mock': 'CategorySpendingBreakdown',
      'data-compact': String(Boolean(props.compact)),
    });
  },
}));
vi.mock('./components/CreditBackstopPill', () => ({
  CreditBackstopPill: () => React.createElement('div', { 'data-mock': 'CreditBackstopPill' }),
}));
vi.mock('./components/DataManagementModal', () => ({
  DataManagementModal: () => null,
}));
vi.mock('./components/QuickLogModal', () => ({
  QuickLogModal: () => null,
}));
vi.mock('./components/ReceiptsHubModal', () => ({
  ReceiptsHubModal: () => null,
}));
vi.mock('./components/RunwayClock', () => ({
  RunwayClock: () => React.createElement('div', { 'data-mock': 'RunwayClock' }),
}));
vi.mock('./components/TagSpendingBreakdown', () => ({
  TagSpendingBreakdown: () => React.createElement('div', { 'data-mock': 'TagSpendingBreakdown' }),
}));
vi.mock('./components/ToolsHubView', () => ({
  ToolsHubView: () => React.createElement('div', { 'data-mock': 'ToolsHubView' }),
}));
vi.mock('./components/WeeklyBurnTracker', () => ({
  WeeklyBurnTracker: () => React.createElement('div', { 'data-mock': 'WeeklyBurnTracker' }),
}));

import { SessionExpiredError } from '@yggdrasil-lab/ui';
import {
  INITIAL_LOAD_OPTIONS,
  MidasLoadDeps,
  MidasTabContent,
  runMidasLoad,
  runMidasManualRefresh,
  unregisterStaleServiceWorkers,
} from './App';

function makeRunway(): RunwayData {
  return {
    as_of_date: '2026-12-23',
    primary_runway_weeks: 52,
    primary_runway_years: 1,
    is_perpetual: false,
    time_banked_this_week: 0.5,
    weekly_spend_this_week: 500,
    weekly_budget_target: 600,
    breakdown: {
      cash_balance: 10000,
      growth_balance: 20000,
      locked_balance: 5000,
      total_liquid_balance: 30000,
      emergency_weeks: 16.6,
      growth_weeks: 33.3,
      is_perpetual: false,
      perpetual_threshold_weekly_income: 600,
      weekly_burn_rate: 600,
    },
  };
}

function makeDeps(overrides: Partial<MidasLoadDeps> = {}) {
  const callOrder: string[] = [];
  const state = {
    loading: [] as boolean[],
    errors: [] as Array<string | null>,
    data: [] as Array<RunwayData | null>,
    sessionExpired: [] as boolean[],
    needsReviewCount: [] as number[],
    pendingCount: [] as number[],
    budgetBumps: 0,
  };
  const deps: MidasLoadDeps = {
    fetchRunwayFn: vi.fn(async () => {
      callOrder.push('fetchRunway');
      return makeRunway();
    }),
    fetchReceiptsFn: vi.fn(async () => {
      callOrder.push('fetchReceipts');
      return [] as Receipt[];
    }),
    refreshCategoriesFn: vi.fn(async () => {
      callOrder.push('refreshCategories');
    }),
    clearCachesFn: vi.fn(async () => {
      callOrder.push('clearBrowserCaches');
    }),
    setLoading: (value) => state.loading.push(value),
    setError: (value) => state.errors.push(value),
    setData: (value) => state.data.push(value),
    setNeedsReviewReceiptsCount: (value) => state.needsReviewCount.push(value),
    setPendingReceiptsCount: (value) => state.pendingCount.push(value),
    setSessionExpired: (value) => state.sessionExpired.push(value),
    bumpBudgetRefreshKey: () => {
      state.budgetBumps += 1;
    },
    ...overrides,
  };
  return { deps, callOrder, state };
}

describe('Midas App load speed optimizations', () => {
  beforeEach(() => {
    breakdownCalls.length = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('mounts CategorySpendingBreakdown once on mobile overview in compact mode', () => {
    renderToStaticMarkup(
      React.createElement(MidasTabContent, {
        activeTab: 'overview',
        isDesktop: false,
        runway: makeRunway(),
        budgetRefreshKey: 0,
        pendingReceiptsCount: 0,
        needsReviewReceiptsCount: 0,
        onRefresh: () => {},
        onSelectTab: () => {},
        onOpenQuickLog: () => {},
        onOpenReceipts: () => {},
        onOpenData: () => {},
      })
    );

    expect(breakdownCalls).toHaveLength(1);
    expect(breakdownCalls[0]).toEqual({ compact: true, hasViewAllHandler: true });
  });

  it('mounts CategorySpendingBreakdown once on desktop overview in full mode', () => {
    renderToStaticMarkup(
      React.createElement(MidasTabContent, {
        activeTab: 'overview',
        isDesktop: true,
        runway: makeRunway(),
        budgetRefreshKey: 0,
        pendingReceiptsCount: 0,
        needsReviewReceiptsCount: 0,
        onRefresh: () => {},
        onSelectTab: () => {},
        onOpenQuickLog: () => {},
        onOpenReceipts: () => {},
        onOpenData: () => {},
      })
    );

    expect(breakdownCalls).toHaveLength(1);
    expect(breakdownCalls[0]).toEqual({ compact: false, hasViewAllHandler: false });
  });

  it('skips duplicate category refresh on initial mount load', async () => {
    expect(INITIAL_LOAD_OPTIONS).toEqual({ includeCategories: false });
    const { deps, state } = makeDeps();

    await runMidasLoad(deps, INITIAL_LOAD_OPTIONS);

    expect(deps.fetchRunwayFn).toHaveBeenCalledTimes(1);
    expect(deps.fetchReceiptsFn).toHaveBeenCalledTimes(1);
    expect(deps.refreshCategoriesFn).not.toHaveBeenCalled();
    expect(state.budgetBumps).toBe(1);
    expect(state.sessionExpired.at(-1)).toBe(false);
    expect(state.loading.at(-1)).toBe(false);
  });

  it('refreshes categories by default on non-initial reloads', async () => {
    const { deps } = makeDeps();

    await runMidasLoad(deps);

    expect(deps.refreshCategoriesFn).toHaveBeenCalledTimes(1);
  });

  it('clears browser caches before reloading and refreshes categories on manual refresh', async () => {
    const { deps, callOrder } = makeDeps();

    await runMidasManualRefresh(deps);

    expect(deps.clearCachesFn).toHaveBeenCalledTimes(1);
    expect(deps.refreshCategoriesFn).toHaveBeenCalledTimes(1);
    expect(callOrder[0]).toBe('clearBrowserCaches');
    expect(callOrder).toContain('fetchRunway');
    expect(callOrder).toContain('refreshCategories');
  });

  it('reloads metrics and resets loading state even when clearCachesFn rejects', async () => {
    const cacheErr = new Error('Cache delete failed');
    const { deps, state } = makeDeps({
      clearCachesFn: vi.fn(async () => {
        throw cacheErr;
      }),
    });

    await expect(runMidasManualRefresh(deps)).rejects.toThrow('Cache delete failed');

    expect(deps.clearCachesFn).toHaveBeenCalledTimes(1);
    expect(deps.fetchRunwayFn).toHaveBeenCalledTimes(1);
    expect(deps.refreshCategoriesFn).toHaveBeenCalledTimes(1);
    expect(state.loading.at(-1)).toBe(false);
  });

  it('propagates SessionExpiredError to sessionExpired state without swallowing', async () => {
    const expiredErr = new SessionExpiredError('Session expired');
    const { deps, state } = makeDeps({
      fetchRunwayFn: vi.fn(async () => {
        throw expiredErr;
      }),
    });

    await runMidasLoad(deps, INITIAL_LOAD_OPTIONS);

    expect(state.sessionExpired).toEqual([true]);
    expect(state.data).toEqual([null]);
    expect(state.loading.at(-1)).toBe(false);
  });

  it('passively unregisters stale service workers without calling register or clearing caches', async () => {
    const unregisterA = vi.fn().mockResolvedValue(true);
    const unregisterB = vi.fn().mockResolvedValue(false);
    const register = vi.fn();
    const getRegistrations = vi.fn().mockResolvedValue([
      { unregister: unregisterA },
      { unregister: unregisterB },
    ]);
    const cacheKeys = vi.fn();
    const cacheDelete = vi.fn();

    vi.stubGlobal('navigator', {
      serviceWorker: {
        getRegistrations,
        register,
      },
    });
    vi.stubGlobal('window', {
      caches: {
        keys: cacheKeys,
        delete: cacheDelete,
      },
    });

    const count = await unregisterStaleServiceWorkers();

    expect(count).toBe(1);
    expect(getRegistrations).toHaveBeenCalledTimes(1);
    expect(unregisterA).toHaveBeenCalledTimes(1);
    expect(unregisterB).toHaveBeenCalledTimes(1);
    expect(register).not.toHaveBeenCalled();
    expect(cacheKeys).not.toHaveBeenCalled();
    expect(cacheDelete).not.toHaveBeenCalled();
  });

  it('returns 0 cleanly when serviceWorker or getRegistrations is unavailable', async () => {
    vi.stubGlobal('navigator', {});
    await expect(unregisterStaleServiceWorkers()).resolves.toBe(0);

    vi.stubGlobal('navigator', { serviceWorker: {} });
    await expect(unregisterStaleServiceWorkers()).resolves.toBe(0);
  });
});
