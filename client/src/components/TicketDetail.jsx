import { useState } from 'react';
import { PRIORITY_LABELS, PRIORITY_OPTIONS, STATUS_LABELS, STATUS_OPTIONS, formatDate, describeError } from '../labels.js';

/**
 * תצוגת קריאה בודדת + עדכון סטטוס/דחיפות ומחיקה.
 *
 * @param {{
 *   ticket: object,
 *   categories: Array<{ id: string, name: string }>,
 *   onClose: () => void,
 *   onChange: (changes: object) => Promise<void>,
 *   onDelete: () => Promise<void>,
 * }} props
 */
export function TicketDetail({ ticket, categories, onClose, onChange, onDelete }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const categoryName = categories.find((c) => c.id === ticket.categoryId)?.name ?? '—';

  /**
   * שולח עדכון רק אם הערך שונה — עדכון ריק נדחה בשרת (UPDATE_EMPTY).
   * @param {string} field
   * @param {string} value
   */
  async function handleChange(field, value) {
    if (value === ticket[field]) return;
    setBusy(true);
    setError(null);
    try {
      await onChange({ [field]: value });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!confirm('למחוק את הקריאה? הפעולה אינה הפיכה.')) return;
    setBusy(true);
    setError(null);
    try {
      await onDelete();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <aside className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
        <h2>{ticket.subject}</h2>
        <button type="button" className="link" onClick={onClose}>
          סגירה
        </button>
      </div>

      {error && <div className="alert error">{describeError(error)}</div>}

      <dl className="detail-meta">
        <dt>סטטוס</dt>
        <dd>
          <select
            value={ticket.status}
            disabled={busy}
            onChange={(e) => handleChange('status', e.target.value)}
          >
            {STATUS_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </dd>

        <dt>דחיפות</dt>
        <dd>
          <select
            value={ticket.priority}
            disabled={busy}
            onChange={(e) => handleChange('priority', e.target.value)}
          >
            {PRIORITY_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
        </dd>

        <dt>קטגוריה</dt>
        <dd>{categoryName}</dd>

        <dt>נוצרה</dt>
        <dd>{formatDate(ticket.createdAt)}</dd>

        <dt>עודכנה</dt>
        <dd>{formatDate(ticket.updatedAt)}</dd>
      </dl>

      <div className="detail-body">{ticket.body}</div>

      <div className="detail-actions">
        <button type="button" className="danger" disabled={busy} onClick={handleDelete}>
          מחיקה
        </button>
      </div>
    </aside>
  );
}
