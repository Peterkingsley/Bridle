type RuntimeEnvironment = 'mock' | 'sandbox';

export interface Config {
  environment: RuntimeEnvironment;
  providerMode: 'mock';
  port: number;
  databaseUrl?: string;
}

export function readConfig(input: NodeJS.ProcessEnv = process.env): Config {
  const environment = input.BRIDLE_ENV ?? 'mock';
  if (environment === 'production') {
    throw new Error('Production startup requires approved provider adapters and deployment configuration.');
  }
  if (environment !== 'mock' && environment !== 'sandbox') {
    throw new Error('BRIDLE_ENV must be mock or sandbox in this module.');
  }
  if ((input.BRIDLE_PROVIDER_MODE ?? 'mock') !== 'mock') {
    throw new Error('Only mock provider adapters are available.');
  }

  const port = Number(input.BRIDLE_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('BRIDLE_PORT must be an integer from 1 to 65535.');
  }

  const databaseUrl = input.BRIDLE_DATABASE_URL;
  if (databaseUrl) validateDatabase(databaseUrl, environment);
  return { environment, providerMode: 'mock', port, databaseUrl };
}

function validateDatabase(value: string, environment: RuntimeEnvironment): void {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('BRIDLE_DATABASE_URL must be a PostgreSQL connection URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.pathname !== '/bridle_' + environment) {
    throw new Error('Use a dedicated bridle_' + environment + ' database for this environment.');
  }
}
