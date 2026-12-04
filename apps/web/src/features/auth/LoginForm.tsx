import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { authClient } from '../../api/authClient';
import { Button, EmptyState, Field, Input } from '../../design-system';
import { uk } from '../../shared/i18n/uk';

const loginSchema = z.object({
  email: z.string().pipe(z.email(uk.login.emailInvalid)),
  password: z.string().min(8, uk.login.passwordShort),
});
type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm({
  googleEnabled,
  onSignedIn,
}: {
  googleEnabled: boolean;
  onSignedIn: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      const result = await authClient.signIn.email(values);
      if (result.error) {
        setError(result.error.status === 401 ? uk.login.invalidCredentials : uk.login.unknownError);
        return;
      }
      onSignedIn();
    } catch {
      setError(uk.login.unknownError);
    }
  });

  return (
    <form
      onSubmit={(e) => {
        void submit(e);
      }}
      noValidate
      className="flex flex-col gap-16"
    >
      <h1 className="m-0 text-title">{uk.login.title}</h1>
      <p className="m-0 text-body-sm text-ink-muted">{uk.login.subtitle}</p>

      {googleEnabled ? (
        <>
          <Button
            size="touch"
            onClick={() => {
              void authClient.signIn.social({ provider: 'google', callbackURL: '/' });
            }}
          >
            {uk.login.google}
          </Button>
          <p className="m-0 text-center text-caption text-ink-muted">{uk.login.or}</p>
        </>
      ) : null}

      {error !== null ? <EmptyState tone="error" title={error} /> : null}

      <Field
        label={uk.login.email}
        {...(errors.email ? { error: errors.email.message ?? '' } : {})}
      >
        {(c) => <Input type="email" autoComplete="username" {...c} {...register('email')} />}
      </Field>
      <Field
        label={uk.login.password}
        {...(errors.password ? { error: errors.password.message ?? '' } : {})}
      >
        {(c) => (
          <Input type="password" autoComplete="current-password" {...c} {...register('password')} />
        )}
      </Field>
      <Button type="submit" variant="primary" size="touch" loading={isSubmitting}>
        {isSubmitting ? uk.login.submitting : uk.login.submit}
      </Button>

      <p className="m-0 text-caption text-ink-muted">{uk.login.noSignUp}</p>
    </form>
  );
}
