import { useState } from 'react';
import { categoriesService } from '../api/helpdesk.service.js';
import { FieldErrors, groupFieldErrors } from './FieldErrors.jsx';
import { describeError } from '../labels.js';

/**
 * מסך ניהול הקטגוריות: יצירה, עריכה בשורה ומחיקה.
 * השרת דוחה מחיקת קטגוריה שעדיין משויכת לקריאה (CATEGORY_IN_USE) —
 * ההודעה מוצגת למשתמש ואין ניסיון לפתור זאת בלקוח.
 *
 * @param {{ categories: Array<{ id: string, name: string, description: string | null }>, onChange: () => Promise<void> | void }} props
 */
export function CategoryPanel({ categories, onChange }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createError, setCreateError] = useState(null);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingDescription, setEditingDescription] = useState('');
  const [editError, setEditError] = useState(null);
  const [rowError, setRowError] = useState({ id: null, error: null });

  const createFieldErrors = groupFieldErrors(createError);
  const editFieldErrors = groupFieldErrors(editError);

  async function handleCreate(event) {
    event.preventDefault();
    setBusy(true);
    setCreateError(null);
    try {
      await categoriesService.create({
        name: name.trim(),
        description: description.trim() || null,
      });
      setName('');
      setDescription('');
      await onChange();
    } catch (err) {
      setCreateError(err);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(category) {
    setEditingId(category.id);
    setEditingName(category.name);
    setEditingDescription(category.description ?? '');
    setEditError(null);
    setRowError({ id: null, error: null });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError(null);
  }

  async function handleSaveEdit(category) {
    const changes = {};
    const nextName = editingName.trim();
    const nextDescription = editingDescription.trim() || null;
    if (nextName !== category.name) changes.name = nextName;
    if (nextDescription !== (category.description ?? null)) changes.description = nextDescription;

    // עדכון ריק נדחה בשרת (CATEGORY_UPDATE_EMPTY) — לא שולחים בקשה
    if (Object.keys(changes).length === 0) {
      cancelEdit();
      return;
    }

    setBusy(true);
    setEditError(null);
    try {
      await categoriesService.update(category.id, changes);
      setEditingId(null);
      await onChange();
    } catch (err) {
      setEditError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(category) {
    if (!confirm(`למחוק את הקטגוריה "${category.name}"?`)) return;
    setRowError({ id: null, error: null });
    try {
      await categoriesService.remove(category.id);
      await onChange();
    } catch (err) {
      setRowError({ id: category.id, error: err });
    }
  }

  const showCreateTopError = createError && createError.code !== 'VALIDATION_FAILED';

  return (
    <section className="panel">
      <h2>קטגוריות</h2>

      <form onSubmit={handleCreate} noValidate>
        {showCreateTopError && <div className="alert error">{describeError(createError)}</div>}
        {createFieldErrors._form && <FieldErrors errors={createFieldErrors._form} />}

        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: '1 1 180px' }}>
            <label htmlFor="category-name">שם</label>
            <input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
            />
            <FieldErrors errors={createFieldErrors.name} />
          </div>
          <div className="field" style={{ flex: '2 1 240px' }}>
            <label htmlFor="category-description">תיאור (אופציונלי)</label>
            <input
              id="category-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={300}
            />
            <FieldErrors errors={createFieldErrors.description} />
          </div>
          <div className="field" style={{ flex: '0 0 auto' }}>
            <label>&nbsp;</label>
            <button type="submit" className="primary" disabled={busy}>
              הוספה
            </button>
          </div>
        </div>
      </form>

      {categories.length === 0 ? (
        <div className="empty">אין קטגוריות עדיין.</div>
      ) : (
        <table className="tickets">
          <thead>
            <tr>
              <th>שם</th>
              <th>תיאור</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {categories.map((category) => {
              const isEditing = category.id === editingId;
              const showRowError = rowError.id === category.id;
              return (
                <tr key={category.id} style={{ cursor: 'default' }}>
                  <td>
                    {isEditing ? (
                      <>
                        <input
                          aria-label="שם הקטגוריה"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          maxLength={60}
                        />
                        <FieldErrors errors={editFieldErrors.name} />
                      </>
                    ) : (
                      category.name
                    )}
                  </td>
                  <td>
                    {isEditing ? (
                      <>
                        <input
                          aria-label="תיאור הקטגוריה"
                          value={editingDescription}
                          onChange={(e) => setEditingDescription(e.target.value)}
                          maxLength={300}
                        />
                        <FieldErrors errors={editFieldErrors.description} />
                      </>
                    ) : (
                      (category.description ?? '—')
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          className="primary"
                          disabled={busy}
                          onClick={() => handleSaveEdit(category)}
                        >
                          שמירה
                        </button>{' '}
                        <button type="button" onClick={cancelEdit} disabled={busy}>
                          ביטול
                        </button>
                        {editError && editError.code !== 'VALIDATION_FAILED' && (
                          <div className="form-error">{describeError(editError)}</div>
                        )}
                        {editFieldErrors._form && <FieldErrors errors={editFieldErrors._form} />}
                      </>
                    ) : (
                      <>
                        <button type="button" className="link" onClick={() => startEdit(category)}>
                          עריכה
                        </button>{' '}
                        <button
                          type="button"
                          className="link"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => handleDelete(category)}
                        >
                          מחיקה
                        </button>
                        {showRowError && (
                          <div className="form-error">{describeError(rowError.error)}</div>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
