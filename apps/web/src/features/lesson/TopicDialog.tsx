import { useState } from 'react';

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  Field,
  Input,
  Textarea,
} from '../../design-system';
import { uk } from '../../shared/i18n/uk';

import { PlanTopicPicker } from './PlanTopicPicker';

/** Тема й домашнє завдання заняття. Порожнє поле скидає значення. */
export function TopicDialog({
  loadId,
  topic,
  homework,
  onSave,
  onClose,
}: {
  loadId: string;
  topic: string | null;
  homework: string | null;
  onSave: (v: { topicText: string | null; homework: string | null }) => void;
  onClose: () => void;
}) {
  const [t, setT] = useState(topic ?? '');
  const [h, setH] = useState(homework ?? '');
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={uk.lesson.editTopic}>
        <Field label={uk.lesson.topicLabel}>
          {(c) => (
            <Input
              {...c}
              value={t}
              maxLength={500}
              autoFocus
              onChange={(e) => {
                setT(e.target.value);
              }}
            />
          )}
        </Field>
        <PlanTopicPicker loadId={loadId} onPick={setT} />
        <Field label={uk.lesson.homework}>
          {(c) => (
            <Textarea
              {...c}
              value={h}
              maxLength={1000}
              onChange={(e) => {
                setH(e.target.value);
              }}
            />
          )}
        </Field>
        <DialogFooter>
          <Button onClick={onClose}>{uk.common.cancel}</Button>
          <Button
            variant="primary"
            onClick={() => {
              onSave({
                topicText: t.trim() === '' ? null : t.trim(),
                homework: h.trim() === '' ? null : h.trim(),
              });
              onClose();
            }}
          >
            {uk.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
