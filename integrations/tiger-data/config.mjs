const tigerHost = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+tsdb\.cloud\.timescale\.com$/i;

/** Verified TLS by default; the explicitly approved demo exception still requires encryption. */
export function postgresConfig(env, ca) {
  let url;
  try { url = new URL(env.TIGER_DATABASE_URL); } catch { throw Error('Configure TIGER_DATABASE_URL.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.username || !url.password || url.hash) throw Error('Configure a PostgreSQL connection URL.');
  const mode = env.TIGER_TLS_MODE === undefined ? 'verify' : env.TIGER_TLS_MODE;
  if (!['verify', 'encrypted-demo'].includes(mode)) throw Error('TIGER_TLS_MODE must be verify or encrypted-demo.');
  if (mode === 'encrypted-demo' && (!tigerHost.test(url.hostname) || [...url.searchParams.keys()].some(key => /^(?:host|hostaddr|port)$/i.test(key)))) {
    // pg permits a query-string host to override the URL hostname. Do not let
    // that bypass the narrowly scoped, server-only demo exception.
    throw Error('Encrypted demo mode requires a Tiger database host without host or port overrides.');
  }
  for (const key of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslnegotiation', 'uselibpqcompat']) url.searchParams.delete(key);
  return {
    connectionString: url.toString(),
    ssl: mode === 'encrypted-demo' ? { rejectUnauthorized: false } : { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
    // Prefer SCRAM-SHA-256-PLUS when the database offers it; not a requirement.
    enableChannelBinding: true,
    max: 4, connectionTimeoutMillis: 1500, idleTimeoutMillis: 30_000,
    statement_timeout: 1200, query_timeout: 1500,
    application_name: 'kind-kitchen-cache-bridge',
  };
}
