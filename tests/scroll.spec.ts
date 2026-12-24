import { expect, test } from '@playwright/test';

/** The three things that must always work: the years, the families, the city. */
test.beforeEach(async ({ page }) => { await page.goto('./'); await expect(page.getByRole('heading', { name: 'Città Fracta' })).toBeVisible(); });

test('the years move and the event is shown', async ({ page }) => {
  const year = page.locator('.cf-year'); await expect(year).toHaveText('1216');
  await page.getByRole('button', { name: 'Next event' }).click(); await expect(year).not.toHaveText('1216');
});

test('a family can be found, and its page shows its house and ties', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Find a family' }).fill('dona'); await page.getByRole('option', { name: 'Donati', exact: true }).click();
  const note = page.locator('.lc-panel'); await expect(note.getByRole('heading', { name: 'Donati' })).toBeVisible(); await expect(note.getByRole('heading', { name: 'Ties' })).toBeVisible();
});

test('the city opens with both maps', async ({ page }) => {
  await page.getByRole('button', { name: 'The city' }).click();
  for (const name of ['1584', 'Today', 'Both']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
});

test('a marriage leads from one family tree to the other', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Find a family' }).fill('bardi'); await page.getByRole('option', { name: 'Bardi', exact: true }).click();
  await page.getByRole('button', { name: 'Open the family tree of the Bardi' }).click(); await expect(page.getByRole('heading', { name: 'The Bardi' })).toBeVisible();
  await page.locator('.cf-wed').getByRole('button', { name: /Acciaiuoli/ }).click(); await page.locator('.kin.wed .w').first().click();
  await expect(page.getByRole('heading', { name: 'The Acciaiuoli' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Back to the Bardi' })).toBeVisible();
});
