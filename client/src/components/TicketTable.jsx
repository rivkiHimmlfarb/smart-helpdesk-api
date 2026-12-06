import { PRIORITY_LABELS, STATUS_LABELS, formatDate } from '../labels.js';

/**
 * טבלת קריאות. לחיצה על שורה בוחרת אותה.
 *
 * @param {{
 *   tickets: Array<object>,
 *   loading: boolean,
 *   selectedId?: string | null,
 *   onSelect: (id: string) => void,
 * }} props
 */
export function TicketTable({ tickets, loading, selectedId, onSelect }) {
  if (loading) {
    return <div className="loading">טוען קריאות…</div>;
  }

  if (tickets.length === 0) {
    return <div className="empty">אין קריאות להצגה.</div>;
  }

  return (
    <table className="tickets">
      <thead>
        <tr>
          <th>כותרת</th>
          <th>סטטוס</th>
          <th>דחיפות</th>
          <th>עודכנה</th>
        </tr>
      </thead>
      <tbody>
        {tickets.map((ticket) => (
          <tr
            key={ticket.id}
            className={ticket.id === selectedId ? 'selected' : undefined}
            onClick={() => onSelect(ticket.id)}
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(ticket.id);
              }
            }}
          >
            <td>{ticket.subject}</td>
            <td>
              <span className={`badge status-${ticket.status}`}>{STATUS_LABELS[ticket.status]}</span>
            </td>
            <td>
              <span className={`badge priority-${ticket.priority}`}>
                {PRIORITY_LABELS[ticket.priority]}
              </span>
            </td>
            <td>{formatDate(ticket.updatedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
