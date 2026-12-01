import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Ejecuta cada consulta de la propuesta de alertas (AC-307) sobre el esquema que crea la aplicación:
// si cambia una tabla o columna que usa, la propuesta deja de pasar.
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const doc = readFileSync('docs/PROPUESTA-ALERTAS-OPERACION.md', 'utf8');
  const queries = [...doc.matchAll(/```sql\r?\n([\s\S]*?)```/g)].map((match) => match[1]);
  assert.equal(queries.length, 8);
  for (const query of queries) await sql.query(query);
  console.log(`OK ${queries.length} consultas de la propuesta de alertas válidas sobre el esquema de la aplicación`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
