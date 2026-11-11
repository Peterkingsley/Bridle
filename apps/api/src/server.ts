import { createApp } from './app.js';
import { readConfig } from './config.js';

try {
  const config = readConfig();
  const server = createApp(config);
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => { void server.close(); });
  }
  const address = await server.listen({ host: '127.0.0.1', port: config.port });
  console.log('Bridle API listening at ' + address + ' (' + config.environment + ', mock providers)');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Bridle API could not start.');
  process.exitCode = 1;
}
