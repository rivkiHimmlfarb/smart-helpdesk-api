/**
 * קבועים משותפים לטסטים.
 *
 * הערכים הם מצייני מקום בלבד. האורך נמדד בתווי מחרוזת (String.length).
 *
 * גבולות האורך נגזרים מ-CategoryBaseSchema ולא נכתבים כאן כמספרים.
 * הסיבה: המספר מוגדר במקום אחד — הסכמה. אילו היינו כותבים כאן 10,
 * שינוי ב-`min` היה משאיר את הקבועים שגויים בשקט, והטסטים היו
 * ממשיכים "לעבור" מול כלל שאינו קיים יותר.
 */

import { CategoryBaseSchema } from '../../src/schemas/category.schema.js';

/**
 * שולף את ערך ה-min/max של שדה מתוך סכמת Zod.
 *
 * `_def.checks` הוא API פנימי של Zod. אין לו חלופה ציבורית לקריאת
 * אילוצים, לכן אם הזיכרון הפנימי ישתנה — נקבל שגיאה ברורה כאן,
 * ולא מספר שגוי שיעבור בשקט.
 *
 * @param {string} field שם השדה בסכמה
 * @param {'min'|'max'} kind סוג האילוץ
 * @returns {number}
 */
function readLengthBound(field, kind) {
  const checks = CategoryBaseSchema.shape[field]?._def?.checks;
  if (!Array.isArray(checks)) {
    throw new Error(
      `fixtures: cannot read the shape of "${field}" from CategoryBaseSchema. ` +
        'Zod internals may have changed — update readLengthBound().'
    );
  }

  const check = checks.find((c) => c.kind === kind && typeof c.value === 'number');
  if (!check) {
    throw new Error(
      `fixtures: CategoryBaseSchema.${field} has no "${kind}" constraint. ` +
        'The tests below assume this rule exists.'
    );
  }
  return check.value;
}

/** המינימום והמקסימום שהוגדרו בפועל ב-CategoryBaseSchema.name */
export const NAME_MIN = readLengthBound('name', 'min');
export const NAME_MAX = readLengthBound('name', 'max');

/** בדיוק על הגבול התחתון — חייב להתקבל */
export const NAME_AT_MIN = 'א'.repeat(NAME_MIN);

/** קצר מהמינימום בתו אחד — חייב להידחות. רלוונטי רק כשהמינימום גדול מ-1. */
export const NAME_BELOW_MIN = 'א'.repeat(NAME_MIN - 1);

/** ארוך מהמקסימום בתו אחד — חייב להידחות */
export const NAME_ABOVE_MAX = 'א'.repeat(NAME_MAX + 1);

/**
 * שמות תקפים לשימוש כללי — באורך המינימום בדיוק, ומובחנים זה מזה
 * לצורך בדיקות כפילות. נבנים מהמינימום כדי שלא "ייפלו" מתחתיו
 * אם המינימום יעלה.
 */
const [CH1, CH2, CH3, CH4] = ['א', 'ב', 'ג', 'ד'];
const tail = (ch) => ch.repeat(Math.max(NAME_MIN - 1, 0));

export const CATEGORY_NAME_1 = `${tail(CH1)}1`;
export const CATEGORY_NAME_2 = `${tail(CH2)}2`;
export const CATEGORY_NAME_3 = `${tail(CH3)}3`;
export const CATEGORY_NAME_4 = `${tail(CH4)}4`;

/** גוף קטגוריה תקף מלא */
export const VALID_CATEGORY = {
  name: CATEGORY_NAME_1,
  description: 'טקסט לדוגמה',
};
