'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Grid } from '@astryxdesign/core/Grid';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Icon, type IconName } from '@/components/ui/Icon';
import { leaveAcademia } from '@/lib/valux/actions';
import { AcademyTheme } from './AcademySurface';

const links = [
  ['/academia', 'Inicio'],
  ['/academia?vista=catalogo#catalogo', 'Cursos'],
  ['/academia/blog', 'Blog'],
  ['/academia/retos', 'Retos'],
] as const;

const reserved = new Set(['marketplace', 'blog', 'paypal', 'stripe', 'entrar', 'perfil', 'ficha', 'apoyar', 'suscripcion', 'mis-cursos', 'transferencia', 'recibos', 'retos', 'constancias']);

function AcademyBrand() {
  return (
    <Link href="/academia" className="academy-focus flex shrink-0 items-center gap-2.5" aria-label="Clúster Academia">
      <HStack align="center" justify="center" className="size-9 shrink-0 rounded-academy-full bg-academy-deep">
        <Image src="/assets/logo-white.webp" alt="" width={24} height={15} className="h-auto w-6" />
      </HStack>
      <HStack gap={1.5} align="center">
        <Text className="font-academy-heading text-lg font-bold tracking-tight text-academy-ink">Clúster</Text>
        <Text className="font-academy-heading text-lg font-medium tracking-tight text-academy-primary">Academia</Text>
      </HStack>
    </Link>
  );
}

export function Frame({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const path = usePathname();
  const query = useSearchParams();
  const previousPath = useRef(path);
  const menu = useRef<HTMLElement>(null);
  const parts = path.split('/').filter(Boolean);
  const coursePath = parts[0] === 'academia' && parts.length >= 2 && !reserved.has(parts[1]);
  const classroom = coursePath && parts.length >= 3;
  const browsing = path === '/academia' && (query.get('vista') === 'catalogo' || ['q', 'tipo', 'categoria', 'error'].some((key) => query.get(key)));
  const printing = path.startsWith('/academia/constancias/') || path.startsWith('/academia/recibos/');

  function closeMenu() {
    if (menu.current?.matches(':popover-open')) menu.current.hidePopover();
  }

  useEffect(() => {
    if (path !== previousPath.current) closeMenu();
    previousPath.current = path;
  }, [path]);

  const isCurrent = (href: string) => {
    if (href === '/academia') return path === href && !browsing;
    if (href.startsWith('/academia?')) return coursePath || browsing;
    return path === href || path.startsWith(`${href}/`);
  };

  const nav = links.map(([href, label]) => (
    <Link key={href} href={href} aria-current={isCurrent(href) ? 'page' : undefined} className="academy-nav academy-focus" onClick={closeMenu}>{label}</Link>
  ));
  const library = (
    <Link href="/academia/mis-cursos" className="academy-nav academy-focus" aria-current={isCurrent('/academia/mis-cursos') ? 'page' : undefined} onClick={closeMenu}>
      Mis cursos
    </Link>
  );

  const mobileTabs: { href: string; label: string; icon: IconName; active: boolean }[] = [
    { href: '/academia', label: 'Inicio', icon: 'sparkles', active: isCurrent('/academia') },
    { href: '/academia?vista=catalogo#catalogo', label: 'Catálogo', icon: 'search', active: isCurrent('/academia?vista=catalogo#catalogo') },
    { href: '/academia/mis-cursos', label: 'Mis cursos', icon: 'play', active: isCurrent('/academia/mis-cursos') },
    { href: signedIn ? '/academia/perfil' : '/academia/entrar', label: signedIn ? 'Perfil' : 'Ingresar', icon: 'user', active: isCurrent('/academia/perfil') || isCurrent('/academia/entrar') },
  ];

  if (classroom) return <AcademyTheme className="min-h-screen">{children}</AcademyTheme>;

  return (
    <AcademyTheme className={`min-h-screen ${printing ? 'print:block print:min-h-0 print:bg-white' : ''}`}>
      <a href="#academia-contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-academy focus:bg-academy-deep focus:px-4 focus:py-3 focus:text-white">
        Saltar al contenido
      </a>
      <header className={`sticky top-0 z-20 border-b border-academy-line bg-academy-surface/95 backdrop-blur-sm ${printing ? 'print:hidden' : ''}`}>
        <HStack gap={4} align="center" className="mx-auto h-[var(--academy-header-size)] w-full max-w-7xl px-4 sm:gap-5 sm:px-6 lg:px-8">
          <AcademyBrand />
          <nav aria-label="Academia" className="hidden items-center gap-1 lg:flex">{nav}</nav>
          <form action="/academia#catalogo" role="search" aria-label="Buscar cursos" className="ml-auto hidden max-w-xs flex-1 items-center gap-2 rounded-academy-full border border-academy-line bg-academy-page px-3.5 py-1.5 xl:flex">
            <input type="hidden" name="vista" value="catalogo" />
            <Icon name="search" size={16} className="shrink-0 text-academy-muted" aria-hidden="true" />
            <label htmlFor="header-course-search" className="sr-only">Buscar cursos</label>
            <input
              id="header-course-search"
              type="search"
              name="q"
              autoComplete="off"
              placeholder="Buscar cursos, temas…"
              className="min-h-8 w-full min-w-0 bg-transparent text-sm text-academy-ink placeholder:text-academy-muted focus:outline-none"
            />
          </form>
          <HStack gap={2} align="center" className="ml-auto shrink-0 xl:ml-0">
            <Text className="hidden rounded-academy-full border border-academy-line bg-academy-page px-3 py-1.5 text-xs font-semibold text-academy-muted md:inline-flex">
              HNL (L.)
            </Text>
            <Link href="/academia?vista=catalogo#course-search" aria-label="Buscar cursos" className="academy-nav academy-focus justify-center px-3 xl:hidden">
              <Icon name="search" size={19} aria-hidden="true" />
            </Link>
            {signedIn ? <HStack className="hidden sm:flex">{library}</HStack> : null}
            {signedIn ? (
              <>
                <Link
                  href="/academia/perfil"
                  aria-label="Mi perfil"
                  title="Mi perfil"
                  aria-current={isCurrent('/academia/perfil') ? 'page' : undefined}
                  className="academy-focus inline-flex size-10 items-center justify-center rounded-academy-full border border-academy-line bg-academy-tint text-academy-primary transition-colors hover:bg-academy-action hover:text-academy-action-text"
                >
                  <Icon name="user" size={18} aria-hidden="true" />
                </Link>
                <form action={leaveAcademia} className="hidden lg:block">
                  <Button type="submit" variant="ghost" label="Salir" />
                </form>
              </>
            ) : (
              <>
                <Link href="/academia/entrar" className="academy-nav academy-focus hidden sm:inline-flex">Ingresar</Link>
                <Link href="/academia?vista=catalogo#catalogo" className="academy-action academy-action-dark hidden sm:inline-flex">
                  Explorar cursos
                </Link>
                <Link href="/academia/entrar" aria-label="Ingresar" className="academy-nav academy-focus px-3 sm:hidden">
                  <Icon name="user" size={19} aria-hidden="true" />
                </Link>
              </>
            )}
            <button type="button" popoverTarget="academia-menu" aria-label="Menú" className="academy-nav academy-focus justify-center px-0 lg:hidden">
              <Icon name="menu" size={21} className="mx-3" />
            </button>
            <nav ref={menu} popover="auto" id="academia-menu" aria-label="Menú de Academia" className="academy-popover border-b border-academy-line bg-academy-surface shadow-lg lg:hidden">
              <VStack gap={1} className="p-4">
                {nav}
                {library}
                {signedIn ? <form action={leaveAcademia}><Button variant="ghost" type="submit" label="Salir" /></form> : null}
              </VStack>
            </nav>
          </HStack>
        </HStack>
      </header>
      <VStack id="academia-contenido" tabIndex={-1} className="flex-1 scroll-mt-20 pb-20 md:pb-0">{children}</VStack>
      <footer className={`border-t border-academy-line bg-academy-surface text-academy-ink ${printing ? 'print:hidden' : ''}`}>
        <VStack gap={8} className="mx-auto w-full max-w-7xl px-4 py-12 pb-28 sm:px-6 md:pb-12 lg:px-8">
          <Grid columns={{ minWidth: 200, max: 4 }} gap={8}>
            <VStack gap={3}>
              <AcademyBrand />
              <Text as="p" className="max-w-xs text-sm leading-relaxed text-academy-muted">
                Educación práctica en marketing, diseño, ventas y tecnología para emprendedores y equipos en Honduras y Latinoamérica.
              </Text>
              <Text className="text-xs font-semibold text-academy-primary">Tegucigalpa · San Pedro Sula</Text>
            </VStack>
            {[
              { title: 'Aprendizaje', links: [['/academia?vista=catalogo#catalogo', 'Catálogo de cursos'], ['/academia?tipo=gratis#catalogo', 'Cursos gratuitos'], ['/academia/blog', 'Blog práctico'], ['/academia/retos', 'Retos aplicados']] },
              { title: 'Tu cuenta', links: [['/academia/mis-cursos', 'Mis cursos'], ['/academia/constancias', 'Constancias QR'], ['/academia/recibos', 'Mis recibos'], ['/academia/perfil', 'Mi perfil']] },
              { title: 'Compromiso regional', links: [['/academia/suscripcion', 'Suscripciones'], ['/academia/apoyar', 'Apoyar la academia'], ['/dashboard/cursos', 'Panel de gestión']] },
            ].map((group) => (
              <VStack as="nav" aria-label={group.title} key={group.title} gap={2}>
                <Text as="p" className="mb-1 text-sm font-bold text-academy-ink">{group.title}</Text>
                {group.links.map(([href, label]) => (
                  <Link key={href} href={href} className="academy-focus w-fit py-1 text-sm text-academy-muted transition-colors hover:text-academy-primary">{label}</Link>
                ))}
              </VStack>
            ))}
          </Grid>
          <HStack as="nav" aria-label="Información legal" gap={4} justify="between" wrap="wrap" className="border-t border-academy-line pt-6 text-xs text-academy-muted">
            <Text className="text-xs text-academy-muted">Precios en Lempiras (L. HNL) · 0% comisión por cambio de divisa</Text>
            <HStack gap={4} wrap="wrap">
              <Link href="/terminos#academia" className="academy-focus hover:text-academy-primary hover:underline hover:underline-offset-4">Términos de compra y reembolsos</Link>
              <Link href="/privacidad#academia" className="academy-focus hover:text-academy-primary hover:underline hover:underline-offset-4">Privacidad</Link>
            </HStack>
          </HStack>
        </VStack>
      </footer>
      {!printing ? (
        <nav aria-label="Navegación rápida móvil" className="fixed inset-x-0 bottom-0 z-20 border-t border-academy-line bg-academy-surface/95 backdrop-blur-sm md:hidden">
          <Grid columns={4} gap={0} className="mx-auto max-w-lg px-2 py-1.5">
            {mobileTabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={tab.active ? 'page' : undefined}
                className={`academy-focus flex flex-col items-center justify-center gap-1 rounded-academy-lg py-1.5 text-xs font-semibold transition-colors ${tab.active ? 'text-academy-primary' : 'text-academy-muted'}`}
              >
                <Icon name={tab.icon} size={19} aria-hidden="true" />
                <Text color="inherit" className="text-xs font-semibold leading-none">{tab.label}</Text>
              </Link>
            ))}
          </Grid>
        </nav>
      ) : null}
    </AcademyTheme>
  );
}
