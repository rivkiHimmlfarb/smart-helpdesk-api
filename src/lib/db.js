import { resolve } from 'node:path';
import { config } from '../config/index.js';
import { createMemoryDb } from './memory-db.js';
import { createSqliteDb } from './sqlite-db.js';

/**
 * נקודת החיבור למסד הנתונים.
 *
 * הדרייבר נבחר לפי config.DB_DRIVER:
 *   • memory — ברירת המחדל. מסד בזיכרון, נמחק בכל הפעלה. מאפשר להריץ את
 *     הפרויקט מהרגע הראשון, לפני שחובר מסד אמיתי. *לא* לשימוש בפרודקשן.
 *   • sqlite — מסד מבוסס קובץ (node:sqlite המובנה). הנתונים נשמרים בין
 *     הפעלות, ולכן שינויים שורדים גם ריסטארט של השרת. אין צורך בהתקנה.
 *   • postgres — טרם מומש. חיבור למסד אמיתי.
 *
 * כדי לחבר מסד אמיתי: לממש את הענף המתאים כאן, ולהוסיף את הדרייבר
 * ל-package.json. אין צורך לגעת בשכבות שמעל — הן מקבלות את הלקוח כפרמטר.
 *
 * אין לייבא קובץ זה מתוך service — הוא מוזרק דרך שכבת ה-repositories.
 */

/** @returns {object} לקוח DB עם הממשק ש-repositories מצפים לו */
function createDbClient() {
  switch (config.DB_DRIVER) {
    case 'memory':
      return createMemoryDb();

    case 'sqlite':
      return createSqliteDb({
        // נתיב יחסי מפורש לשורש הפרויקט — לא לתיקיית ההרצה של התהליך.
        file: config.DB_FILE === ':memory:' ? ':memory:' : resolve(config.DB_FILE),
      });

    case 'postgres':
      throw new Error(
        'DB_DRIVER=postgres is not implemented yet. ' +
          'Add a driver to package.json and implement it in src/lib/db.js.',
      );

    default:
      throw new Error(`Unknown DB_DRIVER "${config.DB_DRIVER}" (env: ${config.NODE_ENV}).`);
  }
}

let client = null;

/** מחזיר לקוח DB יחיד (singleton), ומאתחל אותו בקריאה הראשונה */
export function getDbClient() {
  client ??= createDbClient();
  return client;
}

/** מאפס את הלקוח. לשימוש בטסטים בלבד. */
export function resetDbClient() {
  closeDbClient();
  client = null;
}

/** סוגר את חיבור ה-DB אם הדרייבר תומך בכך. נקרא בכיבוי מסודר. */
export function closeDbClient() {
  client?.close?.();
}
