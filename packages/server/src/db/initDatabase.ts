import { config } from '../config';
import { logger } from '../logger';

import { AppDataSource } from './data-source';
import {
  formatDatabaseTarget,
  isLocalDatabaseHost,
  parseDatabaseUrl,
  type ParsedDatabaseUrl,
} from './databaseUrl';

const DB_INIT_RETRIES = 5;
const DB_INIT_RETRY_DELAY_MS = 2_000;

export class DatabaseConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConnectionError';
  }
}

const sleep = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms);
  });

const isConnectionRefused = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') {
    return false;
  }

  const error = err as { code?: string; errors?: { code?: string }[] };
  if (error.code === 'ECONNREFUSED') {
    return true;
  }

  return Array.isArray(error.errors) && error.errors.some(item => item.code === 'ECONNREFUSED');
};

const buildDockerRunCommand = (parsed: ParsedDatabaseUrl): string =>
  [
    'docker run -d --name cnv-monitor-postgres',
    `-e POSTGRES_USER=${parsed.user}`,
    `-e POSTGRES_PASSWORD=${parsed.password}`,
    `-e POSTGRES_DB=${parsed.database}`,
    `-e PGDATA=/var/lib/postgresql/data/pgdata`,
    `-p ${parsed.port}:5432`,
    '-v cnv-monitor-postgres-data:/var/lib/postgresql/data',
    'postgres:16-alpine',
  ].join(' \\\n  ');

const buildConnectionHelp = (parsed: ParsedDatabaseUrl | null): string => {
  const target = parsed ? formatDatabaseTarget(parsed) : config.db.url;
  const autoStartHint =
    parsed && isLocalDatabaseHost(parsed.host)
      ? '  npm run dev:db          # auto-start local PostgreSQL via Docker\n'
      : '';

  const dockerHint =
    parsed && isLocalDatabaseHost(parsed.host)
      ? `\nOr start PostgreSQL manually:\n  ${buildDockerRunCommand(parsed).replaceAll('\n', '\n  ')}\n`
      : '';

  return [
    `PostgreSQL is not reachable at ${target}.`,
    '',
    'The API server cannot start without a database connection.',
    'If you only started the client (Vite), also start the server:',
    '  npm run dev:server',
    '',
    autoStartHint ? autoStartHint : '',
    dockerHint,
    'Then verify:',
    '  curl http://localhost:8080/health',
  ]
    .filter(line => line !== '')
    .join('\n');
};

const tryInitialize = async (): Promise<void> => {
  await AppDataSource.initialize();
  await AppDataSource.runMigrations();
};

export const initializeDatabase = async (
  log = logger.child({ module: 'Database' }),
): Promise<void> => {
  const parsed = parseDatabaseUrl(config.db.url);
  const target = parsed ? formatDatabaseTarget(parsed) : config.db.url;
  const shouldRetry = parsed !== null && isLocalDatabaseHost(parsed.host);

  const attemptConnect = async (attempt: number): Promise<void> => {
    try {
      await tryInitialize();
      log.info('Database ready, migrations applied');
      return;
    } catch (err) {
      const isLastAttempt = attempt >= DB_INIT_RETRIES;
      if (!isConnectionRefused(err) || !shouldRetry || isLastAttempt) {
        if (isConnectionRefused(err)) {
          const help = buildConnectionHelp(parsed);
          log.fatal('\n' + help);
          throw new DatabaseConnectionError(help);
        }
        throw err;
      }

      log.warn(
        { attempt, maxAttempts: DB_INIT_RETRIES, target },
        'Database connection refused — retrying (local dev DB may still be starting)',
      );
      await sleep(DB_INIT_RETRY_DELAY_MS);
      return attemptConnect(attempt + 1);
    }
  };

  await attemptConnect(1);
};
