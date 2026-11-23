import type { GradebookDto } from '@ge/shared';
import { useEffect, useRef } from 'react';
import type { KeyboardEvent } from 'react';

import {
  AttendanceChip,
  Badge,
  GradeChip,
  Table,
  TableWrap,
  Td,
  Th,
  Tooltip,
} from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconAlertTriangle, IconPencil } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { KIND_LABEL, attendanceState, inRect, selectionRect, shortDate, studentName } from './view';
import type { LessonCol, Selection, Student } from './view';

const MAX: Record<GradebookDto['load']['gradingRules']['scale'], number> = {
  TWELVE: 12,
  FIVE: 5,
  HUNDRED: 100,
  PASS_FAIL: 1,
};

const RISK_LABEL = { LOW_GRADE: 'Низький бал', ABSENCES: 'Пропуски' } as const;

const initials = (s: Student) => `${s.lastName[0] ?? ''}${s.firstName[0] ?? ''}`.toUpperCase();

interface Props {
  data: GradebookDto;
  /** Заняття, що видно в сітці (після фільтрів виду й майбутніх). */
  lessons: LessonCol[];
  students: Student[];
  selection: Selection;
  today: string;
  /** Заняття, для якого відкрита панель пари. */
  panelLessonId: string | null;
  dense: boolean;
  onSelect: (next: Selection) => void;
  onOpenLesson: (lessonId: string) => void;
  onEditColumn: (assessmentId: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * Сітка журналу: студенти в рядках; ліворуч колонки занять (відмітка й оцінки), далі колонки оцінювання
 * (практичні, модулі), далі підсумки з сервера. Шапка й перша колонка липкі; керування з клавіатури
 * (`onKeyDown` на контейнері), клік із Shift виділяє діапазон.
 */
export function GradebookTable({
  data,
  lessons,
  students,
  selection,
  today,
  panelLessonId,
  dense,
  onSelect,
  onOpenLesson,
  onEditColumn,
  onKeyDown,
}: Props) {
  const gridRef = useRef<HTMLDivElement>(null);
  const max = MAX[data.load.gradingRules.scale];
  const rect = selectionRect(selection);
  const lessonCount = lessons.length;
  const assessments = data.assessments;

  // Курсор завжди в полі зору (з урахуванням липких шапки й колонки імені)
  useEffect(() => {
    gridRef.current
      ?.querySelector('[data-cursor="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selection.row, selection.col]);

  const pick = (row: number, col: number, shift: boolean) => {
    onSelect(
      shift
        ? { row, col, anchor: selection.anchor ?? { row: selection.row, col: selection.col } }
        : { row, col },
    );
    gridRef.current?.focus();
  };

  const cellClass = (row: number, col: number) =>
    cx(
      'cursor-cell',
      inRect(rect, row, col) && '!bg-accent-soft',
      selection.row === row && selection.col === col && 'shadow-[inset_0_0_0_2px_var(--accent)]',
    );

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label={uk.gradebook.title}
      aria-rowcount={students.length + 1}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="rounded-lg outline-none focus-visible:shadow-focus"
    >
      <TableWrap className="max-h-[calc(100vh-260px)]">
        <Table dense={dense}>
          <thead>
            <tr>
              <Th sticky groupEnd>
                {uk.gradebook.student}
              </Th>
              {lessons.map((l, i) => {
                const future = l.date > today;
                return (
                  <Th
                    key={l.id}
                    today={l.date === today}
                    groupEnd={i === lessonCount - 1}
                    className={cx('min-w-[76px] !p-0', future && 'text-ink-disabled')}
                  >
                    <button
                      type="button"
                      aria-pressed={panelLessonId === l.id}
                      aria-label={`${shortDate(l.date)}, ${KIND_LABEL[l.kind]}: панель пари`}
                      onClick={() => {
                        onOpenLesson(l.id);
                      }}
                      className={cx(
                        'block h-full w-full cursor-pointer border-0 bg-transparent px-8 font-sans text-table-head text-inherit',
                        'hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
                        panelLessonId === l.id && 'bg-accent-soft text-accent-ink',
                      )}
                    >
                      {shortDate(l.date)}
                      <span className="block font-normal">{KIND_LABEL[l.kind]}</span>
                    </button>
                  </Th>
                );
              })}
              {assessments.map((a, i) => (
                <Th
                  key={a.id}
                  groupEnd={i === assessments.length - 1}
                  className="min-w-[88px] !p-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onEditColumn(a.id);
                    }}
                    aria-label={`${uk.gradebook.assessment.column(a.title)}: налаштування`}
                    className="flex h-full w-full cursor-pointer items-center justify-center gap-4 border-0 bg-transparent px-8 font-sans text-table-head text-inherit hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus"
                  >
                    {a.title}
                    <IconPencil size={12} stroke={2} aria-hidden />
                  </button>
                </Th>
              ))}
              <Th className="min-w-[56px]">{uk.gradebook.average}</Th>
              <Th className="min-w-[88px]">{uk.gradebook.absences}</Th>
              <Th className="min-w-[72px]">
                <Tooltip content={uk.gradebook.forecastHint}>
                  <span>{uk.gradebook.forecast}</span>
                </Tooltip>
              </Th>
              <Th className="min-w-[120px]">Ризик</Th>
            </tr>
          </thead>
          <tbody>
            {students.map((s, row) => (
              <tr key={s.enrollmentId} aria-rowindex={row + 2}>
                <Td sticky groupEnd>
                  <span className="mr-8 inline-block w-[24px] text-right text-ink-muted">
                    {row + 1}
                  </span>
                  <span
                    aria-hidden
                    className="mr-8 inline-grid h-24 w-24 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent-ink"
                  >
                    {initials(s)}
                  </span>
                  <span title={`${s.lastName} ${s.firstName} ${s.middleName ?? ''}`}>
                    {studentName(s)}
                  </span>
                  {s.enrollmentStatus !== 'ACTIVE' ? (
                    <Badge className="ml-8">{uk.groups.enrollmentStatus[s.enrollmentStatus]}</Badge>
                  ) : null}
                </Td>
                {lessons.map((l, col) => {
                  const cell = s.cells[l.id];
                  const state = attendanceState(cell, l);
                  const grades = cell?.grades ?? [];
                  const isCursor = selection.row === row && selection.col === col;
                  return (
                    <Td
                      key={l.id}
                      role="gridcell"
                      aria-selected={inRect(rect, row, col)}
                      data-cursor={isCursor}
                      groupEnd={col === lessonCount - 1}
                      today={l.date === today}
                      className={cellClass(row, col)}
                      style={{ scrollMarginLeft: 240, scrollMarginTop: 48 }}
                      onClick={(e) => {
                        pick(row, col, e.shiftKey);
                      }}
                    >
                      <span className="inline-flex items-center gap-4">
                        <AttendanceChip state={state} />
                        {grades.slice(-2).map((g) => (
                          <GradeChip key={g.id} value={g.value} max={max} />
                        ))}
                      </span>
                    </Td>
                  );
                })}
                {assessments.map((a, i) => {
                  const col = lessonCount + i;
                  const grade = s.assessmentGrades[a.id];
                  const isCursor = selection.row === row && selection.col === col;
                  return (
                    <Td
                      key={a.id}
                      role="gridcell"
                      aria-selected={inRect(rect, row, col)}
                      data-cursor={isCursor}
                      groupEnd={i === assessments.length - 1}
                      className={cellClass(row, col)}
                      style={{ scrollMarginLeft: 240, scrollMarginTop: 48 }}
                      onClick={(e) => {
                        pick(row, col, e.shiftKey);
                      }}
                    >
                      {grade ? <GradeChip value={grade.value} max={max} /> : null}
                    </Td>
                  );
                })}
                <Td>
                  <span
                    className={cx(
                      s.summary.risk.includes('LOW_GRADE') && 'font-bold text-danger-fg',
                    )}
                  >
                    {s.summary.average === null
                      ? '—'
                      : s.summary.average.toFixed(1).replace('.', ',')}
                  </span>
                </Td>
                <Td>
                  {s.summary.absences.unexcused}
                  {s.summary.absences.excused > 0 ? (
                    <span className="text-ink-muted">
                      {' '}
                      ({s.summary.absences.excused} {uk.gradebook.excusedShort})
                    </span>
                  ) : null}
                </Td>
                <Td>
                  <Tooltip content={s.summary.proposal.explanation}>
                    <span
                      className={cx(
                        'inline-block min-w-[36px] rounded-sm border border-dashed px-8 text-center font-bold',
                        s.summary.proposal.value === 'NA'
                          ? 'border-border-control text-ink-muted'
                          : 'border-warning-fg bg-warning-bg text-warning-fg',
                      )}
                    >
                      {s.summary.proposal.value === 'NA' ? 'н/а' : s.summary.proposal.value}
                    </span>
                  </Tooltip>
                </Td>
                <Td>
                  <span className="inline-flex flex-wrap justify-center gap-4">
                    {s.summary.risk.map((r) => (
                      <Badge key={r} tone="danger" icon={IconAlertTriangle}>
                        {RISK_LABEL[r]}
                      </Badge>
                    ))}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
