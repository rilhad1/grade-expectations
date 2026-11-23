import type { AssessmentDto } from '@ge/shared';
import { useState } from 'react';

import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogFooter,
  EmptyState,
  Field,
  Input,
  SegmentedControl,
  Select,
} from '../../design-system';
import { uk } from '../../shared/i18n/uk';

const a = uk.gradebook.assessment;
const ATTESTATIONS = ['INTERIM', 'DIRECTOR_TEST', 'AVERAGE', 'EXAM'] as const;

export interface ColumnValues {
  title: string;
  kind: 'LAB' | 'TEST';
  attestationKind: AssessmentDto['attestationKind'];
}

/** Нова колонка оцінювання (практична, модуль) або редагування наявної; видалення з підтвердженням. */
export function ColumnDialog({
  initial,
  suggestedTitle,
  busy,
  error,
  onSubmit,
  onDelete,
  onClose,
}: {
  initial?: AssessmentDto | undefined;
  suggestedTitle: (kind: 'LAB' | 'TEST') => string;
  busy: boolean;
  error: boolean;
  onSubmit: (values: ColumnValues) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<'LAB' | 'TEST'>(initial?.kind === 'TEST' ? 'TEST' : 'LAB');
  const [title, setTitle] = useState(initial?.title ?? suggestedTitle('LAB'));
  const [touched, setTouched] = useState(initial !== undefined);
  const [attestation, setAttestation] = useState<AssessmentDto['attestationKind']>(
    initial?.attestationKind ?? null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <>
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent title={initial ? a.editTitle : a.addTitle} description={a.hint}>
          <SegmentedControl
            ariaLabel={a.kind}
            value={kind}
            onValueChange={(next) => {
              setKind(next);
              if (!touched) setTitle(suggestedTitle(next));
            }}
            options={[
              { value: 'LAB' as const, label: a.kinds.LAB },
              { value: 'TEST' as const, label: a.kinds.TEST },
            ]}
          />
          <Field label={a.title}>
            {(c) => (
              <Input
                {...c}
                value={title}
                maxLength={60}
                autoFocus
                onChange={(e) => {
                  setTitle(e.target.value);
                  setTouched(true);
                }}
              />
            )}
          </Field>
          <Field label={a.attestation}>
            {(c) => (
              <Select
                {...c}
                value={attestation ?? ''}
                onChange={(e) => {
                  setAttestation(ATTESTATIONS.find((k) => k === e.target.value) ?? null);
                }}
              >
                <option value="">{a.noAttestation}</option>
                {ATTESTATIONS.map((k) => (
                  <option key={k} value={k}>
                    {uk.attestations.modules[k]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {error ? <EmptyState tone="error" title={uk.common.loadError} /> : null}
          <DialogFooter>
            {onDelete ? (
              <Button
                variant="danger"
                className="mr-auto"
                disabled={busy}
                onClick={() => {
                  setConfirmDelete(true);
                }}
              >
                {uk.common.delete}
              </Button>
            ) : null}
            <Button onClick={onClose}>{uk.common.cancel}</Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={title.trim() === ''}
              onClick={() => {
                onSubmit({ title: title.trim(), kind, attestationKind: attestation });
              }}
            >
              {uk.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {initial && onDelete ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={uk.common.delete}
          description={a.deleteConfirm(initial.title)}
          confirmLabel={uk.common.delete}
          destructive
          onConfirm={onDelete}
        />
      ) : null}
    </>
  );
}
