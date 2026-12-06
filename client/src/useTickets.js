import { useCallback, useEffect, useRef, useState } from 'react';
import { ticketsService } from './api/helpdesk.service.js';

/**
 * hook לרשימת קריאות: טעינה, עימוד וסינון, עם ביטול הבקשה הקודמת
 * בעת שינוי שאילתה או פירוק הקומפוננטה (בלי setState על רכיב מפורק).
 */
export function useTickets(initialQuery = {}) {
  const [query, setQuery] = useState({ page: 1, limit: 20, ...initialQuery });
  const [data, setData] = useState({ items: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const reload = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const result = await ticketsService.list(query, { signal: controller.signal });
      setData(result);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    reload();
    return () => abortRef.current?.abort();
  }, [reload]);

  return { ...data, loading, error, query, setQuery, reload };
}
