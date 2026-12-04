import { PeriodKind, type PeriodInput } from '@ge/shared';

import { Button, Field, Input, Select } from '../../design-system';
import { IconPlus, IconTrash } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

/** Редактор періодів семестру: канікули, свята, атестації, сесія (по курсах). */
export function PeriodsEditor({
  value,
  onChange,
}: {
  value: PeriodInput[];
  onChange: (periods: PeriodInput[]) => void;
}) {
  const update = (index: number, patch: Partial<PeriodInput>) => {
    onChange(value.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };
  const s = uk.semesters;

  return (
    <section aria-label={s.periods} className="flex flex-col gap-12">
      <h3 className="m-0 text-label">{s.periods}</h3>
      {value.map((period, index) => (
        <div
          key={index}
          role="group"
          aria-label={`${s.periods} ${String(index + 1)}`}
          className="flex flex-wrap items-end gap-8"
        >
          <Field label={s.periodKind} className="min-w-[200px] flex-1">
            {(c) => (
              <Select
                {...c}
                value={period.kind}
                onChange={(e) => {
                  update(index, { kind: e.target.value as PeriodInput['kind'] });
                }}
              >
                {PeriodKind.values.map((kind) => (
                  <option key={kind} value={kind}>
                    {s.periodKinds[kind]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={s.periodCourse} className="w-[120px]">
            {(c) => (
              <Select
                {...c}
                value={period.course === null ? '' : String(period.course)}
                onChange={(e) => {
                  update(index, { course: e.target.value === '' ? null : Number(e.target.value) });
                }}
              >
                <option value="">{s.allCourses}</option>
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={String(n)}>
                    {s.courseN(n)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={s.startDate} className="w-[150px]">
            {(c) => (
              <Input
                {...c}
                type="date"
                value={period.startDate}
                onChange={(e) => {
                  update(index, { startDate: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label={s.endDate} className="w-[150px]">
            {(c) => (
              <Input
                {...c}
                type="date"
                value={period.endDate}
                onChange={(e) => {
                  update(index, { endDate: e.target.value });
                }}
              />
            )}
          </Field>
          <Button
            iconOnly
            variant="ghost"
            icon={IconTrash}
            aria-label={`${uk.common.delete}: ${s.periods} ${String(index + 1)}`}
            onClick={() => {
              onChange(value.filter((_, i) => i !== index));
            }}
          />
        </div>
      ))}
      <div>
        <Button
          icon={IconPlus}
          onClick={() => {
            onChange([
              ...value,
              { kind: 'HOLIDAY', startDate: '', endDate: '', title: null, course: null },
            ]);
          }}
        >
          {s.addPeriod}
        </Button>
      </div>
    </section>
  );
}
