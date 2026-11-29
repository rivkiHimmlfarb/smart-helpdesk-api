/**
 * ממשק הטסטים ל-DB בזיכרון.
 *
 * המימוש עצמו עבר ל-src/lib/memory-db.js, כי הוא משמש גם כברירת המחדל
 * של הפרויקט (DB_DRIVER=memory) — ו-src/ אינו יכול לייבא מ-tests/.
 * הקובץ הזה נשאר כדי שטסטים ימשיכו לייבא מ-tests/helpers, בלי לדעת
 * שהמימוש עבר.
 */
export { createMemoryDb } from '../../src/lib/memory-db.js';
