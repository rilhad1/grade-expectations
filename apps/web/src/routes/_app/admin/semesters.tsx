import { createFileRoute } from '@tanstack/react-router';

import { SemestersPage } from '../../../features/semesters/SemestersPage';

export const Route = createFileRoute('/_app/admin/semesters')({ component: SemestersPage });
