/** Enforce certificate verification even when a copied connection URL uses sslmode=require. */
export function postgresConfig(env, ca) {
  let url;
  try { url = new URL(env.TIGER_DATABASE_URL); } catch { throw Error('Configure TIGER_DATABASE_URL.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.username || !url.password || url.hash) throw Error('Configure a PostgreSQL connection URL.');
  for (const key of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslnegotiation', 'uselibpqcompat']) url.searchParams.delete(key);
  return {
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
    max: 4, connectionTimeoutMillis: 1500, idleTimeoutMillis: 30_000,
    statement_timeout: 1200, query_timeout: 1500,
    application_name: 'kind-kitchen-cache-bridge',
  };
}
