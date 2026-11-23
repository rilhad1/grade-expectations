import { createFileRoute } from '@tanstack/react-router';

import { JournalList } from '../../../features/gradebook/JournalList';

export const Route = createFileRoute('/_app/gradebook/')({ component: JournalList });
