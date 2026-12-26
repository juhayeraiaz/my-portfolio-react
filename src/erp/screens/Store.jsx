import { CustomFieldsForm, Dialog, Empty, Field, PageHead, Panel, Pill, Table } from '../components/ui';
import { useErp, useOpenRecord } from '../lib/context';
import { itemsToOrder } from '../lib/engine';

export default function Store() {
  const { db, t, n, day, label, run } = useErp();
  const [openId, open] = useOpenRecord();
  const toOrder = itemsToOrder(db);
  const coming = db.purchaseOrders.filter((po) => po.status === 'sent');
  const supplier = (id) => db.suppliers.find((item) => item.id === id).name;
  const item = (id) => db.stock.find((entry) => entry.id === id);
  const rows = [...db.stock].sort((a, b) => a.qty / a.min - b.qty / b.min);
  const selected = item(openId);
  const shownFields = db.fields.filter((field) => field.entity === 'stock');

  return (
    <>
      <PageHead title={t('Store')} lead={toOrder.length ? t('{n} items to order', { n: n(toOrder.length) }) : t('Everything low is already ordered.')}>
        <button type="button" className="k-btn k-btn--main" disabled={!toOrder.length} onClick={() => run('po.createLow', {}, 'Orders sent to the suppliers')}>
          {t('Order what is low')}
        </button>
      </PageHead>

      <Panel title={`${t('Deliveries on the way')} (${n(coming.length)})`} note={t('Supplier messages are simulated in this demo.')}>
        {coming.length === 0 && <Empty>{t('No open orders.')}</Empty>}
        <ul className="k-list" role="list">
          {coming.map((po) => (
            <li key={po.id}>
              <div className="k-list__main">
                <strong>{supplier(po.supplierId)}</strong>
                <span>{po.lines.map((line) => `${t(item(line.stockId).name)} ${n(line.qty)} ${t(item(line.stockId).unit)}`).join(', ')}</span>
                <span>{t('Ordered {date}', { date: day(po.date) })}</span>
              </div>
              <button type="button" className="k-btn" onClick={() => run('po.receive', { poId: po.id }, 'Stock updated')}>
                {t('Goods received')}
              </button>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t('Stock')} note={t('Restaurant orders take their ingredients off this list.')}>
        <Table
          caption={t('Stock')}
          rows={rows}
          columns={[
            { label: t('Item'), render: (row) => <button type="button" className="k-link" onClick={() => open(row.id)}>{t(row.name)}</button> },
            { label: t('In stock'), end: true, render: (row) => `${n(row.qty)} ${t(row.unit)}` },
            { label: t('Minimum'), end: true, render: (row) => n(row.min) },
            { label: t('Status'), render: (row) => (row.qty < row.min ? <Pill tone="warn">{t('Low')}</Pill> : <Pill tone="good">{t('Enough')}</Pill>) },
            { label: t('Supplier'), render: (row) => supplier(row.supplierId) },
            ...shownFields.map((field) => ({ label: label(field), render: (row) => ({ yes: t('Yes'), no: t('No') })[row.custom[field.id]] ?? (row.custom[field.id] || '–') })),
          ]}
        />
      </Panel>

      {selected && (
        <Dialog title={t(selected.name)} onClose={() => open(null)}>
          <form
            className="k-inline"
            onSubmit={(event) => {
              event.preventDefault();
              run('stock.count', { stockId: selected.id, qty: new FormData(event.currentTarget).get('qty') }, 'Stock updated');
            }}
          >
            <Field label={t('Counted quantity ({unit})', { unit: t(selected.unit) })}>
              <input key={selected.qty} name="qty" type="number" min="0" step="any" inputMode="decimal" defaultValue={selected.qty} />
            </Field>
            <button type="submit" className="k-btn k-btn--main">
              {t('Save count')}
            </button>
          </form>
          <h3 className="k-sub">{t('Details this hotel records')}</h3>
          <CustomFieldsForm entity="stock" record={selected} />
        </Dialog>
      )}
    </>
  );
}
