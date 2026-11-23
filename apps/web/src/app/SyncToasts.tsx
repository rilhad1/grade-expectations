import { useEffect, useRef, useState } from 'react';

import { Toast } from '../design-system';
import { useSyncStore } from '../offline/syncStore';
import { uk } from '../shared/i18n/uk';

interface ToastState {
  id: number;
  tone: 'success' | 'warning' | 'danger';
  text: string;
}

/** Тости станів синхронізації: «Зв'язок відновлено», «Усі зміни збережено», «N змін не прийнято». */
export function SyncToasts() {
  const online = useSyncStore((s) => s.online);
  const pending = useSyncStore((s) => s.pending);
  const notices = useSyncStore((s) => s.notices.length);
  const [toast, setToast] = useState<ToastState | null>(null);
  const prev = useRef({ online, pending, notices });
  const seq = useRef(0);

  useEffect(() => {
    const before = prev.current;
    prev.current = { online, pending, notices };
    const show = (tone: ToastState['tone'], text: string) => {
      seq.current += 1;
      setToast({ id: seq.current, tone, text });
    };
    if (notices > before.notices) show('danger', uk.sync.toastRejected(notices - before.notices));
    else if (online && !before.online && pending > 0)
      show('warning', uk.sync.toastRestored(pending));
    else if (online && before.pending > 0 && pending === 0) show('success', uk.sync.toastSaved);
  }, [online, pending, notices]);

  if (toast === null) return null;
  return (
    <Toast
      key={toast.id}
      open
      tone={toast.tone}
      title={toast.text}
      onOpenChange={(open) => {
        if (!open) setToast(null);
      }}
    />
  );
}
