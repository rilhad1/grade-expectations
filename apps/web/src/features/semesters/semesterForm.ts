import type { AcademicYearDto, PeriodInput, SemesterFullDto } from '@ge/shared';

export interface SemesterFormValues {
  /** id існуючого року або 'new' */
  yearId: string;
  newYearTitle: string;
  newYearStart: string;
  newYearEnd: string;
  number: 1 | 2;
  startDate: string;
  endDate: string;
  firstWeekParity: 'TOP' | 'BOTTOM';
  parityAfterBreak: 'CONTINUE' | 'RESTART';
  periods: PeriodInput[];
}

export const emptySemesterValues = (years: readonly AcademicYearDto[]): SemesterFormValues => ({
  yearId: years.at(-1)?.id ?? 'new',
  newYearTitle: '',
  newYearStart: '',
  newYearEnd: '',
  number: 1,
  startDate: '',
  endDate: '',
  firstWeekParity: 'TOP',
  parityAfterBreak: 'CONTINUE',
  periods: [],
});

export const valuesFromSemester = (s: SemesterFullDto): SemesterFormValues => ({
  yearId: s.academicYearId,
  newYearTitle: '',
  newYearStart: '',
  newYearEnd: '',
  number: s.number === 2 ? 2 : 1,
  startDate: s.startDate,
  endDate: s.endDate,
  firstWeekParity: s.firstWeekParity,
  parityAfterBreak: s.parityAfterBreak,
  periods: s.periods.map((p) => ({
    kind: p.kind,
    startDate: p.startDate,
    endDate: p.endDate,
    title: p.title,
    course: p.course,
  })),
});

/** «2026/2027» за роком початку. */
export const suggestYearTitle = (startDate: string): string => {
  const year = Number(startDate.slice(0, 4));
  return Number.isFinite(year) && year > 0 ? `${year}/${year + 1}` : '';
};
