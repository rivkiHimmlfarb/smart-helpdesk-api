<div dir="rtl">

# Smart Helpdesk API

API לניהול קריאות שירות (Helpdesk), בנוי ב-Node.js עם JavaScript טהור (ללא TypeScript) ו-Zod.

**עקרון-העל של הפרויקט:** קיים מקור אמת אחד לכל חוזה — הסכמה ב-Zod. הולידציה בזמן ריצה, תיעוד ה-Swagger, הטיפוסים ונתוני הדוגמה — כולם נגזרים ממנה. אין הגדרה משוכפלת.


---

## תוכן העניינים

- [סקירה](#סקירה)
- [דרישות מקדימות](#דרישות-מקדימות)
- [התקנה והרצה](#התקנה-והרצה)
- [משתני סביבה](#משתני-סביבה)
- [נקודות קצה](#נקודות-קצה)
- [דוגמאות שימוש](#דוגמאות-שימוש)
- [ארכיטקטורה](#ארכיטקטורה)
- [סכמות Zod](#סכמות-zod)
- [תיעוד ה-API](#תיעוד-ה-api)
- [בדיקות](#בדיקות)
- [מבנה הפרויקט](#מבנה-הפרויקט)
- [החלפת שכבת מסד הנתונים](#החלפת-שכבת-מסד-הנתונים)
- [פקודות](#פקודות)

---

## סקירה

הפרויקט חושף שני משאבים:

| משאב | תיאור |
|---|---|
| `tickets` | קריאות שירות — כותרת, תוכן, דחיפות, סטטוס, מטפל, קטגוריה |
| `categories` | קטגוריות לסיווג קריאות |

ברירת המחדל היא **מסד נתונים מבוסס קובץ SQLite** (`node:sqlite` המובנה של Node — ללא התקנה וללא שרת). הנתונים נשמרים בקובץ `data/helpdesk.db`, ולכן **שינויים שורדים ריסטארט של השרת**. שכבת הגישה לנתונים מופרדת מאחורי repositories, כך שאפשר להחליף למסד אחר בלי לגעת בשכבות שמעל.

---

## דרישות מקדימות

- **Node.js 20 LTS ומעלה**
- npm

---

## התקנה והרצה

```bash
# 1. התקנת תלויות
npm install

# 2. יצירת קובץ הסביבה
cp .env.example .env
# חובה לעדכן את JWT_SECRET לערך אקראי באורך 16 תווים לפחות

# 3. הרצה במצב פיתוח (עם watch)
npm run dev
```

השרת עולה כברירת מחדל על `http://localhost:3000`.

| כתובת | תיאור |
|---|---|
| `http://localhost:3000/api/health` | בדיקת חיים |
| `http://localhost:3000/docs` | Swagger UI |
| `http://localhost:3000/openapi.json` | מסמך OpenAPI גולמי |

---

## משתני סביבה

| משתנה | חובה | ברירת מחדל | תיאור |
|---|---|---|---|
| `NODE_ENV` | לא | `development` | `development` \| `test` \| `production` |
| `PORT` | לא | `3000` | הפורט שהשרת מאזין לו |
| `DB_DRIVER` | לא | `memory` | `memory` \| `sqlite` \| `postgres` (טרם מומש) |
| `DB_FILE` | לא | `data/helpdesk.db` | נתיב קובץ ה-SQLite. רלוונטי כש-`DB_DRIVER=sqlite`. נתיב יחסי — לשורש הפרויקט |
| `DATABASE_URL` | מותנה | — | נדרש לדרייבר אמיתי. חייב להיות URL תקין |
| `CORS_ORIGINS` | לא | `''` | מקורות מורשים, מופרדים בפסיק. ריק = ללא CORS |
| `LOG_LEVEL` | לא | `info` | `debug` \| `info` \| `warn` \| `error` |
| `JWT_SECRET` | **כן** | — | מפתח לחתימת טוקנים, 16 תווים לפחות |

**הערה:** משתני הסביבה נבדקים ב-Zod בעת עליית האפליקציה ([src/config/index.js](src/config/index.js)). ערך חסר או פסול מפיל את השרת מיד עם הודעת שגיאה מפורשת — ולא נכשל בשקט בזמן ריצה.

---

## נקודות קצה

כל הנתיבים תחת הקידומת `/api`.

### בריאות

| Method | Path | תיאור |
|---|---|---|
| `GET` | `/health` | בדיקת חיים |

### קריאות — `/tickets`

| Method | Path | תיאור | קודי הצלחה |
|---|---|---|---|
| `POST` | `/tickets` | יצירת קריאה | `201` |
| `GET` | `/tickets` | רשימה מעומדת, סינון לפי סטטוס | `200` |
| `GET` | `/tickets/:id` | שליפת קריאה בודדת | `200` |
| `PATCH` | `/tickets/:id` | עדכון חלקי | `200` |
| `DELETE` | `/tickets/:id` | מחיקה | `204` |

### קטגוריות — `/categories`

| Method | Path | תיאור | קודי הצלחה |
|---|---|---|---|
| `POST` | `/categories` | יצירת קטגוריה | `201` |
| `GET` | `/categories` | רשימה מעומדת | `200` |
| `GET` | `/categories/:id` | שליפת קטגוריה בודדת | `200` |
| `PATCH` | `/categories/:id` | עדכון חלקי | `200` |
| `DELETE` | `/categories/:id` | מחיקה (נחסמת אם יש קריאות משויכות) | `204` |

### פרמטרים משותפים לרשימות

| פרמטר | טיפוס | ברירת מחדל | טווח |
|---|---|---|---|
| `page` | number | `1` | `≥ 1` |
| `limit` | number | `20` | `1–100` |
| `status` | enum | — | `open` \| `in_progress` \| `resolved` (קריאות בלבד) |

### ערכי enum

| שדה | ערכים |
|---|---|
| `priority` | `low` \| `medium` \| `high` (ברירת מחדל: `medium`) |
| `status` | `open` \| `in_progress` \| `resolved` |
| `assigneeId` | UUID \| `null` |
| `categoryId` | UUID \| `null` |

### קודי שגיאה

התגובה היא תמיד באותו מבנה:

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "CONFLICT",
    "details": [
      { "target": "body", "path": "subject", "code": "too_small", "message": "..." }
    ]
  }
}
```

| קוד HTTP | `code` | מתי |
|---|---|---|
| `400` | `VALIDATION_FAILED` | קלט פסול, JSON שבור, או עדכון ללא שדות |
| `404` | `NOT_FOUND` | המשאב או ההפניה (`categoryId`) אינם קיימים |
| `409` | `CONFLICT` | כותרת/שם כפול, או קטגוריה בשימוש |
| `500` | `INTERNAL` | תקלה לא צפויה |

> **הערה:** השדה `details` מוחזר ללקוח רק בשגיאות `VALIDATION_FAILED` ו-`NOT_FOUND` — כלומר רק כשיש ללקוח מה לתקן. בשאר השגיאות הפרטים נשמרים בלוג בלבד ואינם נחשפים.

---

## דוגמאות שימוש

יצירת קטגוריה:

```bash
curl -X POST http://localhost:3000/api/categories \
  -H "Content-Type: application/json" \
  -d '{"name": "שם קטגוריה", "description": "טקסט לדוגמה"}'
```

יצירת קריאה:

```bash
curl -X POST http://localhost:3000/api/tickets \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "כותרת הקריאה",
    "body": "טקסט לדוגמה",
    "priority": "high",
    "categoryId": "11111111-1111-4111-8111-111111111111"
  }'
```

רשימה מסוננת ומעומדת:

```bash
curl "http://localhost:3000/api/tickets?status=open&page=1&limit=10"
```

תגובת הרשימה:

```json
{
  "items": [],
  "meta": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 }
}
```

עדכון סטטוס:

```bash
curl -X PATCH http://localhost:3000/api/tickets/<ID> \
  -H "Content-Type: application/json" \
  -d '{"status": "in_progress"}'
```

מחיקת קטגוריה:

```bash
curl -X DELETE http://localhost:3000/api/categories/<ID>
```

---

## ארכיטקטורה

הזרימה היא **חד-כיוונית בלבד**:

```
HTTP → routes → controllers → services → repositories → DB
```

| שכבה | אחריות | אסור לה |
|---|---|---|
| `routes` | הגדרת נתיב, שרשור middleware, הפניה ל-controller | לוגיקה עסקית, גישה ל-DB, `try/catch` ידני |
| `controllers` | תרגום HTTP↔שירות: חילוץ מ-`req`, בחירת קוד הצלחה, `res.json` | גישה ל-DB, חישובים עסקיים, בניית שגיאות |
| `services` | לוגיקה עסקית, תזמור בין repositories, זריקת שגיאות דומיין | נגיעה ב-`req`/`res`, ידיעת HTTP, כתיבת שאילתות |
| `repositories` | שאילתות DB, מיפוי רשומות↔אובייקטים | לוגיקה עסקית, שגיאות HTTP, ידיעת `req`/`res` |

**כללי ברזל:**

1. אין דילוג שכבות — controller לא ניגש ל-repository ישירות.
2. אין זרימה הפוכה — repository לא מייבא מ-service.
3. שכבה לא מכירה את זו שמעליה.
4. משתני סביבה נקראים רק ב-`config/`.
5. השגיאה העסקית נוצרת ב-service, וה-error handler מתרגם אותה ל-HTTP.
6. תלות מוזרקת דרך factory — כל שכבה מקבלת את התלויות שלה כפרמטרים.

### הזרקת תלות והרכבה

כל שכבה נבנית כ-factory שמקבל את תלויותיו כפרמטר. ההרכבה כולה מרוכזת בנקודה אחת — [src/container.js](src/container.js):

```js
const services = Object.freeze({
  tickets: createTicketService({
    ticketRepository: repositories.tickets,
    categoryRepository: repositories.categories,
  }),
  categories: createCategoryService({ categoryRepository: repositories.categories }),
});
```

המשמעות המעשית: כל שכבה ניתנת להחלפה במוק בטסטים, בלי לתקן קוד ייצור.

### טיפול בשגיאות

ה-service זורק שגיאת **דומיין** ואינו יודע דבר על HTTP. ה-[error handler](src/middleware/error-handler.js) הוא היחיד שמתרגם אותה לתגובת HTTP:

```
service → ConflictError('TICKET_SUBJECT_EXISTS')
             ↓
error handler → 409 { error: { code: 'CONFLICT' } }
```

---

## סכמות Zod

כל סכמה חיה ב-`src/schemas/<resource>.schema.js` ומשמשת **גם** לולידציה בזמן ריצה **וגם** כמקור לתיעוד ה-OpenAPI.

```js
export const TicketBaseSchema = z.object({
  subject: z.string().min(3).max(120).describe('כותרת הקריאה'),
  body: z.string().min(1).max(5000).describe('תוכן הקריאה'),
  priority: TicketPrioritySchema.describe('דחיפות'),
  // ...
});

export const TicketCreateSchema = TicketBaseSchema
  .omit({ status: true })
  .extend({ priority: TicketPrioritySchema.default('medium') })
  .strict();
```

**כללים שנאכפים בפרויקט:**

- **מקור אמת יחיד לכל שדה** — סכמות היצירה והעדכון נגזרות מבסיס משותף ולא משכפלות שדות.
- **סכמה סגורה** — כל סכמה לאובייקט מסתיימת ב-`.strict()`. שדה זר נדחה ולא נבלע בשקט.
- **מגבלות מפורשות** — `min()`/`max()` בכל שדה שנכנס למסד או מוחזר ממנו.
- **`z.enum()` ולא מחרוזת חופשית** — לכל סטטוס, סוג ותפקיד.
- **`.describe()` לכל שדה** שהצרכן רואה — התיאור זורם אוטומטית ל-Swagger.
- **מזהים כ-UUID** — `IdSchema`, לא `z.number()`.
- **`z.coerce.date()`** לתאריכים בקלט.
- **`z.infer` מול `z.input`** — `z.infer` הוא הטיפוס *אחרי* טרנספורמציות (מה שהקוד מקבל); `z.input` הוא הטיפוס *לפני* (מה שהמשתמש שלח).

> **החרגה מתועדת אחת:** הכלל "עדכון ריק נדחה" נאכף ב-service ולא ב-`.refine()` שבסכמה. `refine` עוטף את הסכמה ב-`ZodEffects`, ו-`zod-to-openapi` v7 אינו יודע להמיר אותו לסכמה ב-OpenAPI. הקוד והטסטים נושאים הערה מפורשת על כך.

---

## תיעוד ה-API

ה-OpenAPI **נגזר מהסכמות** ואינו נכתב ביד:

- הספרייה: [`@asteasolutions/zod-to-openapi`](https://github.com/asteasolutions/zod-to-openapi)
- הגשת ה-UI: `swagger-ui-express`
- הגרסה המופקת: OpenAPI 3.0.3

הנתיב נרשם עם **אותם אובייקטי סכמה בדיוק** שמוזרקים ל-`validate(...)` ב-router — אין העתקה לתיעוד:

```js
registry.registerPath({
  method: 'post',
  path: '/tickets',
  request: { body: { content: { 'application/json': { schema: TicketCreateSchema } } } },
  responses: { 201: { description: '...', content: { 'application/json': { schema: TicketSchema } } } },
});
```

**המשמעות:** שינוי סכמה הוא שינוי אוטומטי בתיעוד. אם צריך לתקן את ה-Swagger בנפרד — הבנייה שבורה.

---

## בדיקות

```bash
npm test              # כל הטסטים
npm run test:unit     # יחידה בלבד (ללא DB וללא HTTP)
```

| תיקייה | מה נבדק |
|---|---|
| `tests/unit/` | שירותים, ולידציה, error handler, סנכרון מול ה-OpenAPI |
| `tests/integration/` | נתיב מלא מול מסד בדיקה |

הבדיקות משתמשות ב-`node:test` המובנה — ללא framework חיצוני.

**מה מצופה מטסט חדש:** כל באג שמתוקן מקבל טסט שמשחזר אותו *לפני* התיקון. סכמה חדשה מקבלת טסטים למקרי קצה — שדה חסר, שדה זר, ערך מחוץ לטווח, קלט ריק.

---

## מבנה הפרויקט

```
smart-helpdesk-api/
├─ src/
│  ├─ server.js            # נקודת הכניסה — אתחול, האזנה, כיבוי מסודר
│  ├─ app.js               # הרכבת Express: middleware, router, error handler
│  ├─ container.js         # נקודת ההרכבה (composition root)
│  ├─ config/              # משתני סביבה + קבועים
│  ├─ routes/              # הגדרת נתיבים בלבד
│  ├─ controllers/         # תרגום HTTP↔שירות
│  ├─ services/            # לוגיקה עסקית
│  ├─ repositories/        # כל שאילתת DB — כאן בלבד
│  ├─ schemas/             # סכמות Zod — מקור האמת
│  ├─ middleware/          # ולידציה, 404, טיפול בשגיאות
│  ├─ errors/              # שגיאות דומיין ממופות ל-HTTP
│  ├─ lib/                 # עזרים כלליים, logger, DB, seed
│  └─ docs/                # בניית מסמך OpenAPI מה-registry
├─ tests/
│  ├─ unit/
│  └─ integration/
├─ .env.example            # כל מפתח עם ערך דמה — נכנס ל-git
└─ package.json
```

---

## החלפת שכבת מסד הנתונים

ה-repositories מקבלים את לקוח ה-DB כפרמטר, ולכן החלפת מסד אינה נוגעת בשכבות שמעל. יש לממש את הענף המתאים ב-[src/lib/db.js](src/lib/db.js):

```js
function createDbClient() {
  switch (config.DB_DRIVER) {
    case 'memory':   return createMemoryDb();
    case 'sqlite':   return createSqliteDb({ file: resolve(config.DB_FILE) });
    case 'postgres': throw new Error('DB_DRIVER=postgres is not implemented yet.');
  }
}
```

הממשק שלקוח ה-DB צריך לספק: `findOne` / `findMany` / `count` / `insert` / `update` / `delete` — ראו [src/lib/memory-db.js](src/lib/memory-db.js) ו-[src/lib/sqlite-db.js](src/lib/sqlite-db.js) כמיישמים.

| דרייבר | קיימות | שימוש |
|---|---|---|
| `memory` | הנתונים נמחקים בכל הפעלה | ברירת המחדל של הטסטים; לא לפרודקשן |
| `sqlite` | קובץ על הדיסק — שורד ריסטארט | פיתוח וסביבה עם משתמש יחיד |

- `DB_DRIVER=sqlite` הוא הדרייבר המומלץ לפיתוח המקומי. הקובץ וקבצי ה-WAL שלו מופיעים ב-`.gitignore`.
- למחיקת כל הנתונים — עצרו את השרת ומחקו את `data/`.
- ה-`server.js` סוגר את ה-DB בכיבוי מסודר ([src/server.js](src/server.js)), כדי שקובץ SQLite לא יישאר נעול בין הפעלות.

### נתוני דמה

ה-DB עולה ריק. כדי לראות נתונים בפיתוח:

```js
import { createMemoryDb } from './memory-db.js';
import { seed } from './seed.js';

createMemoryDb(seed);
```

המזהים ב-seed קבועים (לא `randomUUID`) כדי שאפשר יהיה להעתיק אותם ישירות ל-Swagger UI. ראו [src/lib/seed.js](src/lib/seed.js).

---

## פקודות

| פקודה | תיאור |
|---|---|
| `npm run dev` | הרצה עם watch |
| `npm start` | הרצת פרודקשן |
| `npm test` | כל הטסטים |
| `npm run test:unit` | טסטי יחידה בלבד |
| `npm run docs:build` | הפקת `openapi.json` מהסכמות |

---

## אבטחה

- כל קלט מהמשתמש עובר סכמת Zod ב-middleware של הנתיב, לפני שנגעים ב-`req.body`/`req.query`.
- אימות הרשאה מתבצע ב-service, לא ב-controller — כדי שלא ניתן יהיה לעקוף אותו דרך נתיב אחר.
- סכמות תגובה סגורות — אין החזרת שדות פנימיים.
- השאילתות ב-repositories משתמשות באובייקטי סינון; אין שרשור מחרוזות.
- סודות נקראים מ-`config` בלבד ולעולם אינם נכנסים ללוג או לתגובת HTTP.
- `helmet` מותקן כברירת מחדל, ו-`x-powered-by` מושבת.

---

## רישיון

`UNLICENSED` — ראו [package.json](package.json).

</div>
