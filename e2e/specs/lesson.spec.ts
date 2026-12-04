import { expect, test } from '@playwright/test';

import { login, users } from './helpers.js';

test.describe('«Сьогодні» і «Пара»', () => {
  test('поточна пара → відмітка, оцінка з підтвердженням, завершення з авто-«н»', async ({
    page,
  }) => {
    await login(page, users.teacher);
    await expect(page.getByRole('heading', { name: /Вітаємо/ })).toBeVisible();
    await page.getByRole('link', { name: 'Почати пару' }).click();
    await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]+$/);

    const rows = page.getByRole('list', { name: 'Студенти' }).getByRole('listitem');
    const first = rows.first();
    // За замовчуванням ніхто не відмічений
    await expect(first.getByText('не відмічено')).toBeVisible();
    await first.getByRole('button', { name: 'був', exact: true }).click();
    await expect(first.getByRole('button', { name: 'був', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Швидка оцінка присутньому одразу
    await first.getByLabel(/Поле оцінки/).fill('9');
    await page.keyboard.press('Enter');
    await expect(first.getByRole('button', { name: /Змінити оцінку 9/ })).toBeVisible();

    // Невідміченому студенту оцінка просить підтвердження
    const second = rows.nth(1);
    await second.getByLabel(/Поле оцінки/).fill('8');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alertdialog', { name: 'Студента не відмічено' })).toBeVisible();
    await page.getByRole('button', { name: 'Відмітити й поставити' }).click();
    await expect(second.getByRole('button', { name: 'був', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Завершення: решта невідмічених стає авто-«н»
    await page.getByRole('button', { name: /Завершити пару|Завершити для всіх груп/ }).click();
    await expect(page.getByRole('heading', { name: 'Пару завершено' })).toBeVisible();
  });
});
