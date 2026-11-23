import { createFileRoute } from '@tanstack/react-router';

import { LessonPage } from '../../../features/lesson/LessonPage';

export const Route = createFileRoute('/_app/lessons/$lessonId')({ component: LessonRoute });

function LessonRoute() {
  const { lessonId } = Route.useParams();
  return <LessonPage key={lessonId} lessonId={lessonId} />;
}
