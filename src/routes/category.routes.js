import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../lib/async-handler.js';
import {
  CategoryCreateSchema,
  CategoryUpdateSchema,
  CategoryQuerySchema,
  CategoryParamsSchema,
} from '../schemas/category.schema.js';

/**
 * נתיבי הקטגוריות. השכבה הזו מגדירה נתיבים בלבד:
 * שרשור middleware והפניה ל-controller. אין כאן לוגיקה עסקית ואין try/catch —
 * העברת השגיאות ל-next נעשית ב-asyncHandler.
 *
 * @param {{ categoryController: object }} deps
 */
export function createCategoryRouter({ categoryController }) {
  const router = Router();

  router.post(
    '/',
    validate({ body: CategoryCreateSchema }),
    asyncHandler(categoryController.create),
  );

  router.get(
    '/',
    validate({ query: CategoryQuerySchema }),
    asyncHandler(categoryController.list),
  );

  router.get(
    '/:id',
    validate({ params: CategoryParamsSchema }),
    asyncHandler(categoryController.getById),
  );

  router.patch(
    '/:id',
    validate({ params: CategoryParamsSchema, body: CategoryUpdateSchema }),
    asyncHandler(categoryController.update),
  );

  router.delete(
    '/:id',
    validate({ params: CategoryParamsSchema }),
    asyncHandler(categoryController.remove),
  );

  return router;
}
