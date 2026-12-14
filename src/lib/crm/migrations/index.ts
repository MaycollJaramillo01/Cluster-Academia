import { createHash } from 'node:crypto';
import type { Sql } from '../db';
import { statements as lineaBase } from './0000-linea-base';
import { statements as monedaHnl } from './0001-moneda-hnl';
import { statements as matriculasCrm } from './0002-matriculas-crm';
import { statements as fotoPerfil } from './0003-foto-perfil';
import { statements as accesoYNota } from './0004-acceso-y-nota';

import { statements as centro } from './0007-centro-comercial';
import { statements as operacion } from './0006-operacion-crm';
import { statements as seguimiento } from './0005-seguimiento-comercial';

export type Migration = { id: string; statements: readonly string[] };

// Una migración registrada en una base real no se edita, renombra ni elimina: se añade otra al final.
export const MIGRATIONS: readonly Migration[] = [
  { id: '0000-linea-base', statements: lineaBase },
  { id: '0001-moneda-hnl', statements: monedaHnl },
  { id: '0002-matriculas-crm', statements: matriculasCrm },
  { id: '0003-foto-perfil', statements: fotoPerfil },
  { id: '0004-acceso-y-nota', statements: accesoYNota },
  { id: '0005-seguimiento-comercial', statements: seguimiento },
  { id: '0006-operacion-crm', statements: operacion },
  { id: '0007-centro-comercial', statements: centro },
];

const ALREADY_APPLIED = 'MG001';
// El cliente HTTP no conserva la sesión, así que el bloqueo debe durar lo que la transacción.
const LOCK = `SELECT pg_advisory_xact_lock(hashtext('schema_migrations'))`;

export function checksum(migration: Migration) {
  return createHash('sha256').update(migration.statements.join('\n')).digest('hex');
}

/** Solo lee. Lanza un error si lo aplicado no coincide, en orden y contenido, con el comienzo de la lista. */
export async function pendingMigrations(sql: Sql, migrations: readonly Migration[] = MIGRATIONS) {
  migrations.forEach(({ id }, index) => {
    if (!/^\d{4}-[a-z0-9-]+$/.test(id) || (index > 0 && id <= migrations[index - 1].id)) {
      throw new Error(`Identificador de migración inválido o fuera de orden: ${id}`);
    }
  });
  const [{ present }] = await sql.query(`SELECT to_regclass('schema_migrations') IS NOT NULL AS present`);
  const applied = present ? await sql.query(`SELECT id, checksum FROM schema_migrations ORDER BY id COLLATE "C"`) : [];
  applied.forEach((row, index) => {
    const expected = migrations[index];
    if (row.id !== expected?.id) throw new Error(`La migración aplicada ${row.id} no está en el código o quedó fuera de orden`);
    if (row.checksum !== checksum(expected)) throw new Error(`La migración aplicada ${row.id} cambió después de aplicarse`);
  });
  return migrations.slice(applied.length);
}

/**
 * Aplica las migraciones pendientes y devuelve las que aplicó esta ejecución.
 * No admite sentencias que no puedan ir en una transacción, como CREATE INDEX CONCURRENTLY.
 */
export async function runMigrations(sql: Sql, migrations: readonly Migration[] = MIGRATIONS) {
  const done: string[] = [];
  let [next] = await pendingMigrations(sql, migrations);
  if (next) {
    await sql.transaction((tx) => [
      tx.query(LOCK),
      tx.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`),
    ]);
  }
  while (next) {
    const { id, statements } = next;
    const sum = checksum(next);
    try {
      await sql.transaction((tx) => [
        tx.query(LOCK),
        tx.query(`DO $$ BEGIN
          IF EXISTS (SELECT 1 FROM schema_migrations WHERE id = '${id}') THEN
            RAISE EXCEPTION 'La migración ${id} ya está aplicada' USING ERRCODE = '${ALREADY_APPLIED}';
          END IF;
        END $$`),
        ...statements.map((statement) => tx.query(statement)),
        tx.query('INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2)', [id, sum]),
      ]);
      done.push(id);
    } catch (error) {
      // Otro ejecutor la aplicó antes: la comprobación siguiente confirma que su contenido coincide.
      if ((error as { code?: string }).code !== ALREADY_APPLIED) throw error;
    }
    [next] = await pendingMigrations(sql, migrations);
  }
  return done;
}
