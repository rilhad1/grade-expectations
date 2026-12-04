import type { BellDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { q } from '../../api/queries';
import { Button, Field, Input, Skeleton } from '../../design-system';
import { IconPlus, IconTrash } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { saveBells } from './api';

const b = uk.directory.bells;

function BellsEditor({ initial }: { initial: BellDto[] }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<BellDto[]>(initial);
  const [saved, setSaved] = useState(false);

  const save = useMutation({
    mutationFn: () => saveBells(rows.map((row, i) => ({ ...row, pairNumber: i + 1 }))),
    onSuccess: async (data) => {
      setRows(data);
      setSaved(true);
      await queryClient.invalidateQueries({ queryKey: ['bells'] });
    },
  });
  const update = (i: number, patch: Partial<BellDto>) => {
    setSaved(false);
    setRows(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  };

  return (
    <div className="flex max-w-[520px] flex-col gap-16">
      <p className="m-0 text-body-sm text-ink-muted">{b.hint}</p>
      {rows.map((row, i) => (
        <div key={i} className="flex items-end gap-8">
          <span className="w-[72px] pb-8 text-body-sm">
            {b.pair} {i + 1}
          </span>
          <Field label={b.start} className="min-w-0 flex-1">
            {(c) => (
              <Input
                {...c}
                type="time"
                value={row.startsAt}
                onChange={(e) => {
                  update(i, { startsAt: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label={b.end} className="min-w-0 flex-1">
            {(c) => (
              <Input
                {...c}
                type="time"
                value={row.endsAt}
                onChange={(e) => {
                  update(i, { endsAt: e.target.value });
                }}
              />
            )}
          </Field>
          <Button
            iconOnly
            variant="ghost"
            icon={IconTrash}
            aria-label={`${uk.common.delete}: ${b.pair} ${String(i + 1)}`}
            disabled={rows.length === 1}
            onClick={() => {
              setSaved(false);
              setRows(rows.filter((_, idx) => idx !== i));
            }}
          />
        </div>
      ))}
      <div className="flex gap-8">
        <Button
          icon={IconPlus}
          disabled={rows.length >= 12}
          onClick={() => {
            setSaved(false);
            setRows([...rows, { pairNumber: rows.length + 1, startsAt: '', endsAt: '' }]);
          }}
        >
          {b.add}
        </Button>
        <Button
          variant="primary"
          disabled={rows.some((r) => r.startsAt === '' || r.endsAt === '')}
          loading={save.isPending}
          onClick={() => {
            save.mutate();
          }}
        >
          {uk.common.save}
        </Button>
      </div>
      <ErrorText error={save.error} />
      {saved ? (
        <p role="status" className="m-0 text-body-sm font-semibold text-success-fg">
          {b.saved}
        </p>
      ) : null}
    </div>
  );
}

export function BellsTab() {
  const query = useQuery(q.bells());
  if (!query.data) return <Skeleton className="h-[200px] max-w-[520px]" />;
  return (
    <BellsEditor
      initial={query.data.length > 0 ? query.data : [{ pairNumber: 1, startsAt: '', endsAt: '' }]}
    />
  );
}
