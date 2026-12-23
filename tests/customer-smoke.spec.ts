import { expect, test } from '@playwright/test';

test('customer homepage and cart navigation work', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Groceries, delivered with care' })).toBeVisible();
  await expect(page.getByPlaceholder('Search for atta, milk, fruits...')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();

  await page.getByRole('navigation', { name: 'Mobile navigation' })
    .getByRole('link', { name: /Cart/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
});
