import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DesignSystemPage } from './DesignSystemPage';

describe('DesignSystemPage', () => {
  it('показує всі розділи системи', () => {
    render(<DesignSystemPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Дизайн-система «Свіжа»' }),
    ).toBeInTheDocument();
    for (const name of [
      'Кольори',
      'Типографіка',
      'Кнопки',
      'Поля й вибір',
      'Відвідуваність, оцінки, клітинка',
      'Синхронізація',
      'Таблиця',
      'Діалоги, меню, підказки, тости',
      'Іконки',
    ]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
  });
});
