import type { ConflictDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button, Dialog, DialogContent, DialogFooter, Skeleton } from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconAlertTriangle, IconCircleCheck, IconInfoCircle } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { publish } from './api';

const d = uk.builder.publishDialog;

/** Перелік перевірок у діалозі: блокувальні конфлікти червоним, попередження жовтим. */
function IssueList({ items, tone }: { items: readonly ConflictDto[]; tone: 'danger' | 'warning' }) {
  if (items.length === 0) return null;
  return (
    <ul
      className={cx(
        'm-0 flex max-h-[160px] list-none flex-col gap-4 overflow-y-auto p-0 text-body-sm',
        tone === 'danger' ? 'text-danger-fg' : 'text-warning-fg',
      )}
    >
      {items.map((c, i) => (
        <li key={i}>
          <b>{uk.builder.conflictTypes[c.type]}:</b> {c.message}
        </li>
      ))}
    </ul>
  );
}

/** Публікація: спершу попередній перегляд («розклад отримають N викладачів, буде створено M занять»). */
export function PublishDialog({
  scheduleId,
  onClose,
}: {
  scheduleId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [published, setPublished] = useState(false);
  // Окремий ключ (не під ['schedule']), щоб інвалідація після публікації не перезапитувала перегляд:
  // версія вже незмінна, і API відповів би 409.
  const preview = useQuery({
    queryKey: ['publish-preview', scheduleId],
    queryFn: () => publish(scheduleId, true),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !published,
  });
  const run = useMutation({
    mutationFn: () => publish(scheduleId, false),
    onSuccess: async () => {
      setPublished(true);
      await queryClient.invalidateQueries({ queryKey: ['schedule'] });
      await queryClient.invalidateQueries({ queryKey: ['schedules'] });
      await queryClient.invalidateQueries({ queryKey: ['loads'] });
      await queryClient.invalidateQueries({ queryKey: ['lessons'] });
    },
  });
  const data = preview.data;
  const blocked = (data?.conflicts.length ?? 0) > 0;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={d.title}>
        {preview.isPending ? <Skeleton className="h-[96px]" /> : null}
        <ErrorText error={preview.error ?? run.error} />
        {run.isSuccess ? (
          <p
            role="status"
            className="m-0 rounded-md bg-success-bg p-12 font-semibold text-success-fg"
          >
            {d.done}
          </p>
        ) : null}
        {data && !run.isSuccess ? (
          <>
            <dl className="m-0 grid grid-cols-3 overflow-hidden rounded-lg border border-solid border-border">
              {(
                [
                  [d.receive, data.teachers, d.teachersUnit],
                  [d.create, data.create, d.lessonsUnit],
                  [d.cancel, data.cancel, d.lessonsUnit],
                ] as const
              ).map(([label, value, unit], i) => (
                <div
                  key={label}
                  className={cx('p-12', i > 0 && 'border-0 border-l border-solid border-border')}
                >
                  <dt className="text-caption font-semibold text-ink-muted">{label}</dt>
                  <dd className="m-0 text-heading tabular-nums">{value}</dd>
                  <dd className="m-0 text-body-sm text-ink-muted">{unit}</dd>
                </div>
              ))}
            </dl>
            <ul className="m-0 flex list-none flex-col gap-8 p-0 text-body-sm">
              <li
                className={cx(
                  'flex items-center gap-8 font-semibold',
                  blocked ? 'text-danger-fg' : 'text-success-fg',
                )}
              >
                {blocked ? (
                  <IconAlertTriangle size={16} aria-hidden />
                ) : (
                  <IconCircleCheck size={16} aria-hidden />
                )}
                {blocked ? `${d.blocked} (${String(data.conflicts.length)})` : d.noConflicts}
              </li>
              {data.warnings.length > 0 ? (
                <li className="flex items-center gap-8 font-semibold text-warning-fg">
                  <IconAlertTriangle size={16} aria-hidden />
                  {`${d.warnings} (${String(data.warnings.length)})`}
                </li>
              ) : null}
              <li className="flex items-center gap-8 text-success-fg">
                <IconCircleCheck size={16} aria-hidden />
                {d.protectedLessons}
              </li>
              <li className="flex items-center gap-8 text-ink-muted">
                <IconInfoCircle size={16} aria-hidden />
                <span>
                  {d.keep}: <b className="tabular-nums">{data.keep}</b>
                </span>
              </li>
            </ul>
            <IssueList items={data.conflicts} tone="danger" />
            <IssueList items={data.warnings} tone="warning" />
          </>
        ) : null}
        <DialogFooter>
          <Button onClick={onClose}>{run.isSuccess ? uk.common.done : uk.common.cancel}</Button>
          {!run.isSuccess ? (
            <Button
              variant="primary"
              disabled={!data || blocked}
              loading={run.isPending}
              onClick={() => {
                run.mutate();
              }}
            >
              {d.confirm}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
