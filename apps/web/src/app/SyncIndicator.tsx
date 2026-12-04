import { useState } from 'react';

import { Button, ConfirmDialog, SyncStatus } from '../design-system';
import type { SyncState } from '../design-system';
import { runSync } from '../offline/sync';
import { dismissNotices, useSyncStore } from '../offline/syncStore';
import { uk } from '../shared/i18n/uk';

/** Стан синхронізації для шапки: офлайн / помилка / черга / синхронізовано, плюс сповіщення сервера. */
export function SyncIndicator({ compact = false }: { compact?: boolean }) {
  const { online, syncing, pending, problem, notices } = useSyncStore();
  const [open, setOpen] = useState(false);

  const state: SyncState = !online
    ? 'offline'
    : problem !== null
      ? 'conflict'
      : syncing
        ? 'syncing'
        : pending > 0
          ? 'pending'
          : 'synced';
  const count =
    state === 'pending' ? pending : state === 'conflict' ? notices.length || 1 : undefined;
  const retry = online && state !== 'synced' && state !== 'syncing';

  return (
    <>
      <div className="flex items-center gap-8">
        <button
          type="button"
          disabled={!retry}
          onClick={() => {
            void runSync();
          }}
          className="cursor-pointer rounded-pill border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:shadow-focus disabled:cursor-default"
          title={
            problem === 'auth'
              ? uk.sync.authProblem
              : problem === 'server'
                ? uk.sync.serverProblem
                : undefined
          }
        >
          <SyncStatus state={state} {...(count !== undefined ? { count } : {})} compact={compact} />
        </button>
        {notices.length > 0 ? (
          <Button
            size="dense"
            onClick={() => {
              setOpen(true);
            }}
          >
            {uk.sync.notices(notices.length)}
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={uk.sync.noticesTitle}
        description={notices.map((n) => n.message).join('\n')}
        confirmLabel={uk.sync.dismiss}
        cancelLabel={uk.common.close}
        onConfirm={() => {
          void dismissNotices();
        }}
      />
    </>
  );
}
