import { NextResponse } from 'next/server';
import { dashboardSession } from '@/lib/crm/session';
import { canDo } from '@/lib/crm/roles';
import { listContacts } from '@/lib/crm/queries';

import { csvCell } from '@/lib/crm/contact-csv';
import { contactFilters } from '@/lib/crm/segments';

export async function GET(request: Request) {
  const session = await dashboardSession();
  if (!session) return new NextResponse('No autorizado', { status: 401 });
  if (!canDo(session.role, 'crm')) return new NextResponse('Sin permisos', { status: 403 });
  let contacts;
  try {
    contacts = await listContacts({ ...contactFilters(Object.fromEntries(new URL(request.url).searchParams)), all: true });
  } catch {
    return NextResponse.json({ error: 'Sin base de datos' }, { status: 503 });
  }
  const lines = [
    'nombre,email,telefono,pais,membresia,etiquetas',
    ...contacts.map((contact) =>
      [contact.name, contact.email, contact.phone || '', contact.country || '', contact.membership || '', contact.tags.join('|')]
        .map(csvCell)
        .join(','),
    ),
  ];
  return new NextResponse(lines.join('\n'), {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="contactos-cluster.csv"',
    },
  });
}
