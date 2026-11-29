import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { errorHandler, createErrorHandler } from '../../src/middleware/error-handler.js';
import {
  ValidationError,
  NotFoundError,
  ConflictError,
  InternalError,
} from '../../src/errors/index.js';

/** בונה res מדומה שאוסף את מה שנשלח */
function makeRes() {
  const res = {
    statusCode: null,
    body: null,
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

/**
 * מריץ את ה-error handler על שגיאה ומחזיר את ה-res המדומה.
 * handler אופציונלי — כשמדובר בהתנהגות debug שונה מזו של ברירת המחדל.
 */
function run(err, res = makeRes(), handler = errorHandler) {
  handler(err, { method: 'GET', originalUrl: '/x' }, res, () => {});
  return res;
}

/**
 * מריץ עם handler שחושף/מסתיר debug באופן מפורש.
 * אין לשנות את config (קפוא) או את הייצוא של המודול (namespace של ESM קפוא) —
 * לכן מזריקים את ההחלטה דרך ה-factory.
 */
function withDebugExposure(value, fn) {
  return fn(createErrorHandler({ shouldExposeDebug: () => value }));
}

describe('errorHandler', () => {
  test('ולידציה: 400 ומחזיר details ללקוח', () => {
    const details = [{ target: 'body', path: 'subject', code: 'too_small', message: 'm' }];
    const res = run(new ValidationError(details, 'inner reason'));

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'VALIDATION_FAILED');
    assert.deepEqual(res.body.error.details, details);
  });

  test('ValidationError עם details בלבד — לא מתייחס לארגומנט ראשון כהודעה', () => {
    const err = new ValidationError([{ target: 'body', path: 'a', code: 'c', message: 'm' }]);

    assert.equal(err.code, 'VALIDATION_FAILED');
    assert.equal(err.message, 'VALIDATION_FAILED', 'ההודעה נגזרת מהקוד');
    assert.equal(err.details.length, 1);
  });

  test('404 מחזיר NOT_FOUND', () => {
    const res = run(new NotFoundError('missing'));

    assert.equal(res.statusCode, 404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });

  test('409 מחזיר CONFLICT', () => {
    const res = run(new ConflictError('dup'));

    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'CONFLICT');
  });

  test('ZodError גולמי מנורמל ל-400 עם פרטים', () => {
    const parsed = z.object({ a: z.string() }).strict().safeParse({ a: 1, b: 2 });
    const res = run(parsed.error);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'VALIDATION_FAILED');
    assert.ok(res.body.error.details.length >= 1);
  });

  test('שגיאה לא צפויה: 500 בלי לחשוף את ההודעה הפנימית בפרודקשן', () => {
    const res = withDebugExposure(false, (handler) =>
      run(new InternalError('סוד פנימי'), makeRes(), handler),
    );

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.error.code, 'INTERNAL');
    assert.equal(res.body.error.message, 'INTERNAL');
    assert.equal(res.body.error.debug, undefined, 'אין debug בפרודקשן');
  });

  test('שגיאה לא צפויה: כשחושפים debug — הפירוט נכלל, ההודעה הציבורית לא משתנה', () => {
    const res = withDebugExposure(true, (handler) =>
      run(new InternalError('סוד פנימי'), makeRes(), handler),
    );

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.error.message, 'INTERNAL', 'ההודעה הציבורית לא משתנה');
    assert.equal(res.body.error.debug.message, 'סוד פנימי');
  });

  test('שגיאה לא מוכרת כלל מנורמלת ל-500', () => {
    const res = run(new Error('boom'));

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.error.code, 'INTERNAL');
  });

  test('JSON שבור של body-parser ממופה ל-400', () => {
    const err = Object.assign(new Error('bad json'), { type: 'entity.parse.failed' });
    const res = run(err);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'VALIDATION_FAILED');
  });

  test('כשהכותרות כבר נשלחו — מעביר ל-next בלי לכתוב תשובה', () => {
    const res = makeRes();
    res.headersSent = true;
    let passedToNext = null;

    errorHandler(new Error('late'), { method: 'GET', originalUrl: '/x' }, res, (e) => {
      passedToNext = e;
    });

    assert.ok(passedToNext, 'השגיאה הועברה הלאה');
    assert.equal(res.body, null, 'לא נכתבה תשובה שנייה');
  });
});
