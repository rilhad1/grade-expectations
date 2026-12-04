import { expect, test } from '@playwright/test';

import { login, users } from './helpers.js';

test.describe('«Розклад» викладача', () => {
  test('тиждень → запит на перенесення → видно в «Моїх запитах»', async ({ page }) => {
    await login(page, users.teacher);
    await page.getByRole('link', { name: 'Розклад', exact: true }).click();
    await expect(page).toHaveURL(/\/schedule$/);
    await expect(page.getByRole('heading', { name: 'Розклад', exact: true })).toBeVisible();

    // Наступний тиждень: заняття ще заплановані (сценарій погодження бере останню картку, тут перша)
    await page.getByRole('button', { name: 'Наступний тиждень' }).click();
    const tile = page.getByRole('main').locator('button[aria-label]:has(span)').first();
    await tile.click();
    await expect(page.getByRole('menuitem', { name: 'Відкрити заняття' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Запит на перенесення' }).click();

    const dialog = page.getByRole('dialog', { name: 'Запит на перенесення пари' });
    await expect(dialog).toBeVisible();
    const send = dialog.getByRole('button', { name: 'Надіслати запит' });
    await expect(send).toBeDisabled();
    // Та сама дата й пара — не запит; змінюємо пару
    await dialog.getByLabel('Бажана пара').selectOption('5');
    await dialog.getByLabel('Причина').fill('Конференція в цей час');
    await expect(send).toBeEnabled();
    await send.click();
    await expect(dialog.getByText('Запит надіслано деканату')).toBeVisible();
    await dialog.getByRole('button', { name: 'Готово', exact: true }).click();

    const mine = page.getByRole('region', { name: 'Мої запити' });
    await expect(mine.getByText('Очікує', { exact: true })).toBeVisible();
    await expect(mine.getByText('Конференція в цей час')).toBeVisible();
  });
});
