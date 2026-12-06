import 'dotenv/config';
import { z } from 'zod';

/**
 * ולידציה של משתני הסביבה. אם קיים ערך פסול — האפליקציה לא עולה,
 * ולא נכשלת מאוחר יותר בזמן ריצה.
 */
const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    // אופציונלי עד שיחובר דרייבר אמיתי. כשהוגדר — חייב להיות URL תקין,
    // כדי שטעות הקלדה לא תתגלה רק בזמן ריצה מול מסד הנתונים.
    DATABASE_URL: z
      .string()
      .url()
      .optional()
      // ערך ריק (למשל DATABASE_URL= בקובץ) אינו URL ואינו "לא סופק".
      // מחרוזת ריקה מתפרשת כאילו לא הוגדר, במקום להפיל את השרת.
      .transform((value) => value || undefined),
    // בחירת שכבת ה-DB. memory = בזיכרון, נמחק בכל הפעלה (ברירת מחדל).
    // sqlite = קובץ על הדיסק, הנתונים נשמרים בין הפעלות.
    // enum ולא מחרוזת חופשית — דרייבר שגוי נתפס בעלייה ולא בזמן ריצה.
    DB_DRIVER: z.enum(['memory', 'sqlite', 'postgres']).default('memory'),
    // נתיב קובץ ה-SQLite. רלוונטי רק כש-DB_DRIVER=sqlite.
    // :memory: = SQLite בזיכרון (לטסטים). ברירת המחדל היא קובץ בתיקיית data/.
    DB_FILE: z.string().min(1).default('data/helpdesk.db'),
    CORS_ORIGINS: z.string().default(''),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET חייב להיות באורך 16 תווים לפחות'),
  })
  .readonly();

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  process.stderr.write(`Environment configuration is invalid:\n${issues}\n`);
  process.exit(1);
}

const env = parsed.data;

/**
 * אובייקט הקנפיג היחיד שהאפליקציה מכירה. קפוא — אין לשנותו בזמן ריצה.
 * שאר הקוד מייבא מכאן, ולעולם לא ניגש ל-process.env ישירות.
 */
export const config = Object.freeze({
  ...env,
  isProduction: env.NODE_ENV === 'production',
  isDevelopment: env.NODE_ENV === 'development',
  isTest: env.NODE_ENV === 'test',
  corsOrigins: env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});
