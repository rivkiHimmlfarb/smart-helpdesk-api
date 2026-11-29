import { createBaseRepository } from './base.repository.js';
import { LIMITS } from '../config/constants.js';

/**
 * גישה לנתוני הקריאות. כל שאילתה שקשורה לקריאות חיה כאן בלבד.
 * אין כאן לוגיקה עסקית — רק מיפוי בין הבקשה ל-DB ובחזרה.
 *
 * @param {{ db: object }} deps
 */
export function createTicketRepository({ db }) {
  const { execute } = createBaseRepository({ db, table: 'tickets' });

  return Object.freeze({
    /** @param {string} id */
    findById: (id) => execute('findById', 'tickets', () => db.tickets.findOne({ id })),

    /** @param {string} subject */
    findBySubject: (subject) =>
      execute('findBySubject', 'tickets', () => db.tickets.findOne({ subject })),

    /**
     * @param {{ status?: string, page?: number, limit?: number }} filter
     */
    findMany: ({ status, page = LIMITS.PAGE_MIN, limit = LIMITS.PAGE_SIZE_DEFAULT } = {}) =>
      execute('findMany', 'tickets', () => {
        const where = status ? { status } : {};
        const offset = (page - 1) * limit;
        return db.tickets.findMany({ where, limit, offset });
      }),

    /** @param {object} filter */
    count: (filter = {}) => execute('count', 'tickets', () => db.tickets.count(filter)),

    /** @param {object} data */
    create: (data) => execute('create', 'tickets', () => db.tickets.insert(data)),

    /**
     * עדכון לפי מזהה. מחזיר null אם לא נמצא — לא זורק.
     * @param {string} id
     * @param {object} changes
     */
    updateById: (id, changes) =>
      execute('updateById', 'tickets', () => db.tickets.update({ id }, changes)),

    /** @param {string} id */
    deleteById: (id) => execute('deleteById', 'tickets', () => db.tickets.delete({ id })),
  });
}
