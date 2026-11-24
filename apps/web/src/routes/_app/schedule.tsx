import { createFileRoute } from '@tanstack/react-router';

import { SchedulePage } from '../../features/teacher-schedule/SchedulePage';

export const Route = createFileRoute('/_app/schedule')({ component: SchedulePage });
