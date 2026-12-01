import Link from 'next/link';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@/components/ui/Icon';
import { Cover, durationLabel } from './ui';
import { academyMoney as money } from '@/lib/valux/money';
import type { publishedCourses } from '@/lib/valux/data';
import { catalogTopicsFor } from '@/lib/valux/catalog';

type Course = Awaited<ReturnType<typeof publishedCourses>>[number];

export function CourseTile({ course, wide = false, headingLevel = 3, rating, reason }: { course: Course; wide?: boolean; headingLevel?: 2 | 3; rating?: { average: number; count: number }; reason?: string }) {
  const [topic] = catalogTopicsFor(course);
  return (
    <Link href={`/academia/${course.slug}`} className="academy-focus group block h-full min-w-0 rounded-academy-lg">
      <Card padding={0} className={`h-full overflow-hidden border-academy-line bg-academy-surface transition-shadow motion-safe:group-hover:shadow-md ${wide ? 'grid md:grid-cols-2' : 'flex flex-col'}`}>
        <figure className="relative overflow-hidden">
          <Cover url={course.cover_url} title={course.title} slug={course.slug} />
          {topic ? (
            <Text className="absolute left-3 top-3 rounded-academy-full bg-academy-surface/95 px-3 py-1 text-xs font-semibold text-academy-primary shadow-sm">
              {topic.label}
            </Text>
          ) : null}
        </figure>
        <VStack gap={3} className="flex-1 p-5">
          {rating ? (
            <HStack gap={1.5} align="center">
              <Icon name="star" size={15} fill="currentColor" className="text-academy-mustard" aria-hidden="true" />
              <Text className="text-xs font-bold tabular-nums text-academy-ink">{rating.average.toLocaleString('es', { minimumFractionDigits: 1 })}</Text>
              <Text className="text-xs text-academy-muted">({rating.count} {rating.count === 1 ? 'reseña' : 'reseñas'})</Text>
            </HStack>
          ) : (
            <Text className="text-xs font-semibold text-academy-muted">{course.lessons} {course.lessons === 1 ? 'clase' : 'clases'}{course.minutes ? ` · ${durationLabel(course.minutes)}` : ''}</Text>
          )}
          <Heading level={headingLevel} className="text-balance break-words text-lg font-semibold leading-snug text-academy-ink group-hover:text-academy-primary">
            {course.title}
          </Heading>
          <Text as="p" type="supporting" maxLines={2} className="text-sm leading-relaxed text-academy-muted">
            {reason || course.description}
          </Text>
          <HStack justify="between" align="end" gap={3} className="mt-auto border-t border-academy-line pt-4">
            <VStack gap={0}>
              <Text className="text-xs font-semibold uppercase tracking-wide text-academy-muted">
                {course.price_cents > 0 ? 'Inversión única' : 'Acceso gratuito'}
              </Text>
              <Text className="font-academy-heading text-xl font-bold tabular-nums text-academy-ink">
                {course.price_cents > 0 ? `${money(course.price_cents)} HNL` : 'Gratis'}
              </Text>
            </VStack>
            <HStack align="center" justify="center" className="size-10 shrink-0 rounded-academy-full bg-academy-action text-academy-action-text transition-transform motion-safe:group-hover:translate-x-0.5">
              <Icon name="arrow-right" size={17} aria-hidden="true" />
            </HStack>
          </HStack>
        </VStack>
      </Card>
    </Link>
  );
}
