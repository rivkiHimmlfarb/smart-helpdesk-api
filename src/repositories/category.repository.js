import { createBaseRepository } from './base.repository.js';
import { LIMITS } from '../config/constants.js';

/**
 * גישה לנתוני הקטגוריות. כל שאילתה שקשורה לקטגוריות חיה כאן בלבד.
 * אין כאן לוגיקה עסקית — רק מיפוי בין הבקשה ל-DB ובחזרה.
 *
 * @param {{ db: object }} deps
 */
export function createCategoryRepository({ db }) {
  const { execute } = createBaseRepository({ db, table: 'categories' });

  return Object.freeze({
    /** @param {string} id */
    findById: (id) => execute('findById', 'categories', () => db.categories.findOne({ id })),

    /**
     * שם הקטגוריה ייחודי. ההשוואה לפי name בלבד — כמו findBySubject בקריאות.
     * @param {string} name
     */
    findByName: (name) =>
      execute('findByName', 'categories', () => db.categories.findOne({ name })),

    /** @param {{ page?: number, limit?: number }} filter */
    findMany: ({ page = LIMITS.PAGE_MIN, limit = LIMITS.PAGE_SIZE_DEFAULT } = {}) =>
      execute('findMany', 'categories', () => {
        const offset = (page - 1) * limit;
        return db.categories.findMany({ where: {}, limit, offset });
      }),

    /** @param {object} filter */
    count: (filter = {}) => execute('count', 'categories', () => db.categories.count(filter)),

    /**
     * מספר הקריאות שמשויכות לקטגוריה — שאילתה על טבלת tickets.
     * היא חיה כאן ולא ב-service: ה-service אינו כותב שאילתות ואינו נוגע ב-DB,
     * והוא רק מחליט מה מותר לעשות עם המספר הזה.
     * @param {string} id
     */
    countTickets: (id) =>
      execute('countTickets', 'tickets', () => db.tickets.count({ categoryId: id })),

    /** @param {object} data */
    create: (data) => execute('create', 'categories', () => db.categories.insert(data)),

    /**
     * עדכון לפי מזהה. מחזיר null אם לא נמצא — לא זורק.
     * @param {string} id
     * @param {object} changes
     */
    updateById: (id, changes) =>
      execute('updateById', 'categories', () => db.categories.update({ id }, changes)),

    /** @param {string} id */
    deleteById: (id) =>
      execute('deleteById', 'categories', () => db.categories.delete({ id })),
  });
}
