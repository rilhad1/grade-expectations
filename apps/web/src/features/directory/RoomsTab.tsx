import type { RoomDto } from '@ge/shared';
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
  Skeleton,
  Table,
  TableWrap,
  Td,
  Th,
} from '../../design-system';
import { IconBuilding, IconPencil, IconPlus, IconTrash } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { deleteRoom, saveRoom } from './api';

const r = uk.directory.rooms;

function RoomDialog({ room, onClose }: { room?: RoomDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(room?.name ?? '');
  const [capacity, setCapacity] = useState(room?.capacity?.toString() ?? '');
  const [kind, setKind] = useState(room?.kind ?? '');

  const save = useMutation({
    mutationFn: () =>
      saveRoom(room, {
        name: name.trim(),
        capacity: capacity === '' ? null : Number(capacity),
        kind: kind.trim() || null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['rooms'] });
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
      <DialogContent title={room ? r.edit : r.add}>
        <form
          className="flex flex-col gap-16"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() !== '') save.mutate();
          }}
        >
          <Field label={r.name}>
            {(c) => (
              <Input
                {...c}
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label={r.capacity}>
            {(c) => (
              <Input
                {...c}
                type="number"
                min={0}
                value={capacity}
                onChange={(e) => {
                  setCapacity(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label={r.kind}>
            {(c) => (
              <Input
                {...c}
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                }}
              />
            )}
          </Field>
          <ErrorText error={save.error} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button">{uk.common.cancel}</Button>
            </DialogClose>
            <Button
              type="submit"
              variant="primary"
              disabled={name.trim() === ''}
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

export function RoomsTab() {
  const queryClient = useQueryClient();
  const query = useQuery(q.rooms());
  const [dialog, setDialog] = useState<'add' | RoomDto | null>(null);
  const [removing, setRemoving] = useState<RoomDto | null>(null);
  const remove = useMutation({
    mutationFn: deleteRoom,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rooms'] }),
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
          {r.add}
        </Button>
      </div>
      <ErrorText error={remove.error ?? query.error} />
      {query.isPending ? (
        <Skeleton className="h-[160px]" />
      ) : rows.length === 0 ? (
        <EmptyState icon={IconBuilding} title={r.empty} />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th className="text-left">{r.name}</Th>
                <Th>{r.capacity}</Th>
                <Th className="text-left">{r.kind}</Th>
                <Th stickyEnd className="w-[1%]">
                  {uk.common.actions}
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id}>
                  <Td className="text-left">{x.name}</Td>
                  <Td>{x.capacity ?? uk.common.none}</Td>
                  <Td className="text-left">{x.kind ?? uk.common.none}</Td>
                  <Td stickyEnd>
                    <span className="flex justify-end gap-4">
                      <Button
                        size="dense"
                        variant="ghost"
                        icon={IconPencil}
                        aria-label={`${uk.common.edit}: ${x.name}`}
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
                        aria-label={`${uk.common.delete}: ${x.name}`}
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
        <RoomDialog
          key={dialog === 'add' ? 'add' : dialog.id}
          {...(dialog === 'add' ? {} : { room: dialog })}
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
        title={r.deleteConfirm}
        description={removing?.name ?? ''}
        confirmLabel={uk.common.delete}
        destructive
        onConfirm={() => {
          if (removing) remove.mutate(removing.id);
        }}
      />
    </div>
  );
}
