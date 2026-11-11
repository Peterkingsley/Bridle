import { Pool } from 'pg';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createOrderReader } from './db/orders.js';

try {
  const config = readConfig();
  const pool = config.databaseUrl ? new Pool({ connectionString: config.databaseUrl }) : undefined;
  const server = createApp(config, { orders: pool ? createOrderReader(pool) : undefined });
  if (pool) server.addHook('onClose', () => pool.end());
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => { void server.close(); });
  }
  const address = await server.listen({ host: '127.0.0.1', port: config.port });
  console.log('Bridle API listening at ' + address + ' (' + config.environment + ', mock providers)');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Bridle API could not start.');
  process.exitCode = 1;
}
