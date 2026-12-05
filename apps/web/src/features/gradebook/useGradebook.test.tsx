import type { GradebookDto } from '@ge/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  fetchGradebook: vi.fn(),
  postAssessment: vi.fn(),
  patchAssessment: vi.fn(),
  removeAssessment: vi.fn(),
}));
vi.mock('../../api/teaching', () => api);

const { clearOfflineData, db } = await import('../../offline/db');
const { useGradebook } = await import('./useGradebook');

const L1 = '00000000-0000-7000-8000-0000000000a1';
const E1 = '00000000-0000-7000-8000-0000000000e1';

const book = (): GradebookDto =>
  ({
    load: { gradingRules: { scale: 'TWELVE' } },
    lessons: [
      { id: L1, date: '2026-10-12', pairNumber: 1, kind: 'PRACTICE', status: 'HELD', topic: null },
    ],
    students: [
      {
        enrollmentId: E1,
        studentId: 's1',
        lastName: 'Іванов',
        firstName: 'Іван',
        middleName: null,
        enrollmentStatus: 'ACTIVE',
        cells: {},
        assessmentGrades: {},
        summary: {},
      },
    ],
    assessments: [],
    periods: [],
  }) as unknown as GradebookDto;

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useGradebook('load-1', {}), { wrapper });
}

const cell = (dto: GradebookDto | undefined) => dto?.students[0]?.cells[L1];

beforeEach(async () => {
  await clearOfflineData();
  for (const fn of Object.values(api)) fn.mockReset();
  api.fetchGradebook.mockResolvedValue(book());
});

describe('useGradebook: сітка пише через outbox', () => {
  it('без мережі відмітка й оцінки йдуть у чергу, сітка показує їх одразу', async () => {
    const { result } = setup();
    await waitFor(() => {
      expect(result.current.query.data).toBeDefined();
    });
    api.fetchGradebook.mockRejectedValue(new TypeError('Failed to fetch'));

    const gradeId = result.current.newId();
    await act(async () => {
      await result.current.attendance.mutateAsync({
        lessonId: L1,
        enrollmentId: E1,
        status: 'PRESENT',
      });
      await result.current.upsertGrade.mutateAsync({
        lessonId: L1,
        enrollmentId: E1,
        kind: 'PRACTICE',
        value: 9,
        newId: gradeId,
      });
      // Друга швидка правка тієї ж оцінки: та сама операція grade.set, без версії й без 409
      await result.current.upsertGrade.mutateAsync({
        lessonId: L1,
        enrollmentId: E1,
        gradeId,
        kind: 'PRACTICE',
        value: 11,
        newId: result.current.newId(),
      });
    });

    const ops = (await db.outbox.orderBy('seq').toArray()).map((r) => r.op);
    expect(ops.map((o) => o.type)).toEqual(['attendance.set', 'grade.set', 'grade.set']);
    expect(ops.slice(1).map((o) => ('gradeId' in o ? o.gradeId : null))).toEqual([
      gradeId,
      gradeId,
    ]);
    // Колонки не чіпались; сам запис ішов лише в чергу (REST-записувачів занять у клієнті немає)
    expect(api.postAssessment).not.toHaveBeenCalled();

    // Після перезапиту (офлайн, з локальної копії) сітка й далі показує зміни з черги
    await waitFor(() => {
      expect(cell(result.current.query.data)?.grades.map((g) => g.value)).toEqual([11]);
    });
    expect(cell(result.current.query.data)?.attendance).toBe('PRESENT');

    await act(async () => {
      await result.current.clearGrade.mutateAsync({ lessonId: L1, enrollmentId: E1, gradeId });
    });
    const last = (await db.outbox.orderBy('seq').last())?.op;
    expect(last).toMatchObject({ type: 'grade.delete', lessonId: L1, gradeId });
    await waitFor(() => {
      expect(cell(result.current.query.data)?.grades).toEqual([]);
    });
  });
});
