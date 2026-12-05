import type { TopicPlanDto } from '@ge/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchTopics } from '../../api/teaching';

import { TopicDialog } from './TopicDialog';

vi.mock('../../api/teaching', () => ({ fetchTopics: vi.fn() }));

const plan = (titles: string[]): TopicPlanDto => ({
  programId: '00000000-0000-4000-8000-000000000001',
  edition: null,
  loadKind: 'PRACTICE',
  topics: titles.map((title, i) => ({
    id: `00000000-0000-4000-8000-00000000001${String(i)}`,
    order: i,
    title,
    hours: 2,
    kind: 'PRACTICE',
  })),
});

const setup = (topic: string | null) => {
  const onSave = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TopicDialog
        loadId="load-1"
        topic={topic}
        homework={null}
        onSave={onSave}
        onClose={vi.fn()}
      />
    </QueryClientProvider>,
  );
  return { onSave };
};

describe('TopicDialog: тема з тематичного плану', () => {
  beforeEach(() => {
    vi.mocked(fetchTopics).mockReset();
  });

  it('вибір із плану підставляє назву теми й зберігає її як текст (так само для проведених)', async () => {
    vi.mocked(fetchTopics).mockResolvedValue(plan(['Вступ', 'Алгоритми']));
    const { onSave } = setup('Стара тема');
    const select = await screen.findByLabelText('З тематичного плану');
    await userEvent.selectOptions(select, '2. Алгоритми');
    expect(screen.getByLabelText('Тема заняття')).toHaveValue('Алгоритми');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));
    expect(onSave).toHaveBeenCalledWith({ topicText: 'Алгоритми', homework: null });
    expect(fetchTopics).toHaveBeenCalledWith('load-1');
  });

  it('порожній план або помилка мережі: вибору немає, лишається ручне введення', async () => {
    vi.mocked(fetchTopics).mockRejectedValue(new TypeError('offline'));
    setup(null);
    await vi.waitFor(() => {
      expect(fetchTopics).toHaveBeenCalled();
    });
    expect(screen.queryByLabelText('З тематичного плану')).toBeNull();
    expect(screen.getByLabelText('Тема заняття')).toBeInTheDocument();
  });
});
