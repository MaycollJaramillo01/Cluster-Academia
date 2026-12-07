import Link from 'next/link';
import { Button } from '@astryxdesign/core/Button';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Icon, type IconName } from '@/components/ui/Icon';
import { catalogTopicsFor } from '@/lib/valux/catalog';
import type { publishedCourses } from '@/lib/valux/data';
import { academyMoney } from '@/lib/valux/money';
import { whatsappLink } from '@/lib/site';
import { Cover, durationLabel, payNote } from './ui';
import { AcademyResources } from './AcademyResources';
import { CatalogControls } from './CatalogControls';

type Course = Awaited<ReturnType<typeof publishedCourses>>[number];
type Rating = { average: number; count: number };
const catalogArt: Record<string, string> = {
  'meta-ads-negocios-locales': 'gratis', 'publicidad-facebook-instagram': 'marketing',
  'diseno-contenido-canva': 'diseno', 'ventas-por-whatsapp': 'ventas', 'ia-automatizacion-negocios': 'tecnologia',
};

function CatalogCover({ course, eager = false }: { course: Course; eager?: boolean }) {
  const art = catalogArt[course.slug];
  const defaultArt = !course.cover_url || course.cover_url.startsWith('/assets/stock/') || course.cover_url.startsWith('/assets/videos/services/') || course.cover_url === '/assets/academia/meta-ads-locales.webp';
  return <Cover url={defaultArt && art ? `/assets/academia/catalogo/${art}.webp` : course.cover_url} title={course.title} slug={course.slug} eager={eager} />;
}

function CatalogCourse({ course, rating, list }: { course: Course; rating?: Rating; list: boolean }) {
  const [topic] = catalogTopicsFor(course);
  const teacher = course.teacher_name || 'Cluster Academia';
  const initials = teacher.split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('');
  const href = `/academia/${course.slug}`;
  return (
    <VStack as="article" gap={0} className={`academy-panel h-full overflow-hidden transition-shadow hover:shadow-md ${list ? 'sm:flex-row' : ''}`}>
      <Link href={href} aria-label={`Ver ${course.title}`} className={`academy-focus group relative block overflow-hidden ${list ? 'shrink-0 sm:w-72' : ''}`}>
        <CatalogCover course={course} />
        {topic ? (
          <Text className="absolute left-3 top-3 rounded-academy-full bg-academy-surface/95 px-3 py-1 text-xs font-semibold text-academy-primary shadow-sm">
            {topic.label}
          </Text>
        ) : null}
        <Text color="inherit" className="absolute bottom-3 left-3 rounded-academy-full bg-academy-deep/85 px-2.5 py-1 font-mono text-xs text-white">
          {course.minutes ? `${durationLabel(course.minutes)} · ` : ''}{course.lessons} clases
        </Text>
      </Link>
      <VStack gap={3} className="min-w-0 flex-1 p-5">
        <HStack gap={2} align="center" justify="between" wrap="wrap">
          <HStack gap={2} align="center">
            <HStack align="center" justify="center" className="size-6 shrink-0 rounded-academy-full bg-academy-tint text-academy-primary">
              <Text color="inherit" className="text-xs font-bold uppercase">{initials}</Text>
            </HStack>
            <Text className="text-xs font-medium text-academy-muted">{teacher}</Text>
          </HStack>
          {rating ? (
            <HStack gap={1} align="center">
              <Icon name="star" size={14} fill="currentColor" className="text-academy-mustard" aria-hidden="true" />
              <Text className="text-xs font-bold tabular-nums text-academy-ink">{rating.average.toLocaleString('es', { minimumFractionDigits: 1 })}</Text>
              <Text className="text-xs text-academy-muted">({rating.count})</Text>
            </HStack>
          ) : null}
        </HStack>
        <Heading level={3} className="text-lg font-semibold leading-snug text-academy-ink">
          <Link href={href} className="academy-focus hover:text-academy-primary">{course.title}</Link>
        </Heading>
        <Text as="p" maxLines={2} className="text-sm leading-relaxed text-academy-muted">{course.description}</Text>
        <HStack gap={3} align="end" justify="between" wrap="wrap" className="mt-auto border-t border-academy-line pt-4">
          <VStack gap={0}>
            <Text className="text-xs font-semibold uppercase tracking-wide text-academy-muted">
              {course.price_cents ? 'Inversión única' : 'Acceso gratuito'}
            </Text>
            <Text className="font-academy-heading text-xl font-bold tabular-nums text-academy-ink">
              {course.price_cents ? `${academyMoney(course.price_cents)} HNL` : 'Gratis'}
            </Text>
          </VStack>
          <Button as={Link} href={href} label="Ver curso" aria-label={`Ver curso: ${course.title}`} variant="primary" size="sm" icon={<Icon name="arrow-right" size={15} />} />
        </HStack>
      </VStack>
    </VStack>
  );
}

function CatalogAdvice() {
  return (
    <VStack as="aside" gap={4} className="academy-panel order-last justify-between p-6 lg:order-none">
      <VStack gap={3}>
        <HStack align="center" justify="center" className="size-11 rounded-academy-full bg-academy-tint text-academy-primary">
          <Icon name="whatsapp" size={22} />
        </HStack>
        <Heading level={3} className="text-lg font-semibold text-academy-ink">¿No sabes por cuál empezar?</Heading>
        <Text as="p" className="text-sm leading-relaxed text-academy-muted">
          Cuéntanos sobre tu negocio y te recomendamos el curso exacto según tu nivel actual.
        </Text>
      </VStack>
      <Button as="a" href={whatsappLink('Hola, quisiera orientación para elegir un curso de Cluster Academia.')} label="Escríbenos por WhatsApp" variant="secondary" icon={<Icon name="arrow-right" size={16} />} />
    </VStack>
  );
}

export function AcademyCatalog({ courses, topics, ratings, total, q, category, price, order, duration, format, error }: {
  courses: Course[]; topics: { id: string; label: string; count: number }[]; ratings: Map<string, Rating>; total: number;
  q: string; category: string; price: string; order: string; duration: string; format: string; error?: string;
}) {
  const free = courses.find((course) => course.price_cents === 0);
  const others = courses.filter((course) => course.id !== free?.id);
  const list = format === 'lista';
  return (
    <VStack as="main" gap={0} id="catalogo" className="scroll-mt-20 bg-academy-page">
      <VStack as="header" gap={4} className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav aria-label="Ruta de exploración" className="flex items-center gap-2 text-xs text-academy-muted">
          <Link href="/academia" className="academy-focus py-1 hover:text-academy-primary">Inicio</Link>
          <Icon name="chevron-down" size={12} className="-rotate-90" />
          <Text className="text-xs font-semibold text-academy-ink">Catálogo de cursos</Text>
        </nav>
        <HStack gap={4} align="end" justify="between" wrap="wrap">
          <VStack gap={2}>
            <Heading level={1} className="text-3xl font-medium tracking-tight text-academy-ink sm:text-4xl">
              Explora nuestros <em className="font-semibold italic text-academy-primary">cursos prácticos</em>
            </Heading>
            <Text as="p" className="max-w-2xl text-sm leading-relaxed text-academy-muted sm:text-base">
              Habilidades digitales aplicadas directamente a empresas y emprendimientos en Honduras y Centroamérica. Precios claros en moneda nacional.
            </Text>
          </VStack>
          <Link href="#recursos" className="academy-action academy-action-secondary">
            Recursos digitales
          </Link>
        </HStack>
      </VStack>

      <VStack as="section" aria-label="Búsqueda y filtros de cursos" className="border-y border-academy-line bg-academy-surface">
        <VStack className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <CatalogControls key={JSON.stringify([q, category, price, order, duration, format])} q={q} category={category} price={price} order={order} duration={duration} format={format} topics={topics.map(({ id, label, count }) => ({ id, label, count }))} total={total} />
        </VStack>
      </VStack>

      <VStack gap={10} className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {error ? <Text as="p" role="alert" className="academy-notice">{payNote(error)}</Text> : null}
        {free ? (
          <VStack as="article" gap={0} className="academy-panel overflow-hidden lg:flex-row">
            <VStack gap={4} className="flex-1 p-5 sm:p-8 lg:w-7/12">
              <Text className="w-fit rounded-academy-full bg-academy-mustard-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-academy-mustard-ink">
                Curso gratuito
              </Text>
              <Heading level={2} className="text-2xl font-medium text-academy-ink sm:text-3xl">{free.title}</Heading>
              <Text as="p" className="max-w-2xl text-sm leading-relaxed text-academy-muted">{free.description}</Text>
              <HStack gap={3} wrap="wrap">
                {[{ icon: 'video', text: `${free.lessons} clases` }, ...(free.minutes ? [{ icon: 'clock', text: durationLabel(free.minutes) }] : [])].map((item) => (
                  <HStack key={item.text} gap={2} align="center" className="rounded-academy-full border border-academy-line bg-academy-page px-3.5 py-1.5">
                    <Icon name={item.icon as IconName} size={15} className="text-academy-primary" />
                    <Text className="text-xs font-semibold text-academy-ink">{item.text}</Text>
                  </HStack>
                ))}
              </HStack>
              <HStack gap={3} align="center" justify="between" wrap="wrap" className="mt-auto border-t border-academy-line pt-4">
                <Text className="font-academy-heading text-2xl font-bold text-academy-primary">Gratis</Text>
                <HStack gap={2} wrap="wrap">
                  <Button as={Link} href={`/academia/${free.slug}#temario`} label="Ver temario" variant="secondary" />
                  <Button as={Link} href={`/academia/${free.slug}`} label="Empezar gratis" variant="primary" icon={<Icon name="arrow-right" size={17} />} />
                </HStack>
              </HStack>
            </VStack>
            <Link href={`/academia/${free.slug}`} aria-label={`Conocer ${free.title}`} className="academy-focus group relative block overflow-hidden bg-academy-sky lg:w-5/12 [&_img]:h-full">
              <CatalogCover course={free} eager />
              <VStack gap={3} align="center" justify="center" className="absolute inset-0 bg-academy-deep/30 text-white">
                <HStack justify="center" align="center" className="size-14 rounded-academy-full bg-academy-deep text-white shadow-lg motion-safe:transition-transform motion-safe:group-hover:scale-105">
                  <Icon name="play" size={24} />
                </HStack>
              </VStack>
            </Link>
          </VStack>
        ) : null}

        {others.length ? (
          <VStack as="section" gap={5} aria-labelledby="catalog-courses-title">
            <HStack gap={3} justify="between" align="end" wrap="wrap">
              <Heading level={2} id="catalog-courses-title" className="text-2xl font-medium text-academy-ink">
                {q ? `Cursos para «${q}»` : price === 'gratis' ? 'Más cursos gratuitos' : 'Todos los cursos'} ({others.length})
              </Heading>
              <Text className="text-xs font-semibold text-academy-muted">Precios en Lempiras (L. HNL)</Text>
            </HStack>
            <Grid columns={{ minWidth: list ? 600 : 290, max: list ? 1 : 3 }} gap={5}>
              {others.flatMap((course, index) => [
                <CatalogCourse key={course.id} course={course} rating={ratings.get(course.id)} list={list} />,
                ...(!list && index === Math.min(1, others.length - 1) ? [<CatalogAdvice key="advice" />] : []),
              ])}
            </Grid>
          </VStack>
        ) : null}

        {!courses.length ? (
          <VStack gap={4} className="academy-panel items-start p-8">
            <Heading level={2} className="text-xl font-semibold text-academy-ink">No encontramos cursos con esos filtros</Heading>
            <Text as="p" className="text-academy-muted">Prueba otra búsqueda o limpia los filtros.</Text>
            <Button as={Link} href="/academia?vista=catalogo#catalogo" label="Limpiar filtros" variant="secondary" />
          </VStack>
        ) : null}

        <HStack gap={4} align="center" justify="between" wrap="wrap" className="academy-panel px-5 py-4">
          <Text role="status" className="text-sm font-semibold text-academy-ink">Mostrando {courses.length} de {total} cursos disponibles</Text>
        </HStack>

        <AcademyResources />
      </VStack>

      {/* Bloque promocional oscuro + Acreditación QR (Manual Oficial) */}
      <VStack as="section" className="mx-auto w-full max-w-7xl px-4 pb-14 pt-4 sm:px-6 lg:px-8">
        <Grid columns={{ minWidth: 300, max: 2 }} gap={6}>
          <VStack gap={5} className="justify-between rounded-academy-xl bg-academy-deep p-6 text-white sm:p-8">
            <VStack gap={3}>
              <Text color="inherit" className="w-fit rounded-academy-full bg-academy-mustard px-3 py-1 text-xs font-bold text-academy-mustard-ink">
                Membresía y equipos
              </Text>
              <Heading level={2} color="inherit" className="text-2xl font-medium text-white sm:text-3xl">
                ¿Quieres dominar toda la ruta o capacitar a tu equipo?
              </Heading>
              <Text as="p" color="inherit" className="max-w-xl text-sm leading-relaxed text-white/80">
                Accede a los cursos de marketing, pauta, diseño y automatización con una sola suscripción o solicita un plan para tu empresa.
              </Text>
            </VStack>
            <HStack gap={3} wrap="wrap">
              <Button as={Link} href="/academia/suscripcion" label="Ver planes de suscripción" variant="primary" icon={<Icon name="arrow-right" size={16} />} />
              <Link href={whatsappLink('Hola, quisiera información sobre formación para mi equipo con Cluster Academia.')} className="academy-action academy-action-on-dark">
                Consultar para mi equipo
              </Link>
            </HStack>
          </VStack>

          <VStack gap={4} className="justify-between rounded-academy-xl border border-academy-line bg-academy-surface p-6 sm:p-8">
            <VStack gap={3}>
              <HStack align="center" justify="center" className="size-11 rounded-academy-full bg-academy-tint text-academy-primary">
                <Icon name="shield" size={22} aria-hidden="true" />
              </HStack>
              <Heading level={2} className="text-2xl font-medium text-academy-ink">Garantía y acreditación Cluster</Heading>
              <Text as="p" className="text-sm leading-relaxed text-academy-muted">
                Cada curso completado incluye una constancia digital con código QR verificable públicamente, acceso a materiales descargables y pagos directos en Lempiras sin cargos ocultos.
              </Text>
            </VStack>
            <HStack gap={3} wrap="wrap" className="border-t border-academy-line pt-4">
              <Text className="rounded-academy-full bg-academy-page px-3 py-1.5 text-xs font-semibold text-academy-ink">BAC · Ficohsa · Atlántida · Banpaís</Text>
              <Text className="rounded-academy-full bg-academy-tint px-3 py-1.5 text-xs font-semibold text-academy-primary">Validación QR oficial</Text>
            </HStack>
          </VStack>
        </Grid>
      </VStack>
    </VStack>
  );
}
