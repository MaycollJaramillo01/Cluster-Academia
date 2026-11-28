import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { scryptSync } from 'node:crypto';

/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa una base de pruebas aislada');
  const dir = await mkdtemp(path.join(tmpdir(), 'cluster-careers-security-'));
  await mkdir(path.join(dir, 'data', 'careers'), { recursive: true });
  const email = 'approved@example.test';
  const salt = '1234567890abcdef1234567890abcdef';
  await writeFile(path.join(dir, 'data', 'careers', 'users.json'), JSON.stringify({
    users: [{ email, name: 'Prueba', role: 'member', status: 'approved', salt,
      hash: scryptSync('old-password', Buffer.from(salt, 'hex'), 32).toString('hex'),
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { email: 'leandromatiasdgonz@gmail.com', name: 'Owner', role: 'owner', status: 'approved', salt,
      hash: scryptSync('owner-password', Buffer.from(salt, 'hex'), 32).toString('hex'),
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }], resets: [],
  }));
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  process.chdir(dir);
  const { createResetToken, resetPassword, loginUser, registerUser, updateUser, listUsers } = await import('@/lib/careers/auth');
  assert.equal((await loginUser(email, 'old-password')).ok, true);
  const issued = await createResetToken(email);
  const results = await Promise.all([
    resetPassword(issued.token, 'new-password-one'),
    resetPassword(issued.token, 'new-password-two'),
  ]);
  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.equal((await resetPassword(issued.token, 'new-password-three')).ok, false);
  assert.equal((await loginUser(email, 'old-password')).ok, false);
  const newLogins = await Promise.all([loginUser(email, 'new-password-one'), loginUser(email, 'new-password-two')]);
  assert.equal(newLogins.filter((result) => result.ok).length, 1);
  const older = await createResetToken(email);
  const newer = await createResetToken(email);
  assert.equal((await resetPassword(older.token, 'other-password')).ok, false);
  assert.equal((await resetPassword(newer.token, 'other-password')).ok, true);
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const retryable = await createResetToken(email);
  await sql`CREATE FUNCTION reject_careers_password() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'simulated write failure'; END $$`;
  await sql`CREATE TRIGGER reject_careers_password BEFORE INSERT OR UPDATE ON careers_password_overrides FOR EACH ROW EXECUTE FUNCTION reject_careers_password()`;
  await assert.rejects(resetPassword(retryable.token, 'retry-password'));
  await sql`DROP TRIGGER reject_careers_password ON careers_password_overrides`;
  assert.equal((await resetPassword(retryable.token, 'retry-password')).ok, true);
  const expired = await createResetToken(email);
  await sql`UPDATE careers_reset_tokens SET expires_at = now() - interval '1 second' WHERE email = ${email}`;
  assert.equal((await resetPassword(expired.token, 'expired-password')).ok, false);
  const registrations = await Promise.all(Array.from({ length: 5 }, () => registerUser({ email: 'new-user@example.test', name: 'Usuario', password: 'test-password' })));
  assert.equal(registrations.filter((result) => result.ok).length, 1);
  await Promise.all([
    updateUser({ actorEmail: 'leandromatiasdgonz@gmail.com', email: 'new-user@example.test', name: 'Nombre nuevo' }),
    updateUser({ actorEmail: 'leandromatiasdgonz@gmail.com', email: 'new-user@example.test', status: 'approved' }),
  ]);
  const updated = (await listUsers()).find((user) => user.email === 'new-user@example.test');
  assert.equal(updated?.name, 'Nombre nuevo');
  assert.equal(updated?.status, 'approved');
  assert.equal((await loginUser(email, 'retry-password')).ok, true);

  const { POST } = await import('@/app/api/careers/auth/route');
  const attempts = await Promise.all(Array.from({ length: 9 }, () => POST(new Request('https://example.test/api/careers/auth', {
    method: 'POST', headers: { 'x-forwarded-for': '192.0.2.1', 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'login', email, password: 'wrong-password' }),
  }))));
  assert.equal(attempts.filter((response) => response.status === 429).length, 1);
  const otherIp = await POST(new Request('https://example.test/api/careers/auth', {
    method: 'POST', headers: { 'x-forwarded-for': '192.0.2.2', 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'login', email, password: 'wrong-password' }),
  }));
  assert.equal(otherIp.status, 429);
  console.log('OK uso único, reemplazo de token y límites compartidos por IP y cuenta');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
