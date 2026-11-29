import { ValidationError } from '../errors/index.js';

/** חלקי הבקשה הנתמכים */
const TARGETS = ['body', 'query', 'params'];

/**
 * מחליף מאפיין של req גם אם הוא מוגדר כ-getter לקריאה בלבד.
 * ב-Express 5 גם req.query וגם req.params הם getters כאלה.
 */
function replaceReadonly(target, key, value) {
  try {
    target[key] = value;
    if (target[key] === value) return;
  } catch {
    // נפילה ל-defineProperty עבור getter ללא setter
  }
  Object.defineProperty(target, key, { value, writable: true, configurable: true });
}

/**
 * יוצר middleware שמאמת את חלקי הבקשה מול סכמות Zod
 * ומחליף את הערך המקורי בתוצאה המפורשת (כולל ברירות מחדל ו-coerce).
 *
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validate(schemas) {
  for (const key of Object.keys(schemas)) {
    if (!TARGETS.includes(key)) {
      throw new Error(`validate: unknown target "${key}"`);
    }
  }

  return function validateRequest(req, _res, next) {
    const details = [];
    /** @type {Record<string, unknown>} */
    const parsed = {};

    for (const [target, schema] of Object.entries(schemas)) {
      // ב-Express 5, req.query ו-req.params הם getters לקריאה בלבד
      const source = TARGETS.includes(target) ? Object.create(req[target] ?? null) : req[target];
      const result = schema.safeParse(source);

      if (result.success) {
        parsed[target] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({
            target,
            path: issue.path.join('.'),
            code: issue.code,
            message: issue.message,
          });
        }
      }
    }

    if (details.length > 0) {
      return next(new ValidationError(details, 'request validation failed'));
    }

    for (const [target, value] of Object.entries(parsed)) {
      if (req[target] !== value) replaceReadonly(req, target, value);
    }

    next();
  };
}
