import { z } from 'zod';

/** מזהה משאב — UUID. אין להשתמש ב-z.number() למזהים. */
export const IdSchema = z.string().uuid().describe('מזהה ייחודי');

/** מבנה אחיד לתגובת שגיאה */
export const ErrorSchema = z
  .object({
    error: z
      .object({
        code: z.string().describe('קוד שגיאה עסקי'),
        message: z.string().describe('הודעת שגיאה'),
        details: z
          .array(
            z
              .object({
                // body | query | params | reference — reference מסמן שדה שמפנה
                // למשאב אחר (למשל categoryId) שאינו קיים במערכת
                target: z.string().optional(),
                path: z.string(),
                code: z.string(),
                message: z.string(),
              })
              // סכמה סגורה גם כאן: בלי strict, שדה זר בתוך פריט details
              // נבלע בשקט. הכלל ב-CLAUDE.md §4.1 חל על כל אובייקט בסכמה.
              .strict(),
          )
          .optional()
          .describe('פירוט שגיאות ולידציה'),
      })
      .strict(),
  })
  .strict();

/** פרמטרים משותפים לשאילתות מרובות-רשומות */
export const PageQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1).describe('מספר עמוד'),
    limit: z.coerce.number().int().min(1).max(100).default(20).describe('פריטים בעמוד'),
  })
  .strict();

export const PageMetaSchema = z
  .object({
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    total: z.number().int().min(0),
    totalPages: z.number().int().min(0),
  })
  .strict();

/** מעטפת אחידה לתגובת רשימה */
export const paginated = (itemSchema) =>
  z
    .object({
      items: z.array(itemSchema),
      meta: PageMetaSchema,
    })
    .strict();
