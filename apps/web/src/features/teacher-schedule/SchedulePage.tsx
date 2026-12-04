import { weekParity } from '@ge/domain';
import type { LessonItemDto } from '@ge/shared';
import { rescheduleRequestDtoSchema } from '@ge/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';

import { getAll } from '../../api/http';
import { q } from '../../api/queries';
import { fetchLessons } from '../../api/teaching';
import { toSemesterInput } from '../../app/semesterInput';
import { todayKyiv } from '../../app/today';
import { useCurrentSemester } from '../../app/useCurrentSemester';
import { useMediaQuery } from '../../app/useMediaQuery';
import {
  Badge,
  Button,
  EmptyState,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Skeleton,
} from '../../design-system';
import { cx } from '../../design-system/cx';
import {
  IconArrowsExchange,
  IconBan,
  IconCalendarEvent,
  IconCalendarWeek,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconNotebook,
} from '../../design-system/icons';
import { formatShortDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';
import { mergeStreamLessons } from '../../shared/streams';

import { RequestDialog } from './RequestDialog';
import { RequestList } from './RequestList';
import { canRequestMove, lessonsAt, shiftWeek, weekDays, weekEnd, weekStartOf } from './model';

const t = uk.teacherSchedule;

type Merged = ReturnType<typeof mergeStreamLessons<LessonItemDto>>[number];

const STATUS_BADGE = {
  MOVED: { label: t.statusMoved, tone: 'info', icon: IconArrowsExchange },
  CANCELLED: { label: t.statusCancelled, tone: 'danger', icon: IconBan },
  SUBSTITUTED: { label: t.statusSubstituted, tone: 'warning', icon: IconArrowsExchange },
  HELD: { label: t.held, tone: 'success', icon: IconCheck },
} as const;

/** Картка заняття в клітинці; за кліком меню «Відкрити» / «Запит на перенесення». */
function LessonTile({
  lesson,
  today,
  tall,
  onRequest,
}: {
  lesson: Merged;
  today: string;
  tall: boolean;
  onRequest: (l: LessonItemDto) => void;
}) {
  const navigate = useNavigate();
  const badge =
    lesson.status in STATUS_BADGE ? STATUS_BADGE[lesson.status as keyof typeof STATUS_BADGE] : null;
  const off = lesson.status === 'CANCELLED' || lesson.status === 'MOVED';
  const groups = lesson.group.name;
  return (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label={`${lesson.discipline.shortTitle} ${groups}`}
          className={cx(
            'flex w-full cursor-pointer flex-col items-start gap-4 rounded-md border border-solid border-border bg-surface p-8 text-left font-sans text-ink',
            'hover:border-accent hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
            tall ? 'min-h-[104px]' : 'min-h-[72px]',
            off && 'text-ink-muted',
          )}
          style={{ borderLeft: `4px solid ${lesson.discipline.color}` }}
        >
          <span className={cx('text-body-sm font-semibold', off && 'line-through')}>
            {lesson.discipline.shortTitle}
            <span className="ml-4 font-normal text-ink-muted">
              {uk.loads.kindsShort[lesson.kind]}
            </span>
          </span>
          <span className="text-caption text-ink-muted">
            {groups}
            {lesson.subgroup ? ` · ${lesson.subgroup.name}` : ''}
            {lesson.room ? ` · ${uk.today.room} ${lesson.room.name}` : ''}
          </span>
          {badge ? (
            <Badge tone={badge.tone} icon={badge.icon}>
              {badge.label}
            </Badge>
          ) : null}
        </button>
      </MenuTrigger>
      <MenuContent align="start">
        <MenuItem
          icon={IconNotebook}
          onSelect={() => {
            void navigate({ to: '/lessons/$lessonId', params: { lessonId: lesson.id } });
          }}
        >
          {t.open}
        </MenuItem>
        {canRequestMove(lesson, today) ? (
          <MenuItem
            icon={IconArrowsExchange}
            onSelect={() => {
              // Діалог відкриваємо після закриття меню, щоб фокус не загубився
              setTimeout(() => {
                onRequest(lesson);
              }, 0);
            }}
          >
            {t.requestMove}
          </MenuItem>
        ) : null}
      </MenuContent>
    </Menu>
  );
}

/** «Розклад» викладача: тиждень (ноутбук) або день (телефон) і «Мої запити». Розклад лише для перегляду. */
export function SchedulePage() {
  const today = todayKyiv();
  const desktop = useMediaQuery('(min-width: 900px)');
  const { semester } = useCurrentSemester();
  const [weekStart, setWeekStart] = useState(() => weekStartOf(today));
  const [dayPick, setDayPick] = useState<string | null>(null);
  const [requesting, setRequesting] = useState<LessonItemDto | null>(null);
  const bells = useQuery(q.bells());
  const lessons = useQuery({
    queryKey: ['lessons', weekStart],
    queryFn: () => fetchLessons(weekStart, weekEnd(weekStart)),
    placeholderData: keepPreviousData,
  });
  const requests = useQuery({
    queryKey: ['reschedule-requests', 'mine'],
    queryFn: () => getAll('/reschedule-requests', rescheduleRequestDtoSchema),
  });

  const allDays = weekDays(weekStart);
  const list = useMemo(() => mergeStreamLessons(lessons.data ?? []), [lessons.data]);
  // Субота видна лише коли в ній є заняття
  const days = list.some((l) => l.date === allDays[5]) ? allDays : allDays.slice(0, 5);
  const parity =
    semester && weekStart >= semester.startDate && weekStart <= semester.endDate
      ? weekParity(weekStart, toSemesterInput(semester))
      : null;
  const activeDay =
    dayPick && days.includes(dayPick)
      ? dayPick
      : days.includes(today)
        ? today
        : (days[0] ?? weekStart);
  const disciplines = [...new Map(list.map((l) => [l.discipline.id, l.discipline])).values()];
  const bellList = bells.data ?? [];

  const tile = (l: Merged) => (
    <LessonTile key={l.id} lesson={l} today={today} tall={desktop} onRequest={setRequesting} />
  );

  return (
    <div className="flex flex-col gap-24">
      <header className="flex flex-wrap items-center gap-12">
        <h1 className="m-0 mr-8 text-title">{t.title}</h1>
        <Button
          iconOnly
          icon={IconChevronLeft}
          aria-label={t.prev}
          onClick={() => {
            setWeekStart(shiftWeek(weekStart, -1));
          }}
        />
        <Button
          onClick={() => {
            setWeekStart(weekStartOf(today));
            setDayPick(null);
          }}
        >
          {t.thisWeek}
        </Button>
        <Button
          iconOnly
          icon={IconChevronRight}
          aria-label={t.next}
          onClick={() => {
            setWeekStart(shiftWeek(weekStart, 1));
          }}
        />
        <span className="text-label">
          {formatShortDate(days[0] ?? weekStart)} —{' '}
          {formatShortDate(days[days.length - 1] ?? weekStart)}
        </span>
        {parity ? (
          <Badge tone="info" icon={IconCalendarWeek}>
            {parity === 'TOP' ? uk.header.topWeek : uk.header.bottomWeek}
          </Badge>
        ) : null}
      </header>

      {lessons.isPending || bells.isPending ? (
        <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-12">
          <Skeleton className="h-[52px]" />
          <Skeleton className="h-[240px]" />
        </div>
      ) : lessons.isError ? (
        <EmptyState tone="error" title={uk.common.loadError} description="Перевірте з’єднання." />
      ) : (
        <>
          {list.length === 0 ? <EmptyState icon={IconCalendarEvent} title={t.noLessons} /> : null}
          {desktop ? (
            <div
              className="grid overflow-hidden rounded-lg border border-border bg-surface"
              style={{ gridTemplateColumns: `88px repeat(${String(days.length)}, minmax(0, 1fr))` }}
            >
              <div className="border-0 border-b border-solid border-border" />
              {days.map((d, i) => (
                <div
                  key={d}
                  className={cx(
                    'flex h-[52px] flex-col justify-center border-0 border-b border-l border-solid border-border px-12 text-body-sm',
                    d === today ? 'bg-accent-soft text-accent-ink' : 'text-ink-muted',
                  )}
                >
                  <b className="text-label text-ink">
                    {uk.weekday[i]}, {formatShortDate(d)}
                  </b>
                  {d === today ? t.today : null}
                </div>
              ))}
              {bellList.map((b, bi) => {
                const last = bi === bellList.length - 1;
                return (
                  <div key={b.pairNumber} className="contents">
                    <div
                      className={cx(
                        'border-0 border-solid border-border px-12 py-12 text-caption text-ink-muted',
                        !last && 'border-b',
                      )}
                    >
                      <b className="block text-label text-ink">{b.pairNumber}</b>
                      {b.startsAt}–{b.endsAt}
                    </div>
                    {days.map((d) => (
                      <div
                        key={d}
                        className={cx(
                          'flex min-h-[120px] flex-col gap-4 border-0 border-l border-solid border-border p-8',
                          !last && 'border-b',
                        )}
                      >
                        {lessonsAt(list, d, b.pairNumber).map((l) => tile(l as Merged))}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              <div
                role="tablist"
                aria-label={t.days}
                className="grid gap-4"
                style={{ gridTemplateColumns: `repeat(${String(days.length)}, minmax(0, 1fr))` }}
              >
                {days.map((d, i) => {
                  const on = d === activeDay;
                  return (
                    <button
                      key={d}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => {
                        setDayPick(d);
                      }}
                      className={cx(
                        'flex min-h-touch-min cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-solid font-sans',
                        'focus-visible:outline-none focus-visible:shadow-focus',
                        on
                          ? 'border-accent bg-accent text-on-accent'
                          : 'border-border bg-surface text-ink-muted',
                      )}
                    >
                      <small className="text-caption font-semibold">{uk.weekday[i]}</small>
                      <b className="text-label">{d.slice(8)}</b>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col gap-12">
                {bellList.map((b) => {
                  const items = lessonsAt(list, activeDay, b.pairNumber);
                  return (
                    <div key={b.pairNumber} className="grid grid-cols-[56px_minmax(0,1fr)] gap-12">
                      <div className="pt-8 text-caption text-ink-muted">
                        <b className="block text-title text-ink">{b.pairNumber}</b>
                        {b.startsAt}
                      </div>
                      {items.length > 0 ? (
                        <div className="flex flex-col gap-4">
                          {items.map((l) => tile(l as Merged))}
                        </div>
                      ) : (
                        <div className="flex min-h-[52px] items-center rounded-md border border-dashed border-border-control px-16 text-body-sm text-ink-muted">
                          {t.window}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          <div
            aria-label={t.legend}
            className="flex flex-wrap items-center gap-x-16 gap-y-8 text-caption text-ink-muted"
          >
            {disciplines.map((d) => (
              <span key={d.id} className="inline-flex items-center gap-4">
                <span
                  aria-hidden
                  className="inline-block h-[10px] w-[10px] rounded-full"
                  style={{ background: d.color }}
                />
                {d.title}
              </span>
            ))}
            <span className="flex-1" />
            <span>{t.readOnly}</span>
          </div>
        </>
      )}

      <RequestList requests={requests.data ?? []} loading={requests.isPending} />
      {requesting ? (
        <RequestDialog
          lesson={requesting}
          onClose={() => {
            setRequesting(null);
          }}
        />
      ) : null}
    </div>
  );
}
