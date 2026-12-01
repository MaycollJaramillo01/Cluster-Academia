import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@astryxdesign/core/Button';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { courseTopics } from '@/lib/valux/catalog';
import type { publishedCourses } from '@/lib/valux/data';
import { whatsappLink } from '@/lib/site';
import { CourseTile } from './CourseTile';
import { Cover, durationLabel } from './ui';

type Course = Awaited<ReturnType<typeof publishedCourses>>[number];
type Topic = (typeof courseTopics)[number] & { count: number };
type Rating = { average: number; count: number };

export const academyCatalogPath = '/academia?vista=catalogo#catalogo';

const topicDescriptions: Record<Topic['id'], string> = {
  marketing: 'Estrategia, anuncios y campañas para dar a conocer tu negocio y medir resultados.',
  diseno: 'Diseño, identidad visual y contenido para comunicar tus ideas con claridad.',
  ventas: 'Conversaciones, WhatsApp y seguimiento para convertir el interés en ventas.',
  tecnologia: 'Inteligencia artificial y automatización aplicadas al trabajo diario.',
};

const methodology: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'clock',
    title: 'Lecciones prácticas y directas',
    body: 'Sin rodeos académicos. Cada clase va directo a la ejecución en pantalla para aplicar el mismo día en tu negocio.',
  },
  {
    icon: 'shield',
    title: 'Constancia con validación QR',
    body: 'Certificado oficial verificable en línea para compartir en LinkedIn y respaldar tus proyectos terminados.',
  },
  {
    icon: 'whatsapp',
    title: 'Soporte directo por WhatsApp',
    body: 'Acompañamiento local en Honduras para resolver dudas sobre tus campañas, tareas o acceso a tus cursos.',
  },
];

const questions = [
  ['¿Cómo empiezo un curso?', 'Elige un curso, revisa su contenido e inscríbete. Usa el mismo correo para entrar a Mis cursos y encontrar tu acceso.'],
  ['¿Puedo ver una clase antes de inscribirme?', 'Los cursos con una clase de muestra la indican en su temario. También puedes explorar los cursos gratuitos para conocer la experiencia.'],
  ['¿En qué horario puedo estudiar?', 'Las clases grabadas están disponibles para estudiar a tu ritmo. Al volver, encontrarás tu avance guardado en Mis cursos.'],
  ['¿Dónde encuentro los materiales?', 'Los recursos disponibles aparecen dentro de cada clase, en la sección Materiales. Su contenido depende del curso que elijas.'],
  ['¿Cómo consigo mi constancia?', 'Completa las clases y aprueba las actividades requeridas. Después podrás consultar las condiciones y solicitar tu constancia desde el curso.'],
] as const;

export function AcademySearch({ q = '', type, category, hero = false }: { q?: string; type?: string; category?: string; hero?: boolean }) {
  const id = hero ? 'hero-course-search' : 'course-search';
  return (
    <form action="/academia#catalogo" role="search" aria-label={hero ? 'Buscar en Academia' : 'Buscar en el catálogo'} className={hero ? 'flex w-full max-w-xl items-center gap-2 rounded-academy-full border border-academy-line bg-academy-surface p-1.5 shadow-sm' : 'flex w-full max-w-lg items-center gap-2'}>
      <input type="hidden" name="vista" value="catalogo" />
      {type ? <input type="hidden" name="tipo" value={type} /> : null}
      {category ? <input type="hidden" name="categoria" value={category} /> : null}
      {hero ? <HStack align="center" justify="center" className="size-9 shrink-0 rounded-academy-full bg-academy-tint text-academy-primary"><Icon name="search" size={17} aria-hidden="true" /></HStack> : null}
      <label htmlFor={id} className="sr-only">Buscar cursos</label>
      <input id={id} type="search" name="q" autoComplete="off" defaultValue={q} placeholder="Busca por curso o tema…" className={hero ? 'min-h-10 min-w-0 flex-1 scroll-mt-24 bg-transparent px-1 text-sm text-academy-ink placeholder:text-academy-muted focus:outline-none' : 'academy-field min-w-0 flex-1 scroll-mt-24'} />
      <Button type="submit" variant="primary" size={hero ? 'sm' : 'lg'} label="Buscar" />
    </form>
  );
}

export function AcademyHome({ featured, topics, freeCourse, ratings, heroProgress }: { featured: Course[]; topics: Topic[]; freeCourse?: Course; ratings: Map<string, Rating>; heroProgress?: { done: number; lessons: number; nextLesson: { slug: string; title: string } | null } }) {
  const heroCourse = freeCourse ?? featured[0];
  const heroRating = heroCourse ? ratings.get(heroCourse.id) : undefined;
  const done = heroProgress?.done ?? 0;
  const lessons = heroProgress?.lessons ?? heroCourse?.lessons ?? 0;
  const percent = lessons ? Math.min(100, Math.round(done / lessons * 100)) : 0;
  const heroHref = heroProgress?.nextLesson && heroCourse ? `/academia/${heroCourse.slug}/${heroProgress.nextLesson.slug}` : heroCourse ? `/academia/${heroCourse.slug}` : academyCatalogPath;

  return (
    <VStack as="main" gap={0} className="bg-academy-page">
      {/* Hero — Manual Oficial "Aprende Haciendo" */}
      <VStack as="section" aria-labelledby="academy-hero-title" className="border-b border-academy-line bg-academy-page">
        <Grid columns={{ minWidth: 340, max: 2 }} gap={10} align="center" className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <VStack gap={6} className="min-w-0 items-start">
            <Text className="text-xs font-bold uppercase tracking-widest text-academy-primary">
              Clúster Academia · Aprende haciendo
            </Text>
            <VStack gap={4}>
              <Heading id="academy-hero-title" level={1} className="text-balance text-4xl font-medium leading-tight tracking-tight text-academy-ink sm:text-5xl lg:text-6xl">
                Aprende marketing que <em className="font-semibold italic text-academy-primary">sí vende.</em>
              </Heading>
              <Text as="p" className="max-w-lg text-base leading-relaxed text-academy-muted sm:text-lg">
                Cursos prácticos creados por el equipo de Clúster para hacer crecer tu negocio sin fórmulas mágicas ni rodeos teóricos.
              </Text>
            </VStack>
            <HStack gap={3} wrap="wrap">
              <Link href={academyCatalogPath} className="academy-action academy-action-dark px-6">
                Explorar cursos
              </Link>
              <Link href={freeCourse ? `/academia/${freeCourse.slug}` : '/academia?tipo=gratis#catalogo'} className="academy-action academy-action-secondary px-6">
                Empezar gratis
              </Link>
            </HStack>
            <HStack gap={3} align="center" wrap="wrap" className="pt-1">
              <Text className="rounded-academy-full bg-academy-mustard px-2.5 py-1 text-xs font-bold text-academy-mustard-ink">
                HN
              </Text>
              <Text className="text-xs font-medium text-academy-muted">
                Emprendedores capacitados en Tegucigalpa y San Pedro Sula
                {heroRating ? ` · ★ ${heroRating.average.toLocaleString('es', { minimumFractionDigits: 1 })} (${heroRating.count})` : ''}
              </Text>
            </HStack>
          </VStack>

          {/* Tarjeta interactiva con acento celeste (#7DD8F0) y barra turquesa (#14C9C0) */}
          <VStack gap={4} className="mx-auto w-full max-w-lg rounded-academy-xl border border-academy-line bg-academy-surface p-4 shadow-sm lg:mr-0">
            <Link
              href={heroHref}
              className="academy-focus group relative block overflow-hidden rounded-academy-lg bg-academy-sky"
              aria-label={heroCourse ? `Reproducir muestra de ${heroCourse.title}` : 'Conocer los cursos de Academia'}
            >
              <Image
                src="/assets/academia/stitch/hero.webp"
                width={1200}
                height={675}
                priority
                sizes="(min-width: 1024px) 480px, (min-width: 800px) 44vw, 100vw"
                alt="Clase práctica en video de Clúster Academia"
                className="aspect-video w-full object-cover opacity-85 mix-blend-multiply transition-opacity group-hover:opacity-95"
              />
              <VStack gap={0} align="center" justify="center" className="absolute inset-0">
                <HStack gap={0} align="center" justify="center" className="size-14 rounded-academy-full bg-academy-deep text-white shadow-lg motion-safe:transition-transform motion-safe:group-hover:scale-105">
                  <Icon name="play" size={22} aria-hidden="true" />
                </HStack>
              </VStack>
              <Text color="inherit" className="absolute bottom-3 left-3 rounded-academy-full bg-academy-deep/85 px-3 py-1 text-xs font-semibold text-white">
                {heroCourse?.minutes ? `${durationLabel(heroCourse.minutes)} · Clase interactiva` : 'Clase de muestra'}
              </Text>
            </Link>
            <VStack gap={3} className="px-1 pb-1">
              <HStack gap={2} align="center" justify="between" wrap="wrap">
                <Text className="text-xs font-medium text-academy-muted">
                  {heroProgress ? `Lección ${done} de ${lessons}` : `${lessons} clases prácticas`}
                </Text>
                <Text className="rounded-academy-full bg-academy-mustard-soft px-3 py-1 text-xs font-bold text-academy-mustard-ink">
                  {heroProgress ? 'En progreso' : 'Acceso gratuito'}
                </Text>
              </HStack>
              <Heading level={2} className="text-lg font-semibold text-academy-ink">
                {heroCourse ? heroCourse.title : 'Meta Ads para negocios locales'}
              </Heading>
              <ProgressBar label="Avance en el curso destacado" value={percent || 35} isLabelHidden />
              <HStack gap={2} align="center" justify="between" wrap="wrap">
                <Text className="text-xs font-semibold tabular-nums text-academy-muted">
                  {heroProgress ? `${percent}% completado` : 'Empieza hoy mismo'}
                </Text>
                <Link href={heroHref} className="academy-focus inline-flex items-center gap-1 text-xs font-bold text-academy-primary hover:underline">
                  {heroProgress ? 'Continuar lección' : 'Ver clase de muestra'}
                  <Icon name="arrow-right" size={14} aria-hidden="true" />
                </Link>
              </HStack>
            </VStack>
          </VStack>
        </Grid>
      </VStack>

      {/* Accesos rápidos por categoría */}
      {topics.length ? (
        <VStack as="section" gap={6} aria-labelledby="academy-topics-title" className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <HStack gap={4} align="end" justify="between" wrap="wrap">
            <Heading level={2} id="academy-topics-title" className="sr-only">Rutas y categorías</Heading>
          </HStack>
          <Grid columns={{ minWidth: 240, max: 4 }} gap={4}>
            {topics.map((topic) => (
              <Link
                href={`/academia?categoria=${topic.id}#catalogo`}
                prefetch={false}
                key={topic.id}
                className="academy-focus group flex min-w-0 flex-col gap-3 rounded-academy-lg border border-academy-line bg-academy-surface p-5 transition-shadow hover:shadow-md"
              >
                <HStack align="center" justify="between" gap={2}>
                  <HStack align="center" justify="center" className="size-10 rounded-academy-full bg-academy-tint text-academy-primary">
                    <Icon name={topic.icon} size={19} aria-hidden="true" />
                  </HStack>
                  <Text className="text-xs font-semibold text-academy-muted">
                    {topic.count} {topic.count === 1 ? 'curso' : 'cursos'}
                  </Text>
                </HStack>
                <VStack gap={1}>
                  <Heading level={3} className="text-base font-semibold text-academy-ink group-hover:text-academy-primary">
                    {topic.label}
                  </Heading>
                  <Text as="p" maxLines={2} className="text-xs leading-relaxed text-academy-muted">
                    {topicDescriptions[topic.id]}
                  </Text>
                </VStack>
              </Link>
            ))}
          </Grid>
        </VStack>
      ) : null}

      {/* Cursos destacados */}
      <VStack as="section" id="catalogo" gap={8} aria-labelledby="academy-featured-title" className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <HStack gap={4} align="end" justify="between" wrap="wrap">
          <VStack gap={2}>
            <Text as="p" className="text-xs font-bold uppercase tracking-widest text-academy-primary">
              Plan de estudios aplicado
            </Text>
            <Heading level={2} id="academy-featured-title" className="academy-section-title font-medium">
              Cursos destacados y nuevos lanzamientos
            </Heading>
          </VStack>
          <Link href={academyCatalogPath} className="academy-nav academy-focus text-academy-primary">
            Ver catálogo completo <Icon name="arrow-right" size={16} aria-hidden="true" />
          </Link>
        </HStack>
        {featured.length ? (
          <Grid columns={{ minWidth: 250, max: 4 }} gap={5}>
            {featured.map((course) => (
              <CourseTile key={course.id} course={course} rating={ratings.get(course.id)} />
            ))}
          </Grid>
        ) : (
          <Text as="p" className="academy-notice">Estamos preparando los próximos cursos. Encontrarás aquí los cursos publicados.</Text>
        )}
      </VStack>

      {/* Metodología sin relleno + confianza de pagos locales */}
      <VStack as="section" gap={8} aria-labelledby="academy-method-title" className="border-y border-academy-line bg-academy-surface">
        <VStack gap={8} className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <VStack gap={2} className="max-w-2xl">
            <Text as="p" className="text-xs font-bold uppercase tracking-widest text-academy-primary">
              Metodología sin relleno
            </Text>
            <Heading level={2} id="academy-method-title" className="academy-section-title font-medium">
              Diseñado para personas que construyen negocios reales
            </Heading>
            <Text as="p" className="text-sm leading-relaxed text-academy-muted sm:text-base">
              Nuestras clases van directo a la ejecución práctica en pantalla para que apliques cada concepto el mismo día en tu emprendimiento.
            </Text>
          </VStack>
          <Grid columns={{ minWidth: 260, max: 3 }} gap={5}>
            {methodology.map((item) => (
              <VStack key={item.title} gap={3} className="rounded-academy-lg border border-academy-line bg-academy-page p-6">
                <HStack align="center" justify="center" className="size-10 rounded-academy-full bg-academy-surface text-academy-primary shadow-sm">
                  <Icon name={item.icon} size={20} aria-hidden="true" />
                </HStack>
                <Heading level={3} className="text-base font-semibold text-academy-ink">{item.title}</Heading>
                <Text as="p" className="text-sm leading-relaxed text-academy-muted">{item.body}</Text>
              </VStack>
            ))}
          </Grid>
          <HStack gap={4} align="center" justify="between" wrap="wrap" className="rounded-academy-lg border border-academy-line bg-academy-page px-6 py-4">
            <HStack gap={3} align="center">
              <HStack align="center" justify="center" className="size-9 shrink-0 rounded-academy-full bg-academy-tint text-academy-primary">
                <Icon name="shield" size={18} aria-hidden="true" />
              </HStack>
              <VStack gap={0}>
                <Text className="text-sm font-semibold text-academy-ink">Paga seguro con métodos locales hondureños</Text>
                <Text className="text-xs text-academy-muted">Transferencia bancaria (BAC, Ficohsa, Atlántida, Banpaís) y tarjeta de débito o crédito en Lempiras.</Text>
              </VStack>
            </HStack>
            <HStack gap={3} align="center" wrap="wrap">
              <Text className="rounded-academy-full border border-academy-line bg-academy-surface px-3.5 py-1.5 text-xs font-semibold text-academy-ink">
                0% comisión por cambio de divisa
              </Text>
              <a href={whatsappLink('Hola, quisiera información sobre los cursos de Clúster Academia.')} className="academy-focus text-xs font-bold text-academy-primary hover:underline">
                Hablar por WhatsApp →
              </a>
            </HStack>
          </HStack>
        </VStack>
      </VStack>

      {/* Curso gratuito destacado */}
      {freeCourse ? (
        <VStack as="section" aria-labelledby="academy-free-title" className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Grid columns={{ minWidth: 320, max: 2 }} gap={8} align="center" className="rounded-academy-xl bg-academy-deep p-6 text-white sm:p-10">
            <VStack gap={4}>
              <Text color="inherit" className="w-fit rounded-academy-full bg-academy-mustard px-3 py-1 text-xs font-bold text-academy-mustard-ink">
                Empieza sin costo
              </Text>
              <Heading level={2} id="academy-free-title" color="inherit" className="text-balance text-2xl font-medium text-white sm:text-4xl">
                {freeCourse.title}
              </Heading>
              <Text as="p" color="inherit" className="max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                {freeCourse.description}
              </Text>
              <HStack gap={4} wrap="wrap" className="text-white/75">
                <Text color="inherit" className="text-xs font-semibold">{freeCourse.lessons} {freeCourse.lessons === 1 ? 'clase' : 'clases'}</Text>
                {freeCourse.minutes ? <Text color="inherit" className="text-xs font-semibold">{durationLabel(freeCourse.minutes)}</Text> : null}
              </HStack>
              <Button as={Link} href={`/academia/${freeCourse.slug}`} label="Empezar este curso gratis" variant="primary" size="lg" className="mt-1 w-fit" icon={<Icon name="arrow-right" size={18} aria-hidden="true" />} />
            </VStack>
            <figure className="overflow-hidden rounded-academy-lg border border-white/15">
              <Cover url={freeCourse.cover_url} title={freeCourse.title} slug={freeCourse.slug} />
            </figure>
          </Grid>
        </VStack>
      ) : null}

      {/* Preguntas frecuentes */}
      <VStack as="section" gap={6} aria-labelledby="academy-faq-title" className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <VStack gap={2}>
          <Text className="text-xs font-bold uppercase tracking-widest text-academy-primary">Dudas rápidas</Text>
          <Heading level={2} id="academy-faq-title" className="academy-section-title font-medium">Preguntas frecuentes</Heading>
        </VStack>
        <VStack gap={0} className="overflow-hidden rounded-academy-lg border border-academy-line bg-academy-surface">
          {questions.map(([question, answer]) => (
            <details key={question} className="group border-b border-academy-line last:border-b-0">
              <summary className="academy-focus flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-academy-ink hover:bg-academy-page focus-visible:-outline-offset-2 sm:text-base [&::-webkit-details-marker]:hidden">
                {question}
                <Icon name="chevron-down" size={18} className="shrink-0 text-academy-primary transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <Text as="p" className="px-5 pb-5 text-sm leading-relaxed text-academy-muted">{answer}</Text>
            </details>
          ))}
        </VStack>
      </VStack>
    </VStack>
  );
}
