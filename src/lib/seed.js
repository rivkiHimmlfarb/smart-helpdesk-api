/**
 * נתוני דמה ל-DB בזיכרון.
 *
 * אינם נטענים אוטומטית — ה-DB עולה ריק. כדי לראות נתונים בפיתוח:
 *
 *   import { createMemoryDb } from './memory-db.js';
 *   import { seed } from './seed.js';
 *   createMemoryDb(seed);
 *
 * המזהים קבועים (לא randomUUID) כדי שאפשר יהיה להעתיק אותם ישירות
 * לתוך Swagger UI ולבדוק getById / patch / delete בלי לחפש קודם את המזהה.
 *
 * הערכים כאן הם מצייני מקום בלבד — אין כאן תוכן אמיתי.
 */

export const SEED_CATEGORY_HARDWARE = '11111111-1111-4111-8111-111111111111';
export const SEED_CATEGORY_SOFTWARE = '22222222-2222-4222-8222-222222222222';

const AT = '2026-01-01T00:00:00.000Z';

export const seed = {
  categorySeed: [
    {
      id: SEED_CATEGORY_HARDWARE,
      name: 'קטגוריה 1',
      description: 'טקסט לדוגמה',
      createdAt: AT,
      updatedAt: AT,
    },
    {
      id: SEED_CATEGORY_SOFTWARE,
      name: 'קטגוריה 2',
      description: null,
      createdAt: AT,
      updatedAt: AT,
    },
  ],

  seed: [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      subject: 'כותרת 1',
      body: 'טקסט לדוגמה',
      priority: 'medium',
      status: 'open',
      assigneeId: null,
      categoryId: SEED_CATEGORY_HARDWARE,
      createdAt: AT,
      updatedAt: AT,
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      subject: 'כותרת 2',
      body: 'טקסט לדוגמה',
      priority: 'high',
      status: 'in_progress',
      assigneeId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      categoryId: SEED_CATEGORY_SOFTWARE,
      createdAt: AT,
      updatedAt: AT,
    },
  ],
};
