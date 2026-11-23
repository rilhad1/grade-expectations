import { EmptyState } from '../design-system';
import { IconListDetails } from '../design-system/icons';

/** Тимчасова сторінка, поки розділ не збудовано на новій дизайн-системі. */
export function PagePlaceholder({ title }: { title: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-16">
      <h1 className="m-0 text-title">{title}</h1>
      <EmptyState
        icon={IconListDetails}
        title="Сторінка ще в розробці"
        description="Цей розділ буде збудовано на новій дизайн-системі."
      />
    </section>
  );
}
