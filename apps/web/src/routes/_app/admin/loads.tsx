import { createFileRoute } from '@tanstack/react-router';

import { PagePlaceholder } from '../../../app/PagePlaceholder';
import { uk } from '../../../shared/i18n/uk';

export const Route = createFileRoute('/_app/admin/loads')({
  component: () => <PagePlaceholder title={uk.nav.loads} />,
});
