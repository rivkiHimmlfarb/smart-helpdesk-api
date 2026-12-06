/**
 * שכבת שירות ל-React עבור Smart Helpdesk API.
 *
 * מקור האמת לחוזי ה-API הוא ה-OpenAPI שנוצר מהסכמות ב-`openapi.json`.
 * הקובץ הזה לא מגדיר מחדש סכמות — הוא רק קורא לנתיבים הקיימים וממפה
 * את תגובות השגיאה האחידות לאובייקט שגיאה בעל שם.
 */

/** זמן המתנה ברירת מחדל — כיבוי בקשה שנתקעה, כדי שה-UI לא יישאר בטעינה */
const DEFAULT_TIMEOUT_MS = 15000;

/** @typedef {{ code: string, message: string, details?: Array<object> }} ApiErrorBody */
/** @typedef {{ status: number, code: string, message: string, details: Array<object> }} ApiError */

export class ApiError extends Error {
  /**
   * @param {{ status: number, code: string, reason?: string, message?: string, details?: Array<object> }} payload
   */
  constructor({ status, code, reason, message, details }) {
    super(message || code);
    this.name = 'ApiError';
    this.status = status;
    /** קוד כללי: VALIDATION_FAILED | CONFLICT | NOT_FOUND | INTERNAL | ... */
    this.code = code;
    /** סיבה מדויקת מהשרת, אם קיימת: TICKET_SUBJECT_EXISTS, TICKET_NOT_FOUND, ... */
    this.reason = reason ?? code;
    this.details = details ?? [];
  }
}

/**
 * גרסת ברירת המחדל של בסיס הכתובת:
 * - בדפדפן (Vite): '/api' — יחסי לאותו origin, והפרוקסי מפנה לשרת.
 * - ב-Node (טסטים, סקריפטים): absolute URL, כי fetch של Node דורש כתובת מלאה.
 */
function resolveBaseUrl() {
  const configured = import.meta.env?.VITE_API_BASE_URL?.replace(/\/$/, '');
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location?.origin) return '/api';
  const origin = globalThis.process?.env?.HELPDESK_API_ORIGIN;
  return origin ? `${origin.replace(/\/$/, '')}/api` : 'http://localhost:3000/api';
}

/**
 * מבצע בקשת fetch ומחזיר JSON מפורש (או undefined ב-204).
 * שגיאת HTTP מומרת ל-ApiError עם status, code ו-details — כדי שהקומפוננטה
 * תוכל להחליט מה להציג בלי לפענח את מבנה התגובה בעצמה.
 *
 * @param {string} path  נתיב יחסי ל-BASE_URL, כולל פרמטרים בשאילתה
 * @param {{ method?: string, body?: unknown, signal?: AbortSignal, timeoutMs?: number }} [options]
 */
async function request(path, { method = 'GET', body, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // שרשור הביטול של הקורא לשליטה הפנימית (ה-timeout)
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    // Dereference at call time so tests can stub fetch and env per-run.
    const baseUrl = resolveBaseUrl();
    const fetchImpl = globalThis.fetch;
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (response.status === 204) return undefined;

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      throw toApiError(response.status, payload);
    }

    return payload;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * קודי השגיאה הכלליים של השרת. עבור CONFLICT / NOT_FOUND ה-details נושאים
 * את הסיבה המדויקת (`details[0].code`) — למשל TICKET_SUBJECT_EXISTS.
 */
const GENERIC_CODES = Object.freeze(['VALIDATION_FAILED', 'CONFLICT', 'NOT_FOUND']);

/**
 * ממיר תגובת שגיאה של השרת ל-ApiError.
 * ה-error handler מחזיר `error.code` כללי (CONFLICT/NOT_FOUND/...) ואת הסיבה
 * המדויקת (כשיש) ב-`error.details[0].code`. ה-ApiError נושא גם `code` כללי
 * וגם `reason` ספציפי — כדי שה-UI יוכל להחליט ברמת העדינות הרצויה.
 *
 * @param {number} status
 * @param {unknown} payload
 * @returns {ApiError}
 */
function toApiError(status, payload) {
  const error = /** @type {{ error?: ApiErrorBody & { details?: Array<{ code?: string }> } }} */ (payload)?.error;
  const code = error?.code ?? 'INTERNAL';
  const details = Array.isArray(error?.details) ? error.details : [];
  const reason = GENERIC_CODES.includes(code) ? details[0]?.code ?? code : code;
  return new ApiError({ status, code, reason, details });
}

/**
 * בונה מחרוזת שאילתה ומשמיט שדות ריקים — כדי שלא יישלחו פרמטרים
 * שהסכמה דוחה (הסכמות של השרת הן strict()).
 *
 * @param {Record<string, string | number | undefined | null>} params
 */
function toQuery(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

/** @param {string} id */
function requireId(id) {
  if (!id) throw new ApiError({ status: 0, code: 'MISSING_ID', reason: 'MISSING_ID' });
  return encodeURIComponent(id);
}

/**
 * בראשית הנתיבים — בריאות השרת (GET /api/health).
 * @param {{ signal?: AbortSignal }} [options]
 */
export function checkHealth({ signal } = {}) {
  return request('/health', { signal });
}

export const ticketsService = Object.freeze({
  /**
   * POST /api/tickets
   * @param {{ subject: string, body: string, priority?: 'low' | 'medium' | 'high', assigneeId?: string, categoryId?: string | null }} input
   * @param {{ signal?: AbortSignal }} [options]
   */
  create(input, { signal } = {}) {
    return request('/tickets', { method: 'POST', body: input, signal });
  },

  /**
   * GET /api/tickets?page=&limit=&status=
   * @param {{ page?: number, limit?: number, status?: 'open' | 'in_progress' | 'resolved' }} [query]
   * @param {{ signal?: AbortSignal }} [options]
   */
  list(query = {}, { signal } = {}) {
    return request(`/tickets${toQuery(query)}`, { signal });
  },

  /**
   * GET /api/tickets/:id
   * @param {string} id
   * @param {{ signal?: AbortSignal }} [options]
   */
  getById(id, { signal } = {}) {
    return request(`/tickets/${requireId(id)}`, { signal });
  },

  /**
   * PATCH /api/tickets/:id — עדכון חלקי.
   * @param {string} id
   * @param {object} changes
   * @param {{ signal?: AbortSignal }} [options]
   */
  update(id, changes, { signal } = {}) {
    return request(`/tickets/${requireId(id)}`, { method: 'PATCH', body: changes, signal });
  },

  /**
   * DELETE /api/tickets/:id — מחזיר undefined (204).
   * @param {string} id
   * @param {{ signal?: AbortSignal }} [options]
   */
  remove(id, { signal } = {}) {
    return request(`/tickets/${requireId(id)}`, { method: 'DELETE', signal });
  },
});

export const categoriesService = Object.freeze({
  /**
   * POST /api/categories
   * @param {{ name: string, description?: string | null }} input
   * @param {{ signal?: AbortSignal }} [options]
   */
  create(input, { signal } = {}) {
    return request('/categories', { method: 'POST', body: input, signal });
  },

  /**
   * GET /api/categories?page=&limit=
   * @param {{ page?: number, limit?: number }} [query]
   * @param {{ signal?: AbortSignal }} [options]
   */
  list(query = {}, { signal } = {}) {
    return request(`/categories${toQuery(query)}`, { signal });
  },

  /**
   * GET /api/categories/:id
   * @param {string} id
   * @param {{ signal?: AbortSignal }} [options]
   */
  getById(id, { signal } = {}) {
    return request(`/categories/${requireId(id)}`, { signal });
  },

  /**
   * PATCH /api/categories/:id
   * @param {string} id
   * @param {{ name?: string, description?: string | null }} changes
   * @param {{ signal?: AbortSignal }} [options]
   */
  update(id, changes, { signal } = {}) {
    return request(`/categories/${requireId(id)}`, { method: 'PATCH', body: changes, signal });
  },

  /**
   * DELETE /api/categories/:id — מחזיר undefined (204).
   * @param {string} id
   * @param {{ signal?: AbortSignal }} [options]
   */
  remove(id, { signal } = {}) {
    return request(`/categories/${requireId(id)}`, { method: 'DELETE', signal });
  },
});

/** ייצוא ברירת מחדל נוח לשימוש: helpdesk.tickets.list() */
const helpdesk = Object.freeze({ checkHealth, tickets: ticketsService, categories: categoriesService });
export default helpdesk;
