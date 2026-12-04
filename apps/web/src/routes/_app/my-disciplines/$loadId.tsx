import { createFileRoute } from '@tanstack/react-router';

import { DisciplinePage } from '../../../features/disciplines/DisciplinePage';

export const Route = createFileRoute('/_app/my-disciplines/$loadId')({ component: Page });

function Page() {
  const { loadId } = Route.useParams();
  return <DisciplinePage key={loadId} loadId={loadId} />;
}
