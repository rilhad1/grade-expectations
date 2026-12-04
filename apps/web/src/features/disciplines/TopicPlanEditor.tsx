import type { TopicPlanDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchTopics, saveTopics } from '../../api/teaching';
import { Button, EmptyState, Input, Progress, Skeleton } from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { moveItem, planBalance } from './rulesModel';

const d = uk.disciplines;
type Row = { key: string; id?: string; title: string; hours: string };

const toRows = (plan: TopicPlanDto): Row[] =>
  plan.topics.map((t) => ({ key: t.id, id: t.id, title: t.title, hours: String(t.hours) }));

function Editor({
  loadId,
  plannedHours,
  plan,
}: {
  loadId: string;
  plannedHours: number;
  plan: TopicPlanDto;
}) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<Row[]>(() => toRows(plan));
  const [saved, setSaved] = useState(false);
  const edit = (next: Row[]) => {
    setSaved(false);
    setRows(next);
  };
  const update = (key: string, patch: Partial<Row>) => {
    edit(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const parsed = rows.map((r) => ({ ...r, hoursN: Number(r.hours) }));
  const valid =
    parsed.length > 0 &&
    parsed.every((r) => r.title.trim() !== '' && Number.isInteger(r.hoursN) && r.hoursN >= 1);
  const balance = planBalance(
    parsed.map((r) => ({ hours: Number.isFinite(r.hoursN) ? r.hoursN : 0 })),
    plannedHours,
  );

  const save = useMutation({
    mutationFn: () =>
      saveTopics(
        loadId,
        parsed.map((r) => ({ ...(r.id && { id: r.id }), title: r.title.trim(), hours: r.hoursN })),
      ),
    onSuccess: async (data) => {
      setRows(toRows(data));
      setSaved(true);
      await queryClient.invalidateQueries({ queryKey: ['topics', loadId] });
      await queryClient.invalidateQueries({ queryKey: ['gradebook'] });
    },
  });

  return (
    <div className="flex flex-col gap-16">
      {rows.length === 0 ? <p className="m-0 text-body-sm text-ink-muted">{d.noTopics}</p> : null}
      {rows.length > 0 ? (
        <ol className="m-0 flex list-none flex-col overflow-hidden rounded-md border border-border p-0">
          {rows.map((r, i) => (
            <li
              key={r.key}
              className={cx(
                'flex flex-wrap items-center gap-8 px-12 py-8',
                i > 0 && 'border-0 border-t border-solid border-border',
              )}
            >
              <span className="w-[28px] text-body-sm text-ink-muted">{i + 1}</span>
              <Input
                aria-label={`${d.topicTitle} ${String(i + 1)}`}
                placeholder={d.topicTitle}
                value={r.title}
                className="min-w-[200px] flex-1"
                onChange={(e) => {
                  update(r.key, { title: e.target.value });
                }}
              />
              <span className="hidden text-body-sm text-ink-muted sm:inline">
                {uk.loads.kindsShort[plan.loadKind]}
              </span>
              <Input
                type="number"
                min={1}
                aria-label={`${d.topicHours} ${String(i + 1)}`}
                value={r.hours}
                className="!w-[72px] text-center"
                onChange={(e) => {
                  update(r.key, { hours: e.target.value });
                }}
              />
              <span className="flex gap-4">
                <Button
                  iconOnly
                  size="dense"
                  variant="ghost"
                  icon={IconArrowUp}
                  aria-label={`${d.moveUp}: ${String(i + 1)}`}
                  disabled={i === 0}
                  onClick={() => {
                    edit(moveItem(rows, i, -1));
                  }}
                />
                <Button
                  iconOnly
                  size="dense"
                  variant="ghost"
                  icon={IconArrowDown}
                  aria-label={`${d.moveDown}: ${String(i + 1)}`}
                  disabled={i === rows.length - 1}
                  onClick={() => {
                    edit(moveItem(rows, i, 1));
                  }}
                />
                <Button
                  iconOnly
                  size="dense"
                  variant="ghost"
                  icon={IconTrash}
                  aria-label={`${d.removeTopic}: ${String(i + 1)}`}
                  onClick={() => {
                    edit(rows.filter((x) => x.key !== r.key));
                  }}
                />
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {plannedHours > 0 ? (
        <Progress value={(balance.total / plannedHours) * 100} label={d.totalHours} />
      ) : null}
      <div className="flex flex-wrap items-center gap-16">
        <Button
          icon={IconPlus}
          onClick={() => {
            edit([...rows, { key: crypto.randomUUID(), title: '', hours: '2' }]);
          }}
        >
          {d.addTopic}
        </Button>
        <span
          className={cx(
            'text-body-sm',
            balance.diff === 0 ? 'text-ink-muted' : 'font-semibold text-warning-fg',
          )}
        >
          {d.totalHours} {balance.total} {uk.today.hoursUnit}, {d.planned} {plannedHours}
          {balance.diff > 0 && ` — +${String(balance.diff)} ${d.planDiffMore}`}
          {balance.diff < 0 && rows.length > 0 && ` — ${String(-balance.diff)} ${d.planDiffLess}`}
        </span>
        <span className="flex-1" />
        <Button
          variant="primary"
          disabled={!valid}
          loading={save.isPending}
          onClick={() => {
            save.mutate();
          }}
        >
          {d.savePlan}
        </Button>
      </div>
      {save.error ? (
        <p role="alert" className="m-0 text-body-sm font-semibold text-danger-fg">
          {save.error.message}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="m-0 text-body-sm font-semibold text-success-fg">
          {d.planSaved}
        </p>
      ) : null}
    </div>
  );
}

export function TopicPlanEditor({
  loadId,
  plannedHours,
}: {
  loadId: string;
  plannedHours: number;
}) {
  const plan = useQuery({ queryKey: ['topics', loadId], queryFn: () => fetchTopics(loadId) });
  if (plan.isPending) return <Skeleton className="h-[160px]" />;
  if (!plan.data)
    return (
      <EmptyState tone="error" title={uk.common.loadError} description="Перевірте з’єднання." />
    );
  return (
    <Editor
      key={plan.data.programId ?? 'new'}
      loadId={loadId}
      plannedHours={plannedHours}
      plan={plan.data}
    />
  );
}
