import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { connection } from 'next/server';
import { migrateAcademiaCurrency } from '@/lib/valux/currency-migration';
import { migrateCrmEnrollments } from './lms-enrollment';
import { selectDatabaseUrl } from './database-config';
import { statements as STATEMENTS } from './migrations/0000-linea-base';

import { statements as centro } from './migrations/0007-centro-comercial';
import { statements as operacion } from './migrations/0006-operacion-crm';
import { statements as seguimiento } from './migrations/0005-seguimiento-comercial';

export type Sql = NeonQueryFunction<false, false>;

let client: Sql | null = null;
let clientUrl = '';
let ready: Promise<void> | null = null;

export function databaseUrl() {
  return selectDatabaseUrl(process.env);
}

async function clientFor() {
  const url = databaseUrl();
  if (!url) throw new Error('Falta la conexión de Neon');
  if (client && clientUrl === url) return client;
  const next = neon(url);
  const changed = clientUrl !== '' && clientUrl !== url;
  client = next;
  clientUrl = url;
  if (changed) ready = null;
  return client;
}

export function ensureSchema() {
  if (!ready) {
    ready = migrateResolved().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

async function migrateResolved() {
  const sql = await clientFor();
  await migrate(sql);
}

export async function crm() {
  await connection();
  await ensureSchema();
  return clientFor();
}

async function migrate(sql: Sql) {
  for (const statement of [...STATEMENTS, ...seguimiento, ...operacion, ...centro]) {
    await sql.query(statement);
  }
  await sql.query(`ALTER TABLE valux_people ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT ''`);
  await sql.query(`ALTER TABLE lms_enrollments ADD COLUMN IF NOT EXISTS access_until TIMESTAMPTZ`);
  await sql.query(`ALTER TABLE lms_courses ADD COLUMN IF NOT EXISTS pass_percent INTEGER NOT NULL DEFAULT 80`);
  // La base local puede ser la de producción: el cambio se hace con el despliegue.
  if (process.env.NODE_ENV === 'production') {
    await migrateAcademiaCurrency(sql);
    await migrateCrmEnrollments(sql);
  }
}
