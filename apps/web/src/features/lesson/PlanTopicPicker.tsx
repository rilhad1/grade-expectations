import { useQuery } from '@tanstack/react-query';

import { fetchTopics } from '../../api/teaching';
import { Field, Select } from '../../design-system';
import { uk } from '../../shared/i18n/uk';

/**
 * Вибір теми з тематичного плану навантаження (так само для проведених занять).
 * Обрана тема підставляється як текст теми, тобто стає ручною й перерозподіл її не перезаписує.
 * Без мережі або з порожнім планом нічого не показує: лишається введення вручну.
 */
export function PlanTopicPicker({
  loadId,
  onPick,
  disabled,
}: {
  loadId: string;
  onPick: (title: string) => void;
  disabled?: boolean;
}) {
  const plan = useQuery({
    queryKey: ['topics', loadId],
    queryFn: () => fetchTopics(loadId),
    retry: false,
    staleTime: 60_000,
  });
  const topics = plan.data?.topics ?? [];
  if (topics.length === 0) return null;
  return (
    <Field label={uk.lesson.topicFromPlan}>
      {(c) => (
        <Select
          {...c}
          value=""
          disabled={disabled}
          onChange={(e) => {
            const picked = topics.find((t) => t.id === e.target.value);
            if (picked) onPick(picked.title);
          }}
        >
          <option value="">{uk.lesson.topicFromPlanPick}</option>
          {topics.map((t, i) => (
            <option key={t.id} value={t.id}>
              {`${String(i + 1)}. ${t.title}`}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
