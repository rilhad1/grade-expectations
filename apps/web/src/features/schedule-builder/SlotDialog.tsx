import type { LoadDto, RoomDto, SlotDto } from '@ge/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button, Dialog, DialogContent, DialogFooter, Field, Select } from '../../design-system';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { deleteSlot, updateSlot } from './api';
import { loadCaption, type SlotParityValue } from './model';

const t = uk.builder.slot;

/** Редагування слота без перетягування: день, пара, періодичність, аудиторія (доступно з клавіатури). */
export function SlotDialog({
  slot,
  load,
  rooms,
  pairNumbers,
  readOnly,
  onClose,
  onChanged,
}: {
  slot: SlotDto;
  load: LoadDto | undefined;
  rooms: readonly RoomDto[];
  pairNumbers: readonly number[];
  readOnly: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [weekday, setWeekday] = useState(slot.weekday);
  const [pair, setPair] = useState(slot.pairNumber);
  const [parity, setParity] = useState<SlotParityValue>(slot.parity);
  const [roomId, setRoomId] = useState(slot.roomId ?? '');

  const done = async () => {
    await onChanged();
    await queryClient.invalidateQueries({ queryKey: ['schedule'] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () =>
      updateSlot(slot.id, slot.version, {
        weekday,
        pairNumber: pair,
        parity,
        roomId: roomId === '' ? null : roomId,
      }),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: () => deleteSlot(slot.id), onSuccess: done });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={load ? `${loadCaption(load)} · ${uk.loads.kindsShort[load.kind]}` : t.title}
      >
        <div className="flex gap-12">
          <Field label={t.day} className="flex-1">
            {(c) => (
              <Select
                {...c}
                value={weekday}
                disabled={readOnly}
                onChange={(e) => {
                  setWeekday(Number(e.target.value));
                }}
              >
                {uk.weekday.map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t.pair} className="flex-1">
            {(c) => (
              <Select
                {...c}
                value={pair}
                disabled={readOnly}
                onChange={(e) => {
                  setPair(Number(e.target.value));
                }}
              >
                {pairNumbers.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label={t.parity}>
          {(c) => (
            <Select
              {...c}
              value={parity}
              disabled={readOnly}
              onChange={(e) => {
                setParity(e.target.value as SlotParityValue);
              }}
            >
              {(['EVERY', 'TOP', 'BOTTOM'] as const).map((p) => (
                <option key={p} value={p}>
                  {uk.builder.parity[p]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t.room}>
          {(c) => (
            <Select
              {...c}
              value={roomId}
              disabled={readOnly}
              onChange={(e) => {
                setRoomId(e.target.value);
              }}
            >
              <option value="">{t.noRoom}</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <ErrorText error={save.error ?? remove.error} />
        <DialogFooter>
          {!readOnly ? (
            <Button
              variant="danger"
              className="mr-auto"
              loading={remove.isPending}
              onClick={() => {
                remove.mutate();
              }}
            >
              {t.remove}
            </Button>
          ) : null}
          <Button onClick={onClose}>{uk.common.close}</Button>
          {!readOnly ? (
            <Button
              variant="primary"
              loading={save.isPending}
              onClick={() => {
                save.mutate();
              }}
            >
              {uk.common.save}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
