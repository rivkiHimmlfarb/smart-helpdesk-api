import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { createSqliteDb } from '../../src/lib/sqlite-db.js';

/**
 * חוזה הקיימות: לקוח SQLite שנפתח, נסגר ונפתח מחדש על אותו קובץ —
 * מחזיר את הנתונים. זו הסיבה שהנתונים שורדים ריסטארט של השרת.
 *
 * הטסט עובד על קובץ זמני בתיקיית ה-OS, ולא על data/helpdesk.db,
 * כדי שלא ייגע בנתוני הפיתוח של המשתמש.
 */

/** @type {string} */
let dir;
/** @type {string} */
let file;

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'helpdesk-sqlite-'));
  file = join(dir, 'test.db');
});

// Windows משחרר את נעילת הקובץ באיחור אחרי close(). ניסיון מחיקה חוזר
// עד שהנעילה משתחררת — אחרת הטסט נכשל על ניקוי, לא על התנהגות.
after(async () => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch (err) {
      if (err.code !== 'EBUSY' && err.code !== 'EPERM') throw err;
      await delay(50);
    }
  }
});

describe('sqlite-db — קיימות', () => {
  it('שומר רשומה גם אחרי סגירה ופתיחה מחדש של אותו קובץ', async () => {
    const first = createSqliteDb({ file });
    const created = await first.tickets.insert({
      subject: 'כותרת 1',
      body: 'טקסט לדוגמה',
      priority: 'medium',
      status: 'open',
      assigneeId: null,
      categoryId: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    first.close();

    const second = createSqliteDb({ file });
    const found = await second.tickets.findOne({ id: created.id });
    second.close();

    assert.ok(found, 'הרשומה אמורה להימצא בקובץ אחרי פתיחה מחדש');
    assert.equal(found.subject, 'כותרת 1');
    assert.equal(found.createdAt, '2026-01-01T00:00:00.000Z', 'תאריך נשמר כ-ISO');
  });

  it('שומר עדכון ומחיקה', async () => {
    const db = createSqliteDb({ file });
    const created = await db.tickets.insert({
      subject: 'כותרת 2',
      body: 'טקסט לדוגמה',
      priority: 'low',
      status: 'open',
      assigneeId: null,
      categoryId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updated = await db.tickets.update({ id: created.id }, { status: 'in_progress' });
    assert.equal(updated.status, 'in_progress');

    const removed = await db.tickets.delete({ id: created.id });
    assert.equal(removed.id, created.id);
    assert.equal(await db.tickets.findOne({ id: created.id }), null);
    db.close();
  });

  it('אוכף כותרת ייחודית ברמת ה-DB', async () => {
    const db = createSqliteDb({ file });
    const base = {
      body: 'טקסט לדוגמה',
      priority: 'low',
      status: 'open',
      assigneeId: null,
      categoryId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await db.tickets.insert({ ...base, subject: 'כותרת 3' });
    await assert.rejects(
      () => db.tickets.insert({ ...base, subject: 'כותרת 3' }),
      /UNIQUE/i,
    );
    db.close();
  });

  it('מחזיר null עבור עדכון ומחיקה של רשומה שאינה קיימת', async () => {
    const db = createSqliteDb({ file });
    const missing = { id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' };
    assert.equal(await db.tickets.update(missing, { status: 'resolved' }), null);
    assert.equal(await db.tickets.delete(missing), null);
    db.close();
  });
});
