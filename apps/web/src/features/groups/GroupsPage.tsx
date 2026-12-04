import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { q } from '../../api/queries';
import { useCurrentSemester } from '../../app/useCurrentSemester';
import { Button, EmptyState, Field, Select, Skeleton } from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconPlus, IconUsers } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { GroupDetail } from './GroupDetail';
import { GroupDialog } from './GroupDialogs';

/** «Групи і студенти»: список груп навчального року й склад обраної. */
export function GroupsPage() {
  const { semester } = useCurrentSemester();
  const years = useQuery(q.years());
  const cohorts = useQuery(q.cohorts());
  const [pickedYear, setPickedYear] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);

  const yearList = years.data ?? [];
  // Рік за замовчуванням — рік обраного в шапці семестру
  const year =
    yearList.find((y) => y.id === (pickedYear ?? semester?.academicYearId)) ?? yearList.at(-1);
  const groups = useQuery({ ...q.groups(year?.id), enabled: year !== undefined });
  const list = groups.data ?? [];

  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-wrap items-end gap-12">
        <h1 className="m-0 flex-1 text-title">{uk.groups.title}</h1>
        <Field label={uk.groups.year}>
          {(c) => (
            <Select
              {...c}
              value={year?.id ?? ''}
              onChange={(e) => {
                setPickedYear(e.target.value);
                setSelected(null);
              }}
            >
              {yearList.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button
          variant="primary"
          icon={IconPlus}
          disabled={!year}
          onClick={() => {
            setAdding(true);
          }}
        >
          {uk.groups.addGroup}
        </Button>
      </div>
      <ErrorText error={groups.error ?? years.error} />
      {groups.isPending && year ? <Skeleton className="h-[200px]" /> : null}
      {year && groups.isSuccess && list.length === 0 ? (
        <EmptyState icon={IconUsers} title={uk.groups.empty} />
      ) : null}

      {list.length > 0 ? (
        <div className="flex flex-col items-start gap-16 lg:flex-row">
          <nav
            aria-label={uk.groups.title}
            className="flex w-full shrink-0 flex-col gap-4 lg:w-[300px]"
          >
            {list.map((gr) => (
              <button
                key={gr.id}
                type="button"
                aria-current={gr.id === selected ? 'true' : undefined}
                onClick={() => {
                  setSelected(gr.id);
                  // На телефоні склад групи під списком: прокручуємо до нього
                  if (!window.matchMedia('(min-width: 1024px)').matches) {
                    requestAnimationFrame(() => {
                      detailRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
                    });
                  }
                }}
                className={cx(
                  'flex min-h-control cursor-pointer items-center gap-8 rounded-md border border-solid px-12 text-left font-sans text-body focus-visible:outline-none focus-visible:shadow-focus',
                  gr.id === selected
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-border bg-surface text-ink hover:bg-surface-sunken',
                )}
              >
                <span className="flex-1 font-semibold">{gr.name}</span>
                <span className="text-body-sm text-ink-muted">
                  {gr.course} {uk.groups.course.toLowerCase()} · {gr.studentCount}
                </span>
              </button>
            ))}
          </nav>
          <div ref={detailRef} className="min-w-0 w-full flex-1 scroll-mt-16">
            {selected ? (
              <GroupDetail key={selected} groupId={selected} />
            ) : (
              <p className="m-0 text-body text-ink-muted">{uk.groups.selectGroup}</p>
            )}
          </div>
        </div>
      ) : null}

      {adding && year ? (
        <GroupDialog
          year={year}
          cohorts={cohorts.data ?? []}
          onClose={() => {
            setAdding(false);
          }}
        />
      ) : null}
    </div>
  );
}
