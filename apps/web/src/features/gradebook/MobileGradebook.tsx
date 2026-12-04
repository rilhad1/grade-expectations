import type { AttendanceStatus } from '@ge/shared';
import { useRef, useState } from 'react';

import { Badge, Button, EmptyState, Select } from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconNotebook } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { KIND_LABEL, attendanceState, shortDate, studentName } from './view';
import type { LessonCol, Student } from './view';

const BUTTONS: { status: AttendanceStatus; label: string; name: string; on: string }[] = [
  {
    status: 'PRESENT',
    label: 'Б',
    name: 'був',
    on: 'bg-att-present-bg text-att-present-fg shadow-[inset_0_0_0_2px_var(--att-present-fg)]',
  },
  {
    status: 'ABSENT',
    label: 'н',
    name: 'не був',
    on: 'bg-att-absent-bg text-att-absent-fg shadow-[inset_0_0_0_2px_var(--att-absent-fg)]',
  },
  {
    status: 'EXCUSED',
    label: 'нп',
    name: 'поважна причина',
    on: 'bg-att-excused-bg text-att-excused-fg shadow-[inset_0_0_0_2px_var(--att-excused-fg)]',
  },
  {
    status: 'LATE',
    label: 'з',
    name: 'запізнився',
    on: 'bg-att-late-bg text-att-late-fg shadow-[inset_0_0_0_2px_var(--att-late-fg)]',
  },
];

const ACTIVE_STATE = {
  PRESENT: 'present',
  ABSENT: 'absent',
  EXCUSED: 'excused',
  LATE: 'late',
} as const;

function GradeField({
  student,
  value,
  onCommit,
}: {
  student: Student;
  value: number | undefined;
  onCommit: (v: number) => void;
}) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  // Enter і вихід із поля не повинні зберегти оцінку двічі
  const done = useRef(false);
  const commit = () => {
    if (done.current) return;
    const n = Number(text);
    if (text.trim() !== '' && Number.isInteger(n) && n !== value) {
      done.current = true;
      onCommit(n);
    }
  };

  return (
    <input
      inputMode="numeric"
      aria-label={`Оцінка: ${studentName(student)}`}
      value={text}
      onChange={(e) => {
        done.current = false;
        setText(e.target.value.replace(/\D/g, '').slice(0, 3));
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
      }}
      placeholder="—"
      className="h-control-touch w-[64px] rounded-md border border-border-control bg-surface px-8 text-center font-sans text-mobile-grade text-ink focus-visible:outline-none focus-visible:shadow-focus"
    />
  );
}

/** Телефон: список студентів обраної пари з великими кнопками відмітки й полем оцінки. Таблиці тут немає. */
export function MobileGradebook({
  lessons,
  students,
  lessonId,
  onLessonChange,
  onAttendance,
  onGrade,
  onOpenPanel,
}: {
  lessons: LessonCol[];
  students: Student[];
  lessonId: string | null;
  onLessonChange: (id: string) => void;
  onAttendance: (student: Student, lesson: LessonCol, status: AttendanceStatus) => void;
  onGrade: (student: Student, lesson: LessonCol, value: number) => void;
  onOpenPanel: (lessonId: string) => void;
}) {
  const lesson = lessons.find((l) => l.id === lessonId) ?? lessons[0];
  if (!lesson) return <EmptyState icon={IconNotebook} title={uk.gradebook.noLessons} />;

  return (
    <div className="flex flex-col gap-12">
      <div className="flex items-center gap-8">
        <Select
          aria-label="Пара"
          className="min-h-control-touch text-mobile-body"
          value={lesson.id}
          onChange={(e) => {
            onLessonChange(e.target.value);
          }}
        >
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {shortDate(l.date)} · {KIND_LABEL[l.kind]} · {l.pairNumber} пара
            </option>
          ))}
        </Select>
        <Button
          size="touch"
          onClick={() => {
            onOpenPanel(lesson.id);
          }}
        >
          Тема
        </Button>
      </div>
      <ul className="m-0 flex list-none flex-col gap-8 p-0">
        {students.map((s) => {
          const cell = s.cells[lesson.id];
          const state = attendanceState(cell);
          const grade = cell?.grades.at(-1);
          return (
            <li
              key={s.enrollmentId}
              className="flex flex-col gap-8 rounded-md border border-border bg-surface p-12"
            >
              <div className="flex items-center justify-between gap-8">
                <span className="min-w-0 truncate font-sans text-mobile-body font-semibold">
                  {studentName(s)}
                </span>
                {state === 'unmarked' ? <Badge>не відмічено</Badge> : null}
              </div>
              <div className="flex items-center gap-8">
                <div
                  role="group"
                  aria-label={`Відмітка: ${studentName(s)}`}
                  className="flex flex-1 gap-4"
                >
                  {BUTTONS.map((b) => {
                    // Авто-«н» (ADR-032) виглядає як «н»: підсвічуємо кнопку так само
                    const active =
                      state === ACTIVE_STATE[b.status] ||
                      (b.status === 'ABSENT' && state === 'auto');
                    return (
                      <button
                        key={b.status}
                        type="button"
                        aria-pressed={active}
                        aria-label={b.name}
                        onClick={() => {
                          onAttendance(s, lesson, b.status);
                        }}
                        className={cx(
                          'h-touch-min min-w-touch-min flex-1 cursor-pointer rounded-md border-1.5 border-border-control bg-surface font-sans text-mobile-body font-bold text-ink',
                          'focus-visible:outline-none focus-visible:shadow-focus',
                          active && cx('border-transparent', b.on),
                        )}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
                <GradeField
                  key={`${lesson.id}:${grade?.id ?? ''}:${String(grade?.value ?? '')}`}
                  student={s}
                  value={grade?.value}
                  onCommit={(v) => {
                    onGrade(s, lesson, v);
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
