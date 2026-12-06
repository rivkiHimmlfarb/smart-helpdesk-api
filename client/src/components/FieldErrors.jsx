/**
 * מציג שגיאות ולידציה של שדה בודד, מתוך `details` של VALIDATION_FAILED.
 * @param {{ errors?: string[] }} props
 */
export function FieldErrors({ errors }) {
  if (!errors || errors.length === 0) return null;
  return (
    <div className="form-error" role="alert">
      {errors.map((message, index) => (
        <div key={index}>{message}</div>
      ))}
    </div>
  );
}

/**
 * מקבץ את `details` של שגיאת VALIDATION_FAILED לפי שם השדה, כדי שכל שדה
 * יקבל את ההודעות שלו. פרטי שגיאה שאינם קשורים לשדה מוחזרים תחת `_form`.
 *
 * @param {import('../api/helpdesk.service.js').ApiError | null} error
 * @returns {Record<string, string[]>}
 */
export function groupFieldErrors(error) {
  if (!error || error.code !== 'VALIDATION_FAILED' || !Array.isArray(error.details)) return {};
  const grouped = {};
  for (const detail of error.details) {
    const field = detail?.path || '_form';
    (grouped[field] ??= []).push(detail?.message ?? 'ערך לא תקין');
  }
  return grouped;
}
