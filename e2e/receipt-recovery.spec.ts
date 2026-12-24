import { devices, expect, type Locator, type Page, test } from '@playwright/test';
import { setupMockApi } from './helpers/mock-data';
import type { MockApiState } from './helpers/mock-types';

const PLATFORMS = [
  {
    name: 'desktop',
    options: { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false },
  },
  {
    name: 'ios',
    options: {
      viewport: devices['iPhone 14'].viewport,
      userAgent: devices['iPhone 14'].userAgent,
      deviceScaleFactor: devices['iPhone 14'].deviceScaleFactor,
      isMobile: devices['iPhone 14'].isMobile,
      hasTouch: devices['iPhone 14'].hasTouch,
    },
  },
  {
    name: 'android',
    options: {
      viewport: devices['Pixel 7'].viewport,
      userAgent: devices['Pixel 7'].userAgent,
      deviceScaleFactor: devices['Pixel 7'].deviceScaleFactor,
      isMobile: devices['Pixel 7'].isMobile,
      hasTouch: devices['Pixel 7'].hasTouch,
    },
  },
];

function seedOffDateReceipt(state: MockApiState): void {
  state.transactions.push({
    id: 950,
    transaction_date: '2026-11-10',
    account_id: 1,
    account_name: 'Everyday Checking',
    amount: -100.5,
    currency: 'NZD',
    merchant: 'FreshMart Metro',
    raw_description: 'EFTPOS FRESHMART METRO',
    category: 'Groceries',
  });
  state.receipts.push({
    id: 95,
    merchant: 'FreshMart Metro',
    receipt_date: '2025-11-10',
    total_amount: 100.5,
    currency: 'NZD',
    status: 'unlinked',
    transaction_id: null,
    order_number: 'ORD-9001',
    has_image: false,
    is_processed: true,
    created_at: '2025-11-10T09:00:00Z',
    updated_at: '2025-11-10T09:00:00Z',
    items: [
      {
        id: 951,
        receipt_id: 95,
        item_name: 'Organic Pantry Pack',
        brand: 'FreshMart',
        category: 'Groceries',
        quantity: 1,
        unit_price: 100.5,
        total_price: 100.5,
        created_at: '2025-11-10T09:00:00Z',
      },
    ],
  });
  state.receiptCandidates = {
    ...state.receiptCandidates,
    95: [
      {
        transaction_id: 950,
        transaction_date: '2026-11-10',
        merchant: 'FreshMart Metro',
        raw_description: 'EFTPOS FRESHMART METRO',
        amount: -100.5,
        currency: 'NZD',
        account_id: 1,
        account_name: 'Everyday Checking',
        confidence: 0.72,
        match_reason: 'Exact NZD amount match (wide range: 365 days apart)',
        wideOnly: true,
      },
    ],
  };
}

async function openReceiptsHubAndExpand(page: Page, receiptId: number): Promise<void> {
  const toolsTab = page
    .locator('header nav button:has-text("Tools"), nav button:has-text("Tools")')
    .locator('visible=true')
    .first();
  await toolsTab.click();
  await page.getByTestId('receipts-hub-btn').click();
  const row = page.getByTestId(`receipt-row-${receiptId}`);
  await row.scrollIntoViewIfNeeded();
  await row.click();
}

async function assertNoHorizontalOverflow(page: Page, testId?: string): Promise<void> {
  const docOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  );
  expect(docOverflow).toBe(false);
  if (testId) {
    const elOverflow = await page.getByTestId(testId).evaluate(
      (el) => el.scrollWidth > el.clientWidth + 1
    );
    expect(elOverflow).toBe(false);
  }
}

async function captureViewportScreenshot(
  page: Page,
  platform: string,
  filename: string,
  focusTarget?: Locator
): Promise<void> {
  if (focusTarget) {
    await focusTarget.scrollIntoViewIfNeeded();
  }
  await page.waitForTimeout(200);
  await page.screenshot({ path: `screenshots/${platform}/${filename}` });
}

async function assertEmptyMerchantBlocked(
  page: Page,
  patchPayloads: Array<Record<string, unknown>>
): Promise<void> {
  await page.getByTestId('receipt-edit-merchant').fill('   ');
  await page.getByTestId('save-receipt-header-btn').click();
  await expect(page.getByTestId('receipt-header-editor-error')).toContainText(
    'Merchant name is required.'
  );
  expect(patchPayloads).toHaveLength(0);
}

for (const { name, options } of PLATFORMS) {
  test.describe(`Receipt Recovery (Wide Search & Inline Header Edit) - ${name.toUpperCase()}`, () => {
    test.use(options);

    test(`recovers off-date receipt via wide candidate search on ${name}`, async ({ page }) => {
      await setupMockApi(page, seedOffDateReceipt);
      await page.goto('/');
      await openReceiptsHubAndExpand(page, 95);

      const panel = page.getByTestId('receipt-candidates-panel-95');
      await expect(panel).toContainText('No matching ledger transactions found yet.');
      await assertNoHorizontalOverflow(page, 'receipt-candidates-panel-95');

      const wideBtn = page.getByTestId('wide-search-receipt-candidates-95');
      await expect(wideBtn).toBeVisible();
      await wideBtn.click();

      await expect(panel).toContainText('Wider range (+/- 1 yr)');
      await expect(page.getByTestId('reset-wide-search-receipt-candidates-95')).toBeVisible();
      await expect(page.getByTestId('receipt-candidate-95-950')).toBeVisible();
      await assertNoHorizontalOverflow(page, 'receipt-candidates-panel-95');
      await captureViewportScreenshot(page, name, '28-receipt-wide-candidate-search.png', panel);

      await page.getByTestId('link-receipt-candidate-95-950').click();
      const statusBanner = page.getByTestId('receipts-hub-status-banner');
      await expect(statusBanner).toContainText('Linked "FreshMart Metro"');
      await expect(page.getByTestId('receipt-row-95')).toContainText('Matched to Ledger');
      await captureViewportScreenshot(page, name, '29-receipt-wide-search-linked-banner.png', statusBanner);
    });

    test(`edits receipt header inline in ReceiptDetailModal and auto-matches on ${name}`, async ({
      page,
    }) => {
      const patchPayloads: Array<Record<string, unknown>> = [];
      await setupMockApi(page, seedOffDateReceipt);
      await page.route(/\/api\/receipts\/95$/, async (route, req) => {
        if (req.method() === 'PATCH') {
          patchPayloads.push((req.postDataJSON() || {}) as Record<string, unknown>);
        }
        await route.fallback();
      });

      await page.goto('/');
      await openReceiptsHubAndExpand(page, 95);

      await page.getByTestId('edit-receipt-details-95').click();
      const modal = page.getByTestId('receipt-detail-modal');
      await expect(modal).toBeVisible();
      await expect(page.getByTestId('receipt-candidates-panel-95')).toContainText(
        'No matching ledger transactions found yet.'
      );

      await page.getByTestId('edit-receipt-header-btn').click();
      const headerEditor = page.getByTestId('receipt-header-editor');
      await expect(headerEditor).toBeVisible();
      await assertNoHorizontalOverflow(page, 'receipt-header-editor');
      await captureViewportScreenshot(page, name, '30-receipt-header-editor.png', headerEditor);

      await assertEmptyMerchantBlocked(page, patchPayloads);

      // Fix receipt_date to match transaction 950 and clear order_number -> null
      await page.getByTestId('receipt-edit-merchant').fill('FreshMart Metro');
      await page.getByTestId('receipt-edit-date').fill('2026-11-10');
      await page.getByTestId('receipt-edit-order-number').fill('');
      await page.getByTestId('save-receipt-header-btn').click();

      await expect(headerEditor).toBeHidden();
      expect(patchPayloads).toHaveLength(1);
      expect(patchPayloads[0]).toEqual({
        receipt_date: '2026-11-10',
        merchant: 'FreshMart Metro',
        total_amount: 100.5,
        currency: 'NZD',
        order_number: null,
      });
      await expect(page.getByTestId('receipt-candidates-panel-95')).toHaveCount(0);
      await expect(modal).toContainText('Matched to Ledger');
      await captureViewportScreenshot(page, name, '31-receipt-header-auto-matched.png', modal);

      await page.getByRole('button', { name: 'Done' }).click();
      await expect(page.getByTestId('receipt-row-95')).toContainText('Matched to Ledger');
    });
  });
}
