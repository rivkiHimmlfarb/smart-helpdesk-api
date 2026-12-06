import { useState } from 'react';
import { FieldErrors, groupFieldErrors } from './FieldErrors.jsx';
import { PRIORITY_LABELS, PRIORITY_OPTIONS, LIMITS, describeError } from '../labels.js';

/**
 * טופס יצירת קריאה חדשה.
 * השרת קובע status=open, ולכן אין כאן שדה סטטוס.
 *
 * @param {{ categories: Array<{ id: string, name: string }>, onSubmit: (input: object) => Promise<void> }} props
 */
export function TicketForm({ categories, onSubmit }) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState('medium');
  const [categoryId, setCategoryId] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fieldErrors = groupFieldErrors(error);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        subject: subject.trim(),
        body: body.trim(),
        priority,
        categoryId: categoryId || undefined,
      });
      // איפוס לאחר הצלחה — הקריאה החדשה מופיעה ברשימה עם status=open
      setSubject('');
      setBody('');
      setPriority('medium');
      setCategoryId('');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  // שגיאה שאינה ולידציה מוצגת בראש הטופס; ולידציה מוצגת ליד השדה
  const showTopError = error && error.code !== 'VALIDATION_FAILED';

  return (
    <form className="panel" onSubmit={handleSubmit} noValidate>
      <h2>קריאה חדשה</h2>

      {showTopError && <div className="alert error">{describeError(error)}</div>}
      {fieldErrors._form && <FieldErrors errors={fieldErrors._form} />}

      <div className="field">
        <label htmlFor="subject">כותרת</label>
        <input
          id="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={LIMITS.SUBJECT_MAX}
          required
        />
        <FieldErrors errors={fieldErrors.subject} />
      </div>

      <div className="field">
        <label htmlFor="body">תוכן</label>
        <textarea
          id="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={LIMITS.BODY_MAX}
          required
        />
        <FieldErrors errors={fieldErrors.body} />
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <div className="field" style={{ flex: 1 }}>
          <label htmlFor="priority">דחיפות</label>
          <select id="priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
            {PRIORITY_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
          <FieldErrors errors={fieldErrors.priority} />
        </div>

        <div className="field" style={{ flex: 1 }}>
          <label htmlFor="category">קטגוריה</label>
          <select id="category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">ללא</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <FieldErrors errors={fieldErrors.categoryId} />
        </div>
      </div>

      <div className="form-actions">
        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? 'שולח…' : 'שליחת קריאה'}
        </button>
      </div>
    </form>
  );
}
