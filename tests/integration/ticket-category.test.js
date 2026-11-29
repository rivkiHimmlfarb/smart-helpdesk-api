import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../src/app.js';
import { createMemoryDb } from '../helpers/memory-db.js';
import { CATEGORY_NAME_1, CATEGORY_NAME_4 } from '../helpers/fixtures.js';

let server;
let baseUrl;

before(async () => {
  const app = createApp({ db: createMemoryDb() });
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

/** @param {string} path @param {object} [init] */
const request = async (path, init) => {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};

const MISSING_UUID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';

describe('הקשר שבין קריאות לקטגוריות', () => {
  let categoryId;

  before(async () => {
    const created = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: CATEGORY_NAME_1 }),
    });
    categoryId = created.body.id;
  });

  test('POST /tickets מקבל categoryId קיים', async () => {
    const { status, body } = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'טקסט לדוגמה',
        body: 'טקסט לדוגמה',
        priority: 'medium',
        categoryId,
      }),
    });

    assert.equal(status, 201);
    assert.equal(body.categoryId, categoryId);
  });

  test('POST /tickets עם categoryId שאינו קיים מחזיר 404', async () => {
    const { status, body } = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'טקסט לדוגמה 2',
        body: 'טקסט לדוגמה',
        priority: 'medium',
        categoryId: MISSING_UUID,
      }),
    });

    // 404 ולא 400: המזהה עצמו תקין מבנית (UUID), והפגם אינו בקלט אלא
    // בהפניה למשאב שאינו קיים — המשאב המבוקש הוא הקטגוריה, והיא לא נמצאה.
    assert.equal(status, 404);
    assert.equal(body.error.code, 'NOT_FOUND');
  });

  test('ה-404 על קטגוריה חסרה מצביע על השדה שצריך לתקן', async () => {
    const { body } = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'טקסט לדוגמה 7',
        body: 'טקסט לדוגמה',
        categoryId: MISSING_UUID,
      }),
    });

    // ה-details נבנים ב-service (רק הוא מדבר עם ה-repository) ומוחזרים
    // ללקוח ב-404, אחרת אין לו דרך לדעת איזה שדה בגוף פגום.
    assert.equal(body.error.details.length, 1);
    assert.equal(body.error.details[0].target, 'reference');
    assert.equal(body.error.details[0].path, 'categoryId');
  });

  test('POST /tickets ללא categoryId עובר', async () => {
    const { status, body } = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'טקסט לדוגמה 3',
        body: 'טקסט לדוגמה',
        priority: 'medium',
      }),
    });

    assert.equal(status, 201);
    assert.equal(body.categoryId, undefined);
  });

  test('POST /tickets ללא priority מקבל medium', async () => {
    const { status, body } = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'טקסט לדוגמה 9',
        body: 'טקסט לדוגמה',
      }),
    });

    assert.equal(status, 201);
    assert.equal(body.priority, 'medium');
    assert.equal(body.status, 'open', 'הסטטוס ההתחלתי נקבע בשרת');
  });

  test('DELETE /categories/:id של קטגוריה בשימוש מחזיר 409', async () => {
    const { status, body } = await request(`/categories/${categoryId}`, { method: 'DELETE' });

    assert.equal(status, 409);
    assert.equal(body.error.code, 'CONFLICT');
  });

  test('הקטגוריה עדיין קיימת אחרי מחיקה שנדחתה', async () => {
    const { status } = await request(`/categories/${categoryId}`);

    assert.equal(status, 200);
  });

  test('PATCH /tickets/:id עם categoryId שאינו קיים מחזיר 404', async () => {
    const created = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'טקסט לדוגמה 4',
        body: 'טקסט לדוגמה',
        priority: 'medium',
      }),
    });

    const { status, body } = await request(`/tickets/${created.body.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ categoryId: MISSING_UUID }),
    });

    assert.equal(status, 404);
    assert.equal(body.error.code, 'NOT_FOUND');
  });

  test('PATCH /tickets/:id מעדכן status לסטטוס מותר', async () => {
    const created = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'טקסט לדוגמה 10',
        body: 'טקסט לדוגמה',
      }),
    });

    const { status, body } = await request(`/tickets/${created.body.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'in_progress' }),
    });

    assert.equal(status, 200);
    assert.equal(body.status, 'in_progress');
  });

  test('PATCH /tickets/:id דוחה status שאינו ברשימה ב-400', async () => {
    const created = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'טקסט לדוגמה 11',
        body: 'טקסט לדוגמה',
      }),
    });

    const { status, body } = await request(`/tickets/${created.body.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'closed' }),
    });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_FAILED');
  });

  test('DELETE /categories/:id מצליח אחרי שכל הקריאות התלויות נמחקו', async () => {
    // קטגוריה משל עצמו ולא זו המשותפת: לקטגוריה המשותפת יש קריאה שנוצרה בטסט
    // הראשון ואינה נמחקת, ואז המחיקה כאן הייתה תלויה בסדר הרצת הטסטים.
    const own = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: CATEGORY_NAME_4 }),
    });
    const ownCategoryId = own.body.id;

    const created = [];
    for (const subject of ['טקסט לדוגמה 5', 'טקסט לדוגמה 6']) {
      const { status, body } = await request('/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, body: 'טקסט לדוגמה', priority: 'medium', categoryId: ownCategoryId }),
      });
      assert.equal(status, 201);
      created.push(body.id);
    }

    const blocked = await request(`/categories/${ownCategoryId}`, { method: 'DELETE' });
    assert.equal(blocked.status, 409, 'המחיקה נחסמת כל עוד יש קריאה תלויה');

    for (const id of created) {
      const { status } = await request(`/tickets/${id}`, { method: 'DELETE' });
      assert.equal(status, 204);
    }

    const { status } = await request(`/categories/${ownCategoryId}`, { method: 'DELETE' });
    assert.equal(status, 204, 'המחיקה עוברת לאחר שכל התלויות הוסרו');
  });
});
