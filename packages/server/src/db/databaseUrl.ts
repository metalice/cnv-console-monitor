export type ParsedDatabaseUrl = {
  database: string;
  host: string;
  password: string;
  port: number;
  user: string;
};

const LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export const parseDatabaseUrl = (url: string): ParsedDatabaseUrl | null => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
      return null;
    }

    const database = parsed.pathname.replace(/^\//, '');
    if (!database || !parsed.hostname) {
      return null;
    }

    return {
      database,
      host: parsed.hostname,
      password: decodeURIComponent(parsed.password),
      port: parsed.port ? Number.parseInt(parsed.port, 10) : 5432,
      user: decodeURIComponent(parsed.username),
    };
  } catch {
    return null;
  }
};

export const isLocalDatabaseHost = (host: string): boolean =>
  LOCALHOST_HOSTS.has(host.toLowerCase());

export const formatDatabaseTarget = (parsed: ParsedDatabaseUrl): string =>
  `${parsed.host}:${parsed.port}/${parsed.database}`;
