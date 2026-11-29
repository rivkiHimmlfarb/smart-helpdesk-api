/**
 * נקודת ההרכבה של שכבת הנתונים.
 * כל repositories מקבלים את אותו לקוח DB, ומיוצאים כאובייקט אחד
 * שמוזרק ל-services (הזרקת תלות — אין ייבוא קשיח של DB בתוך service).
 */
import { createTicketRepository } from './ticket.repository.js';
import { createCategoryRepository } from './category.repository.js';

/**
 * @param {{ db: object }} deps
 */
export function createRepositories({ db }) {
  return Object.freeze({
    tickets: createTicketRepository({ db }),
    categories: createCategoryRepository({ db }),
  });
}

export { RepositoryError } from './errors.js';
export { createBaseRepository } from './base.repository.js';
