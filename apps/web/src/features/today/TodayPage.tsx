import type { LessonItemDto, TodayDto } from '@ge/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';

import { q } from '../../api/queries';
import { todayKyiv } from '../../app/today';
import { Badge, Card, EmptyState, Icon, Progress, Skeleton } from '../../design-system';
import { cx } from '../../design-system/cx';
import {
  IconAlertTriangle,
  IconBan,
  IconCalendarEvent,
  IconCheck,
  IconPlayerPlay,
} from '../../design-system/icons';
import { loadToday } from '../../offline/lessonSource';
import { formatWeekdayDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';
import { mergeStreamLessons } from '../../shared/streams';

import { kyivMinutes, pairTime, pickCurrent } from './model';

const t = uk.today;
type Row = TodayDto['lessons'][number];

const toMin = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return h * 60 + m;
};

const buttonClass = (primary: boolean) =>
  cx(
    'inline-flex min-h-control-touch items-center justify-center gap-8 rounded-pill border px-20 font-sans text-label no-underline md:min-h-control-default',
    'focus-visible:outline-none focus-visible:shadow-focus',
    primary
      ? 'border-accent bg-accent text-on-accent hover:bg-accent-hover'
      : 'border-border-control bg-surface text-ink hover:border-accent hover:bg-accent-soft',
  );

/** Картка поточної пари: що йде зараз або наступне, прогрес часу, перехід до відмітки. */
function CurrentCard({
  lesson,
  state,
  progress,
  bells,
  nowMin,
  total,
}: {
  lesson: LessonItemDto;
  state: 'ongoing' | 'next';
  progress: number;
  bells: Parameters<typeof pairTime>[0];
  nowMin: number;
  total: number | null;
}) {
  const bell = bells.find((b) => b.pairNumber === lesson.pairNumber);
  const start = bell ? toMin(bell.startsAt) : 0;
  const end = bell ? toMin(bell.endsAt) : 0;
  return (
    <Card aria-label={t.title} className="flex flex-col gap-16 p-24">
      <div className="flex flex-wrap items-center gap-12">
        <Badge tone="success" icon={IconPlayerPlay}>
          {state === 'ongoing' ? t.now : t.next}
        </Badge>
        <span className="text-label">
          {lesson.pairNumber} {t.pair} · {pairTime(bells, lesson.pairNumber)}
        </span>
        <span className="flex-1" />
        <span className="text-body-sm text-ink-muted">{uk.loads.kinds[lesson.kind]}</span>
      </div>
      <div>
        <h2 className="m-0 text-title">{lesson.discipline.title}</h2>
        <p className="m-0 mt-4 text-body text-ink-muted">
          <b className="text-ink">
            {lesson.group.name}
            {lesson.subgroup ? ` · ${lesson.subgroup.name}` : ''}
          </b>
          {total !== null ? ` · ${t.wholeGroup} · ${t.students(total)}` : ''}
          {lesson.room ? ` · ${t.room} ${lesson.room.name}` : ''}
        </p>
      </div>
      <p className="m-0 rounded-md bg-surface-sunken px-16 py-12 text-body">
        {uk.lesson.topic}: {lesson.topic ?? uk.lesson.noTopic}
      </p>
      {state === 'ongoing' ? (
        <div className="flex flex-col gap-8">
          <Progress value={progress * 100} label={t.time} />
          <div className="flex justify-between text-caption text-ink-muted">
            <span>{t.elapsed(Math.max(0, nowMin - start))}</span>
            <span>{t.untilBell(Math.max(0, end - nowMin), bell?.endsAt ?? '')}</span>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-12">
        <Link
          to="/lessons/$lessonId"
          params={{ lessonId: lesson.id }}
          className={buttonClass(true)}
        >
          <Icon as={IconPlayerPlay} />
          {t.start}
        </Link>
        <Link
          to="/gradebook/$loadId"
          params={{ loadId: lesson.loadId }}
          className={buttonClass(false)}
        >
          {t.openJournal}
        </Link>
      </div>
    </Card>
  );
}

function LessonRow({ lesson, bells }: { lesson: Row; bells: Parameters<typeof pairTime>[0] }) {
  const held = lesson.status === 'HELD';
  const off = lesson.status === 'CANCELLED' || lesson.status === 'MOVED';
  return (
    <Link
      to="/lessons/$lessonId"
      params={{ lessonId: lesson.id }}
      className={cx(
        'flex min-h-[64px] items-center gap-12 border-0 border-b border-solid border-border px-16 py-12 font-sans no-underline last:border-b-0',
        'hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
        off ? 'text-ink-muted' : 'text-ink',
      )}
    >
      <span
        className={cx(
          'grid h-[28px] w-[28px] shrink-0 place-items-center rounded-full text-label',
          held ? 'bg-success-bg text-success-fg' : 'border border-border-control text-ink-muted',
        )}
      >
        {held ? <Icon as={IconCheck} size="sm" /> : lesson.pairNumber}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block truncate text-body font-semibold', off && 'line-through')}>
          {lesson.discipline.shortTitle} · {lesson.group.name}
          {lesson.subgroup ? ` · ${lesson.subgroup.name}` : ''}
        </span>
        <span className="block truncate text-body-sm text-ink-muted">
          {lesson.pairNumber} {t.pair} · {pairTime(bells, lesson.pairNumber)}
          {lesson.room ? ` · ${t.room} ${lesson.room.name}` : ''}
        </span>
      </span>
      {held ? (
        <Badge>
          {lesson.marked}/{lesson.total}
        </Badge>
      ) : off ? (
        <Badge icon={IconBan}>{t.cancelled}</Badge>
      ) : null}
    </Link>
  );
}

/** «Сьогодні»: поточна пара, пари дня, найближчі події, ризикові студенти, вичитка годин. */
export function TodayPage({ fullName }: { fullName: string }) {
  const bells = useQuery(q.bells());
  const today = useQuery({
    queryKey: ['today'],
    queryFn: loadToday,
    refetchInterval: 60_000,
  });
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => {
      clearInterval(id);
    };
  }, []);

  const data = today.data;
  const merged = useMemo(() => (data ? mergeStreamLessons(data.lessons) : []), [data]);

  if (today.isPending || bells.isPending)
    return (
      <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-12">
        <Skeleton className="h-32 w-[280px]" />
        <Skeleton className="h-[200px]" />
        <Skeleton className="h-[160px]" />
      </div>
    );
  if (!data)
    return (
      <EmptyState tone="error" title={uk.common.loadError} description="Перевірте з’єднання." />
    );

  const bellList = bells.data ?? [];
  const current = pickCurrent(merged, bellList, kyivMinutes(now));
  const currentTotal =
    current.lesson === null
      ? null
      : (merged.find((l) => l.id === current.lesson?.id)?.total ?? null);
  const heldCount = merged.filter((l) => l.status === 'HELD').length;
  const others = merged.filter((l) => l.id !== current.lesson?.id);

  return (
    <div className="flex flex-col gap-24">
      <header>
        <h1 className="m-0 text-title">
          {t.welcome}
          {fullName ? `, ${fullName.split(' ')[1] ?? fullName}` : ''}
        </h1>
        <p className="m-0 text-body-sm text-ink-muted">
          {formatWeekdayDate(todayKyiv(now))} · {t.pairsSummary(merged.length, heldCount)}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-24 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-24">
          {merged.length === 0 ? (
            <EmptyState icon={IconCalendarEvent} title={t.noLessons} description={t.placeholder} />
          ) : (
            <>
              {current.lesson && current.state !== 'none' ? (
                <CurrentCard
                  lesson={current.lesson}
                  state={current.state}
                  progress={current.progress}
                  bells={bellList}
                  nowMin={kyivMinutes(now)}
                  total={currentTotal}
                />
              ) : null}
              {others.length > 0 ? (
                <section aria-label={t.others}>
                  <h2 className="m-0 mb-8 text-heading">
                    {current.lesson ? t.others : uk.nav.today}
                  </h2>
                  <div className="overflow-hidden rounded-lg border border-border bg-surface">
                    {others.map((l) => (
                      <LessonRow key={l.id} lesson={l} bells={bellList} />
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          )}
        </div>

        <div className="flex flex-col gap-24">
          <section aria-label={t.events}>
            <h2 className="m-0 mb-8 text-heading">{t.events}</h2>
            {data.attestations.length === 0 ? (
              <p className="m-0 text-body-sm text-ink-muted">{t.noEvents}</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-8 p-0">
                {data.attestations.map((a) => (
                  <li key={`${a.kind}-${a.dateFrom}`}>
                    <Card className="flex items-center justify-between gap-12 p-12">
                      <span>
                        <b className="block text-body-sm">{t.eventKinds[a.kind]}</b>
                        <span className="text-caption text-ink-muted">{a.groups.join(', ')}</span>
                      </span>
                      <Badge tone="warning" icon={IconCalendarEvent}>
                        {t.inDays(a.daysUntil)}
                      </Badge>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label={t.risk}>
            <h2 className="m-0 mb-8 text-heading">{t.risk}</h2>
            {data.risk.length === 0 ? (
              <p className="m-0 text-body-sm text-ink-muted">{t.noRisk}</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-8 p-0">
                {data.risk.slice(0, 8).map((r) => (
                  <li key={`${r.loadId}-${r.enrollmentId}`}>
                    <Link
                      to="/gradebook/$loadId"
                      params={{ loadId: r.loadId }}
                      className="flex items-center justify-between gap-12 rounded-md border border-border bg-surface p-12 no-underline text-ink hover:border-accent focus-visible:outline-none focus-visible:shadow-focus"
                    >
                      <span className="min-w-0">
                        <b className="block truncate text-body-sm">
                          {r.lastName} {r.firstName}
                        </b>
                        <span className="text-caption text-ink-muted">
                          {r.group} · {r.discipline}
                        </span>
                      </span>
                      <span className="flex flex-wrap justify-end gap-4">
                        {r.reasons.map((reason) => (
                          <Badge key={reason} tone="danger" icon={IconAlertTriangle}>
                            {t.riskReasons[reason]}
                          </Badge>
                        ))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label={t.hours}>
            <h2 className="m-0 mb-8 text-heading">{t.hours}</h2>
            <ul className="m-0 flex list-none flex-col gap-12 p-0">
              {data.hours.map((h) => (
                <li key={h.id}>
                  <div className="flex items-baseline justify-between gap-8 text-body-sm">
                    <span className="truncate">
                      {h.discipline.shortTitle} · {h.group.name} · {uk.loads.kinds[h.kind]}
                    </span>
                    <span className="shrink-0 text-ink-muted">
                      {h.hours.held} {t.hoursOf} {h.plannedHours} {t.hoursUnit}
                    </span>
                  </div>
                  <Progress
                    value={h.plannedHours > 0 ? (h.hours.held / h.plannedHours) * 100 : 0}
                    label={`${h.discipline.shortTitle} · ${h.group.name}`}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
