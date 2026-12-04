import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { GradebookPage } from '../../../features/gradebook/GradebookPage';

export const Route = createFileRoute('/_app/gradebook/$loadId')({ component: JournalPage });

function JournalPage() {
  const { loadId } = Route.useParams();
  const navigate = useNavigate();
  return (
    <GradebookPage
      key={loadId}
      loadId={loadId}
      onPickLoad={(id) => void navigate({ to: '/gradebook/$loadId', params: { loadId: id } })}
    />
  );
}
