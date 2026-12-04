import type { LessonKind } from '@ge/shared';

import { Button, FilterToggle, GroupSwitcher, SegmentedControl, Select } from '../../design-system';
import { IconCalendarTime, IconKeyboard, IconPlus, IconUserOff } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import type { LoadNav } from './loadNav';

export interface ToolbarState {
  kind: 'ALL' | LessonKind;
  showFuture: boolean;
  showInactive: boolean;
}

interface Props {
  nav: LoadNav | null;
  loadId: string;
  /** Види занять, що є в журналі (для фільтра). */
  kinds: LessonKind[];
  state: ToolbarState;
  hasFuture: boolean;
  hasInactive: boolean;
  onState: (next: ToolbarState) => void;
  onPickLoad: (loadId: string) => void;
  onAddColumn: () => void;
  onShowKeys: () => void;
  canEdit: boolean;
}

/** Тулбар журналу: дисципліна, група й підгрупа, вид занять, фільтри видимості, колонка, клавіші. */
export function GradebookToolbar({
  nav,
  loadId,
  kinds,
  state,
  hasFuture,
  hasInactive,
  onState,
  onPickLoad,
  onAddColumn,
  onShowKeys,
  canEdit,
}: Props) {
  const currentDiscipline = nav?.disciplines.find((d) => nav.forDiscipline(d.id) === loadId);
  return (
    <div className="flex flex-wrap items-center gap-8">
      {nav && nav.disciplines.length > 1 ? (
        <Select
          aria-label={uk.gradebook.discipline}
          className="!w-auto max-w-full min-h-control-dense text-body-sm"
          value={currentDiscipline?.id ?? ''}
          onChange={(e) => {
            const id = nav.forDiscipline(e.target.value);
            if (id) onPickLoad(id);
          }}
        >
          {currentDiscipline ? null : <option value="" />}
          {nav.disciplines.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </Select>
      ) : null}
      {nav && nav.groups.length > 1 ? (
        <GroupSwitcher
          groups={nav.groups.map((g) => ({ id: g.id, label: g.name }))}
          value={nav.groups.find((g) => nav.forGroup(g.id) === loadId)?.id ?? ''}
          onValueChange={(id) => {
            const next = nav.forGroup(id);
            if (next) onPickLoad(next);
          }}
        />
      ) : null}
      {nav && nav.subgroups.length > 1 ? (
        <Select
          aria-label={uk.gradebook.subgroup}
          className="!w-auto max-w-full min-h-control-dense text-body-sm"
          value={nav.subgroups.find((s) => nav.forSubgroup(s.id) === loadId)?.id ?? ''}
          onChange={(e) => {
            const next = nav.forSubgroup(e.target.value === '' ? null : e.target.value);
            if (next) onPickLoad(next);
          }}
        >
          {nav.subgroups.map((s) => (
            <option key={s.id ?? 'all'} value={s.id ?? ''}>
              {s.name ?? uk.gradebook.wholeGroup}
            </option>
          ))}
        </Select>
      ) : null}
      {kinds.length > 1 ? (
        <SegmentedControl
          ariaLabel={uk.gradebook.kind}
          value={state.kind}
          onValueChange={(kind) => {
            onState({ ...state, kind });
          }}
          options={[
            { value: 'ALL' as const, label: uk.gradebook.kindFilter.ALL },
            ...kinds.map((k) => ({ value: k, label: uk.gradebook.kindFilter[k] })),
          ]}
        />
      ) : null}
      {hasFuture ? (
        <FilterToggle
          icon={IconCalendarTime}
          label={uk.gradebook.showFuture}
          pressed={state.showFuture}
          onPressedChange={(showFuture) => {
            onState({ ...state, showFuture });
          }}
        />
      ) : null}
      {hasInactive ? (
        <FilterToggle
          icon={IconUserOff}
          label="Неактивні"
          pressed={state.showInactive}
          onPressedChange={(showInactive) => {
            onState({ ...state, showInactive });
          }}
        />
      ) : null}
      <span className="flex-1" />
      <Button
        size="dense"
        iconOnly
        icon={IconKeyboard}
        aria-label="Клавіші (?)"
        title="Клавіші (?)"
        onClick={onShowKeys}
      />
      {canEdit ? (
        <Button size="dense" variant="primary" icon={IconPlus} onClick={onAddColumn}>
          {uk.gradebook.assessment.add}
        </Button>
      ) : null}
    </div>
  );
}
