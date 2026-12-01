// Muestra las migraciones pendientes. Solo las aplica con --apply; nunca lee .env ni DATABASE_URL.
import { neon } from '@neondatabase/serverless';
import { pendingMigrations, runMigrations } from '@/lib/crm/migrations';

async function main() {
  const args = process.argv.slice(2);
  const unknown = args.filter((arg) => arg !== '--apply' && arg !== '--linea-base-comparada');
  if (unknown.length) throw new Error(`Opción desconocida: ${unknown.join(' ')}`);
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error('Falta MIGRATION_DATABASE_URL, la conexión con permisos para cambiar el esquema');
  const sql = neon(url);

  const pending = await pendingMigrations(sql);
  console.log(pending.length ? `Pendientes:\n${pending.map(({ id }) => `  ${id}`).join('\n')}` : 'No hay migraciones pendientes');
  if (!args.includes('--apply') || !pending.length) return;

  const [{ existing }] = await sql.query(`SELECT to_regclass('crm_meta') IS NOT NULL AS existing`);
  if (existing && pending[0].id === '0000-linea-base' && !args.includes('--linea-base-comparada')) {
    throw new Error('La base ya tiene tablas. Compara su esquema con la línea base y repite con --linea-base-comparada');
  }
  const done = await runMigrations(sql);
  console.log(`Aplicadas:\n${done.map((id) => `  ${id}`).join('\n') || '  ninguna; las aplicó otra ejecución'}`);
}

main().catch((error) => {
  console.error((error as Error).message);
  process.exitCode = 1;
});
