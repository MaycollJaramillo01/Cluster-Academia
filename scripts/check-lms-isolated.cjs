// Ejecuta las pruebas del LMS en un esquema desechable. Nunca usa las tablas públicas.
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { neon } = require('@neondatabase/serverless');
require('@next/env').loadEnvConfig(process.cwd(), false, { info() {}, error() {} });

if (process.env.LMS_TEST_SCHEMA) {
  const schema = process.env.LMS_TEST_SCHEMA;
  if (!/^lms_test_[a-f0-9]+$/.test(schema)) throw new Error('Esquema de prueba inválido');
  const raw = neon(process.env.DATABASE_URL);
  const run = (query) => raw.transaction([raw`SELECT set_config('search_path', ${schema}, true)`, query]).then((r) => r[1]);
  const sql = (...args) => run(raw(...args));
  sql.query = (...args) => run(raw.query(...args));
  sql.transaction = (queries, options) => raw.transaction(
    (tx) => [tx`SELECT set_config('search_path', ${schema}, true)`, ...queries(tx)],
    options,
  ).then((results) => results.slice(1));
  const id = path.resolve('src/lib/crm/db.ts');
  require.cache[id] = { id, filename: id, loaded: true, exports: { crm: async () => sql } };
  const fetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = String(input);
    if (url.includes('api.stripe.com') || url.includes('api.resend.com') || url.includes('api-m.paypal.com')) {
      throw new Error('Las pruebas deben interceptar las pasarelas y los correos');
    }
    return fetch(input, init);
  };
} else {
  (async () => {
    const raw = neon(process.env.DATABASE_URL);
    const read = (file) => {
      const source = fs.readFileSync(`src/lib/crm/migrations/${file}`, 'utf8');
      const start = source.indexOf('export const statements = ') + 'export const statements = '.length;
      return new Function('return ' + source.slice(start, source.indexOf('\n];', start) + 2))();
    };
    // El mismo esquema que crea migrate() en db.ts al arrancar: línea base y columnas de 0003 a 0007.
    const statements = ['0000-linea-base.ts', '0003-foto-perfil.ts', '0004-acceso-y-nota.ts', '0005-seguimiento-comercial.ts', '0006-operacion-crm.ts', '0007-centro-comercial.ts'].flatMap(read);
    const selected = process.argv.slice(2);
    const tests = selected.length ? selected : [
      'check-academia.ts', 'check-lms-cierre.ts', 'check-seguimiento.ts', 'check-misiones-equipo.ts',
      'check-lms-security.ts', 'check-academia-catalog.ts', 'check-academia-currency.ts',
      'check-lms-access-delivery.ts', 'check-lms-authoring.ts', 'check-lms-student.ts',
      'check-lms-certificates.ts', 'check-lms-published-course.ts', 'check-crm-ingest.ts', 'check-seguimiento-comercial.ts', 'check-crm-insights.ts', 'check-operacion-crm.ts', 'check-crm-center.ts',
      'check-finance-regressions.ts', 'check-security-regressions.ts', 'check-careers-security.ts',
      'check-careers-persistence.ts', 'check-delivery-queues.ts', 'check-phase4-regressions.ts',
      'check-subscription-sync.ts', 'check-cron-isolation.ts', 'check-payment-recovery.ts',
      'check-subscription-lifecycle.ts', 'check-queue-recovery.ts', 'check-reconcile-continuation.ts',
      'check-access-matrix.ts', 'check-alert-queries.ts', 'check-payout-calculation.ts',
      'check-independent-rights.ts', 'check-migrations.ts', 'check-listados-avisos.ts',
    ];
    const schemas = [];
    let passed = 0;
    let failed = '';
    for (const test of tests) {
      const schema = 'lms_test_' + require('node:crypto').randomBytes(8).toString('hex');
      await raw.query(`CREATE SCHEMA ${schema}`);
      schemas.push(schema);
      try {
        await raw.transaction([raw`SELECT set_config('search_path', ${schema}, true)`, ...statements.map((s) => raw.query(s))]);
        console.log(`\nPrueba aislada: ${test}`);
        const code = await new Promise((resolve) => {
          const child = spawn(process.execPath, ['--import', 'tsx', '--require', __filename, path.resolve('scripts', test)], {
            stdio: 'inherit', env: { ...process.env, LMS_TEST_SCHEMA: schema, NODE_ENV: 'test', CAREERS_AUTH_SECRET: 'lms-isolated-test-secret', STRIPE_SECRET_KEY: '', RESEND_API_KEY: 'test' },
          });
          child.on('exit', resolve);
          child.on('error', () => resolve(1));
        });
        if (code !== 0) { process.exitCode = 1; failed = `; falló ${test}`; break; }
        passed += 1;
      } finally {
        await raw.query(`DROP SCHEMA ${schema} CASCADE`);
        console.log('Esquema de prueba eliminado');
      }
    }
    // Solo cuenta los esquemas de esta ejecución: puede haber otra en curso sobre la misma base.
    const [{ remaining }] = await raw.query('SELECT count(*)::int AS remaining FROM pg_namespace WHERE nspname = ANY($1::text[])', [schemas]);
    if (remaining) process.exitCode = 1;
    // En CI, el resumen se publica como anotación: se puede leer sin iniciar sesión, a diferencia del log.
    const summary = `${passed} de ${tests.length} suites pasaron; ${remaining} esquemas de esta ejecución sin eliminar${failed}`;
    console.log(process.env.GITHUB_ACTIONS ? `::${process.exitCode ? 'error' : 'notice'} title=Suites LMS::${summary}` : summary);
  })().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
