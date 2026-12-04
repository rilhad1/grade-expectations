import { weekParity } from '@ge/domain';
import type { SemesterFullDto } from '@ge/shared';

import { Badge } from '../design-system';
import { IconCalendarWeek } from '../design-system/icons';
import { uk } from '../shared/i18n/uk';

import { toSemesterInput } from './semesterInput';
import { todayKyiv } from './today';

/** Бейдж «Верхній/Нижній тиждень» для сьогоднішньої дати (лише всередині семестру). */
export function WeekBadge({
  semester,
  today = todayKyiv(),
}: {
  semester: SemesterFullDto | null;
  today?: string;
}) {
  if (!semester || today < semester.startDate || today > semester.endDate) return null;
  const parity = weekParity(today, toSemesterInput(semester));
  return (
    <span title={uk.header.weekHint}>
      <Badge tone="info" icon={IconCalendarWeek}>
        {parity === 'TOP' ? uk.header.topWeek : uk.header.bottomWeek}
      </Badge>
    </span>
  );
}
