import { NotFoundError } from '../errors/index.js';

/**
 * נתפס אחרי כל הנתיבים: בקשה שלא נמצאה לה route הופכת לשגיאה רגילה,
 * כדי שטיפול השגיאות ייצר תגובה אחידה במקום HTML ברירת-מחדל של Express.
 */
export function notFound(req, _res, next) {
  next(new NotFoundError(`ROUTE_NOT_FOUND: ${req.method} ${req.originalUrl}`));
}
