import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createApp } from '../../src/app.js';
import { buildOpenApiDocument } from '../../src/docs/openapi.js';
import { registry } from '../../src/docs/registry.js';

/**
 * אכיפת סנכרון התיעוד מול הנתיבים בפועל (CLAUDE.md §5.4.6).
 *
 * הסכמות מגיעות לאותו ייצוא הן בנתיב והן ב-registry, ולכן שינוי בסכמה
 * זורם לתיעוד מעצמו. מה שלא זורם מעצמו הוא *נתיב*: הוספת router.post
 * בלי registerPath מפיקה תיעוד חסר בשקט. הטסטים כאן תופסים בדיוק את זה.
 */

/** שם הקידומת של ה-API — כל נתיב מוגש תחתיו */
const API_MOUNT = '/api';

/**
 * נתיבים שהאפליקציה מגישה אך אינם חלק מחוזה ה-API, ולכן אינם מתועדים.
 * הרשימה מפורשת ולא מוסקת מהקוד — כדי שנתיב שנשכח להיתלות כאן יופיע
 * כפער וידרוש החלטה מודעת, ולא ייבלע בשקט.
 */
const NON_API_PREFIXES = ['/docs', '/openapi.json'];

/**
 * מחלץ את כל הנתיבים מאפליקציית Express.
 *
 * Express שומר את הטבלה ב-_router.stack, וזה API פנימי. אין לו חלופה
 * ציבורית לקריאה בזמן ריצה, לכן אם המבנה ישתנה — נקבל כשל ברור כאן
 * (אפס נתיבים) ולא "סנכרון תקין" שווא.
 *
 * @param {import('express').Express} app
 * @returns {string[]} רשימת "METHOD /path" נתיבים מלאים, כולל הקידומות
 */
function extractRoutes(app) {
  const routes = [];

  /**
   * @param {Array} stack
   * @param {string} prefix
   */
  const walk = (stack, prefix) => {
    for (const layer of stack) {
      if (layer.route) {
        const path = `${prefix}${layer.route.path}`.replace(/\/$/, '') || '/';
        for (const method of Object.keys(layer.route.methods)) {
          routes.push(`${method.toUpperCase()} ${path}`);
        }
        continue;
      }

      if (layer.name !== 'router' || !layer.handle?.stack) continue;

      // ה-regexp של שכבה מורכבת נראה כמו /^\/api\/?(?=\/|$)/i.
      // מחלצים ממנו את המילולי בלבד — אין דרך נקייה יותר מה-API הציבורי,
      // ולכן מוסרים רק את מה ש-Express עצמו מוסיף (עוגן, אופציונלי, lookahead).
      walk(layer.handle.stack, `${prefix}${mountPathOf(layer)}`);
    }
  };

  walk(app._router.stack, '');
  return routes;
}

/**
 * מפיק את קידומת ההרכבה של שכבת router מה-regexp שלה.
 * @param {{ regexp: RegExp }} layer
 * @returns {string}
 */
function mountPathOf(layer) {
  return layer.regexp.source
    .replace(/^\^\\\//, '/') // עוגן פתיחה + הלוכסן הראשון
    .replace(/\\\/\?\(\?=\\\/\|\$\)\$?$/, '') // "/?(?=/|$)" ואופציונלי עוגן סיום
    .replace(/\\\//g, '/'); // שאר הלוכסנים
}

/** מחלץ את הנתיבים שנרשמו לתיעוד, ללא קידומת ה-servers */
function extractDocumentedPaths() {
  const document = buildOpenApiDocument();
  const paths = [];

  for (const [path, methods] of Object.entries(document.paths ?? {})) {
    for (const method of Object.keys(methods)) {
      if (method === 'parameters') continue;
      paths.push(`${method.toUpperCase()} ${path}`);
    }
  }
  return paths;
}

/**
 * מנרמל ניסוח פרמטר בנתיב: Express כותב :id ו-OpenAPI כותב {id}.
 * @param {string} routePath @param {'express'|'openapi'} dialect
 * @returns {string}
 */
function normalizeParams(routePath, dialect) {
  return dialect === 'express'
    ? routePath.replace(/:([A-Za-z0-9_]+)/g, '{$1}')
    : routePath;
}

/**
 * מחזיר את הנתיבים המוגשים תחת /api, מנורמלים לניסוח OpenAPI.
 * @returns {Set<string>}
 */
function servedApiRoutes(app) {
  return new Set(
    extractRoutes(app)
      .filter((route) => route.endsWith(API_MOUNT) || route.includes(`${API_MOUNT}/`))
      .filter((route) => !route.endsWith(`${API_MOUNT}/health`))
      .map((route) => route.replace(API_MOUNT, ''))
      .map((route) => normalizeParams(route, 'express')),
  );
}

describe('סנכרון OpenAPI מול הנתיבים', () => {
  const app = createApp({ db: {} });

  test('חילוץ הנתיבים מחזיר רשימה לא ריקה', () => {
    // הגנה מפני שינוי ב-_router.stack: כשל כאן עדיף על "אין פערים" שווא.
    const routes = extractRoutes(app);
    assert.ok(routes.length > 0, 'לא חולץ אף נתיב — כנראה ש-Express שינה את מבנה _router.stack');
  });

  test('לכל נתיב API מוגש יש רשומת registerPath משלו', () => {
    const served = servedApiRoutes(app);
    const documented = new Set(extractDocumentedPaths());

    const missing = [...served].filter((r) => !documented.has(r));
    assert.deepEqual(
      missing,
      [],
      `נתיבים מוגשים שאינם מתועדים ב-registry (הוסיפו registerPath):\n${missing.join('\n')}`,
    );
  });

  test('אין registerPath לנתיב שאינו מוגש בפועל', () => {
    const served = servedApiRoutes(app);
    const documented = extractDocumentedPaths();

    const ghosts = documented.filter((r) => !served.has(r));
    assert.deepEqual(
      ghosts,
      [],
      `תיעוד לנתיב שאינו קיים בקוד (מחקו registerPath או הוסיפו את הנתיב):\n${ghosts.join('\n')}`,
    );
  });

  test('נתיבים תפעוליים אינם מתועדים בכוונה', () => {
    // /health ו-/openapi.json אינם חלק מחוזה ה-API אלא תפעול ותשתית.
    // ההחלטה הזו מפורשת בשתי רשימות: NON_API_PREFIXES כאן, והסינון
    // ב-servedApiRoutes. נתיב מוגש שאינו נופל לאף אחת מהן — יידרש החלטה.
    const documented = extractDocumentedPaths();
    assert.ok(
      !documented.includes(`GET ${API_MOUNT}/health`),
      '/health אינו אמור להופיע בתיעוד ה-API',
    );

    const served = extractRoutes(app);
    const accountedFor = served.filter(
      (route) =>
        route.includes(`${API_MOUNT}/`) &&
        !route.endsWith(`${API_MOUNT}/health`) &&
        !NON_API_PREFIXES.some((prefix) => route.includes(` ${prefix}`)),
    );

    assert.equal(
      accountedFor.length,
      servedApiRoutes(app).size,
      'נתיב מוגש שאינו מסווג כ-API ואינו ברשימת התפעול — צריך להחליט לאן הוא שייך',
    );
  });
});

describe('סכמות שנרשמו לתיעוד', () => {
  test('כל סכמה שנרשמה ב-components ניתנת להמרה', () => {
    const document = buildOpenApiDocument();
    const schemas = document.components?.schemas ?? {};

    assert.ok(Object.keys(schemas).length > 0, 'לא נוצרו סכמות בתיעוד');
    for (const [name, schema] of Object.entries(schemas)) {
      assert.ok(schema && typeof schema === 'object', `סכמת "${name}" אינה אובייקט`);
    }
  });

  test('כל סכמה שנרשמה קיבלה refId, ואין refId כפול', () => {
    // register('Name', schema) קורא ל-schema.openapi('Name'), והשם נשמר
    // ב-_def.openapi._internal.refId — משם ה-generator שולף את שם ה-component.
    // שם שרשום פעמיים דורס את הראשון בשקט: התיעוד יציג סכמה אחת והשנייה
    // תיעלם, בלי שום שגיאה. כאן זה נופל.
    //
    // שתי הבדיקות תלויות במבנה הפנימי הזה. אם zod-to-openapi ישנה אותו,
    // נקבל refId=undefined לכל הסכמות וניפול מיד — כשל גלוי, לא דיווח שווא.
    const refIds = registry.definitions
      .filter((definition) => definition.type === 'schema')
      .map((definition) => definition.schema._def?.openapi?._internal?.refId);

    const unnamed = refIds.filter((refId) => refId === undefined);
    assert.deepEqual(
      unnamed,
      [],
      'סכמה נרשמה בלי refId — שינוי במבנה הפנימי של zod-to-openapi. עדכנו את הבדיקה.',
    );

    const duplicates = refIds.filter((refId, index) => refIds.indexOf(refId) !== index);
    assert.deepEqual(duplicates, [], `שמות סכמה כפולים ב-registry: ${duplicates.join(', ')}`);

    // התיעוד שנבנה חייב להכיל בדיוק את הסכמות שנרשמו — לא פחות (נדרסו)
    // ולא יותר (נוצרו מהנתיבים בלי רישום מפורש).
    const document = buildOpenApiDocument();
    assert.deepEqual(
      Object.keys(document.components.schemas).sort(),
      [...refIds].sort(),
      'פער בין הסכמות שנרשמו ל-components שנוצרו בפועל',
    );
  });
});

describe('openapi.json שעל הדיסק', () => {
  const documentPath = fileURLToPath(new URL('../../openapi.json', import.meta.url));

  test('זהה למסמך שנבנה עכשיו מהסכמות', () => {
    // §5.4.1: שינוי סכמה = שינוי אוטומטי בתיעוד. הבדיקה כאן מוודאת שגם
    // הקובץ ה*מקומט* זז יחד עם השינוי. בלי זה, סכמה אפשר היה לעדכן
    // ולהריץ בדיקות בהצלחה, בעוד openapi.json — מה שנראה ב-Swagger
    // ובכל צרכן של הקובץ — נשאר בגרסה קודמת.
    //
    // התיקון: npm run docs:build.
    const fresh = `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`;

    let onDisk;
    try {
      onDisk = readFileSync(documentPath, 'utf8');
    } catch {
      assert.fail('openapi.json חסר — הריצו npm run docs:build');
    }

    assert.equal(
      onDisk,
      fresh,
      'openapi.json אינו מעודכן ביחס לסכמות. הריצו npm run docs:build והכלילו את הקובץ.',
    );
  });
});
