import { expect, test } from '@playwright/test';

import { login, users } from './helpers.js';

test.describe('Деканат: довідники й групи', () => {
  test('додає й видаляє аудиторію', async ({ page }) => {
    await login(page, users.dekanat);
    await page.goto('/admin/directory');
    await page.getByRole('tab', { name: 'Аудиторії' }).click();
    await page.getByRole('button', { name: 'Додати аудиторію' }).click();
    const dialog = page.getByRole('dialog', { name: 'Додати аудиторію' });
    await dialog.getByLabel('Назва').fill('Е2Е-999');
    await dialog.getByRole('button', { name: 'Зберегти' }).click();
    await expect(page.getByRole('cell', { name: 'Е2Е-999', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Видалити: Е2Е-999' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Видалити' }).click();
    await expect(page.getByRole('cell', { name: 'Е2Е-999', exact: true })).toHaveCount(0);
  });

  test('показує склад групи і просить підтвердження зміни статусу', async ({ page }) => {
    await login(page, users.dekanat);
    await page.goto('/admin/groups');
    await page
      .getByRole('navigation', { name: 'Групи і студенти' })
      .getByRole('button')
      .first()
      .click();
    const detail = page.getByRole('region').filter({ hasText: 'Підгрупи' });
    await expect(detail.getByRole('row').nth(1)).toBeVisible();
    await detail.getByRole('combobox').first().selectOption('EXPELLED');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Скасувати' }).click();
    await expect(detail.getByRole('combobox').first()).toHaveValue('ACTIVE');
  });
});
