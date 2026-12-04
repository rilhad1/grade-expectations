import type { ScheduleDto, SlotDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { q } from '../../api/queries';
import { toSemesterInput } from '../../app/semesterInput';
import { useCurrentSemester } from '../../app/useCurrentSemester';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  SegmentedControl,
  Select,
} from '../../design-system';
import { IconCalendarPlus } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { formatShortDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';

import { ConflictsPanel } from './ConflictsPanel';
import { PublishDialog } from './PublishDialog';
import { ScheduleGrid, type DragPayload } from './ScheduleGrid';
import { SlotDialog } from './SlotDialog';
import { UnplacedPanel } from './UnplacedPanel';
import {
  createDraft,
  createSlot,
  discardDraft,
  fetchConflicts,
  fetchSchedule,
  fetchSchedules,
  updateSlot,
} from './api';
import {
  loadsForView,
  slotsForView,
  unplacedLoads,
  weeksBetween,
  type BuilderView,
  type SlotParityValue,
} from './model';

const b = uk.builder;
const EMPTY: never[] = [];

/** «Конструктор розкладу»: навантаження → сітка «день × пара» → конфлікти → публікація. */
export function BuilderPage() {
  const queryClient = useQueryClient();
  const { semester } = useCurrentSemester();
  const semesterId = semester?.id ?? '';
  const enabled = semester !== null;

  const loadsQ = useQuery({ ...q.loads(semesterId), enabled });
  const roomsQ = useQuery(q.rooms());
  const bellsQ = useQuery(q.bells());
  const groupsQ = useQuery({ ...q.groups(semester?.academicYearId), enabled });
  const schedulesQ = useQuery({
    queryKey: ['schedules', semesterId],
    queryFn: () => fetchSchedules(semesterId),
    enabled,
  });

  const schedules = schedulesQ.data ?? EMPTY;
  const draft: ScheduleDto | undefined = schedules.find((s) => s.status === 'DRAFT');
  const published = [...schedules]
    .filter((s) => s.status === 'PUBLISHED')
    .sort((a, c) => c.revision - a.revision)[0];
  const current = draft ?? published;
  const editable = draft !== undefined && semester?.status !== 'CLOSED';

  const scheduleQ = useQuery({
    queryKey: ['schedule', current?.id],
    queryFn: () => fetchSchedule(current?.id ?? ''),
    enabled: current !== undefined,
  });
  const conflictsQ = useQuery({
    queryKey: ['schedule', draft?.id, 'conflicts'],
    queryFn: () => fetchConflicts(draft?.id ?? ''),
    enabled: draft !== undefined,
  });

  const [view, setView] = useState<BuilderView>('group');
  const [picked, setPicked] = useState<Record<BuilderView, string>>({
    group: '',
    teacher: '',
    room: '',
  });
  const [selectedSlot, setSelectedSlot] = useState<SlotDto | null>(null);
  // id чернетки, що публікується: діалог не залежить від чернетки, яка після публікації зникає зі списку
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);

  const loads = loadsQ.data ?? EMPTY;
  const rooms = roomsQ.data ?? EMPTY;
  const bells = bellsQ.data ?? EMPTY;
  const slots = scheduleQ.data?.slots ?? EMPTY;
  const conflicts = conflictsQ.data ?? EMPTY;

  const options = useMemo(() => {
    const teachers = [
      ...new Map(loads.map((l) => [l.teacher.id, l.teacher.fullName])).entries(),
    ].map(([id, name]) => ({ id, name }));
    return {
      group: (groupsQ.data ?? EMPTY).map((g) => ({ id: g.id, name: g.name })),
      teacher: teachers,
      room: rooms.map((r) => ({ id: r.id, name: r.name })),
    };
  }, [loads, groupsQ.data, rooms]);
  const currentId = options[view].some((o) => o.id === picked[view])
    ? picked[view]
    : (options[view][0]?.id ?? '');

  const loadsById = useMemo(() => new Map(loads.map((l) => [l.id, l])), [loads]);
  const roomsById = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const visibleSlots = useMemo(
    () => slotsForView(view, currentId, slots, loadsById),
    [view, currentId, slots, loadsById],
  );
  const conflictSlotIds = useMemo(() => new Set(conflicts.flatMap((c) => c.slotIds)), [conflicts]);
  const unplaced = useMemo(
    () =>
      semester
        ? unplacedLoads(
            loadsForView(view, currentId, loads),
            slots,
            toSemesterInput(semester),
            weeksBetween(semester.startDate, semester.endDate),
          )
        : [],
    [semester, view, currentId, loads, slots],
  );

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['schedule'] });
    await queryClient.invalidateQueries({ queryKey: ['schedules'] });
  };
  const create = useMutation({ mutationFn: () => createDraft(semesterId), onSuccess: refresh });
  const discard = useMutation({
    mutationFn: () => discardDraft(draft?.id ?? ''),
    onSuccess: async () => {
      // Видалену чернетку не перезапитуємо (інакше 404 у консолі)
      queryClient.removeQueries({ queryKey: ['schedule', draft?.id] });
      await refresh();
    },
  });
  const drop = useMutation({
    mutationFn: async ({
      payload,
      weekday,
      pairNumber,
      parity,
    }: {
      payload: DragPayload;
      weekday: number;
      pairNumber: number;
      parity: SlotParityValue;
    }) => {
      if (payload.kind === 'load') {
        if (!draft) return;
        await createSlot(draft.id, {
          loadId: payload.id,
          weekday,
          pairNumber,
          parity,
          ...(view === 'room' && { roomId: currentId }),
        });
      } else {
        const slot = slots.find((s) => s.id === payload.id);
        if (slot) await updateSlot(slot.id, slot.version, { weekday, pairNumber, parity });
      }
    },
    onSuccess: refresh,
  });

  if (!semester) return <EmptyState icon={IconCalendarPlus} title={b.noSemester} />;

  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-wrap items-center gap-8">
        <h1 className="m-0 flex-1 text-title">{b.title}</h1>
        {current ? (
          <Badge tone="neutral">
            {b.revision} {current.revision}
          </Badge>
        ) : null}
        {draft ? (
          <Badge tone={draft.changedFromPublished ? 'warning' : 'neutral'}>
            {draft.changedFromPublished ? b.statusDirty : b.statusDraft}
          </Badge>
        ) : published ? (
          <Badge tone="success">
            {b.statusPublished}{' '}
            {published.publishedAt ? formatShortDate(published.publishedAt.slice(0, 10)) : ''}
          </Badge>
        ) : null}
        {editable ? (
          <>
            <Button
              onClick={() => {
                setDiscarding(true);
              }}
            >
              {b.discardDraft}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setPublishingId(draft.id);
              }}
            >
              {b.publish}
            </Button>
          </>
        ) : semester.status !== 'CLOSED' ? (
          <Button
            variant="primary"
            loading={create.isPending}
            disabled={!schedulesQ.isSuccess}
            onClick={() => {
              create.mutate();
            }}
          >
            {b.createDraft}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end gap-12">
        <SegmentedControl
          ariaLabel={b.view}
          value={view}
          onValueChange={setView}
          options={(['group', 'teacher', 'room'] as const).map((v) => ({
            value: v,
            label: b.views[v],
          }))}
        />
        <Field label={b.pick[view]} className="min-w-[220px]">
          {(c) => (
            <Select
              {...c}
              value={currentId}
              onChange={(e) => {
                setPicked({ ...picked, [view]: e.target.value });
              }}
            >
              {options[view].map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {editable ? <span className="pb-8 text-body-sm text-ink-muted">{b.saved}</span> : null}
      </div>

      <ErrorText error={create.error ?? discard.error ?? drop.error ?? scheduleQ.error} />
      {schedulesQ.isSuccess && !current ? (
        <EmptyState icon={IconCalendarPlus} title={b.noSchedule} />
      ) : null}
      {current && !editable && semester.status !== 'CLOSED' ? (
        <p role="status" className="m-0 rounded-md bg-info-bg p-12 text-body-sm text-info-fg">
          {b.readOnlyPublished}
        </p>
      ) : null}

      {current ? (
        <div
          className={
            editable
              ? 'grid grid-cols-1 items-start gap-16 lg:grid-cols-[288px_minmax(0,1fr)] min-[1560px]:grid-cols-[288px_minmax(0,1fr)_300px]'
              : 'grid grid-cols-1 items-start gap-16'
          }
        >
          {editable ? (
            <UnplacedPanel
              items={unplaced}
              disabled={!editable}
              roomView={view === 'room'}
              className="lg:col-start-1 lg:row-start-1"
            />
          ) : null}
          <div
            className={
              editable
                ? 'w-full min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 min-[1560px]:row-span-1'
                : 'w-full min-w-0'
            }
          >
            <ScheduleGrid
              bells={bells}
              slots={visibleSlots}
              loadsById={loadsById}
              roomsById={roomsById}
              conflictSlotIds={conflictSlotIds}
              readOnly={!editable}
              onDrop={(payload, weekday, pairNumber, parity) => {
                drop.mutate({ payload, weekday, pairNumber, parity });
              }}
              onSelectSlot={setSelectedSlot}
            />
          </div>
          {editable ? (
            <div className="lg:col-start-1 lg:row-start-2 min-[1560px]:col-start-3 min-[1560px]:row-start-1">
              <ConflictsPanel conflicts={conflicts} />
            </div>
          ) : null}
        </div>
      ) : null}

      {selectedSlot ? (
        <SlotDialog
          key={selectedSlot.id}
          slot={selectedSlot}
          load={loadsById.get(selectedSlot.loadId)}
          rooms={rooms}
          pairNumbers={bells.map((x) => x.pairNumber)}
          readOnly={!editable}
          onClose={() => {
            setSelectedSlot(null);
          }}
          onChanged={refresh}
        />
      ) : null}
      {publishingId ? (
        <PublishDialog
          scheduleId={publishingId}
          onClose={() => {
            setPublishingId(null);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        title={b.discardDraft}
        description={b.discardConfirm}
        confirmLabel={b.discardDraft}
        destructive
        onConfirm={() => {
          discard.mutate();
        }}
      />
    </div>
  );
}
