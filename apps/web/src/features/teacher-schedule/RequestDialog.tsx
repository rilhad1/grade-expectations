import type { LessonItemDto } from '@ge/shared';
import { rescheduleRequestDtoSchema } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { ApiError, post } from '../../api/http';
import { q } from '../../api/queries';
import { todayKyiv } from '../../app/today';
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  EmptyState,
  Field,
  Input,
  Select,
  Textarea,
} from '../../design-system';
import { IconCircleCheck } from '../../design-system/icons';
import { formatWeekdayDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';

const t = uk.teacherSchedule;

/** Запит викладача на перенесення пари; розклад змінює лише деканат після погодження. */
export function RequestDialog({ lesson, onClose }: { lesson: LessonItemDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  const bells = useQuery(q.bells());
  const rooms = useQuery(q.rooms());
  const [date, setDate] = useState(lesson.date);
  const [pair, setPair] = useState(lesson.pairNumber);
  const [roomId, setRoomId] = useState('');
  const [reason, setReason] = useState('');

  const send = useMutation({
    mutationFn: () =>
      post(
        '/reschedule-requests',
        {
          lessonId: lesson.id,
          proposedDate: date,
          proposedPair: pair,
          proposedRoomId: roomId || null,
          reason: reason.trim(),
        },
        rescheduleRequestDtoSchema,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reschedule-requests'] }),
  });

  const same = date === lesson.date && pair === lesson.pairNumber;
  const valid = reason.trim().length >= 3 && date >= todayKyiv() && !same;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={t.requestTitle}
        description={`${lesson.discipline.shortTitle} · ${lesson.group.name} · ${formatWeekdayDate(lesson.date)}, ${String(lesson.pairNumber)} ${uk.today.pair}`}
      >
        {send.isSuccess ? (
          <>
            <EmptyState icon={IconCircleCheck} title={t.sent} description={t.sentHint} />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="primary">{uk.common.done}</Button>
              </DialogClose>
            </DialogFooter>
          </>
        ) : (
          <form
            className="flex flex-col gap-16"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) send.mutate();
            }}
          >
            <div className="flex flex-wrap gap-12">
              <Field label={t.desiredDate} className="flex-1">
                {(c) => (
                  <Input
                    {...c}
                    type="date"
                    value={date}
                    min={todayKyiv()}
                    onChange={(e) => {
                      setDate(e.target.value);
                    }}
                  />
                )}
              </Field>
              <Field label={t.desiredPair} className="flex-1">
                {(c) => (
                  <Select
                    {...c}
                    value={pair}
                    onChange={(e) => {
                      setPair(Number(e.target.value));
                    }}
                  >
                    {(bells.data ?? []).map((b) => (
                      <option key={b.pairNumber} value={b.pairNumber}>
                        {b.pairNumber} · {b.startsAt}–{b.endsAt}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <Field label={t.desiredRoom}>
              {(c) => (
                <Select
                  {...c}
                  value={roomId}
                  onChange={(e) => {
                    setRoomId(e.target.value);
                  }}
                >
                  <option value="">{t.anyRoom}</option>
                  {(rooms.data ?? []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t.reason} hint={same ? t.sameTime : t.reasonHint}>
              {(c) => (
                <Textarea
                  {...c}
                  rows={3}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                  }}
                />
              )}
            </Field>
            {send.error ? (
              <p role="alert" className="m-0 text-body-sm font-semibold text-danger-fg">
                {send.error instanceof ApiError ? send.error.message : uk.common.loadError}
              </p>
            ) : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button">{uk.common.cancel}</Button>
              </DialogClose>
              <Button type="submit" variant="primary" disabled={!valid} loading={send.isPending}>
                {t.send}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
