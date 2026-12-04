import { createFileRoute } from '@tanstack/react-router';

import { EmptyState } from '../../../design-system';
import { IconShieldCheck } from '../../../design-system/icons';
import { uk } from '../../../shared/i18n/uk';

export const Route = createFileRoute('/_app/admin/moderation')({ component: ModerationPage });

function ModerationPage() {
  return (
    <div className="flex flex-col gap-16">
      <h1 className="m-0 text-title">{uk.moderation.title}</h1>
      <EmptyState
        icon={IconShieldCheck}
        title={uk.moderation.empty}
        description={uk.moderation.hint}
      />
    </div>
  );
}
