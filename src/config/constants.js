/**
 * קבועים ללא-קסם: סטטוסים, קודי שגיאה וגבולות.
 * אין להשתמש במחרוזות או במספרים גולמיים במקום הערכים שמכאן.
 */

/** קודי שגיאה עסקיים. ממופים ל-HTTP ב-middleware/error-handler.js */
export const ERROR_CODES = Object.freeze({
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL: 'INTERNAL',
});

/** קודי HTTP — כדי שלא יופיעו מספרים גולמיים בשכבות */
export const HTTP_STATUS = Object.freeze({
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL: 500,
});

/** גבולות משותפים לוולידציה */
export const LIMITS = Object.freeze({
  PAGE_MIN: 1,
  PAGE_SIZE_DEFAULT: 20,
  PAGE_SIZE_MAX: 100,
});

/** ערכים שנקבעים ב-service ולא מתקבלים מהלקוח */
export const TICKET_DEFAULTS = Object.freeze({
  STATUS: 'open',
});
