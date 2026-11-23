import type { AttendanceStatus, LessonKind } from '@ge/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

import { q } from '../../api/queries';
import { todayKyiv } from '../../app/today';
import { useCurrentSemester } from '../../app/useCurrentSemester';
import { useMediaQuery } from '../../app/useMediaQuery';
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  EmptyState,
  Kbd,
  Skeleton,
} from '../../design-system';
import { IconNotebook } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';
import { defaultGradeKind, isValidGrade, scaleRange } from '../lesson/model';

import { ColumnDialog } from './ColumnDialog';
import { GradebookTable } from './GradebookTable';
import { GradebookToolbar } from './GradebookToolbar';
import type { ToolbarState } from './GradebookToolbar';
import { MobileGradebook } from './MobileGradebook';
import { PairPanel } from './PairPanel';
import { KIND_ORDER, loadNav } from './loadNav';
import { bufferIsFinal, interpretKey, moveSelection } from './model';
import { useGradebook } from './useGradebook';
import {
  lessonCellsInRect,
  needsPresenceConfirm,
  selectionRect,
  startColumn,
  visibleLessons,
} from './view';
import type { LessonCol, Selection, Student } from './view';

const COMMIT_DELAY_MS = 700;

interface PendingGrade {
  student: Student;
  lesson: LessonCol;
  value: number;
  unmarked: boolean;
}

const KEYS: [string, string][] = [
  ['Відмітка', 'Б  н  п  з'],
  ['Оцінка', '0…9, Enter'],
  ['Рух', '← ↑ ↓ →, Tab'],
  ['Діапазон', 'Shift + стрілки'],
  ['Прибрати оцінку', 'Delete'],
  ['Панель пари', 'клік по даті'],
  ['Скасувати набір', 'Delete / Esc'],
];

/**
 * Журнал дисципліни й групи на новій дизайн-системі: сітка з клавіатурою, панель пари, колонки оцінювання;
 * на телефоні список студентів обраної пари. Дані й офлайн-логіка з `useGradebook`.
 */
export function GradebookPage({
  loadId,
  onPickLoad,
}: {
  loadId: string;
  onPickLoad: (loadId: string) => void;
}) {
  const queryClient = useQueryClient();
  const desktop = useMediaQuery('(min-width: 768px)');
  const { semester } = useCurrentSemester();
  const myLoads = useQuery({ ...q.loads(semester?.id ?? ''), enabled: semester !== null });
  const book = useGradebook(loadId, {});
  const full = book.query.data;
  const nav = useMemo(() => loadNav(myLoads.data ?? [], loadId), [myLoads.data, loadId]);

  const today = todayKyiv();
  const [filters, setFilters] = useState<ToolbarState>({
    kind: 'ALL',
    showFuture: false,
    showInactive: false,
  });
  const kinds = useMemo(
    () =>
      KIND_ORDER.filter((k): k is LessonKind => full?.lessons.some((l) => l.kind === k) ?? false),
    [full],
  );
  const kind = filters.kind === 'ALL' || kinds.includes(filters.kind) ? filters.kind : 'ALL';
  const lessons = useMemo(
    () =>
      full ? visibleLessons(full.lessons, { kind, showFuture: filters.showFuture, today }) : [],
    [full, kind, filters.showFuture, today],
  );
  const students = useMemo(
    () =>
      (full?.students ?? []).filter((s) => filters.showInactive || s.enrollmentStatus === 'ACTIVE'),
    [full, filters.showInactive],
  );

  const [selection, setSelection] = useState<Selection>({ row: 0, col: 0 });
  const [panelLessonId, setPanelLessonId] = useState<string | null>(null);
  const [mobileLessonId, setMobileLessonId] = useState<string | null>(null);
  const [columnDialog, setColumnDialog] = useState<string | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const [pending, setPending] = useState<PendingGrade | null>(null);
  const buffer = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Курсор стартує на найближчому до сьогодні занятті; після зміни фільтрів теж
  const startedFor = useRef<string | null>(null);
  useEffect(() => {
    const key = `${loadId}|${kind}|${String(filters.showFuture)}`;
    if (lessons.length === 0 || startedFor.current === key) return;
    startedFor.current = key;
    setSelection({ row: 0, col: startColumn(lessons, today) });
    setMobileLessonId(lessons[startColumn(lessons, today)]?.id ?? null);
  }, [lessons, loadId, kind, filters.showFuture, today]);

  if (book.query.isPending)
    return (
      <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-8">
        <Skeleton className="h-32 w-[320px]" />
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    );
  if (!full)
    return (
      <EmptyState
        tone="error"
        title={uk.common.loadError}
        description="Перевірте з’єднання. Збережені на пристрої відмітки не втрачено."
        action={
          <Button
            onClick={() => {
              void book.query.refetch();
            }}
          >
            Спробувати ще раз
          </Button>
        }
      />
    );

  const scale = full.load.gradingRules.scale;
  const { max } = scaleRange[scale];
  const lessonCount = lessons.length;
  const colCount = lessonCount + full.assessments.length;
  const refreshGradebook = () => {
    void queryClient.invalidateQueries({ queryKey: ['gradebook', loadId] });
  };

  const cursorLesson = () => {
    const s = students[selection.row];
    const l = lessons[selection.col];
    return s && l ? { student: s, lesson: l, cell: s.cells[l.id] } : null;
  };
  const cursorAssessment = () => {
    const s = students[selection.row];
    const a = full.assessments[selection.col - lessonCount];
    return s && a ? { student: s, assessment: a, grade: s.assessmentGrades[a.id] } : null;
  };

  const writeLessonGrade = (student: Student, lesson: LessonCol, value: number) => {
    const last = student.cells[lesson.id]?.grades.at(-1);
    book.upsertGrade.mutate({
      lessonId: lesson.id,
      enrollmentId: student.enrollmentId,
      kind: last?.kind ?? defaultGradeKind(lesson.kind),
      value,
      newId: book.newId(),
      ...(last && { gradeId: last.id, version: last.version }),
    });
  };

  /** Оцінка в заняття: студента, що не відмічений або відсутній, спершу підтверджуємо як присутнього. */
  const requestLessonGrade = (student: Student, lesson: LessonCol, value: number) => {
    if (!isValidGrade(scale, value)) return;
    const cell = student.cells[lesson.id];
    if (needsPresenceConfirm(cell)) {
      // Після keypress: інакше Enter із поля «натискає» автофокусну кнопку «Скасувати»
      setTimeout(() => {
        setPending({ student, lesson, value, unmarked: !cell?.attendance });
      }, 0);
      return;
    }
    writeLessonGrade(student, lesson, value);
  };

  const confirmPending = () => {
    if (!pending) return;
    book.attendance.mutate({
      lessonId: pending.lesson.id,
      enrollmentId: pending.student.enrollmentId,
      status: 'PRESENT',
    });
    writeLessonGrade(pending.student, pending.lesson, pending.value);
    setPending(null);
  };

  const mark = (student: Student, lesson: LessonCol, status: AttendanceStatus) => {
    book.attendance.mutate({ lessonId: lesson.id, enrollmentId: student.enrollmentId, status });
  };

  const commitValue = (value: number) => {
    const a = cursorAssessment();
    if (a) {
      if (isValidGrade(scale, value))
        book.setAssessmentGrade.mutate({
          assessmentId: a.assessment.id,
          enrollmentId: a.student.enrollmentId,
          value,
        });
      return;
    }
    const c = cursorLesson();
    if (c) requestLessonGrade(c.student, c.lesson, value);
  };

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const value = Number(buffer.current);
    buffer.current = '';
    if (value > 0 || scale === 'HUNDRED' || scale === 'PASS_FAIL') commitValue(value);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '?') {
      e.preventDefault();
      setKeysOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      buffer.current = '';
      if (timer.current) clearTimeout(timer.current);
      setSelection((s) => ({ row: s.row, col: s.col }));
      return;
    }
    const action = interpretKey(e.key, buffer.current, e.shiftKey);
    if (!action) return;
    const size = { rows: students.length, cols: colCount };
    // Tab на краю сітки лишає фокус браузеру: клавіатурою можна вийти з журналу
    if (e.key === 'Tab' && action.type === 'move') {
      const next = moveSelection(selection, action, size);
      if (next.row === selection.row && next.col === selection.col) return;
    }
    e.preventDefault();

    if (action.type === 'move') {
      if (buffer.current) flush();
      const extend = e.shiftKey && e.key !== 'Tab';
      setSelection((s) => {
        const next = moveSelection(s, action, size);
        return extend ? { ...next, anchor: s.anchor ?? { row: s.row, col: s.col } } : next;
      });
    } else if (action.type === 'digit') {
      buffer.current = action.buffer;
      if (timer.current) clearTimeout(timer.current);
      if (bufferIsFinal(buffer.current, max)) flush();
      else timer.current = setTimeout(flush, COMMIT_DELAY_MS);
    } else if (action.type === 'attendance') {
      // Масова відмітка: літера діє на всі клітинки занять у виділеному діапазоні
      const cells = lessonCellsInRect(selectionRect(selection), lessonCount);
      for (const { row, col } of cells) {
        const s = students[row];
        const l = lessons[col];
        if (s && l) mark(s, l, action.status);
      }
    } else if (action.type === 'delete') {
      if (buffer.current) {
        buffer.current = '';
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        return;
      }
      const a = cursorAssessment();
      if (a) {
        if (a.grade)
          book.clearAssessmentGrade.mutate({
            assessmentId: a.assessment.id,
            enrollmentId: a.student.enrollmentId,
          });
        return;
      }
      const c = cursorLesson();
      const last = c?.cell?.grades.at(-1);
      if (c && last)
        book.clearGrade.mutate({
          lessonId: c.lesson.id,
          enrollmentId: c.student.enrollmentId,
          gradeId: last.id,
        });
      else if (c && c.cell?.attendance && c.cell.attendance !== 'PRESENT')
        mark(c.student, c.lesson, 'PRESENT');
    } else {
      // Enter: відкриває панель пари для колонки під курсором
      const l = lessons[selection.col];
      if (l) setPanelLessonId((cur) => (cur === l.id ? null : l.id));
    }
  };

  const suggestTitle = (k: 'LAB' | 'TEST') => {
    const base = uk.gradebook.assessment.suggest[k];
    const numbers = full.assessments
      .filter((x) => x.title.toLowerCase().startsWith(base.toLowerCase()))
      .map((x) => Number(/(\d+)\s*$/.exec(x.title)?.[1] ?? 0));
    return `${base} ${String(Math.max(0, ...numbers) + 1)}`;
  };
  const editing =
    columnDialog && columnDialog !== 'create'
      ? full.assessments.find((x) => x.id === columnDialog)
      : undefined;
  const closeColumnDialog = () => {
    setColumnDialog(null);
    book.createColumn.reset();
    book.updateColumn.reset();
    book.deleteColumn.reset();
  };

  const title = `${full.load.discipline.shortTitle} · ${full.load.group.name}${
    full.load.subgroup ? ` · ${full.load.subgroup.name}` : ''
  }`;
  const hasFuture = full.lessons.some((l) => l.date > today);
  const hasInactive = full.students.some((s) => s.enrollmentStatus !== 'ACTIVE');
  const panelOpen = panelLessonId !== null;

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-wrap items-center gap-12">
        <h1 className="m-0 text-title">
          {uk.gradebook.title}: {title}
        </h1>
        <Badge tone="info">{full.load.controlForm === 'EXAM' ? 'Екзамен' : 'Залік'}</Badge>
      </header>

      {desktop ? (
        <GradebookToolbar
          nav={nav}
          loadId={loadId}
          kinds={kinds}
          state={{ ...filters, kind }}
          hasFuture={hasFuture}
          hasInactive={hasInactive}
          onState={setFilters}
          onPickLoad={onPickLoad}
          onAddColumn={() => {
            setColumnDialog('create');
          }}
          onShowKeys={() => {
            setKeysOpen(true);
          }}
          canEdit
        />
      ) : (
        <GradebookToolbar
          nav={nav}
          loadId={loadId}
          kinds={kinds}
          state={{ ...filters, kind }}
          hasFuture={hasFuture}
          hasInactive={hasInactive}
          onState={setFilters}
          onPickLoad={onPickLoad}
          onAddColumn={() => undefined}
          onShowKeys={() => undefined}
          canEdit={false}
        />
      )}

      {full.students.length === 0 ? (
        <EmptyState icon={IconNotebook} title={uk.gradebook.emptyStudents} />
      ) : lessonCount + full.assessments.length === 0 ? (
        <EmptyState
          icon={IconNotebook}
          title={kind === 'ALL' ? uk.gradebook.noLessons : uk.gradebook.noLessonsOfKind}
        />
      ) : desktop ? (
        <div className="flex items-start gap-16">
          <div className="min-w-0 flex-1">
            <GradebookTable
              data={full}
              lessons={lessons}
              students={students}
              selection={selection}
              today={today}
              panelLessonId={panelLessonId}
              dense={false}
              onSelect={setSelection}
              onOpenLesson={(id) => {
                setPanelLessonId((cur) => (cur === id ? null : id));
              }}
              onEditColumn={setColumnDialog}
              onKeyDown={onKeyDown}
            />
            <p className="m-0 mt-8 flex flex-wrap items-center gap-8 text-caption text-ink-muted">
              <Kbd>Б</Kbd> <Kbd>н</Kbd> <Kbd>п</Kbd> <Kbd>з</Kbd> відмітка · <Kbd>0</Kbd>…
              <Kbd>9</Kbd> оцінка · <Kbd>Shift</Kbd> + стрілки діапазон · <Kbd>?</Kbd> усі клавіші
            </p>
          </div>
          {panelOpen ? (
            <aside
              aria-label="Панель пари"
              className="sticky top-[72px] w-panel-w shrink-0 rounded-lg border border-border bg-surface shadow-md"
            >
              <PairPanel
                key={panelLessonId}
                lessonId={panelLessonId}
                onChanged={refreshGradebook}
                onClose={() => {
                  setPanelLessonId(null);
                }}
              />
            </aside>
          ) : null}
        </div>
      ) : (
        <>
          <MobileGradebook
            lessons={lessons}
            students={students}
            lessonId={mobileLessonId}
            onLessonChange={setMobileLessonId}
            onAttendance={mark}
            onGrade={requestLessonGrade}
            onOpenPanel={setPanelLessonId}
          />
          <Dialog
            open={panelOpen}
            onOpenChange={(open) => {
              if (!open) setPanelLessonId(null);
            }}
          >
            <DialogContent title="Тема й домашнє" className="max-h-[90vh] overflow-auto !p-0">
              {panelLessonId ? (
                <PairPanel lessonId={panelLessonId} onChanged={refreshGradebook} />
              ) : null}
            </DialogContent>
          </Dialog>
        </>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={pending?.unmarked ? 'Студента не відмічено' : 'Студента відмічено відсутнім'}
        description={
          pending?.unmarked
            ? 'Відмітити присутнім і поставити оцінку?'
            : 'Студент відсутній. Відмітити присутнім і поставити оцінку?'
        }
        confirmLabel="Відмітити й поставити"
        onConfirm={confirmPending}
      />

      <Dialog open={keysOpen} onOpenChange={setKeysOpen}>
        <DialogContent title="Клавіші журналу">
          <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-16 gap-y-8 text-body-sm">
            {KEYS.flatMap(([name, keys]) => [
              <dt key={`${name}-k`}>{name}</dt>,
              <dd key={`${name}-v`} className="m-0 text-right font-semibold">
                {keys}
              </dd>,
            ])}
          </dl>
        </DialogContent>
      </Dialog>

      {columnDialog !== null ? (
        <ColumnDialog
          key={columnDialog}
          initial={editing}
          suggestedTitle={suggestTitle}
          busy={
            book.createColumn.isPending ||
            book.updateColumn.isPending ||
            book.deleteColumn.isPending
          }
          error={
            book.createColumn.isError || book.updateColumn.isError || book.deleteColumn.isError
          }
          onClose={closeColumnDialog}
          onSubmit={(v) => {
            if (editing)
              book.updateColumn.mutate(
                { id: editing.id, version: editing.version, ...v },
                { onSuccess: closeColumnDialog },
              );
            else book.createColumn.mutate(v, { onSuccess: closeColumnDialog });
          }}
          onDelete={
            editing
              ? () => {
                  book.deleteColumn.mutate(editing.id, { onSuccess: closeColumnDialog });
                }
              : undefined
          }
        />
      ) : null}
    </div>
  );
}
