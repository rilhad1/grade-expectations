import { createFileRoute } from '@tanstack/react-router';

import { BuilderPage } from '../../../features/schedule-builder/BuilderPage';

export const Route = createFileRoute('/_app/admin/schedule-builder')({ component: BuilderPage });
