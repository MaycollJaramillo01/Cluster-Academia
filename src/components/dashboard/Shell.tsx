'use client';

import Image from 'next/image';
import Link from '@/components/dashboard/CrmLink';
import { usePathname, useSearchParams } from 'next/navigation';
import { useRef, type ReactNode } from 'react';
import { HStack } from '@astryxdesign/core/HStack';
import { Bell, ChartNoAxesCombined, LayoutDashboard, Users, Columns3, CalendarDays, MessagesSquare, Store, GraduationCap, PanelsTopLeft, PencilRuler, UsersRound, Settings2, LogOut, Menu, X, Search, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { logout } from '@/lib/crm/access';
import type { SidebarCounts } from '@/lib/crm/types';
import { allowedHref, itemsFor, sectionFor, sectionsFor, type NavItem } from './nav';
import type { StaffRole } from '@/lib/crm/roles';
import { AcademyStaffShell } from './AcademyStaffShell';

function itemActive(item: NavItem, pathname: string, params: URLSearchParams) {
  const [path, query = ''] = item.href.split('#')[0].split('?');
  const expected = new URLSearchParams(query);
  const expectedKeys = [...expected.keys()];
  const sameQuery = expectedKeys.every((key) => params.get(key) === expected.get(key));
  const noExtra =
    expectedKeys.length > 0 ||
    (!params.get('segment') && !params.get('membership') && !params.get('kind') && !params.get('stage') && !params.get('vista'));

  if (item.match === 'contacts-root') {
    return (
      pathname === '/dashboard/contactos' ||
      /^\/dashboard\/contactos\/(?!envios$|ajustes$)[^/]+$/.test(pathname)
    ) && !params.get('vista') && !params.get('segment') && !params.get('membership');
  }

  if (path === '/dashboard/cursos' && item.match === 'exact') {
    if (pathname === path) return true;
    const head = pathname.startsWith(`${path}/`) ? pathname.slice(path.length + 1).split('/')[0] : '';
    const reserved = new Set([
      'marketplace', 'blog', 'ventas', 'revisiones', 'fichas', 'personas',
      'clientes', 'suscripcion', 'liquidaciones', 'donaciones', 'ajustes', 'transferencias', 'retos', 'cupones', 'analitica',
    ]);
    return Boolean(head) && !reserved.has(head);
  }

  if (pathname !== path) {
    return item.match === 'prefix' && pathname.startsWith(`${path}/`) && expectedKeys.length === 0;
  }

  if (expectedKeys.length > 0) return sameQuery;
  if (item.match === 'prefix') return true;
  return noExtra;
}

const icons: Record<string, LucideIcon> = {
  inicio: LayoutDashboard, medicion: ChartNoAxesCombined, contactos: Users, embudo: Columns3, citas: CalendarDays,
  mensajes: MessagesSquare, tienda: Store, cursos: GraduationCap, sitios: PanelsTopLeft,
  editor: PencilRuler, comunidad: UsersRound, equipo: Settings2,
};
const groups = [
  { label: 'Ventas', ids: ['inicio', 'contactos', 'embudo', 'citas', 'mensajes', 'medicion'] },
  { label: 'Negocio', ids: ['cursos', 'tienda', 'comunidad', 'sitios', 'editor'] },
  { label: 'Administración', ids: ['equipo'] },
];

export function Shell({
  children,
  counts,
  unread,
  openAccess,
  role,
}: {
  children: ReactNode;
  counts: SidebarCounts;
  unread: number;
  openAccess: boolean;
  role: StaffRole;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const params = useSearchParams();
  const section = sectionFor(pathname);
  const academy = section.id === 'cursos' || section.id === 'profesor';
  const items = itemsFor(academy && role === 'profesor' ? 'profesor' : section.id, counts).filter((item) => allowedHref(role, item.href));
  const visible = sectionsFor(role, counts);
  const compact = ['embudo','contactos','mensajes'].includes(section.id);
  const selected = compact && items.find(item => itemActive(item,pathname,params));

  if (academy) {
    const active = role === 'profesor' ? '/dashboard/profesor' : items.find((item) => itemActive(item, pathname, params))?.href;
    return <AcademyStaffShell teacher={role === 'profesor'} openAccess={openAccess} path={pathname} items={items} active={active} sections={visible}>{children}</AcademyStaffShell>;
  }

  const navigation = (
    <aside className="flex h-full flex-col overflow-y-auto bg-brand-600 px-4 py-5 text-white">
      <header className="mb-7 flex items-center gap-2 px-2">
        <Link href={role === 'comercial' ? '/dashboard/embudo' : '/dashboard'} className="flex items-center gap-2" onClick={() => drawer.current?.close()}>
          <Image src="/assets/logo-white.webp" alt="" width={112} height={62} className="h-6 w-auto" />
          <strong className="font-brand text-lg tracking-tight">Cluster <small className="text-xs font-semibold tracking-wide text-brand">CRM</small></strong>
        </Link>
        <button aria-label="Cerrar menú" onClick={() => drawer.current?.close()} className="ml-auto p-2 lg:hidden"><X size={19}/></button>
      </header>
      <nav aria-label="Secciones" className="space-y-6">
        {groups.map(group => {
          const entries = group.ids.map(id => visible.find(item => item.id === id)).filter(item => !!item);
          return entries.length ? <section key={group.label} className="space-y-1">
            <p className="mb-2 px-3 text-xs font-medium uppercase tracking-widest text-white/55">{group.label}</p>
            {entries.map(item => {
              const Icon = icons[item.id];
              const active = item.id === section.id;
              return <Link key={item.id} href={item.href} aria-current={active ? 'page' : undefined} onClick={() => drawer.current?.close()}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active ? 'bg-brand/15 text-brand' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}>
                <Icon size={18} aria-hidden />{item.id === 'inicio' ? 'Resumen' : item.label}
              </Link>;
            })}
          </section> : null;
        })}
      </nav>
      <footer className="mt-auto pt-8 text-sm text-white/75">
        <Link href="/academia" className="flex items-center gap-3 border-t border-white/15 px-3 py-3 hover:text-white"><ArrowUpRight size={17}/> Ver academia</Link>
        {!openAccess && <form action={logout}><button className="flex items-center gap-3 px-3 py-2 hover:text-white" type="submit"><LogOut size={17}/> Cerrar sesión</button></form>}
      </footer>
    </aside>
  );

  return (
    <section className="theme-light min-h-screen bg-slate-50 text-ink lg:flex">
      <section className="sticky top-0 hidden h-dvh w-56 shrink-0 lg:block">{navigation}</section>
      <dialog ref={drawer} className="m-0 h-dvh max-h-full w-72 max-w-full bg-brand-600 p-0 backdrop:bg-black/40" aria-label="Menú de navegación"
        onClick={event => { if (event.target === event.currentTarget) drawer.current?.close(); }}>{navigation}</dialog>
      <section className="min-w-0 flex-1">
        <header className="flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-7">
          <button type="button" className="p-2 lg:hidden" aria-label="Abrir menú" onClick={() => drawer.current?.showModal()}><Menu size={20}/></button>
          <p className="hidden text-sm text-slate-500 sm:block">Cluster CRM　/　<strong className="font-medium text-ink">{section.label}</strong></p>
          {role === 'superadmin' && <form method="get" action="/dashboard/contactos" className="ml-auto flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 sm:max-w-xs">
            <Search size={17} className="shrink-0 text-slate-500" aria-hidden />
            <input className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label="Buscar contactos" placeholder="Buscar contactos" type="search" name="q" required />
          </form>}
          {(role === 'superadmin' || role === 'comercial') && <Link href="/dashboard/embudo?vista=avisos" className="relative shrink-0 p-2 text-slate-600 hover:text-emerald-800" aria-label={'Notificaciones · '+unread+' sin leer'}>
            <Bell size={19}/>{unread > 0 && <small className="absolute -right-1 -top-1 rounded-full bg-emerald-800 px-1.5 text-xs font-semibold text-white">{unread > 99 ? '99+' : unread}</small>}
          </Link>}
          <p className={`flex items-center gap-2 text-sm font-medium ${role === 'superadmin' ? '' : 'ml-auto'}`}>
            <strong aria-hidden className="grid size-9 place-items-center rounded-full bg-emerald-100 text-sm text-emerald-900">{role === 'superadmin' ? 'AD' : 'CO'}</strong>
            <small className="hidden text-sm lg:inline">{role === 'superadmin' ? 'Administrador' : 'Comercial'}</small>
          </p>
        </header>
        {section.id !== 'inicio' && items.length > 1 && <>
          {compact && <nav className="border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
            <select className="w-full bg-white py-2 text-sm font-medium text-emerald-800" aria-label={'Navegar en '+section.title}
              value={selected ? selected.href : ''} onChange={event => window.location.assign(event.target.value)}>
              {!selected && <option value="" disabled>{section.title}</option>}
              {items.map(item => <option key={item.href} value={item.href}>{item.label}</option>)}
            </select>
          </nav>}
          <HStack as="nav" gap={1} aria-label={section.title} className={'overflow-x-auto border-b border-slate-200 bg-white px-4 sm:px-7 '+(compact ? 'max-lg:hidden lg:flex-wrap' : '')}>
          {items.map(item => {
            const active = itemActive(item, pathname, params);
            return <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined}
              className={`shrink-0 border-b-2 px-3 py-3 text-sm font-medium ${active ? 'border-brand text-emerald-800' : 'border-transparent text-slate-600 hover:text-ink'}`}>
              {item.label}{item.count != null && <small className="ml-2 text-xs tabular-nums">{item.count}</small>}
            </Link>;
          })}
        </HStack></>}
        <main className="mx-auto min-w-0 max-w-screen-2xl px-4 py-6 sm:px-7 lg:py-8">{children}</main>
      </section>
    </section>
  );
}
