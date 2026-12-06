import { ERROR_CODES, HTTP_STATUS } from '../config/constants.js';

/**
 * שגיאת בסיס לדומיין. ה-services זורקים שגיאות כאלה,
 * וה-middleware של טיפול השגיאות מתרגם אותן לתגובת HTTP.
 *
 * ה-service לא יודע ולא צריך לדעת איזה קוד HTTP יוחזר —
 * הוא בוחר רק את *סוג* השגיאה.
 */
export class AppError extends Error {
  /**
   * @param {string} code      אחד מ-ERROR_CODES
   * @param {number} httpStatus קוד ה-HTTP שיוחזר ללקוח
   * @param {string} [message]  הודעה פנימית ללוגר (לא נחשפת ללקוח)
   * @param {object} [details]  מידע נוסף ללוג (לא נחשף ללקוח)
   */
  constructor(code, httpStatus, message, details = null) {
    super(message ?? code);
    this.name = new.target.name;
    this.code = code;
    this.httpStatus = httpStatus;
    /** @type {object|null} */
    this.details = details;
    /** שגיאה צפויה = חלק מהתנהגות התקינה, לא באג */
    this.isOperational = true;
    Error.captureStackTrace?.(this, new.target);
  }
}

/**
 * 400 — הקלט תקין מבחינת סכימה אך פסול עסקית.
 *
 * החתימה מקבלת `details` בלבד. אין פרמטר `message` ראשון, כי אחרת
 * קריאה כמו `new ValidationError('VALIDATION_FAILED', details)` נראית
 * כאילו היא מעבירה קוד — והוא נקבע מבפנים ממילא.
 * ההודעה ללוגר נגזרת מהקוד; הפרטים עוברים ב-`details`.
 *
 * @param {Array<object>} [details] פירוט שגיאות הוולידציה (מוחזר ללקוח)
 * @param {string} [reason]         סיבה פנימית ללוגר
 */
export class ValidationError extends AppError {
  constructor(details = null, reason = null) {
    super(ERROR_CODES.VALIDATION_FAILED, HTTP_STATUS.BAD_REQUEST, reason, details);
  }
}

/** 401 — אין זהות מאומתת */
export class UnauthorizedError extends AppError {
  constructor(message) {
    super(ERROR_CODES.UNAUTHORIZED, HTTP_STATUS.UNAUTHORIZED, message);
  }
}

/** 403 — יש זהות אך אין הרשאה */
export class ForbiddenError extends AppError {
  constructor(message) {
    super(ERROR_CODES.FORBIDDEN, HTTP_STATUS.FORBIDDEN, message);
  }
}

/**
 * 404 — המשאב לא נמצא.
 *
 * מקבל `details` אופציונלי: כשהמשאב החסר הוא הפניה משדה בקלט (כמו categoryId),
 * הלקוח צריך לדעת איזה שדה לתקן. ה-error handler חושף details ל-404 בדיוק
 * בשביל המקרה הזה.
 *
 * @param {string} message סיבה פנימית ללוגר
 * @param {Array<object>} [details] פירוט השדות שההפניה שלהם אינה קיימת
 */
export class NotFoundError extends AppError {
  constructor(message, details = null) {
    super(ERROR_CODES.NOT_FOUND, HTTP_STATUS.NOT_FOUND, message, details);
  }
}

/**
 * 409 — התנגשות עם מצב קיים (כפילות, גרסה לא מעודכנת).
 *
 * מקבל `details` אופציונלי כמו NotFoundError: כשהמהות של ההתנגשות משנה ללקוח
 * (למשל כפילות כותרת מול התנגשות אחרת), ה-error handler חושף הפנייה מדויקת.
 *
 * @param {string} message סיבה פנימית ללוגר
 * @param {Array<object>} [details] פירוט השדות/המשאב שהתנגשו
 */
export class ConflictError extends AppError {
  constructor(message, details = null) {
    super(ERROR_CODES.CONFLICT, HTTP_STATUS.CONFLICT, message, details);
  }
}

/** 500 — תקלה לא צפויה. לא חשופה ללקוח */
export class InternalError extends AppError {
  constructor(message, details) {
    super(ERROR_CODES.INTERNAL, HTTP_STATUS.INTERNAL, message, details);
    this.isOperational = false;
  }
}
