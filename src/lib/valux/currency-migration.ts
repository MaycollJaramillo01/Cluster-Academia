import type { Sql } from '@/lib/crm/db';
import { statements } from '@/lib/crm/migrations/0001-moneda-hnl';

export async function migrateAcademiaCurrency(sql: Sql) {
  // Un único cambio atómico: conserva el valor de los precios y guarda sus originales.
  await sql.query(statements[0]);
}
