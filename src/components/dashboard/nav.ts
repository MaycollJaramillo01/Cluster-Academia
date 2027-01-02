import type { SidebarCounts } from '@/lib/crm/types';
import { areaForPath, canDo, type StaffRole } from '@/lib/crm/roles';

export type NavItem = {
  href: string;
  label: string;
  count?: number;
  match: 'exact' | 'prefix' | 'contacts-root';
};

export type Section = {
  id: string;
  href: string;
  label: string;
  title: string;
};

export const sections: Section[] = [
  {
    id: 'inicio',
    href: '/dashboard',
    label: 'Inicio',
    title: 'Operación',
  },
  {
    id: 'medicion',
    href: '/dashboard/medicion',
    label: 'Medición',
    title: 'Medición',
  },
  {
    id: 'sitios',
    href: '/dashboard/sitios',
    label: 'Sitios',
    title: 'Sitios y embudos',
  },
  {
    id: 'editor',
    href: '/dashboard/editor',
    label: 'Editor',
    title: 'Editor',
  },
  {
    id: 'cursos',
    href: '/dashboard/cursos',
    label: 'Academia',
    title: 'Academia',
  },
  {
    id: 'tienda',
    href: '/dashboard/tienda',
    label: 'Tienda',
    title: 'Tienda',
  },
  {
    id: 'contactos',
    href: '/dashboard/contactos',
    label: 'Contactos',
    title: 'Contactos',
  },
  {
    id: 'citas',
    href: '/dashboard/citas',
    label: 'Citas',
    title: 'Citas',
  },
  {
    id: 'mensajes',
    href: '/dashboard/mensajes',
    label: 'Mensajes',
    title: 'Mensajes',
  },
  {
    id: 'comunidad',
    href: '/dashboard/comunidad',
    label: 'Comunidad',
    title: 'Comunidad',
  },
  {
    id: 'embudo',
    href: '/dashboard/embudo',
    label: 'Embudo',
    title: 'Embudo',
  },
  {
    id: 'profesor',
    href: '/dashboard/profesor',
    label: 'Mis cursos',
    title: 'Mis cursos',
  },
  {
    id: 'equipo',
    href: '/dashboard/equipo',
    label: 'Equipo',
    title: 'Equipo',
  },
];

export function allowedHref(role: StaffRole, href: string) {
  if (role !== 'superadmin' && ['actividad','ajustes'].includes(new URLSearchParams(href.split('?')[1]).get('vista') || '')) return false;
  const area = areaForPath(href.split('?')[0]);
  return !area || canDo(role, area);
}

// Secciones que el rol puede ver; cada una apunta a su primera página permitida.
export function sectionsFor(role: StaffRole, counts: SidebarCounts) {
  if (role === 'comercial') return sections.filter((section) => section.id === 'embudo');
  return sections.flatMap((section) => {
    if (section.id === 'profesor' && role !== 'profesor') return [];
    if (allowedHref(role, section.href)) return [section];
    const first = itemsFor(section.id, counts).find((item) => allowedHref(role, item.href));
    return first ? [{ ...section, href: first.href }] : [];
  });
}

export function itemsFor(id: string, counts: SidebarCounts): NavItem[] {
  if (id === 'inicio') {
    return [
      { href: '/dashboard', label: 'Resumen', match: 'exact' },
      { href: '/dashboard/embudo', label: 'Embudo', match: 'prefix' },
      { href: '/dashboard/mensajes/bandeja', label: 'Bandeja', match: 'prefix' },
    ];
  }
  if (id === 'medicion') return [];
  if (id === 'sitios') {
    return [
      { href: '/dashboard/sitios', label: 'Todos', match: 'exact' },
      { href: '/dashboard/sitios?kind=embudo', label: 'Embudos', match: 'exact' },
      { href: '/dashboard/sitios?kind=sitio', label: 'Sitios web', match: 'exact' },
    ];
  }
  if (id === 'editor') {
    return [{ href: '/dashboard/editor', label: 'Páginas', match: 'prefix' }];
  }
  if (id === 'cursos') {
    return [
      { href: '/dashboard/cursos', label: 'Cursos', count: counts.courses, match: 'exact' },
      { href: '/dashboard/cursos/marketplace', label: 'Marketplace', match: 'prefix' },
      { href: '/dashboard/cursos/blog', label: 'Blog', match: 'prefix' },
      { href: '/dashboard/cursos/retos', label: 'Retos', match: 'prefix' },
      { href: '/dashboard/cursos/analitica', label: 'Analítica', match: 'prefix' },
      { href: '/dashboard/cursos/ventas', label: 'Ventas', match: 'prefix' },
      { href: '/dashboard/cursos/cupones', label: 'Cupones', match: 'prefix' },
      { href: '/dashboard/cursos/transferencias', label: 'Transferencias', match: 'prefix' },
      { href: '/dashboard/cursos/revisiones', label: 'Revisiones', count: counts.reviews, match: 'prefix' },
      { href: '/dashboard/cursos/fichas', label: 'Fichas', match: 'prefix' },
      { href: '/dashboard/cursos/personas', label: 'Personas', match: 'prefix' },
      { href: '/dashboard/cursos/clientes', label: 'Clientes', match: 'prefix' },
      { href: '/dashboard/cursos/suscripcion', label: 'Suscripción', match: 'prefix' },
      { href: '/dashboard/cursos/liquidaciones', label: 'Liquidaciones', match: 'prefix' },
      { href: '/dashboard/cursos/donaciones', label: 'Donaciones', match: 'prefix' },
      { href: '/dashboard/cursos/ajustes', label: 'Comisión', match: 'prefix' },
    ];
  }
  if (id === 'profesor') {
    return [{ href: '/dashboard/profesor', label: 'Resumen', match: 'prefix' }];
  }
  if (id === 'equipo') {
    return [{ href: '/dashboard/equipo', label: 'Personas del equipo', match: 'prefix' }];
  }
  if (id === 'tienda') {
    return [{ href: '/dashboard/tienda', label: 'Catálogo', match: 'prefix' }];
  }
  if (id === 'contactos') {
    return [
      { href: '/dashboard/contactos', label: 'Todos', count: counts.contacts, match: 'contacts-root' },
      { href: '/dashboard/contactos?vista=duplicados', label: 'Duplicados', match: 'exact' },
      { href: '/dashboard/contactos?segment=7', label: 'Creados en 7 días', count: counts.last7, match: 'exact' },
      { href: '/dashboard/contactos?segment=30', label: 'Creados en 30 días', count: counts.last30, match: 'exact' },
      { href: '/dashboard/contactos?membership=all', label: 'Todos los miembros', count: counts.members, match: 'exact' },
      ...counts.memberships.map((item) => ({
        href: `/dashboard/contactos?membership=${encodeURIComponent(item.name)}`,
        label: item.name,
        count: item.count,
        match: 'exact' as const,
      })),
      { href: '/dashboard/contactos/envios', label: 'Envíos de formularios', match: 'prefix' },
      { href: '/dashboard/contactos/ajustes', label: 'Ajustes', match: 'prefix' },
    ];
  }
  if (id === 'citas') {
    return [
      { href: '/dashboard/citas', label: 'Eventos', match: 'exact' },
      { href: '/dashboard/citas/agenda', label: 'Agenda', match: 'prefix' },
      { href: '/dashboard/citas/operadores', label: 'Operadores', match: 'prefix' },
      { href: '/dashboard/citas/servicios', label: 'Servicios', match: 'prefix' },
    ];
  }
  if (id === 'mensajes') {
    return [
      { href: '/dashboard/mensajes', label: 'Panel', match: 'exact' },
      { href: '/dashboard/mensajes/campanas', label: 'Campañas', match: 'prefix' },
      { href: '/dashboard/mensajes/automatizaciones', label: 'Automatizaciones', match: 'prefix' },
      { href: '/dashboard/mensajes/suscriptores', label: 'Suscriptores', count: counts.subscribers, match: 'prefix' },
      { href: '/dashboard/mensajes/sistema', label: 'Correos del sistema', match: 'prefix' },
      { href: '/dashboard/mensajes/plantillas', label: 'Plantillas', match: 'prefix' },
      { href: '/dashboard/mensajes/bandeja', label: 'Bandeja', match: 'prefix' },
      { href: '/dashboard/mensajes/ajustes', label: 'Ajustes', match: 'prefix' },
    ];
  }
  if (id === 'comunidad') {
    return [
      { href: '/dashboard/comunidad', label: 'Empezar', match: 'exact' },
      { href: '/dashboard/comunidad/panel', label: 'Panel', match: 'prefix' },
      { href: '/dashboard/comunidad/circulos', label: 'Círculos', count: counts.circles, match: 'prefix' },
      { href: '/dashboard/comunidad/miembros', label: 'Miembros', count: counts.circleMembers, match: 'prefix' },
      { href: '/dashboard/comunidad/moderacion', label: 'Moderación', count: counts.posts, match: 'prefix' },
      { href: '/dashboard/comunidad/ajustes', label: 'Ajustes', match: 'prefix' },
    ];
  }
  return [
    { href: '/dashboard/embudo', label: 'Tablero', match: 'exact' },
    { href: '/dashboard/embudo?vista=prioridades', label: 'Prioridades', match: 'exact' },
    { href: '/dashboard/embudo?vista=tareas', label: 'Tareas y agenda', match: 'exact' },
    { href: '/dashboard/embudo?vista=reporte', label: 'Rendimiento', match: 'exact' },
    { href: '/dashboard/embudo?vista=cotizaciones', label: 'Cotizaciones', match: 'exact' },
    { href: '/dashboard/embudo?vista=avisos', label: 'Avisos', match: 'exact' },
    { href: '/dashboard/embudo?vista=actividad', label: 'Actividad', match: 'exact' },
    { href: '/dashboard/embudo?vista=ajustes', label: 'Ajustes', match: 'exact' },
    { href: '/dashboard/embudo?stage=nuevo', label: 'Nuevos', match: 'exact' },
    { href: '/dashboard/embudo?stage=calificado', label: 'Calificados', match: 'exact' },
    { href: '/dashboard/embudo?stage=propuesta', label: 'Propuesta', match: 'exact' },
    { href: '/dashboard/embudo?stage=ganado', label: 'Ganados', match: 'exact' },
    { href: '/dashboard/embudo?stage=perdido', label: 'Perdidos', match: 'exact' },
  ];
}

export function sectionFor(pathname: string) {
  const match = sections.find((section) =>
    section.href === '/dashboard'
      ? pathname === '/dashboard'
      : pathname === section.href || pathname.startsWith(`${section.href}/`),
  );
  return match ?? sections[0];
}
