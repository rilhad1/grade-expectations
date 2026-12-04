import type { BellDto, LoadDto, RoomDto, SlotDto } from '@ge/shared';
import { useState, type DragEvent, type ReactNode } from 'react';

import { cx } from '../../design-system/cx';
import { IconAlertTriangle } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { loadCaption, slotsInCell, type SlotParityValue } from './model';

const DRAG_TYPE = 'application/x-ge-drag';
export type DragPayload = { kind: 'load' | 'slot'; id: string };

export function decodeDrag(event: DragEvent): DragPayload | null {
  try {
    const parsed = JSON.parse(event.dataTransfer.getData(DRAG_TYPE)) as Partial<DragPayload>;
    return (parsed.kind === 'load' || parsed.kind === 'slot') && typeof parsed.id === 'string'
      ? { kind: parsed.kind, id: parsed.id }
      : null;
  } catch {
    return null;
  }
}

/** Початок перетягування: використовується і картками навантаження, і слотами. */
export function startDrag(event: DragEvent, payload: DragPayload) {
  event.dataTransfer.setData(DRAG_TYPE, JSON.stringify(payload));
  event.dataTransfer.effectAllowed = 'move';
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6] as const;

interface Props {
  bells: readonly BellDto[];
  slots: readonly SlotDto[];
  loadsById: ReadonlyMap<string, LoadDto>;
  roomsById: ReadonlyMap<string, RoomDto>;
  conflictSlotIds: ReadonlySet<string>;
  readOnly: boolean;
  onDrop: (
    payload: DragPayload,
    weekday: number,
    pairNumber: number,
    parity: SlotParityValue,
  ) => void;
  onSelectSlot: (slot: SlotDto) => void;
}

function SlotCard({
  slot,
  load,
  room,
  conflict,
  readOnly,
  onSelect,
}: {
  slot: SlotDto;
  load: LoadDto | undefined;
  room: RoomDto | undefined;
  conflict: boolean;
  readOnly: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      draggable={!readOnly}
      onDragStart={(e) => {
        startDrag(e, { kind: 'slot', id: slot.id });
      }}
      onClick={onSelect}
      aria-label={`${load ? loadCaption(load) : ''} ${load ? uk.loads.kindsShort[load.kind] : ''}${conflict ? `, ${uk.builder.conflictMark}` : ''}`.trim()}
      data-testid={`slot-${slot.id}`}
      data-conflict={conflict ? 'true' : undefined}
      style={{ borderLeftColor: load?.discipline.color ?? '#5D6B78' }}
      className={cx(
        'flex w-full flex-col rounded-sm border border-l-4 border-solid bg-surface-sunken px-8 py-4 text-left font-sans text-ink focus-visible:outline-none focus-visible:shadow-focus',
        conflict ? 'border-danger-fg' : 'border-border',
        readOnly ? 'cursor-pointer' : 'cursor-grab',
      )}
    >
      <span className="flex items-center gap-4 text-body-sm font-semibold">
        {conflict ? (
          <IconAlertTriangle size={14} aria-hidden className="shrink-0 text-danger-fg" />
        ) : null}
        {load?.discipline.shortTitle} · {load ? uk.loads.kindsShort[load.kind] : ''}
      </span>
      <span className="text-caption">
        {load?.group.name}
        {load?.subgroup ? ` · ${load.subgroup.name}` : ''}
      </span>
      <span className="text-caption text-ink-muted">
        {load?.teacher.fullName}
        {room ? ` · ${room.name}` : ''}
      </span>
    </button>
  );
}

function Zone({
  label,
  ariaLabel,
  testId,
  onDropped,
  readOnly,
  children,
  strip = false,
}: {
  label: string;
  ariaLabel: string;
  testId: string;
  onDropped: (e: DragEvent) => void;
  readOnly: boolean;
  children?: ReactNode;
  strip?: boolean;
}) {
  const [over, setOver] = useState(false);
  return (
    <div
      data-testid={testId}
      role="group"
      aria-label={ariaLabel}
      onDragOver={(e) => {
        if (!readOnly) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={() => {
        setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!readOnly) onDropped(e);
      }}
      className={cx(
        'relative flex flex-col gap-4 p-4',
        strip ? 'min-h-[18px] flex-none' : 'min-h-[40px] flex-1',
        over && 'bg-accent-soft outline-dashed outline-2 -outline-offset-2 outline-accent',
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute right-4 top-[1px] text-[9px] uppercase text-ink-muted"
      >
        {label}
      </span>
      {children}
    </div>
  );
}

/** Сітка «день × пара»: кожна клітинка поділена на «щотижня», верхній і нижній тиждень. */
export function ScheduleGrid({
  bells,
  slots,
  loadsById,
  roomsById,
  conflictSlotIds,
  readOnly,
  onDrop,
  onSelectSlot,
}: Props) {
  return (
    <div
      className="grid overflow-auto rounded-lg border border-solid border-border bg-surface"
      style={{ gridTemplateColumns: '84px repeat(6, minmax(150px, 1fr))' }}
    >
      <div className="border-0 border-b border-solid border-border p-8" />
      {WEEKDAYS.map((day) => (
        <div
          key={day}
          className="border-0 border-b border-l border-solid border-border p-8 text-center text-label"
        >
          {uk.weekday[day - 1]}
        </div>
      ))}

      {bells.map((bell) => (
        <div key={bell.pairNumber} className="contents">
          <div className="border-0 border-b border-solid border-border p-8 text-body-sm">
            <strong>{bell.pairNumber}</strong>
            <div className="text-caption tabular-nums text-ink-muted">
              {bell.startsAt}–{bell.endsAt}
            </div>
          </div>
          {WEEKDAYS.map((day) => {
            const cell = slotsInCell(slots, day, bell.pairNumber);
            const render = (parity: SlotParityValue) =>
              cell
                .filter((s) => s.parity === parity)
                .map((s) => (
                  <SlotCard
                    key={s.id}
                    slot={s}
                    load={loadsById.get(s.loadId)}
                    room={s.roomId ? roomsById.get(s.roomId) : undefined}
                    conflict={conflictSlotIds.has(s.id)}
                    readOnly={readOnly}
                    onSelect={() => {
                      onSelectSlot(s);
                    }}
                  />
                ));
            const drop = (parity: SlotParityValue) => (e: DragEvent) => {
              const payload = decodeDrag(e);
              if (payload) onDrop(payload, day, bell.pairNumber, parity);
            };
            const name = `${uk.weekday[day - 1]}, ${String(bell.pairNumber)} ${uk.builder.pairLabel}`;
            return (
              <div
                key={day}
                className="flex min-h-[112px] flex-col border-0 border-b border-l border-solid border-border"
              >
                <Zone
                  strip
                  label={uk.builder.every}
                  ariaLabel={`${name}, ${uk.builder.every}`}
                  testId={`zone-${String(day)}-${String(bell.pairNumber)}-EVERY`}
                  readOnly={readOnly}
                  onDropped={drop('EVERY')}
                >
                  {render('EVERY')}
                </Zone>
                <Zone
                  label={uk.builder.topShort}
                  ariaLabel={`${name}, ${uk.builder.parity.TOP}`}
                  testId={`zone-${String(day)}-${String(bell.pairNumber)}-TOP`}
                  readOnly={readOnly}
                  onDropped={drop('TOP')}
                >
                  {render('TOP')}
                </Zone>
                <Zone
                  label={uk.builder.bottomShort}
                  ariaLabel={`${name}, ${uk.builder.parity.BOTTOM}`}
                  testId={`zone-${String(day)}-${String(bell.pairNumber)}-BOTTOM`}
                  readOnly={readOnly}
                  onDropped={drop('BOTTOM')}
                >
                  {render('BOTTOM')}
                </Zone>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
