import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../src/app.js';
import { createMemoryDb } from '../helpers/memory-db.js';
import {
  CATEGORY_NAME_1,
  CATEGORY_NAME_2,
  CATEGORY_NAME_3,
  CATEGORY_NAME_4,
  NAME_ABOVE_MAX,
  NAME_AT_MIN,
  NAME_BELOW_MIN,
  VALID_CATEGORY,
} from '../helpers/fixtures.js';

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

describe('נתיבי הקטגוריות — זרימה מלאה', () => {
  let createdId;

  test('POST /categories יוצר קטגוריה ומחזיר 201', async () => {
    const { status, body } = await request('/categories', {
      method: 'POST',
      body: JSON.stringify(VALID_CATEGORY),
    });

    assert.equal(status, 201);
    assert.ok(body.id, 'מוחזר מזהה');
    assert.equal(body.name, VALID_CATEGORY.name);
    createdId = body.id;
  });

  test('POST /categories משלים description=null כשלא נשלח', async () => {
    const { status, body } = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: CATEGORY_NAME_2 }),
    });

    assert.equal(status, 201);
    assert.equal(body.description, null);
  });

  test('POST /categories דוחה שם כפול ב-409', async () => {
    const { status, body } = await request('/categories', {
      method: 'POST',
      body: JSON.stringify(VALID_CATEGORY),
    });

    assert.equal(status, 409);
    assert.equal(body.error.code, 'CONFLICT');
  });

  test('POST /categories דוחה שדה זר ב-400 ומחזיר פרטי ולידציה', async () => {
    const { status, body } = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: CATEGORY_NAME_3, hacker: true }),
    });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_FAILED');
    assert.ok(body.error.details.some((d) => d.code === 'unrecognized_keys'));
  });

  test('POST /categories מקבל שם באורך המינימום בדיוק', async () => {
    const { status, body } = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: NAME_AT_MIN }),
    });

    assert.equal(status, 201);
    assert.equal(body.name, NAME_AT_MIN);
  });

  test('POST /categories דוחה שם קצר מהמינימום בתו אחד ב-400', async () => {
    const { status, body } = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: NAME_BELOW_MIN }),
    });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_FAILED');
  });

  test('POST /categories דוחה שם ארוך מהמקסימום ב-400', async () => {
    const { status, body } = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: NAME_ABOVE_MAX }),
    });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_FAILED');
  });

  test('GET /categories מחזיר רשימה מעומדת עם meta', async () => {
    const { status, body } = await request('/categories?page=1&limit=10');

    assert.equal(status, 200);
    assert.ok(Array.isArray(body.items));

    // אין לקבע את מספר הפריטים: הוא תלוי בכמה קטגוריות יצרו הטסטים שלפניו.
    // בודקים את החוזה של העימוד — שהעמוד מלא ב-limit, ושהמטא עקבי עם הנתונים.
    const expectedTotal = await request('/categories?page=1&limit=100');
    assert.equal(body.meta.total, expectedTotal.body.meta.total);
    assert.equal(body.items.length, Math.min(body.meta.total, 10));
    assert.equal(body.meta.page, 1);
    assert.equal(body.meta.limit, 10);
    assert.equal(body.meta.totalPages, Math.ceil(body.meta.total / 10));
  });

  test('GET /categories מחיל ברירת מחדל של page/limit', async () => {
    const { body } = await request('/categories');

    assert.equal(body.meta.page, 1);
    assert.equal(body.meta.limit, 20);
  });

  test('GET /categories דוחה פרמטר שאילתה לא מוכר ב-400', async () => {
    const { status, body } = await request('/categories?name=abc');

    assert.equal(status, 400);
    assert.equal(body.error.details[0].target, 'query');
  });

  test('GET /categories/:id מחזיר את הקטגוריה', async () => {
    const { status, body } = await request(`/categories/${createdId}`);

    assert.equal(status, 200);
    assert.equal(body.id, createdId);
  });

  test('GET /categories/:id עם מזהה שאינו UUID מחזיר 400', async () => {
    const { status, body } = await request('/categories/not-a-uuid');

    assert.equal(status, 400);
    assert.equal(body.error.details[0].target, 'params');
  });

  test('GET /categories/:id שלא קיים מחזיר 404', async () => {
    const { status, body } = await request('/categories/3f2504e0-4f89-11d3-9a0c-0305e82c3301');

    assert.equal(status, 404);
    assert.equal(body.error.code, 'NOT_FOUND');
  });

  test('PATCH /categories/:id מעדכן שדה בודד', async () => {
    const { status, body } = await request(`/categories/${createdId}`, {
      method: 'PATCH',
      body: JSON.stringify({ description: 'טקסט לדוגמה 2' }),
    });

    assert.equal(status, 200);
    assert.equal(body.description, 'טקסט לדוגמה 2');
  });

  test('PATCH /categories/:id עם גוף ריק מחזיר 400', async () => {
    const { status, body } = await request(`/categories/${createdId}`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_FAILED');
  });

  test('PATCH /categories/:id לשינוי שם אינו מדווח על התנגשות עם עצמו', async () => {
    const { status, body } = await request(`/categories/${createdId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name: VALID_CATEGORY.name }),
    });

    assert.equal(status, 200);
    assert.equal(body.name, VALID_CATEGORY.name);
  });

  test('PATCH /categories/:id לשינוי שם תפוס מחזיר 409', async () => {
    const { status, body } = await request(`/categories/${createdId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name: CATEGORY_NAME_2 }),
    });

    assert.equal(status, 409);
    assert.equal(body.error.code, 'CONFLICT');
  });

  test('DELETE /categories/:id מחזיר 204 ואחר כך 404', async () => {
    const target = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: CATEGORY_NAME_4 }),
    });

    const deleted = await request(`/categories/${target.body.id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 204);
    assert.equal(deleted.body, null);

    const again = await request(`/categories/${target.body.id}`, { method: 'DELETE' });
    assert.equal(again.status, 404);
  });
});
