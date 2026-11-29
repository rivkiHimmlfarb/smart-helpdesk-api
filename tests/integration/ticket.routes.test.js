import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../src/app.js';
import { createMemoryDb } from '../helpers/memory-db.js';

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

const VALID_TICKET = {
  subject: 'טקסט לדוגמה',
  body: 'טקסט לדוגמה',
  priority: 'medium',
};

describe('נתיבי הקריאות — זרימה מלאה', () => {
  let createdId;

  test('POST /tickets יוצר קריאה ומחזיר 201', async () => {
    const { status, body } = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify(VALID_TICKET),
    });

    assert.equal(status, 201);
    assert.ok(body.id, 'מוחזר מזהה');
    assert.equal(body.status, 'open', 'status נקבע ב-service ולא מגיע מהלקוח');
    createdId = body.id;
  });

  test('POST /tickets דוחה כותרת כפולה ב-409', async () => {
    const { status, body } = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify(VALID_TICKET),
    });

    assert.equal(status, 409);
    assert.equal(body.error.code, 'CONFLICT');
  });

  test('POST /tickets דוחה שדה זר ב-400 ומחזיר פרטי ולידציה', async () => {
    const { status, body } = await request('/tickets', {
      method: 'POST',
      body: JSON.stringify({ ...VALID_TICKET, subject: 'נושא אחר כלשהו', hacker: true }),
    });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_FAILED');
    assert.ok(body.error.details.some((d) => d.code === 'unrecognized_keys'));
  });

  test('GET /tickets מחזיר רשימה מעומדת עם meta', async () => {
    const { status, body } = await request('/tickets?page=1&limit=10');

    assert.equal(status, 200);
    assert.equal(body.items.length, 1);
    assert.deepEqual(body.meta, { page: 1, limit: 10, total: 1, totalPages: 1 });
  });

  test('GET /tickets ממיר page/limit למספרים ומחיל ברירת מחדל', async () => {
    const { body } = await request('/tickets');

    assert.equal(body.meta.page, 1);
    assert.equal(body.meta.limit, 20);
  });

  test('GET /tickets/:id מחזיר את הקריאה', async () => {
    const { status, body } = await request(`/tickets/${createdId}`);

    assert.equal(status, 200);
    assert.equal(body.id, createdId);
  });

  test('GET /tickets/:id עם מזהה שאינו UUID מחזיר 400', async () => {
    const { status, body } = await request('/tickets/not-a-uuid');

    assert.equal(status, 400);
    assert.equal(body.error.details[0].target, 'params');
  });

  test('GET /tickets/:id שלא קיים מחזיר 404', async () => {
    const { status, body } = await request('/tickets/3f2504e0-4f89-11d3-9a0c-0305e82c3301');

    assert.equal(status, 404);
    assert.equal(body.error.code, 'NOT_FOUND');
  });

  test('PATCH /tickets/:id מעדכן שדה בודד', async () => {
    const { status, body } = await request(`/tickets/${createdId}`, {
      method: 'PATCH',
      body: JSON.stringify({ priority: 'high' }),
    });

    assert.equal(status, 200);
    assert.equal(body.priority, 'high');
  });

  test('PATCH /tickets/:id עם גוף ריק מחזיר 400', async () => {
    const { status, body } = await request(`/tickets/${createdId}`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_FAILED');
  });

  test('DELETE /tickets/:id מחזיר 204 ואחר כך 404', async () => {
    const deleted = await request(`/tickets/${createdId}`, { method: 'DELETE' });
    assert.equal(deleted.status, 204);
    assert.equal(deleted.body, null);

    const again = await request(`/tickets/${createdId}`, { method: 'DELETE' });
    assert.equal(again.status, 404);
  });
});
