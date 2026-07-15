import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';

import '../config';

import { isLocalDatabaseHost, parseDatabaseUrl, type ParsedDatabaseUrl } from '../db/databaseUrl';

const DEFAULT_DATABASE_URL = 'postgresql://cnv_monitor:changeme@localhost:5432/cnv_monitor';
const CONTAINER_NAME = 'cnv-monitor-postgres';
const VOLUME_NAME = 'cnv-monitor-postgres-data';
const STARTUP_TIMEOUT_MS = 30_000;
const STARTUP_POLL_MS = 500;

const log = (message: string): void => {
  process.stdout.write(`[dev:db] ${message}\n`);
};

const warn = (message: string): void => {
  process.stderr.write(`[dev:db] ${message}\n`);
};

const sleep = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms);
  });

const isPortOpen = (host: string, port: number): Promise<boolean> =>
  new Promise(resolve => {
    const socket = net.createConnection({ host, port });
    const done = (isOpen: boolean): void => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(isOpen);
    };

    socket.setTimeout(1_000);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });

const waitForPort = async (host: string, port: number): Promise<boolean> => {
  const poll = async (deadline: number): Promise<boolean> => {
    if (Date.now() >= deadline) {
      return false;
    }
    if (await isPortOpen(host, port)) {
      return true;
    }
    await sleep(STARTUP_POLL_MS);
    return poll(deadline);
  };

  return poll(Date.now() + STARTUP_TIMEOUT_MS);
};

const findDockerBinary = (): string | null => {
  if (fs.existsSync('/usr/local/bin/docker')) {
    return '/usr/local/bin/docker';
  }
  if (fs.existsSync('/opt/homebrew/bin/docker')) {
    return '/opt/homebrew/bin/docker';
  }
  if (fs.existsSync('/usr/bin/docker')) {
    return '/usr/bin/docker';
  }
  if (fs.existsSync('/usr/local/bin/podman')) {
    return '/usr/local/bin/podman';
  }
  if (fs.existsSync('/opt/homebrew/bin/podman')) {
    return '/opt/homebrew/bin/podman';
  }
  if (fs.existsSync('/usr/bin/podman')) {
    return '/usr/bin/podman';
  }
  return null;
};

const runDocker = (dockerBinary: string, args: string[]): string => {
  const result = spawnSync(dockerBinary, args, { encoding: 'utf8' });
  if (result.status !== 0) {
    const details = (result.stderr || result.stdout || '').trim();
    throw new Error(details || `docker ${args.join(' ')} failed`);
  }
  return (result.stdout || '').trim();
};

const containerExists = (dockerBinary: string): boolean => {
  const output = runDocker(dockerBinary, [
    'ps',
    '-a',
    '--filter',
    `name=^/${CONTAINER_NAME}$`,
    '--format',
    '{{.Names}}',
  ]);
  return output.split('\n').some(line => line.trim() === CONTAINER_NAME);
};

const startExistingContainer = (dockerBinary: string): void => {
  log(`Starting existing container "${CONTAINER_NAME}"...`);
  runDocker(dockerBinary, ['start', CONTAINER_NAME]);
};

const createContainer = (dockerBinary: string, parsed: ParsedDatabaseUrl): void => {
  log(`Creating local PostgreSQL container "${CONTAINER_NAME}"...`);
  runDocker(dockerBinary, [
    'run',
    '-d',
    '--name',
    CONTAINER_NAME,
    '-e',
    `POSTGRES_USER=${parsed.user}`,
    '-e',
    `POSTGRES_PASSWORD=${parsed.password}`,
    '-e',
    `POSTGRES_DB=${parsed.database}`,
    '-e',
    'PGDATA=/var/lib/postgresql/data/pgdata',
    '-p',
    `${parsed.port}:5432`,
    '-v',
    `${VOLUME_NAME}:/var/lib/postgresql/data`,
    'postgres:16-alpine',
  ]);
};

const main = async (): Promise<void> => {
  if (process.env.AUTO_START_POSTGRES === 'false') {
    log('AUTO_START_POSTGRES=false — skipping local database bootstrap');
    return;
  }

  const databaseUrl = process.env.DATABASE_URL || DEFAULT_DATABASE_URL;
  const parsed = parseDatabaseUrl(databaseUrl);
  if (!parsed) {
    warn(`Could not parse DATABASE_URL — skipping auto-start (${databaseUrl})`);
    return;
  }

  if (!isLocalDatabaseHost(parsed.host)) {
    log(`DATABASE_URL points to remote host "${parsed.host}" — skipping auto-start`);
    return;
  }

  if (await isPortOpen(parsed.host, parsed.port)) {
    log(`PostgreSQL already reachable at ${parsed.host}:${parsed.port}`);
    return;
  }

  const dockerBinary = findDockerBinary();
  if (!dockerBinary) {
    warn('Docker/Podman not found — cannot auto-start PostgreSQL.');
    warn('Install Docker or start PostgreSQL manually, then rerun npm run dev:server');
    return;
  }

  try {
    if (containerExists(dockerBinary)) {
      startExistingContainer(dockerBinary);
    } else {
      createContainer(dockerBinary, parsed);
    }
  } catch (err) {
    warn(
      `Failed to start PostgreSQL container: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exitCode = 1;
    return;
  }

  const ready = await waitForPort(parsed.host, parsed.port);
  if (!ready) {
    warn(`Timed out waiting for PostgreSQL at ${parsed.host}:${parsed.port}`);
    process.exitCode = 1;
    return;
  }

  log(`PostgreSQL is ready at ${parsed.host}:${parsed.port}/${parsed.database}`);
};

void main();
