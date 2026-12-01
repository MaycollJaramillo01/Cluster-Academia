import assert from 'node:assert/strict';
import type { Sql } from '@/lib/crm/db';

async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const sql: Sql = await (require('@/lib/crm/db') as typeof import('@/lib/crm/db')).crm();
  const { MIGRATIONS, pendingMigrations, runMigrations } = await import('@/lib/crm/migrations');
  const { migrateAcademiaCurrency } = await import('@/lib/valux/currency-migration');
  const { migrateCrmEnrollments } = await import('@/lib/crm/lms-enrollment');
  const all = MIGRATIONS.map(({ id }) => id);

  const [{ schema }] = await sql`SELECT current_schema() AS schema`;
  assert.equal(schema, process.env.LMS_TEST_SCHEMA);

  const control = () => sql`SELECT id, checksum, applied_at::text FROM schema_migrations ORDER BY id`;
  const exists = async (table: string) => (await sql`SELECT to_regclass(${table}) IS NOT NULL AS ok`)[0].ok;
  const prices = () => sql`SELECT id, price_cents FROM valux_plans ORDER BY id`;
  // Columnas, restricciones e índices, sin la tabla de control.
  const catalog = async () => [
    await sql`SELECT table_name, column_name, ordinal_position, data_type, udt_name, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name <> 'schema_migrations' ORDER BY 1, 3`,
    await sql`SELECT conrelid::regclass::text AS tabla, conname, convalidated, pg_get_constraintdef(oid) AS def
      FROM pg_constraint
      WHERE connamespace = current_schema()::regnamespace
        AND conrelid <> COALESCE(to_regclass('schema_migrations')::oid, 0) ORDER BY 1, 2`,
    await sql`SELECT tablename, indexname, indexdef FROM pg_indexes
      WHERE schemaname = current_schema() AND tablename <> 'schema_migrations' ORDER BY 1, 2`,
  ];
  // Solo borra las tablas del esquema desechable comprobado arriba.
  const empty = () => sql.query(`DO $$ DECLARE t record; BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = '${schema}' LOOP
      EXECUTE format('DROP TABLE %I.%I CASCADE', '${schema}', t.tablename);
    END LOOP;
  END $$`);

  // Base creada por el arranque: se registra sin cambiar nada, aunque ya haya pagos.
  await migrateAcademiaCurrency(sql);
  await migrateCrmEnrollments(sql);
  await sql`INSERT INTO valux_donations (id, monthly_cents, months, total_cents) VALUES ('mig-donacion', 100, 1, 100)`;
  const expected = await catalog();
  const expectedPrices = await prices();
  assert.ok(expected.every((rows) => rows.length > 0) && expectedPrices.length > 0);
  assert.deepEqual((await pendingMigrations(sql)).map(({ id }) => id), all);
  assert.equal(await exists('schema_migrations'), false, 'Consultar las pendientes no debe escribir');
  assert.deepEqual(await runMigrations(sql), all);
  assert.deepEqual(await catalog(), expected);
  assert.deepEqual(await prices(), expectedPrices, 'La conversión a HNL no debe repetirse');
  console.log('✓ Base existente: registra la línea base sin cambiar el esquema ni los precios');

  // 1. Instalación vacía
  await empty();
  assert.equal(await exists('crm_meta'), false);
  assert.deepEqual(await runMigrations(sql), all);
  assert.deepEqual(await catalog(), expected);
  assert.deepEqual(await prices(), expectedPrices);
  console.log('✓ 1. Instalación vacía: mismo esquema y precios que el arranque');

  // 3. Repetición
  const registered = await control();
  assert.deepEqual(await runMigrations(sql), []);
  assert.deepEqual(await control(), registered);
  assert.deepEqual(await catalog(), expected);
  console.log('✓ 3. Repetición sin cambios');

  // 2. Versión anterior con datos
  await empty();
  assert.deepEqual(await runMigrations(sql, MIGRATIONS.slice(0, 1)), all.slice(0, 1));
  await sql`INSERT INTO lms_courses (id, slug, title, price_cents) VALUES ('mig-curso', 'mig-curso', 'Curso', 1000)`;
  await sql`INSERT INTO lms_lessons (id, course_id, slug, title) VALUES ('mig-clase', 'mig-curso', 'mig-clase', 'Clase')`;
  await sql`INSERT INTO contacts (id, name, email) VALUES ('mig-contacto', 'Prueba', 'mig@example.test')`;
  await sql`INSERT INTO lms_enrollments (id, course_id, contact_id) VALUES ('mig-matricula', 'mig-curso', 'mig-contacto')`;
  await sql`INSERT INTO lms_progress (id, lesson_id, contact_id) VALUES ('mig-avance', 'mig-clase', 'mig-contacto')`;
  const extra = { id: '9000-prueba', statements: ['ALTER TABLE lms_courses ADD COLUMN mig_prueba TEXT'] };
  assert.deepEqual(await runMigrations(sql, [...MIGRATIONS, extra]), [...all.slice(1), extra.id]);
  const [kept] = await sql`SELECT
    (SELECT count(*)::int FROM lms_courses) AS courses, (SELECT count(*)::int FROM lms_lessons) AS lessons,
    (SELECT count(*)::int FROM contacts) AS contacts, (SELECT count(*)::int FROM lms_enrollments) AS enrollments,
    (SELECT count(*)::int FROM lms_progress) AS progress,
    (SELECT count(*)::int FROM lms_enrollments WHERE person_id IS NOT NULL AND contact_id = 'mig-contacto') AS linked,
    (SELECT price_cents FROM lms_courses WHERE id = 'mig-curso') AS price`;
  assert.deepEqual(kept, { courses: 1, lessons: 1, contacts: 1, enrollments: 1, progress: 1, linked: 1, price: 27000 });
  console.log('✓ 2. Versión anterior: aplica el resto y conserva los datos');

  // 4. Dos ejecutores
  await empty();
  const runs = await Promise.all([runMigrations(sql), runMigrations(sql)]);
  assert.deepEqual(runs.flat().sort(), all);
  assert.deepEqual((await control()).map(({ id }) => id), all);
  assert.deepEqual(await catalog(), expected);
  assert.deepEqual(await prices(), expectedPrices);
  console.log('✓ 4. Dos ejecutores: cada migración se aplica una vez');

  // 5. Error intermedio
  const broken = { id: '9000-prueba', statements: ['CREATE TABLE mig_prueba (id INT)', 'SELECT no_existe FROM mig_prueba'] };
  await assert.rejects(runMigrations(sql, [...MIGRATIONS, broken]), { code: '42703' });
  assert.equal(await exists('mig_prueba'), false);
  assert.deepEqual((await control()).map(({ id }) => id), all);
  const fixed = { id: broken.id, statements: broken.statements.slice(0, 1) };
  assert.deepEqual(await runMigrations(sql, [...MIGRATIONS, fixed]), [fixed.id]);
  assert.equal(await exists('mig_prueba'), true);
  console.log('✓ 5. Error intermedio: no deja efectos ni registro, y se aplica al corregirlo');

  // 6. Historial distinto del aplicado
  const before = await control();
  const later = { id: '9001-prueba', statements: ['CREATE TABLE mig_posterior (id INT)'] };
  const changed = { id: fixed.id, statements: ['CREATE TABLE mig_prueba (id BIGINT)'] };
  await assert.rejects(runMigrations(sql, [...MIGRATIONS, changed, later]), /cambió después de aplicarse/);
  await assert.rejects(runMigrations(sql, [...MIGRATIONS, later]), /no está en el código o quedó fuera de orden/);
  await assert.rejects(runMigrations(sql, MIGRATIONS), /no está en el código/);
  await assert.rejects(
    runMigrations(sql, [...MIGRATIONS, { id: '8000-tardia', statements: later.statements }, fixed]),
    /fuera de orden/,
  );
  await assert.rejects(runMigrations(sql, [...MIGRATIONS, later, fixed]), /inválido o fuera de orden/);
  assert.equal(await exists('mig_posterior'), false);
  assert.deepEqual(await control(), before);
  console.log('✓ 6. Migración modificada, ausente o fuera de orden: se detiene sin aplicar nada');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
