import { createFileRoute } from '@tanstack/react-router';

import { GroupsPage } from '../../../features/groups/GroupsPage';

export const Route = createFileRoute('/_app/admin/groups')({ component: GroupsPage });
