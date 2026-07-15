import { describe, expect, it } from 'vitest';

import { formatDatabaseTarget, isLocalDatabaseHost, parseDatabaseUrl } from './databaseUrl';

describe('parseDatabaseUrl', () => {
  it('parses a standard PostgreSQL URL', () => {
    expect(
      parseDatabaseUrl('postgresql://cnv_monitor:changeme@localhost:5432/cnv_monitor'),
    ).toEqual({
      database: 'cnv_monitor',
      host: 'localhost',
      password: 'changeme',
      port: 5432,
      user: 'cnv_monitor',
    });
  });

  it('defaults port to 5432 when omitted', () => {
    expect(parseDatabaseUrl('postgresql://user:pass@localhost/mydb')?.port).toBe(5432);
  });

  it('returns null for invalid URLs', () => {
    expect(parseDatabaseUrl('not-a-url')).toBeNull();
    expect(parseDatabaseUrl('mysql://user:pass@localhost/db')).toBeNull();
  });
});

describe('isLocalDatabaseHost', () => {
  it('detects local hosts', () => {
    expect(isLocalDatabaseHost('localhost')).toBe(true);
    expect(isLocalDatabaseHost('127.0.0.1')).toBe(true);
    expect(isLocalDatabaseHost('::1')).toBe(true);
  });

  it('rejects remote hosts', () => {
    expect(isLocalDatabaseHost('postgres.example.com')).toBe(false);
  });
});

describe('formatDatabaseTarget', () => {
  it('formats host, port, and database', () => {
    const parsed = parseDatabaseUrl('postgresql://user:pass@localhost:5433/mydb');
    expect(parsed).not.toBeNull();
    if (!parsed) {
      throw new Error('expected parsed database url');
    }
    expect(formatDatabaseTarget(parsed)).toBe('localhost:5433/mydb');
  });
});
