import { HTTP_STATUS } from '../config/constants.js';

/**
 * שכבת הבקרה של הקטגוריות: מתרגמת HTTP↔שירות.
 * אינה מכילה לוגיקה עסקית, אינה נוגעת ב-DB, ואינה בונה שגיאות —
 * שגיאה נזרקת מה-service ומתורגמת ל-HTTP ב-middleware של השגיאות.
 *
 * @param {{ categoryService: object }} deps
 */
export function createCategoryController({ categoryService }) {
  return Object.freeze({
    /** POST /categories */
    async create(req, res) {
      const category = await categoryService.create(req.body);
      res.status(HTTP_STATUS.CREATED).json(category);
    },

    /** GET /categories */
    async list(req, res) {
      const result = await categoryService.list(req.query);
      res.status(HTTP_STATUS.OK).json(result);
    },

    /** GET /categories/:id */
    async getById(req, res) {
      const category = await categoryService.getById(req.params.id);
      res.status(HTTP_STATUS.OK).json(category);
    },

    /** PATCH /categories/:id */
    async update(req, res) {
      const category = await categoryService.update(req.params.id, req.body);
      res.status(HTTP_STATUS.OK).json(category);
    },

    /** DELETE /categories/:id */
    async remove(req, res) {
      await categoryService.remove(req.params.id);
      res.status(HTTP_STATUS.NO_CONTENT).send();
    },
  });
}
