import { useState } from 'react';
import { LuDownload, LuPrinter, LuTrash2 } from 'react-icons/lu';
import { Dialog, Field, PageHead, Panel, PrintForm, Table } from '../components/ui';
import { useErp } from '../lib/context';
import { REPORT_SOURCES, toCsv } from '../lib/reports';

export default function Reports() {
  const { db, t, n, day, money, place, label, run } = useErp();
  const [source, setSource] = useState('revenue');
  const [hidden, setHidden] = useState([]);
  const [printing, setPrinting] = useState(false);

  const report = REPORT_SOURCES[source];
  const all = report.columns(db);
  const columns = all.filter((column) => !hidden.includes(column.id));
  const rows = report.rows(db);
  const heading = (column) => (column.field ? label(column.field) : t(column.name));

  const show = (column, row) => {
    const value = column.value(row);
    if (value === '') return '–';
    if (column.kind === 'money') return money(value);
    if (column.kind === 'date') return day(value);
    if (column.kind === 'word') return t(value);
    if (column.kind === 'place') return place(value);
    if (column.kind === 'code') return value;
    if (column.field?.type === 'yesno') return t(value === 'yes' ? 'Yes' : 'No');
    return typeof value === 'number' ? n(value) : value;
  };

  const open = (saved) => {
    setSource(saved.source);
    setHidden(REPORT_SOURCES[saved.source].columns(db).map((column) => column.id).filter((id) => !saved.columns.includes(id)));
  };

  const download = () => {
    const csv = toCsv(columns.map(heading), rows.map((row) => columns.map((column) => column.value(row))));
    // The byte-order mark makes Excel read Bengali text correctly.
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `${source}-${db.businessDate}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const table = (
    <Table
      caption={t(report.name)}
      rows={rows}
      rowKey={(row) => row.id ?? row.date}
      columns={columns.map((column) => ({
        label: heading(column),
        end: column.kind === 'money' || typeof column.value(rows[0] ?? { custom: {}, marks: {} }) === 'number',
        render: (row) => show(column, row),
      }))}
    />
  );

  return (
    <>
      <PageHead title={t('Reports and forms')} lead={t('Every report reads the official record, so nobody has to rebuild it in Excel.')} />

      {db.reports.length > 0 && (
        <Panel title={t('Saved reports')}>
          <ul className="k-list k-list--grid" role="list">
            {db.reports.map((saved) => (
              <li key={saved.id}>
                <button type="button" className="k-list__main" onClick={() => open(saved)}>
                  <strong>{saved.name}</strong>
                  <span>{t(REPORT_SOURCES[saved.source].name)}</span>
                </button>
                <button type="button" className="k-icon" aria-label={t('Delete {name}', { name: saved.name })} onClick={() => run('report.remove', { reportId: saved.id }, 'Report deleted')}>
                  <LuTrash2 aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title={t('Build a report')}>
        <div className="k-form">
          <Field label={t('About')}>
            <select
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                setHidden([]);
              }}
            >
              {Object.entries(REPORT_SOURCES).map(([id, item]) => (
                <option key={id} value={id}>
                  {t(item.name)}
                </option>
              ))}
            </select>
          </Field>
          <form
            className="k-inline"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              if (run('report.save', { name: new FormData(form).get('name'), source, columns: columns.map((column) => column.id) }, 'Report saved')) form.reset();
            }}
          >
            <Field label={t('Save this layout as')}>
              <input name="name" maxLength={60} autoComplete="off" />
            </Field>
            <button type="submit" className="k-btn">
              {t('Save layout')}
            </button>
          </form>
          <fieldset className="k-ticks k-form__full">
            <legend>{t('Columns')}</legend>
            {all.map((column) => (
              <label key={column.id}>
                <input
                  type="checkbox"
                  checked={!hidden.includes(column.id)}
                  onChange={(event) => setHidden((current) => (event.target.checked ? current.filter((id) => id !== column.id) : [...current, column.id]))}
                />
                {heading(column)}
              </label>
            ))}
          </fieldset>
        </div>
      </Panel>

      <Panel
        title={t(report.name)}
        actions={
          <div className="k-actions">
            <button type="button" className="k-btn" disabled={!columns.length} onClick={() => setPrinting(true)}>
              <LuPrinter aria-hidden="true" /> {t('Print')}
            </button>
            <button type="button" className="k-btn" disabled={!columns.length} onClick={download}>
              <LuDownload aria-hidden="true" /> {t('Download for Excel')}
            </button>
          </div>
        }
      >
        {table}
      </Panel>

      {printing && (
        <Dialog title={t(report.name)} onClose={() => setPrinting(false)} wide>
          <PrintForm title={t(report.name)}>{table}</PrintForm>
        </Dialog>
      )}
    </>
  );
}
