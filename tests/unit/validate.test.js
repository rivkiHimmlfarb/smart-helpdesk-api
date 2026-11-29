import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { validate } from '../../src/middleware/validate.js';

/** בונה req מדומה עם getters לקריאה בלבד, כמו ב-Express 5 */
function makeReq({ body = {}, query = {}, params = {} } = {}) {
  const req = {};
  Object.defineProperty(req, 'query', { get: () => query, configurable: true });
  Object.defineProperty(req, 'params', { get: () => params, configurable: true });
  req.body = body;
  return req;
}

/** מריץ middleware ומחזיר {next, err} */
function run(middleware, req) {
  let captured;
  let called = false;
  middleware(req, {}, (err) => {
    called = true;
    captured = err;
  });
  return { called, err: captured };
}

describe('validate', () => {
  test('מחליף את req.params גם כשהוא readonly', () => {
    const schema = z.object({ id: z.string().uuid() }).strict();
    const id = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
    const req = makeReq({ params: { id } });

    const { called, err } = run(validate({ params: schema }), req);

    assert.equal(err, undefined, 'לא אמורה להיות שגיאה');
    assert.equal(called, true);
    assert.deepEqual(req.params, { id });
  });

  test('דוחה פרמטר שאינו UUID ומחזיר פרטים', () => {
    const schema = z.object({ id: z.string().uuid() }).strict();
    const req = makeReq({ params: { id: 'not-a-uuid' } });

    const { err } = run(validate({ params: schema }), req);

    assert.ok(err, 'אמורה להיות שגיאת ולידציה');
    assert.equal(err.code, 'VALIDATION_FAILED');
    assert.equal(err.httpStatus, 400);
    assert.equal(err.details[0].target, 'params');
    assert.equal(err.details[0].path, 'id');
  });

  test('דוחה שדה זר בגוף הבקשה', () => {
    const schema = z.object({ subject: z.string() }).strict();
    const req = makeReq({ body: { subject: 'x', extra: 'y' } });

    const { err } = run(validate({ body: schema }), req);

    assert.ok(err);
    assert.equal(err.details[0].target, 'body');
    assert.equal(err.details[0].code, 'unrecognized_keys');
  });

  test('מיישם ברירת מחדל ו-coerce על query', () => {
    const schema = z
      .object({ page: z.coerce.number().int().min(1).default(1) })
      .strict();
    const req = makeReq({ query: { page: '3' } });

    const { called, err } = run(validate({ query: schema }), req);

    assert.equal(err, undefined);
    assert.equal(called, true);
    assert.equal(req.query.page, 3);
    assert.equal(typeof req.query.page, 'number');
  });

  test('מחזיר קלט ריק כמלא-ברירת-מחדל כשיש defaults', () => {
    const schema = z
      .object({ page: z.coerce.number().int().min(1).default(1) })
      .strict();
    const req = makeReq({});

    const { err } = run(validate({ query: schema }), req);

    assert.equal(err, undefined);
    assert.equal(req.query.page, 1);
  });

  test('זורק בזמן הבנייה על יעד לא מוכר', () => {
    assert.throws(() => validate({ headers: z.object({}) }), /unknown target/);
  });

  test('לא נוגע בחלקים שלא הוגדרו להם סכמה', () => {
    const req = makeReq({ body: { keep: 'me' }, params: { id: 'abc' } });

    const { err } = run(validate({ query: z.object({}).strict() }), req);

    assert.equal(err, undefined);
    assert.deepEqual(req.body, { keep: 'me' });
    assert.deepEqual(req.params, { id: 'abc' });
  });
});
