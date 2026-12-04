import { expect, test } from '@playwright/test';

import { login, users } from './helpers.js';

test.describe('«Мої дисципліни»', () => {
  test('список → навантаження → тематичний план і збереження правил', async ({ page }) => {
    await login(page, users.teacher);
    await page.getByRole('link', { name: 'Мої дисципліни', exact: true }).click();
    await expect(page).toHaveURL(/\/my-disciplines$/);
    await expect(page.getByRole('heading', { name: 'Мої дисципліни', exact: true })).toBeVisible();

    await page.getByRole('main').getByRole('link').first().click();
    await expect(page).toHaveURL(/\/my-disciplines\/[0-9a-f-]+$/);
    await expect(page.getByRole('region', { name: 'Тематичний план' })).toBeVisible();

    const rules = page.getByRole('region', { name: 'Правила оцінювання' });
    await rules.getByRole('button', { name: 'Мінімум оцінок для пропозиції: +' }).click();
    await rules.getByRole('button', { name: 'Зберегти правила' }).click();
    await expect(rules.getByText('Правила збережено')).toBeVisible();
  });
});
