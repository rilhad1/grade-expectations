import type { GradeEntry, RosterEntry } from '@ge/shared';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { q } from '../../api/queries';
import { todayKyiv } from '../../app/today';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Icon,
  SegmentedControl,
  Skeleton,
} from '../../design-system';
import {
  IconArrowBackUp,
  IconChevronLeft,
  IconCloudOff,
  IconPencil,
} from '../../design-system/icons';
import { useSyncStore } from '../../offline/syncStore';
import { formatShortDate, formatWeekdayDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';
import { needsPresenceConfirm } from '../gradebook/view';

import { GradeDialog } from './GradeDialog';
import { RosterRow } from './RosterRow';
import { TopicDialog } from './TopicDialog';
import { defaultGradeKind, isValidGrade, minutesLeft } from './model';
import { useLesson } from './useLesson';

interface PendingGrade {
  entry: RosterEntry;
  value: number;
  kind: GradeEntry['kind'];
  grade?: GradeEntry | undefined;
}

/**
 * Екран «Пара» (режим «На парі»): список групи великими рядками, відмітка Б/н/нп/з і оцінка одним
 * дотиком, тема й домашнє, завершення пари (для потоку одразу для всіх груп). Працює й без мережі.
 */
export function LessonPage({ lessonId }: { lessonId: string }) {
  const lesson = useLesson(lessonId);
  const bells = useQuery(q.bells());
  const sync = useSyncStore();
  const navigate = useNavigate();
  const detail = lesson.query.data;
  const [sheet, setSheet] = useState<{
    student: RosterEntry;
    grade?: GradeEntry | undefined;
  } | null>(null);
  const [topicOpen, setTopicOpen] = useState(false);
  const [editHeld, setEditHeld] = useState(false);
  const [pending, setPending] = useState<PendingGrade | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => {
      clearInterval(id);
    };
  }, []);

  if (lesson.query.isPending)
    return (
      <div
        role="status"
        aria-label={uk.common.loading}
        className="mx-auto flex max-w-[720px] flex-col gap-8"
      >
        <Skeleton className="h-[72px]" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[96px]" />
        ))}
      </div>
    );
  if (!detail)
    return (
      <EmptyState
        tone="error"
        title={uk.common.loadError}
        description="Збережені на пристрої зміни не втрачено."
        action={<Button onClick={() => void lesson.query.refetch()}>Спробувати ще раз</Button>}
      />
    );

  const total = detail.roster.length;
  const present = detail.roster.filter(
    (r) => r.attendance === 'PRESENT' || r.attendance === 'LATE',
  ).length;
  const absent = detail.roster.filter((r) => r.attendance === 'ABSENT').length;
  const excused = detail.roster.filter((r) => r.attendance === 'EXCUSED').length;
  const late = detail.roster.filter((r) => r.attendance === 'LATE').length;
  const unmarked = detail.roster.filter((r) => r.attendance === null).length;
  const gradesCount = detail.roster.reduce((n, r) => n + r.grades.length, 0);
  const held = detail.status === 'HELD';
  const inactive = detail.status === 'CANCELLED' || detail.status === 'MOVED';
  const today = todayKyiv(now);
  const isFuture = detail.date > today;
  const bell = bells.data?.find((b) => b.pairNumber === detail.pairNumber);
  const left = minutesLeft(now, today, detail.date, bell?.endsAt);
  const offline = !sync.online || sync.pending > 0;
  const readOnly = inactive || (held && !editHeld);
  const streamCount = detail.stream.length;

  const writeGrade = (p: {
    entry: RosterEntry;
    value: number;
    kind: GradeEntry['kind'];
    grade?: GradeEntry | undefined;
  }) => {
    if (p.grade)
      lesson.editGrade.mutate({
        id: p.grade.id,
        enrollmentId: p.entry.enrollmentId,
        version: p.grade.version,
        kind: p.kind,
        value: p.value,
      });
    else
      lesson.addGrade.mutate({
        id: lesson.newGradeId(),
        enrollmentId: p.entry.enrollmentId,
        kind: p.kind,
        value: p.value,
      });
  };

  /** Оцінка відсутньому або невідміченому студенту: спершу підтвердження «відмітити присутнім». */
  const requestGrade = (p: PendingGrade) => {
    if (!isValidGrade(detail.scale, p.value)) return;
    if (
      needsPresenceConfirm({
        attendance: p.entry.attendance,
        auto: p.entry.auto,
        grades: p.entry.grades,
      })
    ) {
      // Діалог відкриваємо після keypress: інакше Enter із поля «натискає» кнопку «Скасувати» з автофокусом
      setTimeout(() => {
        setPending(p);
      }, 0);
      return;
    }
    writeGrade(p);
  };

  const confirmPending = () => {
    if (!pending) return;
    lesson.attendance.mutate({ enrollmentId: pending.entry.enrollmentId, status: 'PRESENT' });
    writeGrade(pending);
    setPending(null);
  };

  const finish = () => {
    if (streamCount > 1) lesson.finishAll.mutate(detail.stream.map((s) => s.lessonId));
    else lesson.finish.mutate();
  };

  const header = (
    <header className="flex flex-col gap-8">
      <div className="flex items-center gap-8">
        <Link
          to="/"
          aria-label={uk.lesson.back}
          className="grid h-control-touch w-control-touch place-items-center rounded-md text-ink no-underline hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus"
        >
          <Icon as={IconChevronLeft} size="lg" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-heading">
            {detail.group.name}
            {detail.subgroup ? ` · ${detail.subgroup.name}` : ''} · {detail.discipline.shortTitle}
          </h1>
          <p className="m-0 truncate text-body-sm text-ink-muted">
            {formatWeekdayDate(detail.date)} · {detail.pairNumber} {uk.today.pair}
            {bell ? ` · ${bell.startsAt}–${bell.endsAt}` : ''}
            {detail.room ? ` · ${uk.today.room} ${detail.room.name}` : ''}
          </p>
        </div>
        {left !== null ? (
          <div role="timer" aria-label={uk.lesson.minutesLeft(left)} className="text-right">
            <b className="block text-heading">{left}</b>
            <span className="text-caption text-ink-muted">{uk.lesson.untilBell}</span>
          </div>
        ) : null}
      </div>
      <button
        type="button"
        disabled={inactive}
        onClick={() => {
          setTopicOpen(true);
        }}
        aria-label={uk.lesson.editTopic}
        className="flex min-h-control-touch cursor-pointer items-center gap-8 rounded-md border border-border bg-surface px-12 text-left font-sans text-body text-ink hover:border-accent focus-visible:outline-none focus-visible:shadow-focus disabled:cursor-not-allowed"
      >
        <span className="min-w-0 flex-1 truncate">
          {uk.lesson.topic}: {detail.topic ?? uk.lesson.noTopic}
        </span>
        <Icon as={IconPencil} size="sm" />
      </button>
      {detail.homework ? (
        <p className="m-0 text-body-sm text-ink-muted">
          {uk.lesson.homework}: {detail.homework}
        </p>
      ) : null}
    </header>
  );

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-12">
      {header}

      {offline ? (
        <div
          role="status"
          className="flex items-center gap-8 rounded-md bg-warning-bg px-12 py-8 text-body-sm text-warning-fg"
        >
          <Icon as={IconCloudOff} size="sm" />
          {uk.lesson.offlineStrip(sync.pending)}
        </div>
      ) : null}

      {streamCount > 1 ? (
        <div className="overflow-x-auto">
          <SegmentedControl
            ariaLabel={uk.lesson.streamGroups}
            value={detail.id}
            onValueChange={(id) => {
              void navigate({ to: '/lessons/$lessonId', params: { lessonId: id } });
            }}
            options={detail.stream.map((s) => ({ value: s.lessonId, label: s.group.name }))}
          />
        </div>
      ) : null}

      {inactive ? <Badge tone="warning">{uk.lesson.cancelled}</Badge> : null}
      {isFuture && !inactive ? <Badge tone="info">{uk.lesson.notYet}</Badge> : null}
      {held && !editHeld ? (
        <Card className="flex flex-col gap-12">
          <h2 className="m-0 text-heading">{uk.lesson.finishedTitle}</h2>
          <p className="m-0 text-body">
            {uk.lesson.finishedSummary(present, total, gradesCount)}
            {unmarked + absent > 0 ? ` н: ${String(absent)}.` : ''}
          </p>
          <div className="flex flex-wrap gap-8">
            {detail.undoUntil ? (
              <Button
                icon={IconArrowBackUp}
                loading={lesson.reopen.isPending}
                onClick={() => {
                  lesson.reopen.mutate();
                }}
              >
                {uk.lesson.undo}
              </Button>
            ) : null}
            <Button
              variant="primary"
              onClick={() => {
                setEditHeld(true);
              }}
            >
              {uk.lesson.editHeld}
            </Button>
          </div>
          {detail.undoUntil ? (
            <p className="m-0 text-caption text-ink-muted">{uk.lesson.undoHint}</p>
          ) : null}
        </Card>
      ) : null}
      {total === 0 ? <EmptyState title={uk.lesson.emptyRoster} /> : null}

      <ul
        aria-label="Студенти"
        className="m-0 list-none overflow-hidden rounded-lg border border-border bg-surface p-0"
      >
        {detail.roster.map((entry, i) => (
          <RosterRow
            key={entry.enrollmentId}
            index={i + 1}
            entry={entry}
            scale={detail.scale}
            disabled={readOnly}
            onAttendance={(status) => {
              lesson.attendance.mutate({ enrollmentId: entry.enrollmentId, status });
            }}
            onQuickGrade={(value) => {
              const last = entry.grades.at(-1);
              requestGrade({
                entry,
                value,
                kind: last?.kind ?? defaultGradeKind(detail.kind),
                grade: last,
              });
            }}
            onOpenGrade={(grade) => {
              setSheet({ student: entry, grade });
            }}
          />
        ))}
      </ul>

      {/* Закріплений підсумок і завершення: у нижній третині екрана, над нижньою панеллю */}
      <div className="sticky bottom-0 z-header -mx-8 border-t border-border bg-surface p-12">
        <div className="mx-auto flex max-w-[720px] items-center gap-12">
          <div className="min-w-0 flex-1" aria-live="polite">
            <b className="block text-heading">
              {uk.lesson.present} {present} {uk.lesson.of} {total}
            </b>
            <span className="text-caption text-ink-muted">
              н {absent} · нп {excused} · з {late}
              {unmarked > 0 ? ` · не відмічено ${String(unmarked)}` : ''}
            </span>
          </div>
          <Link
            to="/gradebook/$loadId"
            params={{ loadId: detail.loadId }}
            className="inline-flex min-h-control-touch items-center rounded-pill border border-border-control px-16 font-sans text-label text-ink no-underline hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus"
          >
            {uk.lesson.openJournal}
          </Link>
          {!inactive ? (
            <Button
              variant="primary"
              size="touch"
              loading={lesson.finish.isPending || lesson.finishAll.isPending}
              disabled={!held && isFuture}
              onClick={() => {
                if (held) setEditHeld(false);
                else finish();
              }}
            >
              {held
                ? uk.lesson.doneEditing
                : streamCount > 1
                  ? uk.lesson.finishStream
                  : uk.lesson.finish}
            </Button>
          ) : null}
        </div>
      </div>

      {sheet ? (
        <GradeDialog
          student={sheet.student}
          grade={sheet.grade}
          scale={detail.scale}
          defaultKind={defaultGradeKind(detail.kind)}
          dateLabel={formatShortDate(detail.date)}
          onClose={() => {
            setSheet(null);
          }}
          onSave={({ kind, value }) => {
            const target = sheet;
            setSheet(null);
            requestGrade({ entry: target.student, value, kind, grade: target.grade });
          }}
          onDelete={
            sheet.grade
              ? () => {
                  if (sheet.grade) lesson.deleteGrade.mutate({ id: sheet.grade.id });
                  setSheet(null);
                }
              : undefined
          }
        />
      ) : null}
      {topicOpen ? (
        <TopicDialog
          loadId={detail.loadId}
          topic={detail.topic}
          homework={detail.homework}
          onClose={() => {
            setTopicOpen(false);
          }}
          onSave={(v) => {
            lesson.saveInfo.mutate({ version: detail.version, ...v });
          }}
        />
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={pending?.entry.attendance === null ? 'Студента не відмічено' : 'Студент відсутній'}
        description={
          pending?.entry.attendance === null
            ? 'Відмітити присутнім і поставити оцінку?'
            : 'Студент відсутній. Відмітити присутнім і поставити оцінку?'
        }
        confirmLabel="Відмітити й поставити"
        onConfirm={confirmPending}
      />
    </div>
  );
}
