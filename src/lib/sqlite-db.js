import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * מסד נתונים מבוסס קובץ (SQLite), דרך המודול המובנה של Node (node:sqlite).
 *
 * למה קובץ ולא זיכרון: הנתונים נשמרים גם אחרי ריסטארט של השרת. רענון דף (F5)
 * לא מפיל את התהליך ולכן לא היה מוחק נתונים גם בזיכרון — אבל `node --watch`
 * מרסטארט על כל שינוי בקוד, וזה מה שמחק את הנתונים עד כה.
 *
 * הממשק זהה בדיוק ל-memory-db.js (findOne / findMany / count / insert / update /
 * delete), ולכן ה-repositories לא יודעים — ולא צריכים לדעת — מה עומד מאחוריו.
 *
 * הערה: node:sqlite מסומן experimental ב-Node 22. ה-API שבו אנו משתמשים
 * (DatabaseSync + prepare/run/all/get) הוא היציב מבין ה-APIs שלו.
 */

/** סכימת הטבלאות. camelCase בעמודות — אותה צורה שהשכבות מעל מצפות לה. */
const SCHEMA = Object.freeze({
  categories: `
    CREATE TABLE IF NOT EXISTS categories (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL UNIQUE,
      description TEXT,
      createdAt   TEXT NOT NULL,
      updatedAt   TEXT NOT NULL
    )`,
  tickets: `
    CREATE TABLE IF NOT EXISTS tickets (
      id          TEXT PRIMARY KEY,
      subject     TEXT NOT NULL UNIQUE,
      body        TEXT NOT NULL,
      priority    TEXT NOT NULL,
      status      TEXT NOT NULL,
      assigneeId  TEXT,
      categoryId  TEXT,
      createdAt   TEXT NOT NULL,
      updatedAt   TEXT NOT NULL,
      FOREIGN KEY (categoryId) REFERENCES categories(id)
    )`,
  // אינדקסים לשאילתות שמשמשות בפועל — סינון רשימה לפי סטטוס,
  // וספירת קריאות לפי קטגוריה (מונע מחיקת קטגוריה בשימוש).
  ticketStatusIdx: 'CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status)',
  ticketCategoryIdx: 'CREATE INDEX IF NOT EXISTS idx_tickets_categoryId ON tickets(categoryId)',
});

/**
 * ערכי Date נשמרים כטקסט ISO. כל שאר הטיפוסים נשמרים כפי שהם —
 * כדי שה-repository ימשיך לקבל בחזרה בדיוק את מה שהחזיר (מחרוזת/מספר/null).
 */
const toColumn = (value) => (value instanceof Date ? value.toISOString() : value);

/** @param {object} params אובייקט השדות של השאילתה */
const bind = (params) =>
  Object.fromEntries(Object.entries(params).map(([key, value]) => [key, toColumn(value)]));

/** @param {object} where תנאי שוויון. null נשלח כ-IS NULL, ולא כ-= NULL (תמיד false). */
function buildWhere(where) {
  const keys = Object.keys(where);
  if (keys.length === 0) return { sql: '', params: {} };

  const parts = keys.map((key) =>
    where[key] === null ? `${key} IS NULL` : `${key} = :${key}`,
  );
  const params = Object.fromEntries(
    keys.filter((key) => where[key] !== null).map((key) => [key, toColumn(where[key])]),
  );
  return { sql: ` WHERE ${parts.join(' AND ')}`, params };
}

/**
 * טבלה מבוססת SQLite — אותו ממשק כמו createTable ב-memory-db.
 *
 * @param {DatabaseSync} database
 * @param {string} table
 */
function createTable(database, table) {
  /**
   * Node's DatabaseSync נכשל על פרמטר שאינו מופיע בשאילתה ("Unknown named
   * parameter"). לכן מסננים את הפרמטרים לפי השמות שמופיעים בה בפועל —
   * אחרת אובייקט משותף לשתי שאילתות היה מפיל את השנייה.
   */
  const pickParams = (sql, params) =>
    Object.fromEntries(
      Object.entries(bind(params)).filter(([key]) => sql.includes(`:${key}`)),
    );

  const all = (sql, params = {}) => database.prepare(sql).all(pickParams(sql, params));
  const one = (sql, params = {}) => database.prepare(sql).get(pickParams(sql, params)) ?? null;

  return {
    async findOne(where) {
      const { sql, params } = buildWhere(where);
      return one(`SELECT * FROM ${table}${sql} LIMIT 1`, params);
    },

    async findMany({ where = {}, limit, offset = 0 } = {}) {
      const { sql, params } = buildWhere(where);
      // ORDER BY מפורש: בלעדיו SQLite לא מבטיח סדר, והעימוד לא יהיה יציב.
      // rowid הוא סדר ההוספה — חדש אחרון.
      if (limit === undefined) {
        return all(`SELECT * FROM ${table}${sql} ORDER BY rowid LIMIT -1 OFFSET :offset`, {
          ...params,
          offset,
        });
      }
      return all(`SELECT * FROM ${table}${sql} ORDER BY rowid LIMIT :limit OFFSET :offset`, {
        ...params,
        limit,
        offset,
      });
    },

    async count(where = {}) {
      const { sql, params } = buildWhere(where);
      return one(`SELECT COUNT(*) AS total FROM ${table}${sql}`, params).total;
    },

    async insert(data) {
      const id = data.id ?? randomUUID();
      const row = { ...data, id };
      const columns = Object.keys(row);

      return one(
        `INSERT INTO ${table} (${columns.join(', ')}) ` +
          `VALUES (${columns.map((key) => `:${key}`).join(', ')}) RETURNING *`,
        row,
      );
    },

    async update(where, changes) {
      const target = buildWhere(where);
      const keys = Object.keys(changes);
      if (keys.length === 0) return this.findOne(where);

      const assignments = keys.map((key) => `${key} = :c_${key}`).join(', ');
      const params = Object.fromEntries(
        keys.map((key) => [`c_${key}`, toColumn(changes[key])]),
      );
      // WHERE בבחירת הרשומה הראשונה בלבד — זהה להתנהגות memory-db.
      // ה-repository ממילא מעביר תמיד { id }, כך שזה עדכון של רשומה אחת.
      const row = one(`SELECT id FROM ${table}${target.sql} LIMIT 1`, target.params);
      if (!row) return null;
      return one(
        `UPDATE ${table} SET ${assignments} WHERE id = :targetId RETURNING *`,
        { ...params, targetId: row.id },
      );
    },

    async delete(where) {
      const { sql, params } = buildWhere(where);
      const row = one(`SELECT id FROM ${table}${sql} LIMIT 1`, params);
      if (!row) return null;
      return one(`DELETE FROM ${table} WHERE id = :targetId RETURNING *`, { targetId: row.id });
    },
  };
}

/**
 * יוצר לקוח DB מבוסס קובץ.
 *
 * @param {{ file: string }} options
 * @returns {{ tickets: object, categories: object, close: () => void }}
 */
export function createSqliteDb({ file }) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });

  const database = new DatabaseSync(file);
  // מפתח זר חייב להידלק ידנית ב-SQLite.
  database.exec('PRAGMA foreign_keys = ON');
  database.exec('PRAGMA journal_mode = WAL');

  for (const statement of Object.values(SCHEMA)) database.exec(statement);

  const tickets = createTable(database, 'tickets');
  const categories = createTable(database, 'categories');

  return {
    tickets,
    categories,

    /** סוגר את הקובץ. נקרא בכיבוי מסודר ובטסטים. */
    close() {
      database.close();
    },
  };
}
