import { RepositoryError } from './errors.js';
import { logger } from '../lib/logger.js';

/**
 * בסיס ל-repositories: מבצע את השאילתה, ומתרגם כל שגיאה ל-RepositoryError
 * עם שם הפעולה — כדי שהלוג יהיה ניתן לאיתור בלי לחשוף את פרטי ה-DB לשכבות מעל.
 *
 * ה-repository אינו מכיר HTTP, req/res, ואינו מכיל לוגיקה עסקית.
 *
 * @param {{ db: object, table: string }} deps
 */
export function createBaseRepository({ db, table }) {
  /**
   * מריץ פעולה מול ה-DB עם טיפול אחיד בשגיאות.
   *
   * הקריאה היא תמיד בצורה execute(operation, sourceTable, fn):
   * ה-repository של הקטגוריות קורא מהטבלה של עצמו אך סופר רשומות בטבלת
   * tickets בשביל הבדיקה העסקית, ושם הפעולה בלוג חייב לשקף את הטבלה האמיתית
   * שאליה פנתה השאילתה — אחרת הלוג מטעה.
   *
   * @param {string} operation שם הפעולה, למשל 'findById'
   * @param {string} sourceTable הטבלה שאליה פונה הפעולה
   * @param {() => Promise<any>} fn הפעולה עצמה
   */
  async function execute(operation, sourceTable, fn) {
    try {
      return await fn();
    } catch (err) {
      const fullOperation = `${sourceTable}.${operation}`;
      logger.error('Repository operation failed', {
        operation: fullOperation,
        message: err?.message,
      });
      throw new RepositoryError(err?.message ?? 'repository failure', {
        code: RepositoryError.isUniqueViolation(err) ? 'CONFLICT' : 'INTERNAL',
        operation: fullOperation,
        cause: err,
      });
    }
  }

  return Object.freeze({ execute, table, db });
}
