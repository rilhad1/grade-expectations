import type { AttendanceStatus, GradebookCell, GradebookDto, LessonKind } from '@ge/shared';

import type { AttendanceState } from '../../design-system';

export type LessonCol = GradebookDto['lessons'][number];
export type Student = GradebookDto['students'][number];

const STATE: Record<AttendanceStatus, AttendanceState> = {
  PRESENT: 'present',
  ABSENT: 'absent',
  EXCUSED: 'excused',
  LATE: 'late',
};

/**
 * Вигляд відмітки в клітинці. Без запису проведене заняття вважається «присутній» (так рахує сервер),
 * а в запланованому відмітки ще немає: показуємо «не відмічено».
 */
export function attendanceState(
  cell: GradebookCell | undefined,
  lesson: Pick<LessonCol, 'status'>,
): AttendanceState {
  if (cell?.attendance) return STATE[cell.attendance];
  return lesson.status === 'PLANNED' ? 'unmarked' : 'present';
}

/** Чи потрібне підтвердження перед оцінкою: студента не відмічено або він відсутній. */
export function needsPresenceConfirm(
  cell: GradebookCell | undefined,
  lesson: Pick<LessonCol, 'status'>,
): boolean {
  const state = attendanceState(cell, lesson);
  return state === 'unmarked' || state === 'absent' || state === 'excused';
}

/** Заняття, що видно в сітці: за видом і без майбутніх (за замовчуванням, якщо є проведені). */
export function visibleLessons(
  lessons: readonly LessonCol[],
  opts: { kind: 'ALL' | LessonKind; showFuture: boolean; today: string },
): LessonCol[] {
  const hasPast = lessons.some((l) => l.date <= opts.today);
  const hideFuture = !opts.showFuture && hasPast;
  return lessons.filter(
    (l) => (opts.kind === 'ALL' || l.kind === opts.kind) && !(hideFuture && l.date > opts.today),
  );
}

/** Індекс колонки, де стартує курсор: найближче заняття до сьогодні (або останнє). */
export function startColumn(lessons: readonly LessonCol[], today: string): number {
  const next = lessons.findIndex((l) => l.date >= today);
  return next === -1 ? Math.max(lessons.length - 1, 0) : next;
}

export interface Pos {
  row: number;
  col: number;
}
export interface Selection extends Pos {
  /** Початок виділеного діапазону (Shift+стрілки); немає — виділена одна клітинка. */
  anchor?: Pos | undefined;
}

export interface Rect {
  r0: number;
  r1: number;
  c0: number;
  c1: number;
}

export const selectionRect = (s: Selection): Rect => {
  const a = s.anchor ?? s;
  return {
    r0: Math.min(a.row, s.row),
    r1: Math.max(a.row, s.row),
    c0: Math.min(a.col, s.col),
    c1: Math.max(a.col, s.col),
  };
};

export const inRect = (rect: Rect, row: number, col: number): boolean =>
  row >= rect.r0 && row <= rect.r1 && col >= rect.c0 && col <= rect.c1;

/** Клітинки діапазону в частині занять (колонки до `lessonCount`): сюди діє масова відмітка. */
export function lessonCellsInRect(rect: Rect, lessonCount: number): Pos[] {
  const cells: Pos[] = [];
  for (let row = rect.r0; row <= rect.r1; row++)
    for (let col = rect.c0; col <= Math.min(rect.c1, lessonCount - 1); col++)
      cells.push({ row, col });
  return cells;
}

/** «12.10» з ISO-дати. */
export const shortDate = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

export const KIND_LABEL: Record<LessonKind, string> = {
  LECTURE: 'лекція',
  PRACTICE: 'практична',
  LAB: 'лабораторна',
  SEMINAR: 'семінар',
  CONTROL: 'контрольна',
};

/** Прізвище й ім'я студента одним рядком (без по батькові). */
export const studentName = (s: Pick<Student, 'lastName' | 'firstName'>): string =>
  `${s.lastName} ${s.firstName}`;
