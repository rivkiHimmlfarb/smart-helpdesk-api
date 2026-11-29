import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';

import { config } from './config/index.js';
import { createContainer } from './container.js';
import { createApiRouter } from './routes/index.js';
import { getDbClient } from './lib/db.js';
import { notFound } from './middleware/not-found.js';
import { errorHandler } from './middleware/error-handler.js';
import { buildOpenApiDocument } from './docs/openapi.js';

/**
 * מרכיב את אפליקציית Express. אינו מפעיל האזנה לפורט —
 * כך ניתן לייבא אותו בטסטים בלי לפתוח סוקט.
 *
 * @param {{ db?: object }} [deps] ניתן להזריק לקוח DB חלופי (למשל בטסטים)
 */
export function createApp({ db } = {}) {
  const container = createContainer({ db: db ?? getDbClient() });
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  if (config.corsOrigins.length > 0) {
    app.use(cors({ origin: config.corsOrigins, credentials: true }));
  }

  // תיעוד ה-API — נגזר מהסכמות
  const openApiDocument = buildOpenApiDocument();
  app.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

  app.use('/api', createApiRouter({ controllers: container.controllers }));

  // חייבים להיות אחרונים, ובסדר הזה
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
