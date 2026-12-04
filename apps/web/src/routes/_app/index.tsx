import { createFileRoute } from '@tanstack/react-router';

import { useMe } from '../../app/useMe';
import { TodayPage } from '../../features/today/TodayPage';

export const Route = createFileRoute('/_app/')({ component: TodayRoute });

function TodayRoute() {
  const { me } = useMe();
  return <TodayPage fullName={me?.user.fullName ?? ''} />;
}
