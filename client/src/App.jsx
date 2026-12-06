import { useCallback, useEffect, useState } from 'react';
import { checkHealth, ticketsService } from './api/helpdesk.service.js';
import { useTickets } from './useTickets.js';
import { useCategories } from './useCategories.js';
import { TicketForm } from './components/TicketForm.jsx';
import { TicketTable } from './components/TicketTable.jsx';
import { TicketDetail } from './components/TicketDetail.jsx';
import { CategoryPanel } from './components/CategoryPanel.jsx';
import { STATUS_LABELS, STATUS_OPTIONS, describeError } from './labels.js';

const VIEWS = Object.freeze({ TICKETS: 'tickets', CATEGORIES: 'categories' });

export function App() {
  const [view, setView] = useState(VIEWS.TICKETS);
  const { items, meta, loading, error, query, setQuery, reload } = useTickets();
  const { items: categories, reload: reloadCategories } = useCategories();
  const [selectedId, setSelectedId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [health, setHealth] = useState('בודק חיבור…');
  const [notice, setNotice] = useState(null);

  // בדיקת בריאות השרת — מוצגת בכותרת
  useEffect(() => {
    const controller = new AbortController();
    checkHealth({ signal: controller.signal })
      .then(() => setHealth('מחובר לשרת'))
      .catch(() => {
        if (!controller.signal.aborted) setHealth('השרת אינו זמין');
      });
    return () => controller.abort();
  }, []);

  const handleSelect = useCallback(async (id) => {
    setNotice(null);
    setSelectedId(id);
    try {
      setSelected(await ticketsService.getById(id));
    } catch (err) {
      setSelected(null);
      setSelectedId(null);
      setNotice({ type: 'error', text: describeError(err) });
    }
  }, []);

  const handleCreate = useCallback(
    async (input) => {
      await ticketsService.create(input);
      setNotice({ type: 'success', text: 'הקריאה נוצרה.' });
      setQuery((prev) => ({ ...prev, page: 1 }));
    },
    [setQuery],
  );

  const handleUpdate = useCallback(
    async (changes) => {
      const updated = await ticketsService.update(selectedId, changes);
      setSelected(updated);
      setNotice({ type: 'success', text: 'הקריאה עודכנה.' });
      reload();
    },
    [selectedId, reload],
  );

  const handleDelete = useCallback(async () => {
    await ticketsService.remove(selectedId);
    setSelected(null);
    setSelectedId(null);
    setNotice({ type: 'success', text: 'הקריאה נמחקה.' });
    reload();
  }, [selectedId, reload]);

  const handleStatusFilter = (event) => {
    const value = event.target.value;
    setQuery((prev) => ({ ...prev, status: value || undefined, page: 1 }));
  };

  const switchView = (next) => {
    setView(next);
    setNotice(null);
  };

  const canPrev = meta.page > 1;
  const canNext = meta.page < meta.totalPages;

  return (
    <div className="app">
      <header className="app-header">
        <h1>מערכת פניות</h1>
        <span className="health">{health}</span>
      </header>

      <nav className="tabs">
        <button
          type="button"
          className={view === VIEWS.TICKETS ? 'tab active' : 'tab'}
          onClick={() => switchView(VIEWS.TICKETS)}
        >
          קריאות
        </button>
        <button
          type="button"
          className={view === VIEWS.CATEGORIES ? 'tab active' : 'tab'}
          onClick={() => switchView(VIEWS.CATEGORIES)}
        >
          קטגוריות ({categories.length})
        </button>
      </nav>

      {notice && (
        <div className={`alert ${notice.type === 'error' ? 'error' : 'success'}`}>
          {notice.text}
        </div>
      )}

      {view === VIEWS.TICKETS && (
        <>
          <TicketForm categories={categories} onSubmit={handleCreate} />

          <section className="panel">
            <div className="toolbar">
              <label htmlFor="status-filter">סינון סטטוס</label>
              <select id="status-filter" value={query.status ?? ''} onChange={handleStatusFilter}>
                <option value="">הכל</option>
                {STATUS_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </option>
                ))}
              </select>
              <span className="spacer" />
              <button type="button" onClick={reload} disabled={loading}>
                רענון
              </button>
            </div>

            {error && <div className="alert error">{describeError(error)}</div>}

            <TicketTable
              tickets={items}
              loading={loading}
              selectedId={selectedId}
              onSelect={handleSelect}
            />

            <div className="pagination">
              <button
                type="button"
                disabled={!canPrev || loading}
                onClick={() => setQuery((prev) => ({ ...prev, page: prev.page - 1 }))}
              >
                הקודם
              </button>
              <span>
                עמוד {meta.page} מתוך {Math.max(meta.totalPages, 1)} · {meta.total} קריאות
              </span>
              <button
                type="button"
                disabled={!canNext || loading}
                onClick={() => setQuery((prev) => ({ ...prev, page: prev.page + 1 }))}
              >
                הבא
              </button>
            </div>
          </section>

          {selected && (
            <TicketDetail
              ticket={selected}
              categories={categories}
              onClose={() => {
                setSelected(null);
                setSelectedId(null);
              }}
              onChange={handleUpdate}
              onDelete={handleDelete}
            />
          )}
        </>
      )}

      {view === VIEWS.CATEGORIES && (
        <CategoryPanel
          categories={categories}
          onChange={async () => {
            // רענון ממקור אחד — גם המסך הזה וגם תפריט הבחירה בטופס
            // קוראים מאותו hook ומתעדכנים יחד.
            await reloadCategories();
          }}
        />
      )}
    </div>
  );
}
