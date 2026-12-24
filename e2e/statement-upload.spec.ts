import { expect, devices, type Locator, type Page, test } from '@playwright/test';
import { setupMockApi } from './helpers/mock-data';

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

const SYNTHETIC_PDF = {
  name: 'dbs-visa-2026-10.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n% synthetic test statement\n'),
};

async function assertNoHorizontalOverflow(page: Page) {
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  );
  expect(hasOverflow).toBe(false);
}

async function openStatementHub(page: Page): Promise<void> {
  await page.goto('/');
  const toolsTab = page
    .locator('header nav button:has-text("Tools"), nav button:has-text("Tools")')
    .locator('visible=true')
    .first();
  await toolsTab.click();
  await page.getByTestId('tools-workspace-statement').click();
  await expect(page.locator('text=Statement Ingestion Hub >> visible=true').first()).toBeVisible();
}

async function captureBannerScreenshot(
  page: Page,
  platform: string,
  filename: string,
  focusTarget: Locator
): Promise<void> {
  await focusTarget.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `screenshots/${platform}/${filename}` });
}

for (const { name, options } of PLATFORMS) {
  test.describe(`Statement Auto-Link & Commit Feedback - ${name.toUpperCase()}`, () => {
    test.use(options);

    test(`preserves credit_card type, auto-links preview, and renders commit feedback on ${name}`, async ({ page }) => {
      await setupMockApi(page, (state) => {
        state.accounts.push({
          id: 10,
          name: 'DBS Visa Platinum',
          account_type: 'credit_card',
          tier: 'cash',
          institution: 'DBS Bank',
          currency: 'SGD',
          expected_annual_return: 0,
          is_active: true,
        });
      });

      await openStatementHub(page);

      // 1. Upload synthetic DBS Visa statement and dry-run inspect
      await page.locator('input[type="file"]').first().setInputFiles(SYNTHETIC_PDF);
      await page.getByRole('button', { name: 'Inspect Statement' }).click();

      const autoLinkBanner = page.getByTestId('statement-auto-link-banner');
      await expect(autoLinkBanner).toBeVisible();
      await expect(autoLinkBanner).toContainText('DBS Visa Platinum');
      await expect(autoLinkBanner).toContainText('Auto-matched');
      await expect(autoLinkBanner).toContainText('matched by card/account digits');
      await assertNoHorizontalOverflow(page);
      await captureBannerScreenshot(page, name, '25-statement-autolink.png', autoLinkBanner);

      // 2. Click "Create new instead" and verify credit_card type is preserved
      await page.getByTestId('statement-create-new-btn').click();
      await expect(autoLinkBanner).toBeHidden();
      const accountTypeSelect = page.getByTestId('statement-account-type-select');
      await expect(accountTypeSelect).toBeVisible();
      await expect(accountTypeSelect).toHaveValue('credit_card');
      await assertNoHorizontalOverflow(page);
      await captureBannerScreenshot(page, name, '26-statement-config.png', accountTypeSelect);

      // 3. Re-select DBS Visa Platinum in the header dropdown and confirm sync
      await page.getByLabel('Target statement account').selectOption('10');
      await expect(autoLinkBanner).toBeVisible();
      await expect(autoLinkBanner).toContainText('Manual link');
      await page.getByTestId('statement-confirm-btn').click();

      const feedback = page.getByTestId('statement-commit-feedback');
      await expect(feedback).toBeVisible();
      await expect(feedback).toContainText('DBS Visa Platinum');
      await expect(feedback).toContainText('Linked to existing account');
      await expect(feedback).toContainText('27 added, 0 duplicates skipped');
      await expect(feedback).toContainText('Closing balance anchored');
      await assertNoHorizontalOverflow(page);
      await captureBannerScreenshot(page, name, '27-statement-committed.png', feedback);
    });
  });
}
