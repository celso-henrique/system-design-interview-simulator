import { test, expect } from '@playwright/test';

test('practice, finish and review an interview', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /URL Shortener \(bit.ly\)/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Role').selectOption('data');
  await dialog.getByRole('button', { name: 'Staff+' }).click();
  await dialog.getByRole('button', { name: 'Bar raiser' }).click();
  await dialog.getByLabel('Duration (minutes)').fill('15');
  await dialog.getByLabel('Provider').selectOption('fake');
  await dialog.getByLabel('Model').fill('fake-1');
  await dialog.getByRole('button', { name: 'Start interview' }).click();
  await expect(page.getByText('Staff+ Data Engineer · Bar raiser')).toBeVisible();
  await expect(page.getByText('Fake interviewer reply 1.')).toBeVisible();
  await page.getByRole('textbox', { name: /message/i }).fill('What scale should I assume?');
  await page.getByRole('textbox', { name: /message/i }).press('Enter');
  await expect(page.getByText('Fake interviewer reply 2.')).toBeVisible();
  const hint = page.getByRole('button', { name: /Hint \(3 left\)/ });
  await hint.click();
  await expect(page.getByRole('button', { name: /Hint \(2 left\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'End interview' }).click();
  await page.getByRole('button', { name: /confirm/i }).click();
  await expect(page.getByText(/\/100/)).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(8);
  await expect(page.getByRole('link', { name: /System Design Primer/i })).toHaveAttribute('href', /^https:\/\//);
  await page.goto('/history');
  await expect(page.getByText('Staff+ Data Engineer · Bar raiser')).toBeVisible();
});
