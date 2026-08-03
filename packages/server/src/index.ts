import 'reflect-metadata';

import { initializeDatabase } from './db/initDatabase';
import { config } from './config';
import { logger } from './logger';
import { pollReportPortal } from './poller';

const log = logger.child({ module: 'Main' });

const main = async (): Promise<void> => {
  log.info('Initializing database...');
  await initializeDatabase(log);

  log.info({ project: config.reportportal.project, url: config.reportportal.url }, 'Configuration');

  try {
    await pollReportPortal(24, true, Date.now());

    log.info('Poll cycle complete');
    process.exit(0);
  } catch (err) {
    log.fatal({ err }, 'Fatal error');
    process.exit(1);
  }
};

void main();
