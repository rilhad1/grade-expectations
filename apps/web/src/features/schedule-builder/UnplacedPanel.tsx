import { useState } from 'react';

import { Badge, Card, Input } from '../../design-system';
import { cx } from '../../design-system/cx';
import { uk } from '../../shared/i18n/uk';

import { startDrag } from './ScheduleGrid';
import { loadCaption, type UnplacedLoad } from './model';

type Kind = UnplacedLoad['load']['kind'];

/** Ліва панель: навантаження, ще не розставлене в розклад. Картки перетягуються в сітку. */
export function UnplacedPanel({
  items,
  disabled,
  roomView,
  className,
}: {
  items: readonly UnplacedLoad[];
  disabled: boolean;
  roomView: boolean;
  className?: string;
}) {
  const [text, setText] = useState('');
  const [pickedKind, setKind] = useState<Kind | null>(null);
  const kinds = [...new Set(items.map((i) => i.load.kind))];
  // Фільтр виду, що зник зі списку (усе розставлено), не повинен ховати решту
  const kind = pickedKind !== null && kinds.includes(pickedKind) ? pickedKind : null;
  const needle = text.trim().toLowerCase();
  const shown = items.filter(
    ({ load }) =>
      (kind === null || load.kind === kind) &&
      (needle === '' ||
        `${loadCaption(load)} ${load.teacher.fullName}`.toLowerCase().includes(needle)),
  );
  return (
    <Card
      role="region"
      aria-labelledby="loads-panel"
      className={cx(
        'flex w-full flex-col gap-8 p-12 lg:max-h-[calc(100vh-220px)] lg:overflow-auto',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-8">
        <h2 id="loads-panel" className="m-0 text-title">
          {uk.builder.loadsPanel}
        </h2>
        <Badge tone={items.length > 0 ? 'warning' : 'success'}>
          {uk.builder.unplaced}: {items.length}
        </Badge>
      </div>
      <Input
        aria-label={uk.builder.filterLoads}
        placeholder={uk.builder.filterLoads}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
      />
      {kinds.length > 1 ? (
        <div className="flex flex-wrap gap-4">
          {[null, ...kinds].map((k) => (
            <button
              key={k ?? 'all'}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
              }}
              className={cx(
                'min-h-control-dense cursor-pointer rounded-pill border border-solid px-12 font-sans text-body-sm focus-visible:outline-none focus-visible:shadow-focus',
                kind === k
                  ? 'border-accent bg-accent text-on-accent'
                  : 'border-border bg-surface text-ink',
              )}
            >
              {k === null ? uk.gradebook.kindFilter.ALL : uk.loads.kindsShort[k]}
            </button>
          ))}
        </div>
      ) : null}
      <p className="m-0 text-caption text-ink-muted">
        {roomView ? uk.builder.unplacedRoomView : uk.builder.unplacedHint}
      </p>
      {!roomView && items.length === 0 ? (
        <p className="m-0 text-body-sm text-ink-muted">{uk.builder.unplacedEmpty}</p>
      ) : null}
      <div className="flex flex-col gap-8">
        {shown.map(({ load, missingHours, pairsPerWeek }) => (
          <div
            key={load.id}
            draggable={!disabled}
            data-testid={`load-${load.id}`}
            onDragStart={(e) => {
              startDrag(e, { kind: 'load', id: load.id });
            }}
            style={{ borderLeftColor: load.discipline.color }}
            className={cx(
              'flex flex-col rounded-sm border border-l-4 border-solid border-border bg-surface-sunken p-8',
              disabled ? 'cursor-default' : 'cursor-grab',
            )}
          >
            <span className="text-body-sm font-semibold">
              {loadCaption(load)} · {uk.loads.kindsShort[load.kind]}
            </span>
            <span className="text-caption text-ink-muted">{load.teacher.fullName}</span>
            <span className="text-caption tabular-nums">
              ≈{pairsPerWeek} {uk.builder.perWeek} · {uk.builder.missing} {missingHours} год
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
