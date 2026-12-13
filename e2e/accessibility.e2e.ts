// SPDX-License-Identifier: MIT
import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  attachRuntimeGuards,
  createWebActor,
  SignInAs,
  SignOutSession,
} from './support/playwrightScreenplay';

const VIEWPORTS = [
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

const SNAPSHOT_VIEWPORTS = [
  { label: 'mobile', width: 375, height: 667 },
  { label: 'desktop', width: 1440, height: 900 },
] as const;

async function assertFooterNonOverlap(page: Page): Promise<void> {
  const main = page.locator('main').first();
  const footer = page.locator('footer').first();
  const mainBox = await main.boundingBox();
  const footerBox = await footer.boundingBox();
  expect(mainBox).not.toBeNull();
  expect(footerBox).not.toBeNull();
  if (mainBox !== null && footerBox !== null) {
    expect(footerBox.y).toBeGreaterThanOrEqual(mainBox.y + mainBox.height - 1);
  }
}

async function assertResponsiveAndInFlowFooter(page: Page): Promise<void> {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    const overflowPx = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowPx).toBeLessThanOrEqual(0);

    const footerPosition = await page
      .locator('footer')
      .first()
      .evaluate((el) => globalThis.getComputedStyle(el).position);
    expect(footerPosition).not.toBe('fixed');
    await assertFooterNonOverlap(page);
  }
}

async function assertWcagAndSnapshot(
  page: Page,
  slug: string,
  masks: readonly Locator[] = [],
): Promise<void> {
  for (const vp of SNAPSHOT_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations).toEqual([]);

    await expect(page).toHaveScreenshot(`snapshot-${slug}-${vp.label}.png`, {
      fullPage: true,
      animations: 'disabled',
      mask: [...masks],
    });
  }
}

test.describe('Auditoría WCAG 2.1 AA, 3-Viewports y Regresión Visual Determinista', () => {
  test('REQ-008/REQ-011: Vista Login cumple WCAG 2.1 AA, 0 overflow y footer in-flow', async ({
    page,
  }) => {
    const guards = await attachRuntimeGuards(page);
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    await assertResponsiveAndInFlowFooter(page);
    await assertWcagAndSnapshot(page, 'login-dark');

    expect(guards.pageErrors).toEqual([]);
    expect(await guards.readCspViolations()).toEqual([]);
  });

  test('REQ-008/REQ-009/REQ-011: Dashboard autenticado real (MOCK_SN_00000001) cumple WCAG 2.1 AA y regresión visual', async ({
    page,
  }) => {
    const guards = await attachRuntimeGuards(page);
    const viewer = createWebActor('AuditorWCAG', 'viewer', page);

    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await viewer.attemptsTo(SignInAs('viewer', 'ViewerPass123!'));
    await expect(page.getByText('MOCK_SN_00000001')).toBeVisible();
    await expect(page.getByText('85%').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    await assertResponsiveAndInFlowFooter(page);
    const dynamicClock = page.getByText(/Última lectura:/);
    await assertWcagAndSnapshot(page, 'dashboard-dark', [dynamicClock]);

    await viewer.attemptsTo(SignOutSession());
    expect(guards.unexpectedConsoleErrors()).toEqual([]);
    expect(guards.pageErrors).toEqual([]);
    expect(await guards.readCspViolations()).toEqual([]);
  });
});
