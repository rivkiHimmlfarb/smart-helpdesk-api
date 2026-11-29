import { createRepositories } from './repositories/index.js';
import { createTicketService } from './services/ticket.service.js';
import { createCategoryService } from './services/category.service.js';
import { createTicketController } from './controllers/ticket.controller.js';
import { createCategoryController } from './controllers/category.controller.js';

/**
 * נקודת ההרכבה היחידה (composition root).
 *
 * כאן — ורק כאן — מחוברות השכבות זו לזו: repositories ← services ← controllers.
 * שאר הקוד מקבל את התלויות שלו כפרמטרים, ולכן אפשר להחליף כל שכבה במוק בטסטים.
 *
 * @param {{ db: object }} deps
 */
export function createContainer({ db }) {
  const repositories = createRepositories({ db });

  const services = Object.freeze({
    tickets: createTicketService({
      ticketRepository: repositories.tickets,
      categoryRepository: repositories.categories,
    }),
    categories: createCategoryService({ categoryRepository: repositories.categories }),
  });

  const controllers = Object.freeze({
    tickets: createTicketController({ ticketService: services.tickets }),
    categories: createCategoryController({ categoryService: services.categories }),
  });

  return Object.freeze({ repositories, services, controllers });
}
