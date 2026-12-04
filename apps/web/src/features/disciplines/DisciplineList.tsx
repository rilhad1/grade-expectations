import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { q } from '../../api/queries';
import { useCurrentSemester } from '../../app/useCurrentSemester';
import { Badge, Card, EmptyState, Progress, Skeleton } from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconAlertTriangle, IconBook2 } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';
import { sectionsByCourse } from '../../shared/sort';

const t = uk.disciplines;

/** «Мої дисципліни»: за курсом → предметом; у кожного навантаження вичитка годин. */
export function DisciplineList() {
  const { semester, isPending: semestersPending } = useCurrentSemester();
  const loads = useQuery({ ...q.loads(semester?.id ?? ''), enabled: semester !== null });
  const items = loads.data ?? [];
  const courses = sectionsByCourse(items).map((section) => ({
    course: section.course,
    disciplines: [
      ...new Map(section.items.map((l) => [l.discipline.id, l.discipline])).values(),
    ].map((d) => ({ discipline: d, loads: section.items.filter((l) => l.discipline.id === d.id) })),
  }));
  const planned = items.reduce((n, l) => n + l.plannedHours, 0);
  const held = items.reduce((n, l) => n + l.hours.held, 0);

  return (
    <section aria-label={t.title} className="flex max-w-[760px] flex-col gap-16">
      <header>
        <h1 className="m-0 text-title">{t.title}</h1>
        {items.length > 0 ? (
          <p className="m-0 text-body-sm text-ink-muted">
            {t.summary(items.length, held, planned)}
          </p>
        ) : null}
      </header>
      {semestersPending || loads.isPending ? (
        <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-12">
          <Skeleton className="h-[120px]" />
          <Skeleton className="h-[120px]" />
        </div>
      ) : semester === null || items.length === 0 ? (
        <EmptyState icon={IconBook2} title={t.empty} />
      ) : (
        courses.map((section) => (
          <div key={String(section.course)} className="flex flex-col gap-12">
            {courses.length > 1 ? (
              <h2 className="m-0 text-label text-ink-muted">
                {section.course === undefined
                  ? uk.common.none
                  : uk.semesters.courseN(section.course)}
              </h2>
            ) : null}
            {section.disciplines.map(({ discipline, loads: rows }) => (
              <Card key={discipline.id} className="overflow-hidden p-0">
                <div className="flex items-center gap-8 px-16 pb-8 pt-12">
                  <span
                    aria-hidden
                    className="inline-block h-[10px] w-[10px] rounded-full"
                    style={{ background: discipline.color }}
                  />
                  <b className="text-body">{discipline.title}</b>
                  <span className="flex-1" />
                  <Badge tone="info">
                    {uk.loads.controlForms[rows[0]?.controlForm ?? 'CREDIT']}
                  </Badge>
                </div>
                {rows.map((l) => (
                  <Link
                    key={l.id}
                    to="/my-disciplines/$loadId"
                    params={{ loadId: l.id }}
                    className={cx(
                      'flex min-h-[64px] flex-col gap-8 border-0 border-t border-solid border-border px-16 py-12 text-ink no-underline',
                      'hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
                    )}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-8 text-body-sm">
                      <span>
                        {l.group.name}
                        {l.subgroup ? ` · ${l.subgroup.name}` : ''} · {uk.loads.kinds[l.kind]}
                      </span>
                      <span
                        className={cx(
                          'inline-flex items-center gap-4 whitespace-nowrap text-caption',
                          l.hours.deficit > 0 ? 'font-semibold text-warning-fg' : 'text-ink-muted',
                        )}
                      >
                        {l.hours.deficit > 0 ? <IconAlertTriangle size={14} aria-hidden /> : null}
                        {l.hours.held} {uk.loads.hoursOf} {l.plannedHours} {uk.today.hoursUnit}
                        {l.hours.deficit > 0 ? ` · −${String(l.hours.deficit)}` : ''}
                      </span>
                    </span>
                    <Progress
                      value={l.plannedHours === 0 ? 0 : (l.hours.held / l.plannedHours) * 100}
                      label={`${discipline.shortTitle} · ${l.group.name}`}
                    />
                  </Link>
                ))}
              </Card>
            ))}
          </div>
        ))
      )}
    </section>
  );
}
