import { ConflictError, NotFoundError, ValidationError } from '../errors/index.js';

/**
 * משלים description חסר ל-null מפורש.
 *
 * ההכרעה כאן ולא ב-DB: שדה אופציונלי שנשלח חסר מייצר רשומה בלי המפתח, ואז
 * הלקוח מקבל צורה שונה ל"אותו" אובייקט — פעם עם description ופעם בלעדיו.
 * null הוא ערך תקין בסכמה, ולכן נרמול כאן אינו מפר את החוזה אלא מייצב אותו.
 * אותו נימוק חל על רשומות ותיקות שנכתבו לפני שהשדה היה קיים.
 *
 * @param {object} category
 */
function withDefaults(category) {
  return { ...category, description: category.description ?? null };
}

/**
 * לוגיקת הקטגוריות. אינו מכיר HTTP ואינו נוגע ב-req/res —
 * מקבל קלט נקי, ומחזיר אובייקטים של הדומיין (או זורק שגיאת דומיין).
 *
 * ה-repository מוזרק דרך הפרמטר — כדי שאפשר יהיה להחליף אותו במוק בטסטים.
 *
 * @param {{ categoryRepository: object }} deps
 */
export function createCategoryService({ categoryRepository }) {
  return Object.freeze({
    /**
     * @param {import('../schemas/category.schema.js').CategoryCreateInput} input
     */
    async create(input) {
      const existing = await categoryRepository.findByName(input.name);
      if (existing) throw new ConflictError('CATEGORY_NAME_EXISTS', [{ target: 'body', path: 'name', code: 'CATEGORY_NAME_EXISTS' }]);

      const now = new Date();
      const created = await categoryRepository.create({ ...input, createdAt: now, updatedAt: now });
      return withDefaults(created);
    },

    /**
     * @param {import('../schemas/category.schema.js').CategoryQuery} query
     */
    async list(query) {
      const { page, limit } = query;
      const [rows, total] = await Promise.all([
        categoryRepository.findMany({ page, limit }),
        categoryRepository.count({}),
      ]);
      const items = rows.map(withDefaults);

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
      const category = await categoryRepository.findById(id);
      if (!category) throw new NotFoundError('CATEGORY_NOT_FOUND', [{ target: 'resource', path: '', code: 'CATEGORY_NOT_FOUND' }]);
      return withDefaults(category);
    },

    /**
     * @param {string} id
     * @param {object} changes
     */
    async update(id, changes) {
      // הכלל העסקי נאכף כאן ולא ב-.refine() בסכמה: סכמה שעוטפת ZodEffects
      // אינה ניתנת לגזירה ל-OpenAPI.
      if (Object.keys(changes).length === 0) {
        throw new ValidationError(null, 'CATEGORY_UPDATE_EMPTY');
      }

      const existing = await categoryRepository.findById(id);
      if (!existing) throw new NotFoundError('CATEGORY_NOT_FOUND', [{ target: 'resource', path: '', code: 'CATEGORY_NOT_FOUND' }]);

      if (changes.name && changes.name !== existing.name) {
        const duplicate = await categoryRepository.findByName(changes.name);
        if (duplicate && duplicate.id !== id) throw new ConflictError('CATEGORY_NAME_EXISTS', [{ target: 'body', path: 'name', code: 'CATEGORY_NAME_EXISTS' }]);
      }

      const updated = await categoryRepository.updateById(id, { ...changes, updatedAt: new Date() });
      return withDefaults(updated);
    },

    /** @param {string} id */
    async remove(id) {
      const existing = await categoryRepository.findById(id);
      if (!existing) throw new NotFoundError('CATEGORY_NOT_FOUND', [{ target: 'resource', path: '', code: 'CATEGORY_NOT_FOUND' }]);

      // ה-repository מחזיר את מספר הקריאות שתלויות בקטגוריה.
      // הבדיקה כאן ולא במחיקה עצמה: המחיקה השיורית תתבצע ב-DB, וה-service
      // רק מחליט אם היא מותרת.
      const assignedTickets = await categoryRepository.countTickets(id);
      // details חושף ללקוח *למה* המחיקה נדחתה — כדי שה-UI יסביר למשתמש
      // ולא יראה התנגשות סתומה. countTickets רק הכריע; המספר עצמו לא נחשף.
      if (assignedTickets > 0) throw new ConflictError('CATEGORY_IN_USE', [{ target: 'resource', path: '', code: 'CATEGORY_IN_USE' }]);

      await categoryRepository.deleteById(id);
    },
  });
}
