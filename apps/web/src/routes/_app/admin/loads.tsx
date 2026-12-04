import { createFileRoute } from '@tanstack/react-router';

import { LoadsPage } from '../../../features/loads/LoadsPage';

export const Route = createFileRoute('/_app/admin/loads')({ component: LoadsPage });
