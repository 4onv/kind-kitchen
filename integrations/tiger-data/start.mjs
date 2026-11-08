import { readFile } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import { Pool } from 'pg';
import { postgresConfig } from './config.mjs';
import { createBridge, createRepository } from './bridge.mjs';

try {
  const env = process.env;
  const ca = env.TIGER_CA_PATH ? await readFile(env.TIGER_CA_PATH, 'utf8') : undefined;
  const pool = new Pool(postgresConfig(env, ca));
  // Never log a driver's error object: it can include connection details.
  pool.on('error', () => console.error('Tiger database connection unavailable.'));
  if (process.argv.includes('--migrate')) {
    try { await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8')); console.log('Tiger cache schema applied.'); }
    finally { await pool.end(); }
  } else {
    const handler = createBridge({ token: env.TIGER_BRIDGE_TOKEN, repository: createRepository(pool) });
    const tls = env.TLS_CERT_PATH && env.TLS_KEY_PATH;
    const loopback = env.ALLOW_HTTP_LOOPBACK === '1';
    if (!tls && !loopback && env.TLS_TERMINATED_BY_PROXY !== '1') throw Error('Use TLS certificates or a trusted HTTPS reverse proxy.');
    const port = Number(env.PORT || 8080);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Configure a valid port.');
    const server = tls
      ? https.createServer({ cert: await readFile(env.TLS_CERT_PATH), key: await readFile(env.TLS_KEY_PATH), minVersion: 'TLSv1.2' }, handler)
      : http.createServer(handler);
    server.requestTimeout = 10_000; server.headersTimeout = 5000;
    server.keepAliveTimeout = 5000; server.maxConnections = 32;
    server.maxHeadersCount = 32;
    server.listen(port, loopback && !tls ? '127.0.0.1' : '0.0.0.0', () => console.log('Tiger cache bridge listening. Database readiness is checked separately.'));
    const shutdown = () => {
      server.close(() => void pool.end());
      setTimeout(() => process.exit(0), 5000).unref();
    };
    process.once('SIGTERM', shutdown); process.once('SIGINT', shutdown);
  }
} catch {
  console.error('Bridge startup failed. Check the configured database, token, and TLS settings.');
  process.exitCode = 1;
}
