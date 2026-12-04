import type { RescheduleRequestDto } from '@ge/shared';

import { Badge, Card, EmptyState, Skeleton } from '../../design-system';
import { IconArrowsExchange, IconCheck, IconClock, IconX } from '../../design-system/icons';
import { formatShortDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';

const t = uk.teacherSchedule;

const STATUS = {
  PENDING: { tone: 'warning', icon: IconClock },
  APPROVED: { tone: 'success', icon: IconCheck },
  REJECTED: { tone: 'danger', icon: IconX },
} as const;

/** «Мої запити»: найновіші першими; статус і коментар деканату. */
export function RequestList({
  requests,
  loading,
}: {
  requests: readonly RescheduleRequestDto[];
  loading: boolean;
}) {
  const sorted = [...requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);
  return (
    <section aria-label={t.myRequests}>
      <h2 className="m-0 mb-8 text-heading">{t.myRequests}</h2>
      {loading ? (
        <Skeleton className="h-[96px]" />
      ) : sorted.length === 0 ? (
        <EmptyState icon={IconArrowsExchange} title={t.noRequests} description={t.noRequestsHint} />
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-12 p-0 md:grid-cols-2">
          {sorted.map((r) => {
            const s = STATUS[r.status];
            return (
              <li key={r.id}>
                <Card className="flex h-full flex-col gap-8 p-16">
                  <div className="flex items-center gap-8">
                    <span
                      aria-hidden
                      className="inline-block h-[10px] w-[10px] shrink-0 rounded-full"
                      style={{ background: r.lesson.discipline.color }}
                    />
                    <b className="min-w-0 flex-1 truncate text-body-sm">
                      {r.lesson.discipline.shortTitle} · {r.lesson.group.name}
                    </b>
                    <Badge tone={s.tone} icon={s.icon}>
                      {uk.requests.statuses[r.status]}
                    </Badge>
                  </div>
                  <p className="m-0 text-body-sm">
                    {formatShortDate(r.lesson.date)}, {r.lesson.pairNumber} {uk.today.pair} →{' '}
                    <b>
                      {formatShortDate(r.proposedDate)}, {r.proposedPair} {uk.today.pair}
                    </b>
                  </p>
                  <p className="m-0 text-body-sm text-ink-muted">{r.reason}</p>
                  {r.resolverComment ? (
                    <p className="m-0 text-body-sm">
                      {r.resolvedBy?.fullName ? `${r.resolvedBy.fullName}: ` : ''}
                      {r.resolverComment}
                    </p>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
