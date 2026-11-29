import { HTTP_STATUS } from '../config/constants.js';

/**
 * שכבת הבקרה: מתרגמת HTTP↔שירות.
 * אינה מכילה לוגיקה עסקית, אינה נוגעת ב-DB, ואינה בונה שגיאות —
 * שגיאה נזרקת מה-service ומתורגמת ל-HTTP ב-middleware של השגיאות.
 *
 * @param {{ ticketService: object }} deps
 */
export function createTicketController({ ticketService }) {
  return Object.freeze({
    /** POST /tickets */
    async create(req, res) {
      const ticket = await ticketService.create(req.body);
      res.status(HTTP_STATUS.CREATED).json(ticket);
    },

    /** GET /tickets */
    async list(req, res) {
      const result = await ticketService.list(req.query);
      res.status(HTTP_STATUS.OK).json(result);
    },

    /** GET /tickets/:id */
    async getById(req, res) {
      const ticket = await ticketService.getById(req.params.id);
      res.status(HTTP_STATUS.OK).json(ticket);
    },

    /** PATCH /tickets/:id */
    async update(req, res) {
      const ticket = await ticketService.update(req.params.id, req.body);
      res.status(HTTP_STATUS.OK).json(ticket);
    },

    /** DELETE /tickets/:id */
    async remove(req, res) {
      await ticketService.remove(req.params.id);
      res.status(HTTP_STATUS.NO_CONTENT).send();
    },
  });
}
