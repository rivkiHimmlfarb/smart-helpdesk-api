import { createApp } from './app.js';
import { config } from './config/index.js';
import { closeDbClient } from './lib/db.js';
import { logger } from './lib/logger.js';

/**
 * נקודת הכניסה: אתחול, האזנה לפורט וכיבוי מסודר.
 * אין כאן לוגיקה עסקית — רק הרצה.
 */
const app = createApp();

const server = app.listen(config.PORT, () => {
  logger.info('Server started', {
    port: config.PORT,
    env: config.NODE_ENV,
    docs: `http://localhost:${config.PORT}/docs`,
  });
});

/** כיבוי מסודר: מפסיקים לקבל בקשות חדשות וממתינים לאלה שבאוויר */
function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down`);

  const forceExit = setTimeout(() => {
    logger.error('Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close((err) => {
    clearTimeout(forceExit);
    if (err) {
      logger.error('Error during shutdown', { message: err.message });
      process.exit(1);
    }
    // סגירת ה-DB משחררת את הקובץ. חובה לפני יציאה — אחרת קובץ SQLite
    // עשוי להישאר נעול, והפעלה הבאה תיכשל.
    closeDbClient();
    logger.info('Server closed');
    process.exit(0);
  });
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => shutdown(signal));
}

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', { reason: reason instanceof Error ? reason.message : reason });
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { message: err.message, stack: err.stack });
  shutdown('uncaughtException');
});
