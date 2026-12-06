import { ConflictError, NotFoundError, ValidationError } from '../errors/index.js';
import { ERROR_CODES } from '../config/constants.js';
import { TICKET_DEFAULTS } from '../config/constants.js';

/**
 * לוגיקת הקריאות. אינו מכיר HTTP ואינו נוגע ב-req/res —
 * מקבל קלט נקי, ומחזיר אובייקטים של הדומיין (או זורק שגיאת דומיין).
 *
 * ה-repositories מוזרקים דרך הפרמטר — כדי שאפשר יהיה להחליף אותם במוקים בטסטים.
 * categoryRepository הוא רשות: שירות הקריאות מזדקק לו רק כדי לוודא שהקטגוריה
 * שהתבקשה קיימת.
 *
 * @param {{ ticketRepository: object, categoryRepository?: object }} deps
 */
export function createTicketService({ ticketRepository, categoryRepository = null }) {
  /**
   * קטגוריה שאינה קיימת היא 404: המזהה עבר ולידציה מבנית (הוא UUID תקין),
   * ואין בו פגם — המשאב שהוא מפנה אליו פשוט לא נמצא. זו שגיאת התייחסות
   * ולא שגיאת קלט, ולכן 404 ולא 400.
   *
   * ה-details נבנים כאן ולא ב-error handler: הסכמה אינה יודעת לבדוק קיום
   * רשומה, ורק ה-service מדבר עם ה-repository. הם נשלחים ב-404 כדי שהלקוח
   * יידע איזה שדה לתקן.
   *
   * העדפה מפורשת (categoryId == null) ולא !categoryId — כדי שמחרוזת ריקה,
   * שאותה הסכמה כבר דחתה, לא תיפול כאן בשקט במקום לדווח.
   *
   * @param {string|null|undefined} categoryId
   */
  async function assertCategoryExists(categoryId) {
    if (categoryId == null || !categoryRepository) return;

    const category = await categoryRepository.findById(categoryId);
    if (category) return;

    throw new NotFoundError('TICKET_CATEGORY_NOT_FOUND', [
      {
        target: 'reference',
        path: 'categoryId',
        code: ERROR_CODES.NOT_FOUND,
        message: `TICKET_CATEGORY_NOT_FOUND: ${categoryId}`,
      },
    ]);
  }

  return Object.freeze({
    /**
     * יצירת קריאה. status תמיד 'open' ביצירה — הלקוח אינו קובע אותו.
     * @param {import('../schemas/ticket.schema.js').TicketCreateInput} input
     */
    async create(input) {
      const existing = await ticketRepository.findBySubject(input.subject);
      if (existing) throw new ConflictError('TICKET_SUBJECT_EXISTS', [{ target: 'body', path: 'subject', code: 'TICKET_SUBJECT_EXISTS' }]);

      await assertCategoryExists(input.categoryId);

      const now = new Date();
      return ticketRepository.create({
        ...input,
        status: TICKET_DEFAULTS.STATUS,
        createdAt: now,
        updatedAt: now,
      });
    },

    /**
     * @param {import('../schemas/ticket.schema.js').TicketQuery} query
     */
    async list(query) {
      const { status, page, limit } = query;
      const [items, total] = await Promise.all([
        ticketRepository.findMany({ status, page, limit }),
        ticketRepository.count(status ? { status } : {}),
      ]);

      return {
        items,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 0,
        },
      };
    },

    /** @param {string} id */
    async getById(id) {
      const ticket = await ticketRepository.findById(id);
      if (!ticket) throw new NotFoundError('TICKET_NOT_FOUND', [{ target: 'resource', path: '', code: 'TICKET_NOT_FOUND' }]);
      return ticket;
    },

    /**
     * עדכון לפי מזהה.
     * @param {string} id
     * @param {object} changes
     */
    async update(id, changes) {
      // הכלל העסקי נאכף כאן ולא ב-.refine() בסכמה: סכמה שעוטפת ZodEffects
      // אינה ניתנת לגזירה ל-OpenAPI.
      if (Object.keys(changes).length === 0) {
        throw new ValidationError(null, 'TICKET_UPDATE_EMPTY');
      }

      const existing = await ticketRepository.findById(id);
      if (!existing) throw new NotFoundError('TICKET_NOT_FOUND', [{ target: 'resource', path: '', code: 'TICKET_NOT_FOUND' }]);

      if (changes.subject && changes.subject !== existing.subject) {
        const duplicate = await ticketRepository.findBySubject(changes.subject);
        if (duplicate && duplicate.id !== id) throw new ConflictError('TICKET_SUBJECT_EXISTS', [{ target: 'body', path: 'subject', code: 'TICKET_SUBJECT_EXISTS' }]);
      }

      await assertCategoryExists(changes.categoryId);

      return ticketRepository.updateById(id, { ...changes, updatedAt: new Date() });
    },

    /** @param {string} id */
    async remove(id) {
      const existing = await ticketRepository.findById(id);
      if (!existing) throw new NotFoundError('TICKET_NOT_FOUND', [{ target: 'resource', path: '', code: 'TICKET_NOT_FOUND' }]);

      await ticketRepository.deleteById(id);
    },
  });
}
