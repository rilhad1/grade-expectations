import { expect, test } from '@playwright/test';

import { login, users } from './helpers.js';

test.describe('Запити на перенесення', () => {
  test('викладач подає запит, деканат погоджує з вибором слота', async ({ browser }) => {
    const teacher = await (await browser.newContext()).newPage();
    await login(teacher, users.teacher);
    await teacher.goto('/schedule');
    await teacher.getByRole('button', { name: 'Наступний тиждень' }).click();
    await teacher.getByRole('main').locator('button[aria-label]:has(span)').last().click();
    await teacher.getByRole('menuitem', { name: 'Запит на перенесення' }).click();
    const dialog = teacher.getByRole('dialog', { name: 'Запит на перенесення пари' });
    await dialog.getByLabel('Бажана пара').selectOption('5');
    await dialog.getByLabel('Причина').fill('Тест погодження');
    await dialog.getByRole('button', { name: 'Надіслати запит' }).click();
    await expect(dialog.getByText('Запит надіслано деканату')).toBeVisible();

    const dean = await (await browser.newContext()).newPage();
    await login(dean, users.dekanat);
    await dean.goto('/admin/requests');
    await dean.getByRole('region', { name: 'Список запитів' }).getByRole('button').first().click();
    const detail = dean.getByRole('region', { name: 'Запит', exact: true });
    await expect(detail.getByText('Тест погодження')).toBeVisible();
    // Без коментаря відмова неможлива
    await expect(detail.getByRole('button', { name: 'Відхилити' })).toBeDisabled();
    await detail.getByRole('button', { name: /^Погодити:/ }).click();
    // Погоджений запит зникає з «Нових» і з'являється серед «Погоджених»
    await expect(dean.getByText('Запитів немає')).toBeVisible();
    await dean.getByRole('radio', { name: /^Погоджені/ }).click();
    await expect(
      dean.getByRole('region', { name: 'Список запитів' }).getByText('Погоджено'),
    ).toBeVisible();
  });
});
