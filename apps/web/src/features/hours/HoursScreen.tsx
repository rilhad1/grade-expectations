import { useQuery } from '@tanstack/react-query';

import { q } from '../../api/queries';
import { useCurrentSemester } from '../../app/useCurrentSemester';
import { useMe } from '../../app/useMe';
import { useMediaQuery } from '../../app/useMediaQuery';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Progress,
  Skeleton,
  Table,
  TableWrap,
  Td,
  Th,
} from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconAlertTriangle, IconChartBar, IconDownload } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { hoursCsv, hoursRows, hoursTotals } from './model';

const t = uk.hours;
const unit = uk.today.hoursUnit;

function download(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function Stat({
  label,
  value,
  suffix,
  warn = false,
}: {
  label: string;
  value: string | number;
  suffix: string;
  warn?: boolean;
}) {
  return (
    <Card className="flex flex-col gap-4">
      <span className="text-caption text-ink-muted">{label}</span>
      <b className={cx('text-title', warn && 'text-warning-fg')}>{value}</b>
      <span className="text-caption text-ink-muted">{suffix}</span>
    </Card>
  );
}

/** Вичитка годин: план, факт і прогноз за навантаженнями (деканат — усі, викладач — свої). */
export function HoursScreen() {
  const { semester, isPending: semestersPending } = useCurrentSemester();
  const { isModerator } = useMe();
  const wide = useMediaQuery('(min-width: 900px)');
  const loads = useQuery({ ...q.loads(semester?.id ?? ''), enabled: semester !== null });

  if (semestersPending || (semester !== null && loads.isPending))
    return (
      <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-12">
        <Skeleton className="h-32 w-[240px]" />
        <Skeleton className="h-[96px]" />
        <Skeleton className="h-[240px]" />
      </div>
    );
  if (!semester) return <EmptyState icon={IconChartBar} title={uk.gradebook.noSemester} />;

  const rows = hoursRows(loads.data ?? []);
  const totals = hoursTotals(rows);
  const columns = [
    t.columns.teacher,
    t.columns.discipline,
    t.columns.group,
    t.columns.kind,
    t.columns.planned,
    t.columns.held,
    t.columns.forecast,
    t.columns.deficit,
    t.columns.extraPairs,
  ];
  const worst = [...rows].sort((a, b) => b.deficit - a.deficit)[0];
  const colorOf = new Map((loads.data ?? []).map((l) => [l.id, l.discipline.color]));
  const pct = totals.planned === 0 ? 0 : Math.round((totals.held / totals.planned) * 100);

  return (
    <div className="flex flex-col gap-16">
      <header className="flex flex-wrap items-center gap-12">
        <h1 className="m-0 flex-1 text-title">{t.title}</h1>
        <Button
          icon={IconDownload}
          disabled={rows.length === 0}
          onClick={() => {
            download(
              hoursCsv(rows, columns, (kind) => uk.loads.kinds[kind]),
              `vychytka-${semester.id}.csv`,
            );
          }}
        >
          {t.exportCsv}
        </Button>
      </header>
      {rows.length === 0 ? (
        <EmptyState icon={IconChartBar} title={t.empty} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-12 md:grid-cols-4">
            <Stat label={t.stats.planned} value={totals.planned} suffix={unit} />
            <Stat label={t.stats.held} value={totals.held} suffix={`${unit} · ${String(pct)}%`} />
            <Stat label={t.stats.forecast} value={totals.forecast} suffix={unit} />
            <Stat
              label={t.stats.deficit}
              value={totals.deficit > 0 ? `−${String(totals.deficit)}` : '0'}
              suffix={totals.deficit > 0 && worst ? `${unit} · ${worst.discipline}` : unit}
              warn={totals.deficit > 0}
            />
          </div>
          {wide ? (
            <TableWrap>
              <Table aria-label={t.title}>
                <thead>
                  <tr>
                    {isModerator ? <Th className="text-left">{t.columns.teacher}</Th> : null}
                    <Th className="text-left">{t.columns.discipline}</Th>
                    <Th className="text-left">{t.columns.group}</Th>
                    <Th className="text-left">{t.columns.kind}</Th>
                    <Th>{t.columns.planned}</Th>
                    <Th>{t.columns.held}</Th>
                    <Th>{t.columns.forecast}</Th>
                    <Th>{t.columns.deficit}</Th>
                    <Th>{t.columns.extraPairs}</Th>
                    <Th className="min-w-[140px]">{t.columns.progress}</Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.loadId}>
                      {isModerator ? <Td className="text-left">{r.teacher}</Td> : null}
                      <Td className="text-left">{r.discipline}</Td>
                      <Td className="text-left">{r.group}</Td>
                      <Td className="text-left">{uk.loads.kinds[r.kind]}</Td>
                      <Td>{r.planned}</Td>
                      <Td>{r.held}</Td>
                      <Td>{r.forecast}</Td>
                      <Td className={cx(r.deficit > 0 && 'font-bold text-warning-fg')}>
                        {r.deficit > 0 ? (
                          <IconAlertTriangle size={14} aria-hidden className="mr-4 align-middle" />
                        ) : null}
                        {r.deficit}
                      </Td>
                      <Td>{r.extraPairs}</Td>
                      <Td>
                        <Progress
                          value={r.planned === 0 ? 0 : (r.held / r.planned) * 100}
                          label={`${r.discipline} · ${r.group}`}
                        />
                      </Td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <Td className="text-left font-bold" colSpan={isModerator ? 4 : 3}>
                      {t.total}
                    </Td>
                    <Td className="font-bold">{totals.planned}</Td>
                    <Td className="font-bold">{totals.held}</Td>
                    <Td className="font-bold">{totals.forecast}</Td>
                    <Td className="font-bold">{totals.deficit}</Td>
                    <Td className="font-bold">{totals.extraPairs}</Td>
                    <Td />
                  </tr>
                </tfoot>
              </Table>
            </TableWrap>
          ) : (
            <ul aria-label={t.title} className="m-0 flex list-none flex-col gap-8 p-0">
              {rows.map((r) => (
                <li key={r.loadId}>
                  <Card className="flex flex-col gap-8">
                    <div className="flex items-baseline gap-8">
                      <span
                        aria-hidden
                        className="inline-block h-[10px] w-[10px] shrink-0 rounded-full"
                        style={{ background: colorOf.get(r.loadId) }}
                      />
                      <b className="min-w-0 flex-1 truncate text-body-sm">
                        {r.discipline} · {r.group}
                      </b>
                      <span className="text-caption text-ink-muted">{uk.loads.kinds[r.kind]}</span>
                    </div>
                    <Progress
                      value={r.planned === 0 ? 0 : (r.held / r.planned) * 100}
                      label={`${r.discipline} · ${r.group}`}
                    />
                    <div className="flex flex-wrap items-center gap-x-12 gap-y-4 text-body-sm">
                      <span>
                        {t.columns.held} <b>{r.held}</b> {uk.loads.hoursOf} <b>{r.planned}</b>
                      </span>
                      <span>
                        {t.columns.forecast} <b>{r.forecast}</b>
                      </span>
                      {r.deficit > 0 ? (
                        <Badge tone="warning" icon={IconAlertTriangle}>
                          {uk.loads.deficit} {r.deficit}
                        </Badge>
                      ) : null}
                      {isModerator && r.teacher ? (
                        <span className="text-ink-muted">{r.teacher}</span>
                      ) : null}
                    </div>
                  </Card>
                </li>
              ))}
              <li>
                <Card className="bg-surface-sunken">
                  <b className="text-body-sm">
                    {t.total}: {totals.held} {uk.loads.hoursOf} {totals.planned} {unit}
                    {totals.deficit > 0 ? ` · ${uk.loads.deficit} ${String(totals.deficit)}` : ''}
                  </b>
                </Card>
              </li>
            </ul>
          )}
        </>
      )}
    </div>
  );
}
