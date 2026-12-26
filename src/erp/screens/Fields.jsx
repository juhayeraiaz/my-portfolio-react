import { useState } from 'react';
import { LuTrash2 } from 'react-icons/lu';
import { Empty, Field, PageHead, Panel } from '../components/ui';
import { FIELD_ENTITIES, FIELD_TYPES } from '../data/catalog';
import { useErp } from '../lib/context';

export default function Fields() {
  const { db, t, label, run } = useErp();
  const [type, setType] = useState('text');

  const addField = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (run('field.add', Object.fromEntries(new FormData(form)), 'Field added')) {
      form.reset();
      setType('text');
    }
  };
  const addStep = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (run('checklist.add', Object.fromEntries(new FormData(form)), 'Step added')) form.reset();
  };

  return (
    <>
      <PageHead title={t('Fields and checklists')} lead={t('Whatever staff still write in a register can have a place here, without waiting for the vendor.')} />
      <div className="k-split">
        <Panel title={t('Add a field')}>
          <form className="k-form" onSubmit={addField}>
            <Field label={t('Name in English')}>
              <input name="label" maxLength={60} autoComplete="off" />
            </Field>
            <Field label={t('Name in Bengali (optional)')}>
              <input name="labelBn" lang="bn" maxLength={60} autoComplete="off" />
            </Field>
            <Field label={t('Belongs to')}>
              <select name="entity">
                {FIELD_ENTITIES.map((entity) => (
                  <option key={entity.id} value={entity.id}>
                    {t(entity.name)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('Kind of answer')}>
              <select name="type" value={type} onChange={(event) => setType(event.target.value)}>
                {FIELD_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {t(item.name)}
                  </option>
                ))}
              </select>
            </Field>
            {type === 'choice' && (
              <div className="k-form__full">
                <Field label={t('Choices')} hint={t('Separate them with commas.')}>
                  <input name="options" maxLength={200} autoComplete="off" />
                </Field>
              </div>
            )}
            <div className="k-actions k-form__full">
              <button type="submit" className="k-btn k-btn--main">
                {t('Add field')}
              </button>
            </div>
          </form>
        </Panel>

        <Panel title={t('Fields in use')}>
          {FIELD_ENTITIES.map((entity) => {
            const fields = db.fields.filter((field) => field.entity === entity.id);
            return (
              <div key={entity.id}>
                <h3 className="k-sub">{t(entity.name)}</h3>
                {fields.length === 0 && <Empty>{t('No extra fields.')}</Empty>}
                <ul className="k-list" role="list">
                  {fields.map((field) => (
                    <li key={field.id}>
                      <div className="k-list__main">
                        <strong>{label(field)}</strong>
                        <span>{t(FIELD_TYPES.find((item) => item.id === field.type).name)}</span>
                      </div>
                      <button type="button" className="k-icon" aria-label={t('Remove {name}', { name: label(field) })} onClick={() => run('field.remove', { fieldId: field.id }, 'Field removed')}>
                        <LuTrash2 aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </Panel>
      </div>

      <Panel title={t('Room cleaning checklist')} note={t('Housekeeping ticks these steps on the phone.')}>
        <ol className="k-steps">
          {db.checklist.map((item) => (
            <li key={item.id}>
              <span>{label(item)}</span>
              <button type="button" className="k-icon" aria-label={t('Remove {name}', { name: label(item) })} onClick={() => run('checklist.remove', { itemId: item.id }, 'Step removed')}>
                <LuTrash2 aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        <form className="k-inline" onSubmit={addStep}>
          <Field label={t('Step in English')}>
            <input name="label" maxLength={80} autoComplete="off" />
          </Field>
          <Field label={t('Step in Bengali (optional)')}>
            <input name="labelBn" lang="bn" maxLength={80} autoComplete="off" />
          </Field>
          <button type="submit" className="k-btn">
            {t('Add step')}
          </button>
        </form>
      </Panel>
    </>
  );
}
