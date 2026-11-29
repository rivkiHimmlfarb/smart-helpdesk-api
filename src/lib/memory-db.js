import { randomUUID } from 'node:crypto';

/**
 * מסד נתונים בזיכרון.
 *
 * משמש כשכבת ה-DB של ברירת המחדל (DB_DRIVER=memory) וככלי לטסטים.
 * מדמה את ממשק ה-repository (findOne / findMany / insert / update / delete / count)
 * ואינו מחליף מסד נתונים אמיתי — אין כאן עסקאות, אינדקסים או מקביליות.
 *
 * הנתונים חיים בזיכרון בלבד ונמחקים עם סיום התהליך.
 */

/** טבלה בזיכרון — אותו ממשק בדיוק לכל טבלה, כדי ש-repository לא ידע מה עומד מאחוריו */
function createTable(seed) {
  /** @type {Map<string, object>} */
  const rows = new Map(seed.map((row) => [row.id, { ...row }]));

  // השוואה מדויקת: רשומה שנשלחה בלי קטגוריה פשוט אינה נושאת את המפתח, ולכן
  // חיפוש לפי { categoryId: id } אינו נתפס עליה. זה מדמה את ה-NULL של SQL
  // במובן היחיד שרלוונטי כאן — "אין קטגוריה" אינו "הקטגוריה הזו".
  const matches = (row, where) =>
    Object.entries(where).every(([key, value]) => row[key] === value);

  return {
    async findOne(where) {
      for (const row of rows.values()) if (matches(row, where)) return { ...row };
      return null;
    },

    async findMany({ where = {}, limit, offset = 0 } = {}) {
      const all = [...rows.values()].filter((row) => matches(row, where));
      const sliced = limit === undefined ? all.slice(offset) : all.slice(offset, offset + limit);
      return sliced.map((row) => ({ ...row }));
    },

    async count(where = {}) {
      return [...rows.values()].filter((row) => matches(row, where)).length;
    },

    async insert(data) {
      const id = data.id ?? randomUUID();
      rows.set(id, { ...data, id });
      return { ...rows.get(id) };
    },

    async update(where, changes) {
      for (const [id, row] of rows) {
        if (matches(row, where)) {
          const next = { ...row, ...changes };
          rows.set(id, next);
          return { ...next };
        }
      }
      return null;
    },

    async delete(where) {
      for (const [id, row] of rows) {
        if (matches(row, where)) {
          rows.delete(id);
          return { ...row };
        }
      }
      return null;
    },
  };
}

/**
 * יוצר לקוח DB בזיכרון.
 *
 * כל טבלה מקבלת Map נפרד. ה-repository של הקטגוריות קורא מ-categories וסופר
 * ב-tickets, ולכן ההפרדה הכרחית: בטבלה אחת משותפת הוא היה סופר את הקטגוריות עצמן.
 *
 * @param {{ seed?: Array<object>, categorySeed?: Array<object> }} [options]
 */
export function createMemoryDb({ seed = [], categorySeed = [] } = {}) {
  return {
    tickets: createTable(seed),
    categories: createTable(categorySeed),
  };
}
