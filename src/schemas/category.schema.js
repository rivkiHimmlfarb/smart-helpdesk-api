import { z } from 'zod';
import { IdSchema, PageQuerySchema, PageMetaSchema } from './common.schema.js';

/** קטגוריית קריאה — מקור האמת לשדות, לולידציה ולתיעוד */
export const CategoryBaseSchema = z.object({
  name: z.string().min(2).max(60).describe('שם הקטגוריה'),
  description: z.string().max(300).nullable().optional().describe('תיאור הקטגוריה'),
});

/** שדות שהלקוח מספק ביצירה */
export const CategoryCreateSchema = CategoryBaseSchema.strict();

/**
 * עדכון — כל השדות אופציונליים.
 * כמו ב-Ticket, אין כאן .refine() שדורש לפחות שדה אחד: refine עוטף את הסכמה
 * ב-ZodEffects, ו-zod-to-openapi אינו יודע להמיר ZodEffects לסכמה ב-OpenAPI.
 * הכלל "עדכון ריק נדחה" נאכף ב-service.
 */
export const CategoryUpdateSchema = CategoryBaseSchema.partial().strict();

/** שאילתת רשימה — עימוד בלבד. אין כאן סינון: name הוא חיפוש חופשי ולא enum. */
export const CategoryQuerySchema = PageQuerySchema.strict();

/** סכמת הפרמטר בנתיב /categories/:id */
export const CategoryParamsSchema = z.object({ id: IdSchema }).strict();

/** הקטגוריה כפי שהיא מוחזרת ללקוח */
export const CategorySchema = CategoryBaseSchema.extend({
  id: IdSchema,
  createdAt: z.coerce.date().describe('מועד היצירה'),
  updatedAt: z.coerce.date().describe('מועד העדכון האחרון'),
}).strict();

/** תגובת רשימה מעומדת */
export const CategoryListSchema = z
  .object({
    items: z.array(CategorySchema).describe('הקטגוריות בעמוד הנוכחי'),
    meta: PageMetaSchema,
  })
  .strict();

/** @typedef {z.input<typeof CategoryCreateSchema>} CategoryCreateInput */
/** @typedef {z.input<typeof CategoryUpdateSchema>} CategoryUpdateInput */
/** @typedef {z.infer<typeof CategoryQuerySchema>} CategoryQuery */
/** @typedef {z.infer<typeof CategorySchema>} Category */
