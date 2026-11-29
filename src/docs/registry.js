// טוען את הרחבת Zod לפני כל סכמה שמייבאת את zod
import './zod-openapi.js';

import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { ErrorSchema } from '../schemas/common.schema.js';
import {
  TicketCreateSchema,
  TicketUpdateSchema,
  TicketQuerySchema,
  TicketParamsSchema,
  TicketSchema,
  TicketListSchema,
} from '../schemas/ticket.schema.js';
import {
  CategoryCreateSchema,
  CategoryUpdateSchema,
  CategoryQuerySchema,
  CategoryParamsSchema,
  CategorySchema,
  CategoryListSchema,
} from '../schemas/category.schema.js';

/**
 * רישום מרכזי. כל סכמה משותפת וכל נתיב נרשמים כאן פעם אחת.
 * הסכמה שנרשמת היא *אותו ייצוא* שמוזרק ל-validate(...) בנתיב — לא העתק.
 */
export const registry = new OpenAPIRegistry();

registry.register('Error', ErrorSchema);
registry.register('Ticket', TicketSchema);
registry.register('TicketCreate', TicketCreateSchema);
registry.register('TicketUpdate', TicketUpdateSchema);
registry.register('TicketList', TicketListSchema);
registry.register('Category', CategorySchema);
registry.register('CategoryCreate', CategoryCreateSchema);
registry.register('CategoryUpdate', CategoryUpdateSchema);
registry.register('CategoryList', CategoryListSchema);

/** תגובת שגיאה — הסכמה המשותפת לכל הנתיבים */
const errorResponse = (description) => ({
  description,
  content: { 'application/json': { schema: ErrorSchema } },
});

const TICKET_TAG = 'Tickets';

registry.registerPath({
  method: 'post',
  path: '/tickets',
  summary: 'יצירת קריאה חדשה',
  tags: [TICKET_TAG],
  request: {
    body: { content: { 'application/json': { schema: TicketCreateSchema } } },
  },
  responses: {
    201: {
      description: 'הקריאה נוצרה',
      content: { 'application/json': { schema: TicketSchema } },
    },
    400: errorResponse('קלט לא תקין'),
    // 404 אפשרי למרות שיצירה אינה "מחפשת" דבר: categoryId מגיע בגוף,
    // ואם הוא מפנה לקטגוריה שאינה קיימת — הבקשה נדחית לפני שנוצרת רשומה.
    404: errorResponse('הקטגוריה המצוינת ב-categoryId לא נמצאה'),
    409: errorResponse('קריאה עם כותרת זהה כבר קיימת'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/tickets',
  summary: 'רשימת קריאות מעומדת',
  tags: [TICKET_TAG],
  request: { query: TicketQuerySchema },
  responses: {
    200: {
      description: 'רשימת הקריאות',
      content: { 'application/json': { schema: TicketListSchema } },
    },
    400: errorResponse('פרמטרי שאילתה לא תקינים'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/tickets/{id}',
  summary: 'קריאה בודדת לפי מזהה',
  tags: [TICKET_TAG],
  request: { params: TicketParamsSchema },
  responses: {
    200: {
      description: 'הקריאה נמצאה',
      content: { 'application/json': { schema: TicketSchema } },
    },
    400: errorResponse('מזהה לא תקין'),
    404: errorResponse('הקריאה לא נמצאה'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/tickets/{id}',
  summary: 'עדכון קריאה',
  tags: [TICKET_TAG],
  request: {
    params: TicketParamsSchema,
    body: { content: { 'application/json': { schema: TicketUpdateSchema } } },
  },
  responses: {
    200: {
      description: 'הקריאה עודכנה',
      content: { 'application/json': { schema: TicketSchema } },
    },
    400: errorResponse('קלט לא תקין או עדכון ריק'),
    404: errorResponse('הקריאה לא נמצאה, או שהקטגוריה המצוינת ב-categoryId אינה קיימת'),
    409: errorResponse('קריאה עם כותרת זהה כבר קיימת'),
  },
});

registry.registerPath({
  method: 'delete',
  path: '/tickets/{id}',
  summary: 'מחיקת קריאה',
  tags: [TICKET_TAG],
  request: { params: TicketParamsSchema },
  responses: {
    204: { description: 'הקריאה נמחקה' },
    400: errorResponse('מזהה לא תקין'),
    404: errorResponse('הקריאה לא נמצאה'),
  },
});

const CATEGORY_TAG = 'Categories';

registry.registerPath({
  method: 'post',
  path: '/categories',
  summary: 'יצירת קטגוריה חדשה',
  tags: [CATEGORY_TAG],
  request: {
    body: { content: { 'application/json': { schema: CategoryCreateSchema } } },
  },
  responses: {
    201: {
      description: 'הקטגוריה נוצרה',
      content: { 'application/json': { schema: CategorySchema } },
    },
    400: errorResponse('קלט לא תקין'),
    409: errorResponse('קטגוריה בשם זהה כבר קיימת'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/categories',
  summary: 'רשימת קטגוריות מעומדת',
  tags: [CATEGORY_TAG],
  request: { query: CategoryQuerySchema },
  responses: {
    200: {
      description: 'רשימת הקטגוריות',
      content: { 'application/json': { schema: CategoryListSchema } },
    },
    400: errorResponse('פרמטרי שאילתה לא תקינים'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/categories/{id}',
  summary: 'קטגוריה בודדת לפי מזהה',
  tags: [CATEGORY_TAG],
  request: { params: CategoryParamsSchema },
  responses: {
    200: {
      description: 'הקטגוריה נמצאה',
      content: { 'application/json': { schema: CategorySchema } },
    },
    400: errorResponse('מזהה לא תקין'),
    404: errorResponse('הקטגוריה לא נמצאה'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/categories/{id}',
  summary: 'עדכון קטגוריה',
  tags: [CATEGORY_TAG],
  request: {
    params: CategoryParamsSchema,
    body: { content: { 'application/json': { schema: CategoryUpdateSchema } } },
  },
  responses: {
    200: {
      description: 'הקטגוריה עודכנה',
      content: { 'application/json': { schema: CategorySchema } },
    },
    400: errorResponse('קלט לא תקין או עדכון ריק'),
    404: errorResponse('הקטגוריה לא נמצאה'),
    409: errorResponse('קטגוריה בשם זהה כבר קיימת'),
  },
});

registry.registerPath({
  method: 'delete',
  path: '/categories/{id}',
  summary: 'מחיקת קטגוריה',
  tags: [CATEGORY_TAG],
  request: { params: CategoryParamsSchema },
  responses: {
    204: { description: 'הקטגוריה נמחקה' },
    400: errorResponse('מזהה לא תקין'),
    404: errorResponse('הקטגוריה לא נמצאה'),
    409: errorResponse('קטגוריה משויכת לקריאות קיימות'),
  },
});
