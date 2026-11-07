import { readFile } from 'node:fs/promises';
import { createApi } from './api.mjs';

try {
  const catalog = JSON.parse(await readFile(new URL('./catalog.json', import.meta.url), 'utf8'));
  const server = createApi({ catalog });
  const port = Number(process.env.PORT || 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
  server.on('error', () => { console.error('Could not start the mobile API. Check PORT and network availability.'); process.exitCode = 1; });
  server.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`Kind Kitchen mobile API listening on port ${port}.`));
  const stop = () => server.close(() => process.exit(0));
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
} catch (error) {
  console.error(error.code === 'ENOENT' ? 'Add server/catalog.json before starting the mobile API.' : 'Mobile API configuration is invalid. Check catalog.json and MOBILE_API_TOKEN.');
  process.exitCode = 1;
}
