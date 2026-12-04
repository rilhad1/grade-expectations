import { createFileRoute } from '@tanstack/react-router';

import { DisciplineList } from '../../../features/disciplines/DisciplineList';

export const Route = createFileRoute('/_app/my-disciplines/')({ component: DisciplineList });
