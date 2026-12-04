import type { DisciplineDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { q } from '../../api/queries';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  EmptyState,
  Field,
  Input,
  Select,
  Skeleton,
  Table,
  TableWrap,
  Td,
  Th,
} from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconBook2, IconPencil, IconPlus, IconTrash } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';
import { DISCIPLINE_PALETTE } from '../../shared/palette';

import { deleteDiscipline, saveDiscipline } from './api';

const d = uk.directory.disciplines;
const SCALES = ['TWELVE', 'FIVE', 'HUNDRED', 'PASS_FAIL'] as const;

function DisciplineDialog({
  discipline,
  onClose,
}: {
  discipline?: DisciplineDto;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(discipline?.title ?? '');
  const [shortTitle, setShortTitle] = useState(discipline?.shortTitle ?? '');
  const [code, setCode] = useState(discipline?.code ?? '');
  const [color, setColor] = useState(discipline?.color ?? '#4C6A92');
  const [scale, setScale] = useState<(typeof SCALES)[number]>(discipline?.defaultScale ?? 'TWELVE');

  const save = useMutation({
    mutationFn: () =>
      saveDiscipline(discipline, {
        title: title.trim(),
        shortTitle: shortTitle.trim(),
        code: code.trim() || null,
        color,
        defaultScale: scale,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['disciplines'] });
      onClose();
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={discipline ? d.edit : d.add}>
        <form
          className="flex flex-col gap-16"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim() !== '' && shortTitle.trim() !== '') save.mutate();
          }}
        >
          <Field label={d.title}>
            {(c) => (
              <Input
                {...c}
                autoFocus
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                }}
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-12">
            <Field label={d.shortTitle} className="flex-1">
              {(c) => (
                <Input
                  {...c}
                  value={shortTitle}
                  onChange={(e) => {
                    setShortTitle(e.target.value);
                  }}
                />
              )}
            </Field>
            <Field label={d.code} className="flex-1">
              {(c) => (
                <Input
                  {...c}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <Field label={d.scale}>
            {(c) => (
              <Select
                {...c}
                value={scale}
                onChange={(e) => {
                  setScale(SCALES.find((s) => s === e.target.value) ?? 'TWELVE');
                }}
              >
                {SCALES.map((s) => (
                  <option key={s} value={s}>
                    {d.scales[s]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div role="radiogroup" aria-label={d.color} className="flex flex-wrap items-center gap-8">
            <span className="mr-4 text-label">{d.color}</span>
            {[...new Set([color, ...DISCIPLINE_PALETTE])].map((c, i) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={c === color}
                aria-label={`${d.color} ${String(i + 1)}`}
                onClick={() => {
                  setColor(c);
                }}
                className={cx(
                  'h-[28px] w-[28px] cursor-pointer rounded-md border-2 border-solid focus-visible:outline-none focus-visible:shadow-focus',
                  c === color ? 'border-ink' : 'border-transparent',
                )}
                style={{ background: c }}
              />
            ))}
          </div>
          <ErrorText error={save.error} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button">{uk.common.cancel}</Button>
            </DialogClose>
            <Button
              type="submit"
              variant="primary"
              disabled={title.trim() === '' || shortTitle.trim() === ''}
              loading={save.isPending}
            >
              {uk.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DisciplinesTab() {
  const queryClient = useQueryClient();
  const query = useQuery(q.disciplines());
  const [dialog, setDialog] = useState<'add' | DisciplineDto | null>(null);
  const [removing, setRemoving] = useState<DisciplineDto | null>(null);
  const remove = useMutation({
    mutationFn: deleteDiscipline,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['disciplines'] }),
  });
  const rows = query.data ?? [];

  return (
    <div className="flex flex-col gap-16">
      <div>
        <Button
          variant="primary"
          icon={IconPlus}
          onClick={() => {
            setDialog('add');
          }}
        >
          {d.add}
        </Button>
      </div>
      <ErrorText error={remove.error ?? query.error} />
      {query.isPending ? (
        <Skeleton className="h-[160px]" />
      ) : rows.length === 0 ? (
        <EmptyState icon={IconBook2} title={d.empty} />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th className="text-left">{d.title}</Th>
                <Th className="text-left">{d.shortTitle}</Th>
                <Th className="text-left">{d.scale}</Th>
                <Th stickyEnd className="w-[1%]">
                  {uk.common.actions}
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id}>
                  <Td className="text-left">
                    <span
                      aria-hidden
                      className="mr-8 inline-block h-[10px] w-[10px] rounded-full align-middle"
                      style={{ background: x.color }}
                    />
                    {x.title}
                  </Td>
                  <Td className="text-left">{x.shortTitle}</Td>
                  <Td className="text-left">{d.scales[x.defaultScale]}</Td>
                  <Td stickyEnd>
                    <span className="flex justify-end gap-4">
                      <Button
                        size="dense"
                        variant="ghost"
                        icon={IconPencil}
                        aria-label={`${uk.common.edit}: ${x.title}`}
                        onClick={() => {
                          setDialog(x);
                        }}
                      >
                        <span className="max-sm:sr-only">{uk.common.edit}</span>
                      </Button>
                      <Button
                        size="dense"
                        variant="ghost"
                        icon={IconTrash}
                        aria-label={`${uk.common.delete}: ${x.title}`}
                        onClick={() => {
                          setRemoving(x);
                        }}
                      >
                        <span className="max-sm:sr-only">{uk.common.delete}</span>
                      </Button>
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}
      {dialog !== null ? (
        <DisciplineDialog
          key={dialog === 'add' ? 'add' : dialog.id}
          {...(dialog === 'add' ? {} : { discipline: dialog })}
          onClose={() => {
            setDialog(null);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={d.deleteConfirm}
        description={removing?.title ?? ''}
        confirmLabel={uk.common.delete}
        destructive
        onConfirm={() => {
          if (removing) remove.mutate(removing.id);
        }}
      />
    </div>
  );
}
