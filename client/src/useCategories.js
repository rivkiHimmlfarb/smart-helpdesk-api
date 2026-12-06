import { useCallback, useEffect, useRef, useState } from 'react';
import { categoriesService } from './api/helpdesk.service.js';
import { LIMITS } from './labels.js';

/**
 * hook לרשימת הקטגוריות — משותף לטופס היצירה (תפריט בחירה) ולמסך הניהול.
 *
 * מחזיר `reload` כדי ששינוי בקטגוריה (יצירה/עדכון/מחיקה) יתעדכן מיד בשני
 * הצרכנים, בלי רענון דף. כל הקטלוג נטען בעמוד יחיד — קטגוריות מעטות יחסית
 * לקריאות, ולכן זה עדיף מניהול עימוד נפרד בכל צרכן.
 */
export function useCategories() {
  const [items, setItems] = useState([]);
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
      const result = await categoriesService.list(
        { page: 1, limit: LIMITS.PAGE_SIZE },
        { signal: controller.signal },
      );
      setItems(result.items);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    return () => abortRef.current?.abort();
  }, [reload]);

  return { items, loading, error, reload };
}
