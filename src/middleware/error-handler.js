import { ZodError } from 'zod';
import { AppError, InternalError } from '../errors/index.js';
import { ERROR_CODES, HTTP_STATUS } from '../config/constants.js';
import { config } from '../config/index.js';
import { logger } from '../lib/logger.js';

/** שגיאות Express/body-parser שאינן AppError אך יש להן קוד HTTP משלהן */
const HTTP_ERROR_STATUSES = new Set([400, 401, 403, 404, 409, 422, 429]);

/**
 * האם לצרף פירוט פנימי (debug) לתגובת 500.
 *
 * ברירת המחדל נקבעת בזמן ייבוא הקובץ, לכן פרמטר ולא קריאה ל-config בתוך
 * ה-middleware — כך אפשר להזריק התנהגות אחרת בלי לשנות משתני סביבה גלובליים
 * (config קפוא ב-Object.freeze, ושינוי process.env אחרי הייבוא לא משפיע).
 * @type {() => boolean}
 */
const defaultShouldExposeDebug = () => config.isDevelopment;

/** הופך אובייקט שגיאה כללי לשגיאת AppError מתאימה */
function normalize(err) {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) {
    return new AppError(
      ERROR_CODES.VALIDATION_FAILED,
      HTTP_STATUS.BAD_REQUEST,
      'VALIDATION_FAILED',
      err.issues.map((issue) => ({
        path: issue.path.join('.'),
        code: issue.code,
        message: issue.message,
      })),
    );
  }

  // שגיאה שמקורה ב-body-parser (למשל JSON שבור)
  if (err?.type === 'entity.parse.failed') {
    return new AppError(ERROR_CODES.VALIDATION_FAILED, HTTP_STATUS.BAD_REQUEST, 'INVALID_JSON');
  }

  // שגיאה עם status תקין שהגיעה מספרייה חיצונית
  if (err?.status && HTTP_ERROR_STATUSES.has(err.status)) {
    return new AppError(ERROR_CODES.INTERNAL, err.status, err.message);
  }

  return new InternalError(err?.message, { originalName: err?.name });
}

/**
 * יוצר את ה-middleware שמתרגם שגיאות לתגובת HTTP.
 *
 * Express מזהה error handler לפי ארבעת הפרמטרים, ולכן זו factory שמחזירה
 * פונקציה בעלת ארבעה פרמטרים — ולא פונקציה שמקבלת חמישה.
 *
 * @param {{ shouldExposeDebug?: () => boolean }} [options]
 * @returns {import('express').ErrorRequestHandler}
 */
export function createErrorHandler({ shouldExposeDebug = defaultShouldExposeDebug } = {}) {
  return function errorHandler(err, req, res, next) {
    return handleError(err, req, res, next, shouldExposeDebug);
  };
}

/**
 * ה-error handler בהרכבה ברירת-המחדל. app.js צורך את זה.
 * טסטים שבודקים התנהגות שונה יוצרים instance משלהם דרך createErrorHandler.
 */
export const errorHandler = createErrorHandler();

/**
 * הלוגיקה עצמה. מופרדת מה-middleware כדי שקביעת חשיפת ה-debug תהיה
 * תלויה-הזרקה ולא תיקרא ממשתנה מודול.
 *
 * @param {() => boolean} shouldExposeDebug
 */
function handleError(err, req, res, next, shouldExposeDebug) {
  const appError = normalize(err);

  // שגיאה לא צפויה נרשמת כ-error עם stack; שגיאה צפויה כ-warn בלי stack
  const logFn = appError.httpStatus >= HTTP_STATUS.INTERNAL ? logger.error : logger.warn;
  logFn(`${req.method} ${req.originalUrl} → ${appError.httpStatus}`, {
    code: appError.code,
    message: appError.message,
    details: appError.details,
    stack: appError.isOperational ? undefined : appError.stack,
  });

  const body = {
    error: {
      code: appError.code,
      message: appError.code, // הודעה כלל-מערכתית; ההודעה למשתמש נקבעת בצד הלקוח
    },
  };

  // פירוט מוחזר ללקוח רק כשהשגיאה מצפה מהלקוח לתקן משהו:
  // VALIDATION_FAILED (קלט פסול), NOT_FOUND (הפניה למשאב שאינו קיים)
  // ו-CONFLICT (איזו התנגשות בדיוק, למשל כפילות כותרת).
  // בשאר השגיאות details הוא מידע פנימי ללוגר ואסור שיחשוף את המבנה הפנימי.
  // הערה: VALIDATION_FAILED גם מוחזר משגיאת ValidationError של ה-service
  // (למשל UPDATE ריק) — שם ה-details הם פרטי ולידציה, לא מידע פנימי.
  const CLIENT_FACING_DETAILS = new Set([
    ERROR_CODES.VALIDATION_FAILED,
    ERROR_CODES.NOT_FOUND,
    ERROR_CODES.CONFLICT,
  ]);
  if (appError.details && CLIENT_FACING_DETAILS.has(appError.code)) {
    body.error.details = appError.details;
  }

  // שגיאה לא צפויה: אין לחשוף את הודעה הפנימית ללקוח
  if (appError.httpStatus >= HTTP_STATUS.INTERNAL) {
    body.error.code = ERROR_CODES.INTERNAL;
    body.error.message = ERROR_CODES.INTERNAL;
    if (shouldExposeDebug()) {
      body.error.debug = { message: appError.message, stack: appError.stack };
    }
  }

  // אם כבר נשלחו כותרות (למשל שגיאה בזמן streaming) — מחזירים לטיפול ברירת-המחדל של Express
  if (res.headersSent) return next(err);

  res.status(appError.httpStatus).json(body);
}
