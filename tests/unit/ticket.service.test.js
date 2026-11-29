import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createTicketService } from '../../src/services/ticket.service.js';

/** repository מדומה — רק המתודות שהשירות משתמש בהן */
function makeRepository(overrides = {}) {
  const calls = { create: [], updateById: [], deleteById: [], findById: [], findCategoryById: [] };
  const repository = {
    findById: async () => null,
    findBySubject: async () => null,
    findMany: async () => [],
    count: async () => 0,
    create: async (data) => {
      calls.create.push(data);
      return { id: 'generated-id', ...data };
    },
    updateById: async (id, changes) => {
      calls.updateById.push({ id, changes });
      return { id, ...changes };
    },
    deleteById: async (id) => {
      calls.deleteById.push(id);
      return { id };
    },
    ...overrides,
  };
  return { repository, calls };
}

/** repository קטגוריות מדומה — עונה רק על findById, כפי שהשירות צורך */
function makeCategoryRepository(category = null, { onLookup } = {}) {
  return {
    async findById(id) {
      onLookup?.(id);
      return category;
    },
  };
}

const CATEGORY_ID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
const VALID_INPUT = { subject: 'טקסט לדוגמה', body: 'טקסט לדוגמה', priority: 'medium' };

describe('ticketService.create', () => {
  test('קובע status=open ואינו סומך על הלקוח', async () => {
    const { repository, calls } = makeRepository();
    const service = createTicketService({ ticketRepository: repository });

    // גם אם הלקוח שלח status משלו — הסכמה משמיטה אותו, וה-service דורס בכל מקרה
    const ticket = await service.create({ ...VALID_INPUT, status: 'resolved' });

    assert.equal(ticket.status, 'open');
    assert.equal(calls.create[0].status, 'open');
  });

  test('מוסיף createdAt ו-updatedAt', async () => {
    const { repository } = makeRepository();
    const service = createTicketService({ ticketRepository: repository });

    const ticket = await service.create(VALID_INPUT);

    assert.ok(ticket.createdAt instanceof Date);
    assert.ok(ticket.updatedAt instanceof Date);
  });

  test('זורק CONFLICT כשכבר קיימת קריאה עם אותה כותרת', async () => {
    const { repository } = makeRepository({
      findBySubject: async () => ({ id: 'existing' }),
    });
    const service = createTicketService({ ticketRepository: repository });

    await assert.rejects(() => service.create(VALID_INPUT), (err) => {
      assert.equal(err.code, 'CONFLICT');
      assert.equal(err.httpStatus, 409);
      return true;
    });
  });
});

describe('ticketService — הבדיקה העסקית מול הקטגוריות', () => {
  test('create מוצא את הקטגוריה ומאשר את היצירה', async () => {
    const { repository, calls } = makeRepository();
    const categoryRepository = makeCategoryRepository({ id: CATEGORY_ID });
    let lookedUp = null;
    const service = createTicketService({
      ticketRepository: repository,
      categoryRepository: makeCategoryRepository({ id: CATEGORY_ID }, { onLookup: (id) => { lookedUp = id; } }),
    });

    const ticket = await service.create({ ...VALID_INPUT, categoryId: CATEGORY_ID });

    assert.equal(lookedUp, CATEGORY_ID, 'הקיום נבדק מול ה-repository של הקטגוריות');
    assert.equal(calls.create[0].categoryId, CATEGORY_ID);
    assert.equal(ticket.status, 'open');
    assert.ok(categoryRepository);
  });

  test('create זורק NOT_FOUND עם 404 ופירוט על categoryId שאינו קיים', async () => {
    const { repository, calls } = makeRepository();
    const service = createTicketService({
      ticketRepository: repository,
      categoryRepository: makeCategoryRepository(null),
    });

    await assert.rejects(() => service.create({ ...VALID_INPUT, categoryId: CATEGORY_ID }), (err) => {
      assert.equal(err.code, 'NOT_FOUND');
      assert.equal(err.httpStatus, 404);
      // הפירוט מצביע על השדה שבגללו הבקשה נדחתה — הלקוח צריך לדעת מה לתקן
      assert.equal(err.details[0].path, 'categoryId');
      assert.equal(err.details[0].target, 'reference');
      return true;
    });

    assert.equal(calls.create.length, 0, 'קריאה לא נוצרה כשהקטגוריה חסרה');
  });

  test('create אינו פונה ל-repository של הקטגוריות כשלא נשלח categoryId', async () => {
    const { repository } = makeRepository();
    let lookupCount = 0;
    const service = createTicketService({
      ticketRepository: repository,
      categoryRepository: makeCategoryRepository(null, { onLookup: () => { lookupCount += 1; } }),
    });

    await service.create(VALID_INPUT);

    assert.equal(lookupCount, 0);
  });

  test('create עובד גם בלי categoryRepository מוזרק כשמדובר בקריאה בלי קטגוריה', async () => {
    const { repository } = makeRepository();
    const service = createTicketService({ ticketRepository: repository });

    const ticket = await service.create(VALID_INPUT);

    assert.equal(ticket.status, 'open');
  });

  test('update בודק את הקטגוריה החדשה לפני העדכון', async () => {
    const { repository, calls } = makeRepository({
      findById: async () => ({ id: '1', subject: 'old' }),
    });
    let lookedUp = null;
    const service = createTicketService({
      ticketRepository: repository,
      categoryRepository: makeCategoryRepository({ id: CATEGORY_ID }, { onLookup: (id) => { lookedUp = id; } }),
    });

    await service.update('1', { categoryId: CATEGORY_ID });

    assert.equal(lookedUp, CATEGORY_ID);
    assert.equal(calls.updateById[0].changes.categoryId, CATEGORY_ID);
  });

  test('update זורק NOT_FOUND כשה-categoryId החדש אינו קיים', async () => {
    const { repository, calls } = makeRepository({
      findById: async () => ({ id: '1', subject: 'old' }),
    });
    const service = createTicketService({
      ticketRepository: repository,
      categoryRepository: makeCategoryRepository(null),
    });

    await assert.rejects(() => service.update('1', { categoryId: CATEGORY_ID }), (err) => {
      assert.equal(err.code, 'NOT_FOUND');
      assert.equal(err.httpStatus, 404);
      return true;
    });

    assert.equal(calls.updateById.length, 0, 'העדכון לא בוצע כשהקטגוריה חסרה');
  });

  test('update מעדכן status בלי לגעת בקטגוריה', async () => {
    const { repository, calls } = makeRepository({
      findById: async () => ({ id: '1', subject: 'old', categoryId: CATEGORY_ID }),
    });
    let lookupCount = 0;
    const service = createTicketService({
      ticketRepository: repository,
      categoryRepository: makeCategoryRepository({ id: CATEGORY_ID }, { onLookup: () => { lookupCount += 1; } }),
    });

    const ticket = await service.update('1', { status: 'in_progress' });

    assert.equal(ticket.status, 'in_progress');
    assert.equal(lookupCount, 0, 'אין סיבה לבדוק קטגוריה שלא השתנתה');
    assert.equal(calls.updateById[0].changes.status, 'in_progress');
  });
});

describe('ticketService.update', () => {
  test('זורק VALIDATION_FAILED על עדכון ריק — הכלל שהוצא מהסכמה', async () => {
    const { repository } = makeRepository();
    const service = createTicketService({ ticketRepository: repository });

    await assert.rejects(() => service.update('some-id', {}), (err) => {
      assert.equal(err.code, 'VALIDATION_FAILED');
      assert.equal(err.httpStatus, 400);
      return true;
    });
  });

  test('זורק NOT_FOUND כשהקריאה לא קיימת', async () => {
    const { repository } = makeRepository({ findById: async () => null });
    const service = createTicketService({ ticketRepository: repository });

    await assert.rejects(() => service.update('missing', { priority: 'high' }), (err) => {
      assert.equal(err.code, 'NOT_FOUND');
      return true;
    });
  });

  test('מוסיף updatedAt לעדכון', async () => {
    const { repository, calls } = makeRepository({
      findById: async () => ({ id: '1', subject: 'old' }),
    });
    const service = createTicketService({ ticketRepository: repository });

    await service.update('1', { priority: 'high' });

    assert.ok(calls.updateById[0].changes.updatedAt instanceof Date);
  });

  test('זורק CONFLICT כשמעדכנים לכותרת של קריאה אחרת', async () => {
    const { repository } = makeRepository({
      findById: async () => ({ id: '1', subject: 'old' }),
      findBySubject: async () => ({ id: '2' }),
    });
    const service = createTicketService({ ticketRepository: repository });

    await assert.rejects(() => service.update('1', { subject: 'taken' }), (err) => {
      assert.equal(err.code, 'CONFLICT');
      return true;
    });
  });

  test('אינו מתלונן כשהכותרת זהה לכותרת של אותה קריאה', async () => {
    const { repository } = makeRepository({
      findById: async () => ({ id: '1', subject: 'same' }),
      findBySubject: async () => ({ id: '1' }),
    });
    const service = createTicketService({ ticketRepository: repository });

    const ticket = await service.update('1', { subject: 'same' });

    assert.equal(ticket.subject, 'same');
  });
});

describe('ticketService.list', () => {
  test('בונה meta עם totalPages ומעביר את הסינון הלאה', async () => {
    let receivedFilter;
    const { repository } = makeRepository({
      findMany: async (filter) => {
        receivedFilter = filter;
        return [{ id: '1' }];
      },
      count: async () => 25,
    });
    const service = createTicketService({ ticketRepository: repository });

    const result = await service.list({ status: 'open', page: 2, limit: 10 });

    assert.equal(result.meta.total, 25);
    assert.equal(result.meta.totalPages, 3);
    assert.deepEqual(receivedFilter, { status: 'open', page: 2, limit: 10 });
  });

  test('totalPages=0 כשאין רשומות', async () => {
    const { repository } = makeRepository();
    const service = createTicketService({ ticketRepository: repository });

    const result = await service.list({ page: 1, limit: 20 });

    assert.equal(result.meta.total, 0);
    assert.equal(result.meta.totalPages, 0);
  });
});

describe('ticketService.getById / remove', () => {
  test('getById זורק NOT_FOUND כשלא נמצא', async () => {
    const { repository } = makeRepository();
    const service = createTicketService({ ticketRepository: repository });

    await assert.rejects(() => service.getById('missing'), (err) => {
      assert.equal(err.code, 'NOT_FOUND');
      return true;
    });
  });

  test('remove אינו מוחק כשהקריאה לא קיימת', async () => {
    const { repository, calls } = makeRepository();
    const service = createTicketService({ ticketRepository: repository });

    await assert.rejects(() => service.remove('missing'));
    assert.equal(calls.deleteById.length, 0, 'לא בוצעה מחיקה');
  });
});
