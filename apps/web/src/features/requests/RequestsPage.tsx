import {
  rescheduleRequestDtoSchema,
  type FreeSlotDto,
  type RescheduleRequestDto,
} from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { getAll } from '../../api/http';
import { q } from '../../api/queries';
import { todayKyiv } from '../../app/today';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  SegmentedControl,
  Skeleton,
  Textarea,
} from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconArrowsExchange, IconCheck, IconClock, IconX } from '../../design-system/icons';
import { formatWeekdayDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';

import { approveRequest, fetchFreeSlots, rejectRequest } from './api';

const r = uk.requests;
const KYIV = 'Europe/Kyiv';

/** «сьогодні, 9:12» або «пт, 2 жовт.» за київським часом. */
function submittedAt(iso: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString('sv-SE', { timeZone: KYIV });
  if (day === todayKyiv()) {
    const time = date.toLocaleTimeString('uk-UA', {
      timeZone: KYIV,
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${r.today}, ${time}`;
  }
  return formatWeekdayDate(day);
}

const STATUS = {
  PENDING: { tone: 'warning', icon: IconClock },
  APPROVED: { tone: 'success', icon: IconCheck },
  REJECTED: { tone: 'danger', icon: IconX },
} as const;

function useBellTime() {
  const bells = useQuery(q.bells());
  return (pair: number) => {
    const b = bells.data?.find((x) => x.pairNumber === pair);
    return b ? `${b.startsAt}–${b.endsAt}` : '';
  };
}

/** Один рядок списку: хто, коли, що переносити й на коли. */
function RequestRow({
  request,
  selected,
  onSelect,
}: {
  request: RescheduleRequestDto;
  selected: boolean;
  onSelect: () => void;
}) {
  const s = STATUS[request.status];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected}
      className={cx(
        'flex w-full cursor-pointer flex-col items-stretch gap-4 border-0 border-b border-solid border-border px-16 py-12 text-left font-sans text-ink',
        'hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
        selected ? 'bg-accent-soft' : 'bg-transparent',
      )}
    >
      <span className="flex items-center justify-between gap-8">
        <b className="text-body-sm">{request.requestedBy.fullName}</b>
        <span className="whitespace-nowrap text-caption text-ink-muted">
          {submittedAt(request.createdAt)}
        </span>
      </span>
      <span className="flex items-center gap-8 text-body-sm">
        <span
          aria-hidden
          className="inline-block h-[8px] w-[8px] shrink-0 rounded-full"
          style={{ background: request.lesson.discipline.color }}
        />
        {request.lesson.discipline.shortTitle} · {request.lesson.group.name}
      </span>
      <span className="text-body-sm text-ink-muted">
        {formatWeekdayDate(request.lesson.date)}, {request.lesson.pairNumber} {r.pair} →{' '}
        {formatWeekdayDate(request.proposedDate)}, {request.proposedPair} {r.pair}
      </span>
      {request.status !== 'PENDING' ? (
        <span>
          <Badge tone={s.tone} icon={s.icon}>
            {r.statuses[request.status]}
          </Badge>
        </span>
      ) : null}
    </button>
  );
}

function SlotBox({
  label,
  highlighted = false,
  date,
  pair,
  time,
  room,
}: {
  label: string;
  highlighted?: boolean;
  date: string;
  pair: number;
  time: string;
  room?: string | undefined;
}) {
  return (
    <div
      className={cx(
        'flex flex-col gap-4 rounded-md border p-12',
        highlighted ? 'border-accent bg-accent-soft' : 'border-border',
      )}
    >
      <span
        className={cx(
          'text-caption font-semibold uppercase',
          highlighted ? 'text-accent-ink' : 'text-ink-muted',
        )}
      >
        {label}
      </span>
      <b className="text-body-sm">{formatWeekdayDate(date)}</b>
      <span className="text-body-sm text-ink-muted">
        {pair} {r.pair}
        {time ? ` · ${time}` : ''}
      </span>
      {room ? (
        <span className="text-body-sm text-ink-muted">
          {r.room} {room}
        </span>
      ) : null}
    </div>
  );
}

function RequestDetail({
  request,
  chosen,
  onClearChosen,
}: {
  request: RescheduleRequestDto;
  chosen: FreeSlotDto | null;
  onClearChosen: () => void;
}) {
  const queryClient = useQueryClient();
  const rooms = useQuery(q.rooms());
  const time = useBellTime();
  const pending = request.status === 'PENDING';
  const [comment, setComment] = useState('');
  const roomName = (id: string | null) => rooms.data?.find((x) => x.id === id)?.name;

  const approve = useMutation({
    mutationFn: () =>
      approveRequest(request.id, {
        comment: comment.trim() || null,
        ...(chosen && {
          date: chosen.date,
          pairNumber: chosen.pairNumber,
          roomId:
            request.proposedRoomId && chosen.freeRoomIds.includes(request.proposedRoomId)
              ? request.proposedRoomId
              : (chosen.freeRoomIds[0] ?? null),
        }),
      }),
    onSuccess: async () => {
      onClearChosen();
      await queryClient.invalidateQueries({ queryKey: ['requests'] });
      await queryClient.invalidateQueries({ queryKey: ['lessons'] });
    },
  });
  const reject = useMutation({
    mutationFn: () => rejectRequest(request.id, comment.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
  });

  const target = chosen
    ? { date: chosen.date, pair: chosen.pairNumber }
    : { date: request.proposedDate, pair: request.proposedPair };
  const s = STATUS[request.status];
  const error = approve.error ?? reject.error;

  return (
    <Card role="region" aria-label={r.detail} className="flex flex-col gap-16 p-24">
      <div className="flex flex-col gap-4">
        <span className="self-start">
          <Badge tone={s.tone} icon={s.icon}>
            {pending ? r.statusNew : r.statuses[request.status]}
          </Badge>
        </span>
        <h2 className="m-0 text-heading">
          {r.moveTitle(request.lesson.discipline.title, request.lesson.group.name)}
        </h2>
        <p className="m-0 text-body-sm text-ink-muted">
          {request.requestedBy.fullName} · {r.submitted(submittedAt(request.createdAt))}
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-stretch gap-8">
        <SlotBox
          label={r.now}
          date={request.lesson.date}
          pair={request.lesson.pairNumber}
          time={time(request.lesson.pairNumber)}
        />
        <span aria-hidden className="grid place-items-center text-ink-muted">
          <Icon as={IconArrowsExchange} />
        </span>
        <SlotBox
          label={r.desired}
          highlighted
          date={request.proposedDate}
          pair={request.proposedPair}
          time={time(request.proposedPair)}
          room={roomName(request.proposedRoomId)}
        />
      </div>

      <div>
        <span className="text-caption font-semibold uppercase text-ink-muted">{r.reason}</span>
        <p className="m-0 mt-4 text-body">{request.reason}</p>
      </div>

      {request.resolvedBy ? (
        <p className="m-0 text-body-sm">
          <b>{r.resolver}:</b> {request.resolvedBy.fullName}
          {request.resolverComment ? ` — ${request.resolverComment}` : ''}
        </p>
      ) : null}

      {pending ? (
        <>
          <label className="flex flex-col gap-4">
            <span className="text-label">{r.commentFor}</span>
            <Textarea
              rows={3}
              placeholder={r.commentHint}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
              }}
            />
          </label>
          {error ? (
            <p role="alert" className="m-0 text-body-sm font-semibold text-danger-fg">
              {error.message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-8">
            <Button
              variant="primary"
              className="flex-1"
              loading={approve.isPending}
              onClick={() => {
                approve.mutate();
              }}
            >
              {r.approveAt(`${formatWeekdayDate(target.date)}, ${String(target.pair)} ${r.pair}`)}
            </Button>
            <Button
              variant="danger"
              disabled={comment.trim() === ''}
              loading={reject.isPending}
              title={comment.trim() === '' ? r.rejectNeedsComment : undefined}
              onClick={() => {
                reject.mutate();
              }}
            >
              {r.reject}
            </Button>
          </div>
          {comment.trim() === '' ? (
            <p className="m-0 text-caption text-ink-muted">{r.rejectNeedsComment}</p>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

/** Вільні слоти для вибраного запиту: клік вибирає слот, «Погодити» переносить саме туди. */
function FreeSlots({
  request,
  chosen,
  onChoose,
}: {
  request: RescheduleRequestDto;
  chosen: FreeSlotDto | null;
  onChoose: (slot: FreeSlotDto | null) => void;
}) {
  const rooms = useQuery(q.rooms());
  const time = useBellTime();
  const slots = useQuery({
    queryKey: ['requests', request.id, 'free-slots'],
    queryFn: () => fetchFreeSlots(request.id),
  });
  const roomName = (id: string) => rooms.data?.find((x) => x.id === id)?.name;
  return (
    <aside
      aria-labelledby="free-slots"
      className="flex max-h-[calc(100vh-200px)] flex-col gap-12 overflow-y-auto rounded-lg border border-border bg-surface p-16"
    >
      <h3 id="free-slots" className="m-0 text-subheading">
        {r.freeSlots}
      </h3>
      <p className="m-0 text-caption text-ink-muted">{r.freeSlotsHint}</p>
      {slots.isPending ? <Skeleton className="h-[72px]" /> : null}
      {slots.data?.length === 0 ? (
        <p className="m-0 text-body-sm text-ink-muted">{r.noFreeSlots}</p>
      ) : null}
      {(slots.data ?? []).map((slot) => {
        const isChosen = chosen?.date === slot.date && chosen.pairNumber === slot.pairNumber;
        const isDesired =
          slot.date === request.proposedDate && slot.pairNumber === request.proposedPair;
        return (
          <button
            key={`${slot.date}-${slot.pairNumber}`}
            type="button"
            aria-pressed={isChosen}
            onClick={() => {
              onChoose(isChosen ? null : slot);
            }}
            className={cx(
              'flex w-full cursor-pointer flex-col items-stretch gap-4 rounded-md border bg-surface p-12 text-left font-sans text-ink',
              'hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
              isChosen
                ? 'border-accent shadow-[inset_0_0_0_1px_var(--accent)]'
                : 'border-border-control',
            )}
          >
            <span className="flex items-center justify-between gap-8">
              <b className="text-body-sm">
                {formatWeekdayDate(slot.date)} · {slot.pairNumber} {r.pair}
              </b>
              {isDesired ? <Badge tone="info">{r.desiredTag}</Badge> : null}
              {isChosen ? (
                <Badge tone="success" icon={IconCheck}>
                  {r.approveHere}
                </Badge>
              ) : null}
            </span>
            <span className="text-body-sm text-ink-muted">
              {time(slot.pairNumber)}
              {slot.freeRoomIds.length > 0
                ? ` · ${r.room} ${slot.freeRoomIds.slice(0, 3).map(roomName).join(', ')}`
                : ` · ${r.anyRoom}`}
            </span>
            <span className="flex gap-12 text-caption text-success-fg">
              <span>✓ {r.checks.group}</span>
              <span>✓ {r.checks.teacher}</span>
              <span>✓ {r.checks.room}</span>
            </span>
          </button>
        );
      })}
    </aside>
  );
}

type Filter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';

/** «Запити на перенесення» деканату: список, запит «Зараз → Бажано», вільні слоти. */
export function RequestsPage() {
  const [filter, setFilter] = useState<Filter>('PENDING');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<FreeSlotDto | null>(null);
  const list = useQuery({
    queryKey: ['requests', 'list'],
    queryFn: () => getAll('/reschedule-requests', rescheduleRequestDtoSchema),
  });
  // Найновіші першими
  const all = [...(list.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const count = (s: Exclude<Filter, 'ALL'>) => all.filter((x) => x.status === s).length;
  const items = filter === 'ALL' ? all : all.filter((x) => x.status === filter);
  const selected = items.find((x) => x.id === selectedId) ?? null;

  return (
    <div className="flex flex-col gap-16">
      <header className="flex flex-wrap items-center gap-12">
        <h1 className="m-0 flex-1 text-title">{r.title}</h1>
        <SegmentedControl<Filter>
          ariaLabel={r.status}
          value={filter}
          onValueChange={(next) => {
            setFilter(next);
            setSelectedId(null);
            setChosen(null);
          }}
          options={[
            { value: 'PENDING', label: `${r.newOnes} ${String(count('PENDING'))}` },
            { value: 'APPROVED', label: `${r.approvedOnes} ${String(count('APPROVED'))}` },
            { value: 'REJECTED', label: `${r.rejectedOnes} ${String(count('REJECTED'))}` },
            { value: 'ALL', label: r.all },
          ]}
        />
      </header>
      {list.isPending ? (
        <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-12">
          <Skeleton className="h-[72px]" />
          <Skeleton className="h-[72px]" />
        </div>
      ) : list.isError ? (
        <EmptyState tone="error" title={uk.common.loadError} description="Перевірте з’єднання." />
      ) : items.length === 0 ? (
        <EmptyState icon={IconArrowsExchange} title={r.empty} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-[360px_minmax(0,1fr)] min-[1360px]:grid-cols-[360px_minmax(0,1fr)_320px]">
          <section
            aria-label={r.listLabel}
            className="overflow-hidden rounded-lg border border-border bg-surface"
          >
            {items.map((x) => (
              <RequestRow
                key={x.id}
                request={x}
                selected={x.id === selectedId}
                onSelect={() => {
                  setSelectedId(x.id);
                  setChosen(null);
                }}
              />
            ))}
          </section>
          {selected ? (
            <>
              <RequestDetail
                key={selected.id}
                request={selected}
                chosen={chosen}
                onClearChosen={() => {
                  setChosen(null);
                }}
              />
              {selected.status === 'PENDING' ? (
                <FreeSlots
                  key={`s-${selected.id}`}
                  request={selected}
                  chosen={chosen}
                  onChoose={setChosen}
                />
              ) : null}
            </>
          ) : (
            <EmptyState icon={IconArrowsExchange} title={r.selectRequest} />
          )}
        </div>
      )}
    </div>
  );
}
