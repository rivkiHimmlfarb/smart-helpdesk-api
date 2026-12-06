/**
 * תרגום ערכי ה-enum מהשרת לתצוגה בעברית.
 * הערכים כאן הם *תוויות* בלבד — מקור האמת לרשימת הערכים הוא הסכמה בשרת.
 */

export const STATUS_LABELS = Object.freeze({
  open: 'פתוחה',
  in_progress: 'בטיפול',
  resolved: 'נפתרה',
});

export const PRIORITY_LABELS = Object.freeze({
  low: 'נמוכה',
  medium: 'בינונית',
  high: 'גבוהה',
});

/** סדר הסטטוסים בתפריט הסינון */
export const STATUS_OPTIONS = Object.freeze(Object.keys(STATUS_LABELS));

/** סדר הדחיפויות בטופס */
export const PRIORITY_OPTIONS = Object.freeze(Object.keys(PRIORITY_LABELS));

/** גבולות שדות — תואמים לסכמת השרת. שינוי בשרת מחייב עדכון כאן. */
export const LIMITS = Object.freeze({
  SUBJECT_MIN: 3,
  SUBJECT_MAX: 120,
  BODY_MAX: 5000,
  PAGE_SIZE: 20,
});

/** @param {string} iso */
export function formatDate(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * הודעת שגיאה להצגה למשתמש.
 * מעדיף את הסיבה המדויקת (reason) וממפה אותה לטקסט ברור; אחרת — הודעה כללית.
 * @param {import('./api/helpdesk.service.js').ApiError} error
 */
export function describeError(error) {
  switch (error?.reason) {
    case 'TICKET_SUBJECT_EXISTS':
      return 'כבר קיימת קריאה עם אותה כותרת.';
    case 'TICKET_NOT_FOUND':
      return 'הקריאה לא נמצאה — ייתכן שנמחקה.';
    case 'CATEGORY_NOT_FOUND':
      return 'הקטגוריה לא נמצאה — ייתכן שנמחקה.';
    case 'CATEGORY_NAME_EXISTS':
      return 'כבר קיימת קטגוריה עם אותו שם.';
    case 'CATEGORY_IN_USE':
      return 'לא ניתן למחוק — הקטגוריה משויכת לקריאות קיימות.';
    case 'UPDATE_EMPTY':
      return 'לא בוצע שינוי.';
    case 'VALIDATION_FAILED':
      return 'הנתונים אינם תקינים — בדקו את השדות המסומנים.';
    case 'ABORT_ERROR':
      return 'הבקשה בוטלה.';
    case 'NETWORK':
      return 'לא ניתן להתחבר לשרת. ודאו שהוא פועל ונסו שוב.';
    default:
      return 'אירעה שגיאה. נסו שוב.';
  }
}
