import { test, expect } from '@playwright/test';

test('production styles render without blocked inline loaders', async ({ page }) => {
  const policyErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /content.security.policy|violates.*directive/i.test(message.text())) {
      policyErrors.push(message.text());
    }
  });
  await page.goto('/welcome');
  await expect(page.getByRole('button', { name: 'Create your LIFEOS' })).toBeVisible();
  // Functional assertions alone can pass while critical-CSS loaders leave the app unstyled.
  await expect(page.locator('.welcome')).toHaveCSS('display', 'grid');
  await expect(page.locator('.auth-submit')).toHaveCSS('border-radius', /[1-9]/);
  expect(await page.locator('link[rel="stylesheet"][media="print"]').count()).toBe(0);
  expect(policyErrors).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.welcome')).toHaveCSS('display', 'grid');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
