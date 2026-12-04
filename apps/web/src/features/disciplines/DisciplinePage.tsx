import { loadDtoSchema } from '@ge/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { get } from '../../api/http';
import { Badge, Card, EmptyState, Icon, Skeleton } from '../../design-system';
import { IconChevronLeft, IconInfoCircle } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { RulesEditor } from './RulesEditor';
import { TopicPlanEditor } from './TopicPlanEditor';

/** Деталі навантаження: тематичний план і правила оцінювання. */
export function DisciplinePage({ loadId }: { loadId: string }) {
  const load = useQuery({
    queryKey: ['loads', 'one', loadId],
    queryFn: () => get(`/loads/${loadId}`, loadDtoSchema),
  });
  const data = load.data;
  if (load.isPending)
    return (
      <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-12">
        <Skeleton className="h-32 w-[360px]" />
        <Skeleton className="h-[320px]" />
      </div>
    );
  if (!data)
    return (
      <EmptyState tone="error" title={uk.common.loadError} description="Перевірте з’єднання." />
    );

  return (
    <div className="flex flex-col gap-16">
      <Link
        to="/my-disciplines"
        className="inline-flex items-center gap-4 self-start text-body-sm font-semibold text-accent-ink no-underline"
      >
        <Icon as={IconChevronLeft} size="sm" />
        {uk.disciplines.back}
      </Link>
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-12">
          <span
            aria-hidden
            className="inline-block h-[12px] w-[12px] rounded-full"
            style={{ background: data.discipline.color }}
          />
          <h1 className="m-0 text-title">
            {data.discipline.title} · {data.group.name}
            {data.subgroup ? ` · ${data.subgroup.name}` : ''} · {uk.loads.kinds[data.kind]}
          </h1>
          <Badge tone="info">{uk.loads.controlForms[data.controlForm]}</Badge>
        </div>
        <p className="m-0 text-body-sm text-ink-muted">
          {data.plannedHours} {uk.today.hoursUnit} · {uk.disciplines.held} {data.hours.held}
        </p>
      </header>
      <div className="grid grid-cols-1 items-start gap-24 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card role="region" aria-label={uk.disciplines.plan} className="flex flex-col gap-16 p-24">
          <h2 className="m-0 text-heading">{uk.disciplines.plan}</h2>
          <TopicPlanEditor loadId={loadId} plannedHours={data.plannedHours} />
        </Card>
        <Card role="region" aria-label={uk.disciplines.rules} className="flex flex-col gap-16 p-24">
          <h2 className="m-0 text-heading">{uk.disciplines.rules}</h2>
          <RulesEditor load={data} />
          {data.hours.held > 0 ? (
            <p className="m-0 flex items-start gap-8 text-body-sm text-ink-muted">
              <Icon as={IconInfoCircle} className="mt-2" />
              {uk.disciplines.scaleLocked}
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
