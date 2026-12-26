import { useId, useState } from 'react';
import { Dialog } from './ui';
import { useErp } from '../lib/context';
import { search } from '../lib/search';

export default function SearchBox({ onClose }) {
  const erp = useErp();
  const { db, t, go } = erp;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const results = search(db, query, erp);

  const choose = (result) => {
    if (!result) return;
    onClose();
    go(result.screen, result.id);
  };
  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') setActive((index) => Math.min(index + 1, results.length - 1));
    else if (event.key === 'ArrowUp') setActive((index) => Math.max(index - 1, 0));
    else if (event.key === 'Enter') choose(results[active]);
    else return;
    event.preventDefault();
  };

  return (
    <Dialog title={t('Search')} onClose={onClose}>
      <input
        className="k-search"
        type="search"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
        aria-label={t('Guest, room, bill, order or stock item')}
        placeholder={t('Guest, room, bill, order or stock item')}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        data-first
      />
      <ul id={listId} className="k-results" role="listbox" aria-label={t('Results')}>
        {results.map((result, index) => (
          <li
            key={`${result.kind}-${result.id ?? result.title}`}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            onMouseEnter={() => setActive(index)}
            onClick={() => choose(result)}
          >
            <strong>{result.title}</strong>
            <span>{result.detail}</span>
            <small>{t(result.kind)}</small>
          </li>
        ))}
      </ul>
      {query.trim() && results.length === 0 && <p className="k-empty">{t('Nothing found. Try part of a name, a room number or a phone number.')}</p>}
    </Dialog>
  );
}
