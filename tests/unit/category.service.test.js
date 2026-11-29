import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createCategoryService } from '../../src/services/category.service.js';
import { CATEGORY_NAME_1, CATEGORY_NAME_2, VALID_CATEGORY } from '../helpers/fixtures.js';

/** repository מדומה — רק המתודות שהשירות משתמש בהן */
function makeRepository(overrides = {}) {
  const calls = { create: [], updateById: [], deleteById: [], countTickets: [] };
  const repository = {
    findById: async () => null,
    findByName: async () => null,
    findMany: async () => [],
    count: async () => 0,
    countTickets: async (id) => {
      calls.countTickets.push(id);
      return 0;
    },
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

describe('categoryService.create', () => {
  test('מוסיף createdAt ו-updatedAt', async () => {
    const { repository } = makeRepository();
    const service = createCategoryService({ categoryRepository: repository });

    const category = await service.create(VALID_CATEGORY);

    assert.ok(category.createdAt instanceof Date);
    assert.ok(category.updatedAt instanceof Date);
  });

  test('מעביר את description הלאה כפי שהוא', async () => {
    const { repository, calls } = makeRepository();
    const service = createCategoryService({ categoryRepository: repository });

    await service.create(VALID_CATEGORY);

    assert.equal(calls.create[0].description, 'טקסט לדוגמה');
  });

  test('זורק CONFLICT כשכבר קיימת קטגוריה באותו שם', async () => {
    const { repository } = makeRepository({
      findByName: async () => ({ id: 'existing' }),
    });
    const service = createCategoryService({ categoryRepository: repository });

    await assert.rejects(() => service.create(VALID_CATEGORY), (err) => {
      assert.equal(err.code, 'CONFLICT');
      assert.equal(err.httpStatus, 409);
      return true;
    });
  });
});

describe('categoryService.update', () => {
  test('זורק VALIDATION_FAILED על עדכון ריק — הכלל שהוצא מהסכמה', async () => {
    const { repository } = makeRepository();
    const service = createCategoryService({ categoryRepository: repository });

    await assert.rejects(() => service.update('some-id', {}), (err) => {
      assert.equal(err.code, 'VALIDATION_FAILED');
      assert.equal(err.httpStatus, 400);
      return true;
    });
  });

  test('עדכון ריק נדחה לפני פנייה ל-repository', async () => {
    let findCalled = false;
    const { repository } = makeRepository({
      findById: async () => {
        findCalled = true;
        return { id: '1' };
      },
    });
    const service = createCategoryService({ categoryRepository: repository });

    await assert.rejects(() => service.update('1', {}));
    assert.equal(findCalled, false, 'לא בוצעה קריאה מיותרת ל-DB');
  });

  test('זורק NOT_FOUND כשהקטגוריה לא קיימת', async () => {
    const { repository } = makeRepository({ findById: async () => null });
    const service = createCategoryService({ categoryRepository: repository });

    await assert.rejects(() => service.update('missing', { name: CATEGORY_NAME_2 }), (err) => {
      assert.equal(err.code, 'NOT_FOUND');
      return true;
    });
  });

  test('מוסיף updatedAt לעדכון', async () => {
    const { repository, calls } = makeRepository({
      findById: async () => ({ id: '1', name: CATEGORY_NAME_1 }),
    });
    const service = createCategoryService({ categoryRepository: repository });

    await service.update('1', { description: 'טקסט לדוגמה 2' });

    assert.ok(calls.updateById[0].changes.updatedAt instanceof Date);
  });

  test('זורק CONFLICT כשמעדכנים לשם של קטגוריה אחרת', async () => {
    const { repository } = makeRepository({
      findById: async () => ({ id: '1', name: CATEGORY_NAME_1 }),
      findByName: async () => ({ id: '2' }),
    });
    const service = createCategoryService({ categoryRepository: repository });

    await assert.rejects(() => service.update('1', { name: CATEGORY_NAME_2 }), (err) => {
      assert.equal(err.code, 'CONFLICT');
      return true;
    });
  });

  test('אינו מתלונן כשהשם זהה לשם של אותה קטגוריה', async () => {
    const { repository } = makeRepository({
      findById: async () => ({ id: '1', name: CATEGORY_NAME_1 }),
      findByName: async () => ({ id: '1' }),
    });
    const service = createCategoryService({ categoryRepository: repository });

    const category = await service.update('1', { name: CATEGORY_NAME_1 });

    assert.equal(category.name, CATEGORY_NAME_1);
  });
});

describe('categoryService.list', () => {
  test('בונה meta עם totalPages ומעביר עימוד הלאה', async () => {
    let receivedFilter;
    const { repository } = makeRepository({
      findMany: async (filter) => {
        receivedFilter = filter;
        return [{ id: '1' }];
      },
      count: async () => 25,
    });
    const service = createCategoryService({ categoryRepository: repository });

    const result = await service.list({ page: 2, limit: 10 });

    assert.equal(result.meta.total, 25);
    assert.equal(result.meta.totalPages, 3);
    assert.deepEqual(receivedFilter, { page: 2, limit: 10 });
  });

  test('totalPages=0 כשאין רשומות', async () => {
    const { repository } = makeRepository();
    const service = createCategoryService({ categoryRepository: repository });

    const result = await service.list({ page: 1, limit: 20 });

    assert.equal(result.meta.total, 0);
    assert.equal(result.meta.totalPages, 0);
  });
});

describe('categoryService.getById / remove', () => {
  test('getById זורק NOT_FOUND כשלא נמצא', async () => {
    const { repository } = makeRepository();
    const service = createCategoryService({ categoryRepository: repository });

    await assert.rejects(() => service.getById('missing'), (err) => {
      assert.equal(err.code, 'NOT_FOUND');
      return true;
    });
  });

  test('remove זורק CONFLICT כשהקטגוריה משויכת לקריאה', async () => {
    const { repository, calls } = makeRepository({
      findById: async () => ({ id: '1' }),
      countTickets: async () => 3,
    });
    const service = createCategoryService({ categoryRepository: repository });

    await assert.rejects(() => service.remove('1'), (err) => {
      assert.equal(err.code, 'CONFLICT');
      assert.equal(err.httpStatus, 409);
      return true;
    });
    assert.equal(calls.deleteById.length, 0, 'לא בוצעה מחיקה');
  });

  test('remove בודק את מספר הקריאות לפי מזהה הקטגוריה', async () => {
    const { repository, calls } = makeRepository({
      findById: async () => ({ id: 'category-1' }),
    });
    const service = createCategoryService({ categoryRepository: repository });

    await service.remove('category-1');

    assert.deepEqual(calls.countTickets, ['category-1']);
  });

  test('remove מוחק כשאין קריאות תלויות', async () => {
    const { repository, calls } = makeRepository({
      findById: async () => ({ id: '1' }),
      countTickets: async () => 0,
    });
    const service = createCategoryService({ categoryRepository: repository });

    await service.remove('1');

    assert.equal(calls.deleteById.length, 1);
  });

  test('remove אינו מוחק כשהקטגוריה לא קיימת', async () => {
    const { repository, calls } = makeRepository();
    const service = createCategoryService({ categoryRepository: repository });

    await assert.rejects(() => service.remove('missing'));
    assert.equal(calls.deleteById.length, 0, 'לא בוצעה מחיקה');
    assert.equal(calls.countTickets.length, 0, 'לא נספרו קריאות');
  });
});
