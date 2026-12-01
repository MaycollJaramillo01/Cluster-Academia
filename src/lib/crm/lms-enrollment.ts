import type { Sql } from './db';
import { statements } from './migrations/0002-matriculas-crm';

// Conserva las notas y el avance cuando una misma persona estaba matriculada
// por separado como contacto del CRM y como alumna de la Academia.
export async function migrateCrmEnrollments(sql: Sql) {
  await sql.query(statements[0]);
}
