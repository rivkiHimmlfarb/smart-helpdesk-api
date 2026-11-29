import { Router } from 'express';
import { HTTP_STATUS } from '../config/constants.js';
import { createTicketRouter } from './ticket.routes.js';
import { createCategoryRouter } from './category.routes.js';

/**
 * ראוטר ראשי תחת /api.
 * כל ראוטר של משאב מורכב כאן ומקבל את ה-controller שלו מה-container.
 *
 * @param {{ controllers: object }} deps
 */
export function createApiRouter({ controllers }) {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.status(HTTP_STATUS.OK).json({ status: 'ok' });
  });

  router.use('/tickets', createTicketRouter({ ticketController: controllers.tickets }));
  router.use('/categories', createCategoryRouter({ categoryController: controllers.categories }));

  return router;
}
