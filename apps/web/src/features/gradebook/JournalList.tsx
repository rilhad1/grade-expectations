import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { q } from '../../api/queries';
import { useCurrentSemester } from '../../app/useCurrentSemester';
import { Badge, Card, EmptyState, Progress, Skeleton } from '../../design-system';
import { IconNotebook } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { journalsOf } from './loadNav';

/** Вибір журналу: по картці на дисципліну й групу (види занять усередині одного журналу). */
export function JournalList() {
  const { semester, isPending: semestersPending } = useCurrentSemester();
  const loads = useQuery({ ...q.loads(semester?.id ?? ''), enabled: semester !== null });
  const journals = journalsOf(loads.data ?? []);

  return (
    <section aria-label={uk.gradebook.title} className="flex flex-col gap-16">
      <h1 className="m-0 text-title">{uk.gradebook.title}</h1>
      <p className="m-0 text-body-sm text-ink-muted">{uk.gradebook.pick}</p>
      {semestersPending || loads.isPending ? (
        <div
          role="status"
          aria-label={uk.common.loading}
          className="grid grid-cols-1 gap-12 md:grid-cols-2 xl:grid-cols-3"
        >
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[120px]" />
          ))}
        </div>
      ) : semester === null ? (
        <EmptyState icon={IconNotebook} title={uk.gradebook.noSemester} />
      ) : journals.length === 0 ? (
        <EmptyState icon={IconNotebook} title={uk.gradebook.noLoads} />
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-12 p-0 md:grid-cols-2 xl:grid-cols-3">
          {journals.map((j) => (
            <li key={j.primaryId}>
              <Link
                to="/gradebook/$loadId"
                params={{ loadId: j.primaryId }}
                className="block rounded-lg no-underline focus-visible:outline-none focus-visible:shadow-focus"
              >
                <Card className="flex flex-col gap-8 hover:border-accent">
                  <div className="flex items-start justify-between gap-8">
                    <b className="text-subheading">{j.discipline.title}</b>
                    <Badge tone="info">{j.group.name}</Badge>
                  </div>
                  <p className="m-0 text-caption text-ink-muted">
                    {j.kinds.map((k) => uk.gradebook.kindFilter[k]).join(' · ')}
                    {j.subgroup ? ` · ${j.subgroup.name}` : ''}
                  </p>
                  <Progress
                    value={j.planned > 0 ? (j.held / j.planned) * 100 : 0}
                    label={uk.disciplines.held}
                  />
                  <p className="m-0 text-caption text-ink-muted">
                    {j.held} з {j.planned} год
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
