import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { LuCircleAlert, LuCircleCheck, LuCircleDot, LuClock3, LuPrinter, LuX } from 'react-icons/lu';
import { useErp } from '../lib/context';

const TONE_ICONS = { good: LuCircleCheck, warn: LuClock3, bad: LuCircleAlert, info: LuCircleDot };

/** State as icon + word, never as colour alone. */
export function Pill({ tone = 'none', children }) {
  const Icon = TONE_ICONS[tone];
  return (
    <span className={`k-pill k-pill--${tone}`}>
      {Icon && <Icon aria-hidden="true" />}
      {children}
    </span>
  );
}

export function PageHead({ title, lead, children }) {
  return (
    <header className="k-head">
      <div>
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children && <div className="k-actions">{children}</div>}
    </header>
  );
}

export function Panel({ title, note, actions, children, className = '' }) {
  const id = useId();
  return (
    <section className={`k-panel ${className}`} aria-labelledby={title ? id : undefined}>
      {title && (
        <div className="k-panel__head">
          <h2 id={id}>{title}</h2>
          {actions}
        </div>
      )}
      {note && <p className="k-note">{note}</p>}
      {children}
    </section>
  );
}

export const Empty = ({ children }) => <p className="k-empty">{children}</p>;

export function Field({ label, hint, children }) {
  return (
    <label className="k-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Dialog({ title, onClose, children, wide = false, side = false }) {
  const { t } = useErp();
  const ref = useRef(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    // showModal() focuses the close button; React's autoFocus runs too early to win.
    dialog.querySelector('[data-first]')?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`k-dialog${wide ? ' k-dialog--wide' : ''}${side ? ' k-dialog--side' : ''}`}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="k-dialog__body">
        <header className="k-dialog__head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="k-icon" onClick={onClose} aria-label={t('Close')}>
            <LuX aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/** Table that scrolls inside itself on small screens. Columns: { label, end, render }. */
export function Table({ columns, rows, rowKey = (row) => row.id, caption, stack = false }) {
  return (
    <div className="k-scroll" tabIndex={0} role="region" aria-label={caption}>
      <table className={stack ? 'k-table k-table--stack' : 'k-table'}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.label} scope="col" className={column.end ? 'is-end' : undefined}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)}>
              {columns.map((column) => (
                <td key={column.label} data-label={stack ? column.label : undefined} className={column.end ? 'is-end' : undefined}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A form on paper: shown as a preview, with a second copy on <body> that only the printer sees. */
export function PrintForm({ title, children }) {
  const { t, practice, longDay, db } = useErp();
  const paper = (
    <article className="k-paper">
      <header>
        <strong>Hotel Kolpona</strong>
        <span>{t('Demo hotel, no real guests')}</span>
      </header>
      <h3>{title}</h3>
      {practice && <p className="k-paper__practice">{t('Practice copy, not an official record')}</p>}
      {children}
      <footer>{longDay(db.businessDate)}</footer>
    </article>
  );
  return (
    <>
      <div className="k-paper-frame">{paper}</div>
      {createPortal(<div className="k-print">{paper}</div>, document.body)}
      <div className="k-actions k-actions--end">
        <button type="button" className="k-btn k-btn--main" onClick={() => window.print()}>
          <LuPrinter aria-hidden="true" /> {t('Print')}
        </button>
      </div>
    </>
  );
}

/** Custom fields of a saved record, with one save button. Remount with `key` for another record. */
export function CustomFieldsForm({ entity, record }) {
  const { db, t, run } = useErp();
  if (!db.fields.some((field) => field.entity === entity)) return null;
  const save = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changed = db.fields.filter(
      (field) => field.entity === entity && (form.get(field.id) ?? '') !== (record.custom[field.id] ?? ''),
    );
    for (const field of changed) {
      if (!run('record.custom', { entity, recordId: record.id, fieldId: field.id, value: form.get(field.id) }, 'Details saved')) return;
    }
  };
  return (
    <form className="k-form" onSubmit={save}>
      <CustomFields entity={entity} values={record.custom} />
      <div className="k-actions">
        <button type="submit" className="k-btn">
          {t('Save details')}
        </button>
      </div>
    </form>
  );
}

/** Inputs for the fields the hotel added itself. The field id is the input name. */
export function CustomFields({ entity, values = {} }) {
  const { db, label, t } = useErp();
  return db.fields
    .filter((field) => field.entity === entity)
    .map((field) => {
      const props = { name: field.id, defaultValue: values[field.id] ?? '' };
      const choices = field.type === 'yesno' ? [['yes', t('Yes')], ['no', t('No')]] : field.options?.map((item) => [item, item]);
      return (
        <Field key={field.id} label={label(field)}>
          {field.type === 'yesno' || field.type === 'choice' ? (
            <select {...props}>
              <option value="">{t('Not set')}</option>
              {choices.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          ) : (
            <input type={field.type === 'number' ? 'number' : 'text'} step="any" maxLength={120} {...props} />
          )}
        </Field>
      );
    });
}
