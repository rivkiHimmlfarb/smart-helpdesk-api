import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../src/app.js';
import { createMemoryDb } from '../helpers/memory-db.js';
import { ApiError, checkHealth, ticketsService, categoriesService } from '../../client/src/api/helpdesk.service.js';

/**
 * בדיקת חיבור אמיתית בין לקוח ה-React לשרת: מריצים את השרת על פורט פנוי,
 * ומפעילים את קובץ השירות עצמו (client/src/api/helpdesk.service.js) מולו.
 * אם החוזה של השרת משתנה בלי לעדכן את הלקוח — הבדיקה כאן נופלת.
 */

let server;
let previousOrigin;

before(async () => {
  const app = createApp({ db: createMemoryDb() });
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  previousOrigin = process.env.HELPDESK_API_ORIGIN;
  process.env.HELPDESK_API_ORIGIN = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (previousOrigin === undefined) delete process.env.HELPDESK_API_ORIGIN;
  else process.env.HELPDESK_API_ORIGIN = previousOrigin;
  await new Promise((resolve) => server.close(resolve));
});

/** מחזיר את השגיאה שנזרקה, ונכשל אם הבקשה הצליחה */
async function expectError(promise) {
  try {
    await promise;
  } catch (err) {
    assert.ok(err instanceof ApiError, 'השגיאה צריכה להיות ApiError');
    return err;
  }
  assert.fail('הבקשה הייתה אמורה להיכשל');
}

describe('חיבור לקוח React ↔ שרת', () => {
  let categoryId;
  let ticketId;

  test('GET /health', async () => {
    assert.deepEqual(await checkHealth(), { status: 'ok' });
  });

  test('קטלוג: create → list → update', async () => {
    const created = await categoriesService.create({ name: 'קטגוריה 1', description: 'טקסט לדוגמה' });
    assert.equal(created.name, 'קטגוריה 1');
    categoryId = created.id;

    const list = await categoriesService.list({ page: 1, limit: 20 });
    assert.ok(list.items.some((c) => c.id === categoryId));

    const updated = await categoriesService.update(categoryId, { description: 'טקסט לדוגמה 2' });
    assert.equal(updated.description, 'טקסט לדוגמה 2');
  });

  test('קריאה: create מחיל ברירת מחדל של השרת (open, medium)', async () => {
    const created = await ticketsService.create({
      subject: 'טקסט לדוגמה',
      body: 'טקסט לדוגמה',
      categoryId,
    });
    assert.equal(created.status, 'open');
    assert.equal(created.priority, 'medium');
    ticketId = created.id;
  });

  test('קריאה: list עם סינון, getById ועדכון', async () => {
    const list = await ticketsService.list({ page: 1, limit: 10, status: 'open' });
    assert.ok(list.items.some((t) => t.id === ticketId));

    const got = await ticketsService.getById(ticketId);
    assert.equal(got.id, ticketId);

    const updated = await ticketsService.update(ticketId, { status: 'resolved' });
    assert.equal(updated.status, 'resolved');
  });

  test('409 — כותרת כפולה מתורגמת ל-ApiError עם reason מדויק', async () => {
    const err = await expectError(ticketsService.create({ subject: 'טקסט לדוגמה', body: 'טקסט לדוגמה' }));
    assert.equal(err.status, 409);
    assert.equal(err.code, 'CONFLICT');
    assert.equal(err.reason, 'TICKET_SUBJECT_EXISTS');
  });

  test('400 — שדה זר נדחה (סכמות strict) ומחזיר details', async () => {
    const err = await expectError(
      ticketsService.create({ subject: 'שם מלא 1', body: 'טקסט לדוגמה', extra: true }),
    );
    assert.equal(err.status, 400);
    assert.equal(err.code, 'VALIDATION_FAILED');
    assert.ok(err.details.some((d) => d.code === 'unrecognized_keys'));
  });

  test('400 — ערך enum לא חוקי בשאילתה', async () => {
    const err = await expectError(ticketsService.list({ status: 'bogus' }));
    assert.equal(err.status, 400);
    assert.equal(err.code, 'VALIDATION_FAILED');
  });

  test('400 — PATCH עם גוף ריק', async () => {
    const err = await expectError(ticketsService.update(ticketId, {}));
    assert.equal(err.status, 400);
    assert.equal(err.code, 'VALIDATION_FAILED');
  });

  test('404 — קריאה שאינה קיימת', async () => {
    const err = await expectError(ticketsService.getById('00000000-0000-4000-8000-000000000000'));
    assert.equal(err.status, 404);
    assert.equal(err.code, 'NOT_FOUND');
    assert.equal(err.reason, 'TICKET_NOT_FOUND');
  });

  test('400 — מזהה שאינו UUID נעצר בוולידציה של השרת', async () => {
    const err = await expectError(ticketsService.getById('not-a-uuid'));
    assert.equal(err.status, 400);
    assert.equal(err.code, 'VALIDATION_FAILED');
  });

  test('מזהה ריק נדחה לפני קריאה לרשת', async () => {
    // ה-throw סינכרוני בתוך getById, לפני שהבקשה הופכת ל-promise — עוטפים בקריאה
    const err = await expectError((async () => ticketsService.getById(''))());
    assert.equal(err.code, 'MISSING_ID');
  });

  test('DELETE מחזיר undefined (204)', async () => {
    assert.equal(await ticketsService.remove(ticketId), undefined);
    assert.equal(await categoriesService.remove(categoryId), undefined);
  });
});
