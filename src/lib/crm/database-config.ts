type DatabaseEnvironment = Record<string, string | undefined>;

function databaseIdentity(value: string) {
  try {
    const url = new URL(value);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.pathname || url.pathname === '/') return null;
    return `${url.hostname.toLowerCase().replace(/-pooler(?=\.)/, '')}:${url.port || '5432'}${url.pathname}`;
  } catch {
    return null;
  }
}

export function selectDatabaseUrl(env: DatabaseEnvironment) {
  const primary = (env.DATABASE_URL || '').trim();
  if (env.VERCEL_ENV !== 'preview') return primary;
  const qa = (env.QA_DATABASE_URL || '').trim();
  const qaIdentity = databaseIdentity(qa);
  const primaryIdentity = primary ? databaseIdentity(primary) : null;
  if (!qaIdentity || (primary && !primaryIdentity)) throw new Error('Preview requiere una conexión QA_DATABASE_URL válida y aislada');
  if (primaryIdentity && primaryIdentity === qaIdentity) throw new Error('Preview no puede usar la misma base de datos que producción');
  return qa;
}
