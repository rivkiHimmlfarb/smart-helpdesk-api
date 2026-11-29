import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../lib/async-handler.js';
import {
  TicketCreateSchema,
  TicketUpdateSchema,
  TicketQuerySchema,
  TicketParamsSchema,
} from '../schemas/ticket.schema.js';

/**
 * נתיבי הקריאות. השכבה הזו מגדירה נתיבים בלבד:
 * שרשור middleware והפניה ל-controller. אין כאן לוגיקה עסקית ואין try/catch —
 * העברת השגיאות ל-next נעשית ב-asyncHandler.
 *
 * @param {{ ticketController: object }} deps
 */
export function createTicketRouter({ ticketController }) {
  const router = Router();

  router.post(
    '/',
    validate({ body: TicketCreateSchema }),
    asyncHandler(ticketController.create),
  );

  router.get(
    '/',
    validate({ query: TicketQuerySchema }),
    asyncHandler(ticketController.list),
  );

  router.get(
    '/:id',
    validate({ params: TicketParamsSchema }),
    asyncHandler(ticketController.getById),
  );

  router.patch(
    '/:id',
    validate({ params: TicketParamsSchema, body: TicketUpdateSchema }),
    asyncHandler(ticketController.update),
  );

  router.delete(
    '/:id',
    validate({ params: TicketParamsSchema }),
    asyncHandler(ticketController.remove),
  );

  return router;
}
