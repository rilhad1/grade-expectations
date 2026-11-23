import { useQuery } from '@tanstack/react-query';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';

import { authClient } from '../api/authClient';
import { fetchPublicConfig } from '../api/me';
import { Card } from '../design-system';
import { LoginForm } from '../features/auth/LoginForm';
import { uk } from '../shared/i18n/uk';

export const Route = createFileRoute('/login')({
  beforeLoad: async () => {
    const { data } = await authClient.getSession();
    if (data) throw redirect({ to: '/' });
  },
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { data: config } = useQuery({ queryKey: ['public-config'], queryFn: fetchPublicConfig });

  return (
    <div className="grid min-h-screen place-items-center bg-bg p-16 font-sans text-body text-ink">
      <div className="flex w-full max-w-[400px] flex-col gap-24">
        <div>
          <p className="m-0 text-display text-accent-ink">{uk.app.name}</p>
          <p className="m-0 mt-4 text-body text-ink-muted">{uk.login.tagline}</p>
        </div>
        <Card className="p-24">
          <LoginForm
            googleEnabled={config?.googleEnabled ?? false}
            onSignedIn={() => void navigate({ to: '/' })}
          />
        </Card>
      </div>
    </div>
  );
}
