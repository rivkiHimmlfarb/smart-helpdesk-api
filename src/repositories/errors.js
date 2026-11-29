import { ERROR_CODES } from '../config/constants.js';

/**
 * שגיאה פנימית של שכבת הנתונים.
 * ה-repository מתרגם שגיאות דרייבר/DB לשגיאה הזו, כדי ששכבות מעליו
 * לא יצטרכו להכיר קודי שגיאה של מסד נתונים כלשהו.
 *
 * ה-service הוא שמתרגם אותה לשגיאת דומיין (ConflictError/NotFoundError).
 */
export class RepositoryError extends Error {
  /**
   * @param {string} message סיבה פנימית ללוגר
   * @param {object} [options]
   * @param {string} [options.code]    אחד מ-ERROR_CODES, אם ידוע
   * @param {string} [options.operation] שם הפעולה, למשל 'tickets.create'
   * @param {Error}  [options.cause]   השגיאה המקורית מהדרייבר
   */
  constructor(message, { code = ERROR_CODES.INTERNAL, operation, cause } = {}) {
    super(message, { cause });
    this.name = 'RepositoryError';
    this.code = code;
    this.operation = operation;
  }

  /** נוצרת ע"י repository כשהייצור מתנגש במגבלת ייחודיות */
  static isUniqueViolation(err) {
    return err?.code === '23505' || err?.code === 'SQLITE_CONSTRAINT';
  }
}
