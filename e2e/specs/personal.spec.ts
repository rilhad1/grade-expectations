import { expect, test } from '@playwright/test';

import { login, users } from './helpers.js';

test.describe('«Вичитка годин», «Дані й календар», «Ще»', () => {
  test('вичитка показує підсумок і таблицю', async ({ page }) => {
    await login(page, users.teacher);
    await page.getByRole('link', { name: 'Вичитка годин', exact: true }).click();
    await expect(page).toHaveURL(/\/hours$/);
    await expect(page.getByRole('heading', { name: 'Вичитка годин', exact: true })).toBeVisible();
    await expect(page.getByText('План на семестр')).toBeVisible();
    await expect(page.getByRole('table', { name: 'Вичитка годин' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Експорт у CSV' })).toBeEnabled();
  });

  test('календар: нове посилання потребує підтвердження', async ({ page }) => {
    await login(page, users.teacher);
    await page.getByRole('link', { name: 'Дані й календар', exact: true }).click();
    await expect(page).toHaveURL(/\/profile$/);
    const field = page.getByLabel('Посилання на календар');
    await expect(field).toHaveValue(/\/calendar\//);
    const before = await field.inputValue();

    await page.getByRole('button', { name: 'Створити нове посилання' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Скасувати' }).click();
    await expect(field).toHaveValue(before);

    await page.getByRole('button', { name: 'Створити нове посилання' }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Створити нове посилання' })
      .click();
    await expect(field).not.toHaveValue(before);
  });

  test('«Ще» веде в розділи й перемикає тему', async ({ page }) => {
    await login(page, users.teacher);
    await page.goto('/more');
    await expect(page.getByRole('navigation', { name: 'Інші розділи' })).toBeVisible();
    await page.getByRole('radio', { name: 'Темна' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'dark');
  });
});
