import { useState } from 'react';

import { Tabs, TabsList, TabsTrigger } from '../../design-system';
import { uk } from '../../shared/i18n/uk';

import { BellsTab } from './BellsTab';
import { DisciplinesTab } from './DisciplinesTab';
import { RoomsTab } from './RoomsTab';
import { UsersTab } from './UsersTab';

const TABS = ['disciplines', 'rooms', 'bells', 'users'] as const;
type TabKey = (typeof TABS)[number];

/** «Довідники»: дисципліни, аудиторії, розклад дзвінків і користувачі. */
export function DirectoryPage() {
  const [tab, setTab] = useState<TabKey>('disciplines');
  return (
    <div className="flex flex-col gap-16">
      <h1 className="m-0 text-title">{uk.directory.title}</h1>
      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as TabKey);
        }}
      >
        <TabsList aria-label={uk.directory.title} className="overflow-x-auto">
          {TABS.map((t) => (
            <TabsTrigger key={t} value={t}>
              {uk.directory.tabs[t]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {tab === 'disciplines' ? <DisciplinesTab /> : null}
      {tab === 'rooms' ? <RoomsTab /> : null}
      {tab === 'bells' ? <BellsTab /> : null}
      {tab === 'users' ? <UsersTab /> : null}
    </div>
  );
}
