import { createFileRoute } from '@tanstack/react-router';

import { PagePlaceholder } from '../../../app/PagePlaceholder';
import { uk } from '../../../shared/i18n/uk';

export const Route = createFileRoute('/_app/my-disciplines/')({
  component: () => <PagePlaceholder title={uk.nav.myDisciplines} />,
});
