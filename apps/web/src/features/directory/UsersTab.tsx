import type { UserDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { q } from '../../api/queries';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  EmptyState,
  Field,
  Input,
  Skeleton,
  Table,
  TableWrap,
  Td,
  Th,
} from '../../design-system';
import { IconPencil, IconPlus, IconUsers } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { createUser, updateUserRoles } from './api';

const u = uk.directory.users;
type RoleName = 'TEACHER' | 'MODERATOR';

function RoleChecks({
  roles,
  onChange,
}: {
  roles: RoleName[];
  onChange: (roles: RoleName[]) => void;
}) {
  const toggle = (role: RoleName, on: boolean) => {
    onChange(on ? [...roles, role] : roles.filter((r) => r !== role));
  };
  return (
    <fieldset className="m-0 flex gap-16 border-0 p-0">
      <legend className="sr-only">{u.roles}</legend>
      {(['TEACHER', 'MODERATOR'] as const).map((role) => (
        <Checkbox
          key={role}
          checked={roles.includes(role)}
          label={uk.roles[role]}
          onCheckedChange={(checked) => {
            toggle(role, checked === true);
          }}
        />
      ))}
    </fieldset>
  );
}

function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roles, setRoles] = useState<RoleName[]>(['TEACHER']);

  const create = useMutation({
    mutationFn: () => createUser({ email: email.trim(), fullName: fullName.trim(), roles }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });
  const result = create.data;
  const valid = email.trim() !== '' && fullName.trim() !== '' && roles.length > 0;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        // Тимчасовий пароль показується один раз: клік поза діалогом його не закриває
        if (!open && !result) onClose();
      }}
    >
      <DialogContent
        title={result ? u.created : u.add}
        onInteractOutside={(e) => {
          if (result) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (result) e.preventDefault();
        }}
      >
        {result ? (
          <>
            <p className="m-0 text-body">
              {result.fullName} · {result.email}
            </p>
            <div className="rounded-md bg-warning-bg p-16 text-warning-fg">
              <b>{u.tempPassword}:</b>
              <code className="my-8 block select-all text-title">{result.temporaryPassword}</code>
              <span className="text-body-sm">{u.tempHint}</span>
            </div>
            <DialogFooter>
              <Button variant="primary" onClick={onClose}>
                {uk.common.done}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form
            className="flex flex-col gap-16"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) create.mutate();
            }}
          >
            <Field label={u.email}>
              {(c) => (
                <Input
                  {...c}
                  autoFocus
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                  }}
                />
              )}
            </Field>
            <Field label={u.fullName}>
              {(c) => (
                <Input
                  {...c}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                  }}
                />
              )}
            </Field>
            <RoleChecks roles={roles} onChange={setRoles} />
            <ErrorText error={create.error} />
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button">{uk.common.cancel}</Button>
              </DialogClose>
              <Button type="submit" variant="primary" disabled={!valid} loading={create.isPending}>
                {uk.common.create}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RolesDialog({ user, onClose }: { user: UserDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [roles, setRoles] = useState<RoleName[]>(user.roles);
  const save = useMutation({
    mutationFn: () => updateUserRoles(user.id, roles),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      onClose();
    },
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={user.fullName}>
        <RoleChecks roles={roles} onChange={setRoles} />
        <ErrorText error={save.error} />
        <DialogFooter>
          <DialogClose asChild>
            <Button>{uk.common.cancel}</Button>
          </DialogClose>
          <Button
            variant="primary"
            disabled={roles.length === 0}
            loading={save.isPending}
            onClick={() => {
              save.mutate();
            }}
          >
            {uk.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function UsersTab() {
  const query = useQuery(q.users());
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<UserDto | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="flex flex-col gap-16">
      <div>
        <Button
          variant="primary"
          icon={IconPlus}
          onClick={() => {
            setCreating(true);
          }}
        >
          {u.add}
        </Button>
      </div>
      <ErrorText error={query.error} />
      {query.isPending ? (
        <Skeleton className="h-[160px]" />
      ) : rows.length === 0 ? (
        <EmptyState icon={IconUsers} title={u.empty} />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th className="text-left">{u.fullName}</Th>
                <Th className="text-left">{u.email}</Th>
                <Th className="text-left">{u.roles}</Th>
                <Th stickyEnd className="w-[1%]">
                  {uk.common.actions}
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id}>
                  <Td className="text-left">{x.fullName}</Td>
                  <Td className="text-left">{x.email}</Td>
                  <Td className="text-left">
                    <span className="flex gap-4">
                      {x.roles.map((r) => (
                        <Badge key={r} tone="info">
                          {uk.roles[r]}
                        </Badge>
                      ))}
                    </span>
                  </Td>
                  <Td stickyEnd>
                    <Button
                      size="dense"
                      variant="ghost"
                      icon={IconPencil}
                      aria-label={`${uk.common.edit}: ${x.fullName}`}
                      onClick={() => {
                        setEditing(x);
                      }}
                    >
                      <span className="max-sm:sr-only">{uk.common.edit}</span>
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}
      {creating ? (
        <CreateUserDialog
          onClose={() => {
            setCreating(false);
          }}
        />
      ) : null}
      {editing ? (
        <RolesDialog
          user={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
