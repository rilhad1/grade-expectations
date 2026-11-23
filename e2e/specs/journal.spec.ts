import { expect, test } from '@playwright/test';

import { login, users } from './helpers.js';

test.describe('журнал', () => {
  test('викладач відкриває журнал, відмічає «н» з клавіатури й ставить оцінку з підтвердженням', async ({
    page,
  }) => {
    await login(page, users.teacher);
    await page.goto('/gradebook');
    // Перший журнал зі списку
    await page.getByRole('main').getByRole('link').first().click();
    await expect(page).toHaveURL(/\/gradebook\/[0-9a-f-]+$/);
    const grid = page.getByRole('grid', { name: 'Журнал' });
    await expect(grid).toBeVisible();

    // «н» на активній клітинці
    await grid.focus();
    await page.keyboard.press('n');
    await expect(grid.getByRole('img', { name: 'не був' }).first()).toBeVisible();

    // Оцінка відсутньому студентові просить підтвердження
    await page.keyboard.press('8');
    await expect(page.getByRole('alertdialog', { name: /Студента/ })).toBeVisible();
    await page.getByRole('button', { name: 'Відмітити й поставити' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(grid.getByRole('img', { name: 'не був' })).toHaveCount(0);
  });

  test('панель пари відкривається кліком по даті й зберігає тему', async ({ page }) => {
    await login(page, users.teacher);
    await page.goto('/gradebook');
    await page.getByRole('main').getByRole('link').first().click();
    await page
      .getByRole('button', { name: /панель пари/ })
      .first()
      .click();
    const panel = page.getByRole('complementary', { name: 'Панель пари' });
    await expect(panel).toBeVisible();
    await panel.getByLabel('Тема пари').fill('Тестова тема журналу');
    await panel.getByLabel('Домашнє завдання').click();
    await expect(panel.getByText('Тема заповнена')).toBeVisible();
  });
});
