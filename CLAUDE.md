# CLAUDE.md — הנחיות עבודה לפרויקט smart-helpdesk-api

מסמך זה הוא מקור ההוראות הקבוע לעבודה על הפרויקט. יש לקרוא אותו לפני כל שינוי בקוד.

---

## 0. גרסאות וסביבה

| רכיב | גרסה | הערה |
|---|---|---|
| Node.js | 20 LTS ומעלה | נדרש ל-ESM יציב, node:test, ו-node:fs מודרני |
| Zod | 3.23 ומעלה | strict() נתמך. אם עוברים ל-Zod 4 — ראו הערה למטה |
| @asteasolutions/zod-to-openapi | 7.x | תואם Zod 3. משמש ליצירת OpenAPI |
| swagger-ui-express | 5.x | הגשת ה-UI |
| OpenAPI | 3.0.3 | הגרסה שמפיק ה-registry |

הערת Zod 4: ב-Zod 4, strict() הוצא משימוש לטובת z.strictObject({...}). כמו כן meta() נוסף כ-API רשמי. עד השינוי, כל דוגמה במסמך זה מבוססת Zod 3.

---

## 1. סקירה כללית

API לניהול קריאות שירות (Helpdesk). הפרויקט בנוי ב-Node.js עם JavaScript (ללא TypeScript), ומשתמש ב-Zod כשכבת ולידציה ובמקביל כמקור האמת היחיד לתיעוד ה-API (OpenAPI/Swagger).

עקרון-על: קיים מקור אמת אחד לכל חוזה (contract) — הסכמה ב-Zod. כל דבר אחר (ולידציה בזמן ריצה, תיעוד Swagger, טיפוסים, נתוני דוגמה) נגזר ממנה. אין לשכפל הגדרות ידנית.

---

## 2. מבנה התיקיות

smart-helpdesk-api/
├─ src/
│  ├─ server.js             # נקודת הכניסה בלבד — אתחול, האזנה לפורט, כיבוי מסודר
│  ├─ app.js                # הרכבת האפליקציה: middleware, router ראשי, error handler
│  ├─ config/
│  │  ├─ index.js           # קריאת משתני סביבה, ולידציה ב-Zod, ייצוא אובייקט קפוא
│  │  └─ constants.js       # קבועים ללא-קסם (סטטוסים, קודים, גבולות)
│  ├─ routes/               # שכבת ניתוב — הגדרת נתיבים בלבד
│  │  └─ <resource>.routes.js
│  ├─ controllers/          # שכבת בקרה — תרגום HTTP↔שירות, ללא גישה ל-DB
│  │  └─ <resource>.controller.js
│  ├─ services/             # שכבת לוגיקה עסקית — החלטות, הרשאות, תזמור
│  │  └─ <resource>.service.js
│  ├─ repositories/         # שכבת גישה לנתונים — כל שאילתה ל-DB חיה כאן בלבד
│  │  └─ <resource>.repository.js
│  ├─ schemas/              # סכמות Zod — מקור האמת היחיד
│  │  ├─ <resource>.schema.js
│  │  └─ common.schema.js   # סכמות משותפות: Id, Pagination, Error
│  ├─ middleware/           # ולידציה, אימות, טיפול בשגיאות, לוגים
│  ├─ errors/               # מחלקות שגיאה מותאמות וממופות ל-HTTP
│  ├─ lib/                  # עזרים כלליים וחסרי-הקשר-עסקי
│  └─ docs/
│     ├─ openapi.js         # בניית מסמך OpenAPI מתוך סכמות Zod
│     └─ registry.js        # רישום מרכזי של סכמות ונתיבים
├─ tests/
│  ├─ unit/
│  └─ integration/
├─ .env                     # לא נכנס ל-git
├─ .env.example             # כן נכנס ל-git — כל מפתח מופיע עם ערך דמה
└─ package.json

כלל: קובץ חדש נכנס לתיקייה שמתאימה לתפקידו. אין קובץ "כללי" מחוץ למבנה הזה.

---

## 3. חוקי השכבות (Layering Rules)

הזרימה היא חד-כיוונית בלבד:

routes → controllers → services → repositories → DB

### 3.1 מה כל שכבה עושה ומה אסור לה

| שכבה | מותר | אסור |
|---|---|---|
| routes | הגדרת נתיב, שרשור middleware, הפניה ל-controller | לוגיקה עסקית, גישה ל-DB, try/catch ידני |
| controllers | חילוץ מ-req, קריאה ל-service, בחירת קוד HTTP, res.json | גישה ל-DB, חישובים עסקיים, ולידציה ידנית |
| services | לוגיקה עסקית, תזמור בין repositories, זריקת שגיאות דומיין | נגיעה ב-req/res, ידיעת HTTP, כתיבת SQL |
| repositories | שאילתות DB, מיפוי רשומות↔אובייקטים | לוגיקה עסקית, שגיאות HTTP, ידיעת req/res |

### 3.2 כללי ברזל

1. אין דילוג שכבות. controller לא ניגש ל-repository ישירות, גם לא "רק לקריאה פשוטה".
2. אין זרימה הפוכה. services לא מייבאים מ-controllers, ו-repositories לא מייבאים מ-services.
3. שכבה לא מכירה את זו שמעליה. repository לא יודע שיש HTTP בעולם.
4. משתני סביבה נקראים רק ב-config/. שאר הקוד מייבא מ-config, לא מ-process.env.
5. הודעות שגיאה עסקיות נוצרות ב-services, ו-middleware/error-handler.js מתרגם אותן ל-HTTP. controller לא בונה מחדש שגיאות.
6. פונקציה ציבורית אחת = קובץ אחד חשוף. ייצוא בשם, לא module.exports אנונימי.
7. תלות מוזרקת, לא מיובאת-קשיח. service מקבל repository כפרמטר דרך factory, כדי לאפשר מוקינג בטסטים.

### 3.3 דוגמאות זרימה (עם הזרקת תלות)

// repositories/ticket.repository.js
export function createTicketRepository({ db }) {
  return {
    findBySubject: (subject) => db.tickets.findOne({ subject }),
    create: (data) => db.tickets.insert(data),
  };
}

// services/ticket.service.js
import { ConflictError } from '../errors/index.js';

export function createTicketService({ ticketRepository }) {
  return {
    async create(input, user) {
      const existing = await ticketRepository.findBySubject(input.subject);
      if (existing) throw new ConflictError('ENTITY_EXISTS');
      return ticketRepository.create({ ...input, createdBy: user.id });
    },
  };
}

// controllers/ticket.controller.js
export function createTicketController({ ticketService }) {
  return {
    async create(req, res) {
      const ticket = await ticketService.create(req.body, req.user);
      res.status(201).json(ticket);
    },
  };
}

// routes/ticket.routes.js — הרכבה במקום אחד
const ticketRepository = createTicketRepository({ db });
const ticketService = createTicketService({ ticketRepository });
const ticketController = createTicketController({ ticketService });

router.post('/tickets', validate({ body: TicketCreateSchema }), ticketController.create);

הערה: ההרכבה (composition) נעשתה כאן למען הבהירות. בפרויקט גדול מקובל לרכז אותה בקובץ container.js או composition-root.js נפרד.

---

## 4. Zod — כללי הסכמות

### 4.1 מבנה

- כל סכמה בקובץ src/schemas/<resource>.schema.js.
- קונבנציית שמות: <Resource><Variant>Schema — TicketCreateSchema, TicketUpdateSchema, TicketQuerySchema.
- סכמה = אובייקט סגור. כל סכמה לאובייקט מסתיימת ב-strict().
- תיעוד טיפוסים ב-JSDoc. ל-Zod אין טיפוס ייצוא בשם infer; הטיפוס נגזר מהפונקציה:

import { z } from 'zod';

export const TicketCreateSchema = z.object({ /* ... */ });

/** @typedef {z.infer<typeof TicketCreateSchema>} TicketCreateInput */
/** @typedef {z.input<typeof TicketQuerySchema>} TicketQueryRawInput */

z.infer — הטיפוס אחרי טרנספורמציות, כלומר מה שהקוד מקבל. z.input — הטיפוס לפני טרנספורמציות, כלומר מה שהמשתמש שלח.

### 4.2 כללי כתיבה

1. מקור אמת יחיד לכל שדה. שדה שמופיע ביצירה ובקריאה מוגדר פעם אחת כסכמת בסיס ומשתנה ממנה: TicketCreateSchema = TicketBaseSchema.omit({ id: true }).extend({...}).
2. כל סכמה מקבלת describe() לכל שדה שהמשתמש או הצרכן רואה — התיאור זורם אוטומטית ל-Swagger.
3. דוגמאות בשדה: דרך describe('...'). תוספת דוגמה מפורשת נעשית רק אם הגרסה תומכת (@asteasolutions/zod-to-openapi מאפשר openapi({ example }) להרחבה).
4. מגבלות מפורשות תמיד: min(), max(), email(). אין z.string() עירום בשדה שנכנס למסד או מוחזר ממנו.
5. z.enum() במקום מחרוזת חופשית לכל סטטוס/סוג/תפקיד.
6. תאריכים: z.coerce.date() לקלט, וייצוא ל-ISO במיפוי.
7. מזהים: z.string().uuid() (או IdSchema מ-common.schema.js) — לא z.number().
8. z.infer מול z.input: כשמשתמשים ב-z.coerce/transform, לתעוד קלט המשתמש יש להשתמש ב-z.input.
9. אין ולידציה בשתי שכבות. סכמה נבדקת ב-middleware של הנתיב. service בודק רק חוקים עסקיים שדורשים נתונים אחרים (כפילות, הרשאה, מצב).

### 4.3 דוגמה

import { z } from 'zod';
import { IdSchema } from './common.schema.js';

export const TicketBaseSchema = z.object({
  subject: z.string().min(3).max(120).describe('כותרת הקריאה'),
  body: z.string().min(1).max(5000).describe('תוכן הקריאה'),
  priority: z.enum(['low', 'normal', 'high']).describe('דחיפות'),
  assigneeId: IdSchema.optional().describe('מזהה המטפל'),
});

export const TicketCreateSchema = TicketBaseSchema.strict();
export const TicketUpdateSchema = TicketBaseSchema.partial()
  .refine((o) => Object.keys(o).length > 0, { message: 'UPDATE_EMPTY' })
  .strict();

export const TicketQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['open', 'in_progress', 'closed']).optional(),
}).strict();

export const TicketSchema = TicketBaseSchema.extend({
  id: IdSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
}).strict();

---

## 5. גזירת OpenAPI מסכמות Zod

החלטה ארכיטקטונית: ה-OpenAPI נוצר מהסכמות Zod. הוא לא נכתב ביד.

- הספרייה המרכזית: @asteasolutions/zod-to-openapi. הגשה ב-swagger-ui-express.
- הרחבה פעם אחת בראש הקובץ: extendZodWithOpenApi(z).
- כל סכמה משותפת נרשמת פעם אחת ב-registry.

### 5.1 רישום סכמה

// src/docs/registry.js
import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { TicketCreateSchema, TicketSchema } from '../schemas/ticket.schema.js';

export const registry = new OpenAPIRegistry();

registry.register('Ticket', TicketSchema);
registry.register('TicketCreate', TicketCreateSchema);

### 5.2 רישום נתיב

הכלל המרכזי: הנתיב נרשם עם אותם אובייקטי סכמה בדיוק שמוזרקים ל-validate(...) ב-router. אין להעתיק סכמה לתיעוד; מפנים לאותו ייצוא.

registry.registerPath({
  method: 'post',
  path: '/tickets',
  summary: 'יצירת קריאה חדשה',
  tags: ['Tickets'],
  request: {
    body: { content: { 'application/json': { schema: TicketCreateSchema } } },
  },
  responses: {
    201: {
      description: 'הקריאה נוצרה',
      content: { 'application/json': { schema: TicketSchema } },
    },
    400: { description: 'קלט לא תקין', content: { 'application/json': { schema: ErrorSchema } } },
    409: { description: 'קריאה עם כותרת זהה קיימת', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

### 5.3 הרכבת המסמך

// src/docs/openapi.js
import { OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { registry } from './registry.js';

export function buildOpenApiDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: '3.0.3',
    info: { title: 'Smart Helpdesk API', version: '1.0.0' },
  });
}

### 5.4 כללי ברזל לגזירה

1. שינוי סכמה = שינוי אוטומטי בתיעוד. אם צריך לשנות את התיעוד בנפרד — הבנייה שבורה.
2. כל סכמה חדשה נרשמת ב-registry באותו commit שבו נוצרה.
3. כל נתיב חדש מופיע ב-registry.registerPath(...) באותו commit.
4. שדות חובה ב-Zod הם required ב-OpenAPI; optional() הם required: false. אין לכתוב זאת ידנית.
5. תשובות שגיאה מתועדות דרך סכמת ErrorSchema משותפת — לא מחרוזות חופשיות.
6. CI מריץ npm run docs:build ומוודא שהמסמך נוצר בלי אזהרות. כשל = כשל build.
7. כל משתנה סביבה חדש מתווסף ל-.env.example באותו commit.

---

## 6. קונבנציות קוד כלליות

- ESM בלבד ("type": "module"). ייבוא עם סיומת .js מפורשת.
- async/await תמיד. אין callbacks ואין .then() משורשר.
- שמות: משתנים ופונקציות ב-camelCase, קבצים ב-kebab-case עם סיומת תפקיד (.controller.js, .service.js), קבועים ב-UPPER_SNAKE_CASE.
- קודי הצלחה (200/201/204) נבחרים ב-controller. קודי שגיאה נקבעים ב-error handler לפי סוג שגיאת הדומיין — ה-service זורק שגיאת דומיין ואינו יודע HTTP.
- אין קסם-מספרים ומחרוזות — קבועים ב-config/constants.js או enum של Zod.
- לוגים: דרך lib/logger.js. אין console.log בפרודקשן. אין לרשום מידע אישי, סיסמאות או טוקנים.
- הערות: עקביות לאורך הקובץ. הערה רק כשהיא מסבירה למה.
- טיפול בשגיאות: אין catch ריק. שגיאה לא צפויה מועברת הלאה (next(err)) ונרשמת בלוגר.

---

## 7. אבטחה ואימות

- כל קלט מהמשתמש עובר סכמת Zod בנתיב. אין לגעת ב-req.body/req.query ישירות לפני כן.
- אימות הרשאה ב-service, לא ב-controller — כדי שלא ניתן יהיה לעקוף דרך נתיב אחר.
- אין להחזיר שדות פנימיים. סכמת התגובה קובעת את המבנה — strict() או pick() מפורש, לא passthrough().
- אין לבנות שאילתות DB בשרשור מחרוזות. פרמטרים תמיד מופרדים.
- סודות נקראים מ-config בלבד, ולעולם לא נכנסים לקוד, ללוג או לתגובת HTTP.

---

## 8. בדיקות

- tests/unit/ — שירותים וולידציה, ללא DB וללא HTTP.
- tests/integration/ — נתיב מלא מול DB בדיקה.
- כל באג שתוקן מקבל טסט שמשחזר אותו לפני התיקון.
- סכמת Zod חדשה מקבלת טסטים למקרי קצה: שדה חסר, שדה זר, ערך מחוץ לטווח, קלט ריק.
- פונקציות ב-lib/ נבדקות בנפרד.

---

## 9. פקודות נפוצות

npm run dev          # הרצה עם watch
npm run start        # הרצת פרודקשן
npm run lint         # בדיקת סגנון
npm run test         # כל הטסטים
npm run test:unit    # יחידה בלבד
npm run docs:build   # הפקת openapi.json מהסכמות

אם פקודה חסרה ב-package.json — יש להוסיף אותה ולא להריץ דרך npx באופן חד-פעמי.

---

## 10. מה לעשות לפני כל שינוי קוד

1. קרא את הסכמה הרלוונטית ב-src/schemas/ — היא החוזה.
2. אשר לאיזו שכבה השינוי שייך, וודא שהוא לא חוצה אותה.
3. אם השתנתה סכמה — עדכן את ה-registry ואת רשומת הנתיב באותו commit.
4. אם נוסף משתנה סביבה — עדכן .env.example באותו commit.
5. הרץ npm run lint && npm run test.

---

## 11. מה לא לעשות

- לא לעבור בין שכבות, גם לא "באופן זמני".
- לא לכתוב ולידציה ידנית במקום סכמת Zod.
- לא לעדכן את Swagger ביד — הוא נגזר מהסכמות.
- לא להמציא שמות קבצים, פונקציות או ספריות שאינם קיימים בפרויקט.
- לא לכתוב קוד "לעתיד" שאין לו דרישה בהווה.
- לא לשנות קונבנציה קיימת בלי לעדכן מסמך זה באותו commit.