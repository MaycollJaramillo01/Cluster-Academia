import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa una base de pruebas aislada');
  const dir = await mkdtemp(path.join(tmpdir(), 'cluster-careers-store-'));
  await mkdir(path.join(dir, 'data', 'careers', 'applications'), { recursive: true });
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  process.chdir(dir);
  const { normalizeApplication } = await import('@/lib/careers/crm');
  const { saveApplicationJson, getApplication, listApplications, updateApplication, saveApplicationAsset } = await import('@/lib/careers/store');
  const make = (id: string) => normalizeApplication({ id, name: 'Prueba', email: `${id}@example.test` })!;
  await writeFile(path.join(dir, 'data', 'careers', 'applications', 'legacy.json'), JSON.stringify(make('legacy')));
  await saveApplicationJson(make('new'));
  assert.deepEqual(new Set((await listApplications()).map((item) => item.id)), new Set(['new', 'legacy']));
  await Promise.all(Array.from({ length: 5 }, (_, index) => updateApplication('legacy', { note: { author: 'Prueba', text: `Nota ${index}` } })));
  const legacy = await getApplication('legacy');
  assert.equal(legacy?.notes.length, 5);
  assert.equal(new Set(legacy?.notes.map((note) => note.text)).size, 5);
  assert.equal((await getApplication('new'))?.name, 'Prueba');
  const { createJob, updateJob, getJob } = await import('@/lib/careers/jobs');
  const created = await Promise.all(Array.from({ length: 5 }, () => createJob({ title: 'Vacante de prueba', summary: 'Trabajo de prueba' })));
  assert.equal(created.filter((item) => item.ok).length, 5);
  assert.equal(new Set(created.map((item) => item.ok ? item.job.slug : '')).size, 5);
  const slug = created[0].ok ? created[0].job.slug : '';
  await Promise.all([updateJob(slug, { location: 'Managua' }), updateJob(slug, { employment: 'Medio tiempo' })]);
  const job = await getJob(slug);
  assert.equal(job?.location, 'Managua');
  assert.equal(job?.employment, 'Medio tiempo');
  process.env.VERCEL = '1';
  await assert.rejects(saveApplicationAsset({ applicationId: 'new', fileId: 'file', originalName: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('test') }));
  console.log('OK postulaciones históricas, ediciones concurrentes y archivos persistentes');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
