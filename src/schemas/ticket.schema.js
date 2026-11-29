import { z } from 'zod';
import { IdSchema, PageQuerySchema, PageMetaSchema } from './common.schema.js';

/** סטטוסי קריאה — enum ולא מחרוזת חופשית */
export const TICKET_STATUSES = Object.freeze(['open', 'in_progress', 'resolved']);

/** דחיפות — enum ולא מחרוזת חופשית */
export const TICKET_PRIORITIES = Object.freeze(['low', 'medium', 'high']);

export const TicketStatusSchema = z.enum(TICKET_STATUSES);
export const TicketPrioritySchema = z.enum(TICKET_PRIORITIES);

/** ברירת המחדל של הדחיפות. מגיעה לכאן ולא נכתבת כערך גולמי בסכמה. */
export const TICKET_PRIORITY_DEFAULT = 'medium';

/**
 * סכמת הבסיס. כל שדה מוגדר כאן פעם אחת בלבד;
 * סכמות היצירה והעדכון נגזרות ממנה ולא משכפלות שדות.
 */
export const TicketBaseSchema = z.object({
  subject: z.string().min(3).max(120).describe('כותרת הקריאה'),
  body: z.string().min(1).max(5000).describe('תוכן הקריאה'),
  priority: TicketPrioritySchema.describe('דחיפות'),
  status: TicketStatusSchema.describe('סטטוס'),
  assigneeId: IdSchema.nullable().optional().describe('מזהה המטפל'),
  categoryId: IdSchema.nullable().optional().describe('מזהה הקטגוריה'),
});

/**
 * שדות שהלקוח מספק ביצירה.
 *
 * status נקבע ב-service ולא מתקבל מהלקוח, ולכן הוא מושמט כאן — סטטוס התחלתי
 * תמיד open. priority לעומת זאת מתקבל, עם ברירת מחדל medium: .default()
 * מחזיר ערך מפורש גם כשהשדה חסר, ולכן ה-service מקבל קלט מלא ואחיד.
 */
export const TicketCreateSchema = TicketBaseSchema.omit({ status: true })
  .extend({ priority: TicketPrioritySchema.default(TICKET_PRIORITY_DEFAULT) })
  .strict();

/**
 * עדכון — כל השדות אופציונליים.
 *
 * אין כאן .refine() שדורש לפחות שדה אחד: refine עוטף את הסכמה ב-ZodEffects,
 * ו-zod-to-openapi אינו יודע להמיר ZodEffects לסכמה ב-OpenAPI. הכלל העסקי
 * "עדכון ריק נדחה" נאכף ב-service, שם הוא גם נבדק מול נתונים אחרים.
 */
export const TicketUpdateSchema = TicketBaseSchema.omit({ subject: true })
  .extend({ subject: TicketBaseSchema.shape.subject.optional() })
  .partial()
  .strict();

/** שאילתת רשימה: עימוד + סינון לפי סטטוס */
export const TicketQuerySchema = PageQuerySchema.extend({
  status: TicketStatusSchema.optional().describe('סינון לפי סטטוס'),
}).strict();

/** סכמת הפרמטר בנתיב /tickets/:id */
export const TicketParamsSchema = z.object({ id: IdSchema }).strict();

/** הקריאה כפי שהיא מוחזרת ללקוח */
export const TicketSchema = TicketBaseSchema.extend({
  id: IdSchema,
  createdAt: z.coerce.date().describe('מועד היצירה'),
  updatedAt: z.coerce.date().describe('מועד העדכון האחרון'),
}).strict();

/** תגובת רשימה מעומדת */
export const TicketListSchema = z
  .object({
    items: z.array(TicketSchema).describe('הקריאות בעמוד הנוכחי'),
    meta: PageMetaSchema,
  })
  .strict();

/** @typedef {z.input<typeof TicketCreateSchema>} TicketCreateInput */
/** @typedef {z.input<typeof TicketUpdateSchema>} TicketUpdateInput */
/** @typedef {z.input<typeof TicketQuerySchema>} TicketQueryRawInput */
/** @typedef {z.infer<typeof TicketQuerySchema>} TicketQuery */
/** @typedef {z.infer<typeof TicketSchema>} Ticket */
