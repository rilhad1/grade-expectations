import { createFileRoute } from '@tanstack/react-router';

import { AttestationList } from '../../../features/attestations/AttestationList';

export const Route = createFileRoute('/_app/attestations/')({ component: AttestationList });
