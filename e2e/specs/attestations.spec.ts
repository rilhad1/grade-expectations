import { expect, test } from '@playwright/test';

import { login, users } from './helpers.js';

test.describe('«Атестації»', () => {
  test('вибір журналу → підтвердження результату студента → відомість недоступна без повного підтвердження', async ({
    page,
  }) => {
    await login(page, users.teacher);
    await page.getByRole('link', { name: 'Атестації', exact: true }).click();
    await expect(page).toHaveURL(/\/attestations$/);
    await page.getByRole('main').getByRole('link').first().click();
    await expect(page).toHaveURL(/\/attestations\/[0-9a-f-]+$/);

    const table = page.getByRole('table', { name: 'Атестація' });
    await expect(table).toBeVisible();
    await expect(page.getByText(/Підтверджено: 0 з/)).toBeVisible();

    await table
      .getByRole('button', { name: /^Підтвердити: / })
      .first()
      .click();
    await expect(page.getByText(/Підтверджено: 1 з/)).toBeVisible();
    await expect(table.getByRole('button', { name: /^Змінити: / })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Відомість DOCX' })).toBeDisabled();
  });
});
