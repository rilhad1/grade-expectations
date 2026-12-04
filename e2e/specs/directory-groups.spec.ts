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

test.describe('Деканат: навантаження', () => {
  test('таблиця навантажень з фільтром за групою', async ({ page }) => {
    await login(page, users.dekanat);
    await page.goto('/admin/loads');
    const rows = page.getByRole('row');
    await expect(rows.nth(1)).toBeVisible();
    const before = await rows.count();
    await page.getByLabel('Група', { exact: true }).selectOption({ index: 1 });
    await expect.poll(async () => rows.count()).toBeLessThanOrEqual(before);
    await page.getByRole('button', { name: 'Додати навантаження' }).click();
    await expect(page.getByRole('dialog', { name: 'Додати навантаження' })).toBeVisible();
  });
});

test.describe('Деканат: семестри', () => {
  test('список семестрів, форма редагування й майстер', async ({ page }) => {
    await login(page, users.dekanat);
    await page.goto('/admin/semesters');
    await expect(page.getByRole('row').nth(1)).toBeVisible();
    await page
      .getByRole('button', { name: /^Редагувати:/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog', { name: 'Редагувати семестр' });
    await expect(dialog.getByLabel('Початок', { exact: true }).first()).toHaveValue(
      /\d{4}-\d{2}-\d{2}/,
    );
    await dialog.getByRole('button', { name: 'Скасувати' }).click();
    await page.getByRole('button', { name: 'Новий семестр' }).click();
    const wizard = page.getByRole('dialog', { name: 'Новий семестр' });
    await expect(wizard.getByRole('listitem').first()).toHaveAttribute('aria-current', 'step');
    await wizard.getByRole('button', { name: 'Закрити' }).click();
  });
});

test.describe('Деканат: конструктор розкладу', () => {
  test('чернетка: панель навантажень, сітка, конфлікти; відкидання чернетки', async ({ page }) => {
    await login(page, users.dekanat);
    await page.goto('/admin/schedule-builder');
    await expect(page.getByRole('heading', { name: 'Конструктор розкладу' })).toBeVisible();
    await page.getByRole('radio', { name: 'За викладачем' }).click();
    await page.getByRole('radio', { name: 'За групою' }).click();
    await page.getByRole('button', { name: 'Створити чернетку для редагування' }).click();
    await expect(page.getByRole('region', { name: 'Навантаження' })).toBeVisible();
    await expect(page.getByRole('region', { name: /^Конфлікти/ })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Пн, 1 пара, щотижня' })).toBeVisible();
    await page.getByRole('button', { name: 'Відкинути чернетку' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Відкинути чернетку' }).click();
    await expect(
      page.getByRole('button', { name: 'Створити чернетку для редагування' }),
    ).toBeVisible();
  });
});
