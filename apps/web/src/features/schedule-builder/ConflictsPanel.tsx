import type { ConflictDto } from '@ge/shared';

import { Badge, Card } from '../../design-system';
import { IconAlertTriangle, IconCircleCheck } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

export function ConflictsPanel({ conflicts }: { conflicts: readonly ConflictDto[] }) {
  return (
    <Card
      role="region"
      aria-labelledby="conflicts-panel"
      className="flex w-full flex-col gap-8 p-12"
    >
      <h2 id="conflicts-panel" className="m-0 text-title">
        {uk.builder.conflicts} ({conflicts.length})
      </h2>
      {conflicts.length === 0 ? (
        <Badge tone="success" icon={IconCircleCheck}>
          {uk.builder.noConflicts}
        </Badge>
      ) : null}
      {conflicts.map((c, i) => (
        <div key={i} className="flex flex-col gap-4 rounded-md bg-danger-bg p-8 text-danger-fg">
          <Badge tone="danger" icon={IconAlertTriangle}>
            {uk.builder.conflictTypes[c.type]}
          </Badge>
          <span className="text-body-sm">{c.message}</span>
        </div>
      ))}
    </Card>
  );
}
