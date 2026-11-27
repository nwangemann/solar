import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from 'react';
import type { BodyId } from '../core/bodies/index.ts';
import {
  DEFAULT_QUERY,
  KIND_NAMES,
  PROPERTIES,
  ROWS,
  countLine,
  explore,
  isProperty,
  reading,
  readingNote,
  type Kind,
  type Property,
  type Query,
  type Row,
  type SortKey,
} from '../core/explore.ts';
import { SOURCES } from '../core/worldFacts.ts';
import { currentTrip, subscribeTrip, travelTo } from '../state/travel.ts';
import { currentWorld, subscribeWorld } from '../state/world.ts';

const SORT_NAMES: Readonly<Record<SortKey, string>> = {
  order: 'Outward from the Sun',
  name: 'Name',
  gravity: PROPERTIES.gravity.name,
  size: PROPERTIES.size.name,
  distance: PROPERTIES.distance.name,
  day: PROPERTIES.day.name,
};

const COLUMNS: readonly Property[] = ['gravity', 'size', 'distance', 'day'];

type Mode = 'list' | 'table';

/** True when a key event belongs to a field, where `/` is typed rather than a shortcut. */
function inField(t: EventTarget | null): boolean {
  return (
    t instanceof HTMLElement &&
    (t.isContentEditable ||
      t instanceof HTMLInputElement ||
      t instanceof HTMLTextAreaElement ||
      t instanceof HTMLSelectElement)
  );
}

/**
 * The explorer (ADR 11): ⌘K, Ctrl+K or `/` opens it, anywhere. Type to search every body by
 * name or kind, filter by type and by how a property compares with Earth's, sort by gravity,
 * size, distance or day length, and choose one to travel there through the system view. The
 * same results show as a plain table of every body, with units and the source. A modal
 * dialog in a lazy chunk of its own; its keys never reach the figure or the views.
 */
export default function Explorer() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  // True while `close` is closing the dialog, so its close event is not taken for Escape.
  const ownClose = useRef(false);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && !e.altKey && k === 'k') {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !inField(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
      // The dialog focuses its close button first; search is what it is opened for.
      d.querySelector<HTMLInputElement>('input')?.focus();
    } else if (!open && d.open) d.close();
  }, [open]);

  /** Closes the dialog now (a modal keeps focus inside until it closes), then moves focus. */
  const close = (focusScene: boolean) => {
    const d = dialog.current;
    if (d?.open) {
      ownClose.current = true;
      d.close();
    }
    setOpen(false);
    const back = focusScene ? document.getElementById('scene') : opener.current;
    if (back instanceof HTMLElement) back.focus();
  };

  return (
    <>
      <button
        type="button"
        className="explorer-open"
        aria-keyshortcuts="/ Meta+K Control+K"
        onClick={() => setOpen(true)}
      >
        Find a world <kbd>/</kbd>
      </button>
      <dialog
        ref={dialog}
        className="explorer"
        aria-labelledby="explorer-title"
        // Escape closes a modal dialog natively; this catches that case.
        onClose={() => {
          if (ownClose.current) ownClose.current = false;
          else close(false);
        }}
        // Keys typed here stay here: M, I, Space and the arrows must not move the figure.
        onKeyDown={(e) => {
          e.stopPropagation();
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            close(false);
          }
        }}
      >
        {open && (
          <ExplorerBody
            onChoose={(id) => {
              close(true);
              travelTo(id);
            }}
            onClose={() => close(false)}
          />
        )}
      </dialog>
    </>
  );
}

function ExplorerBody({
  onChoose,
  onClose,
}: {
  onChoose: (id: BodyId) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState<Query>(DEFAULT_QUERY);
  const [mode, setMode] = useState<Mode>('list');
  const [activeId, setActiveId] = useState<BodyId | null>(null);
  const here = useSyncExternalStore(subscribeWorld, currentWorld);
  const trip = useSyncExternalStore(subscribeTrip, currentTrip);
  const base = useId();
  const results = explore(query);
  const active = results.find((r) => r.id === activeId) ?? results[0] ?? null;
  const optionId = (id: BodyId) => `${base}-${id}`;
  const listId = `${base}-results`;
  const set = (patch: Partial<Query>) => setQuery((q) => ({ ...q, ...patch }));

  const onSearchKey = (e: KeyboardEvent) => {
    if (mode !== 'list') return;
    const i = active ? results.indexOf(active) : -1;
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step !== 0 && results.length > 0) {
      e.preventDefault();
      const next = results[(i + step + results.length) % results.length]!;
      setActiveId(next.id);
      document.getElementById(optionId(next.id))?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active) {
      e.preventDefault();
      onChoose(active.id);
    }
  };

  const property = isProperty(query.sort) ? query.sort : null;
  return (
    <div className="explorer-body">
      <header className="explorer-head">
        <h2 id="explorer-title">Explore the worlds</h2>
        <button type="button" className="explorer-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>
      <input
        className="explorer-search"
        type="search"
        aria-label="Search by name or kind"
        placeholder="Search by name or kind: Mars, moon, dwarf…"
        autoComplete="off"
        spellCheck={false}
        value={query.text}
        onChange={(e) => {
          set({ text: e.target.value });
          setActiveId(null);
        }}
        onKeyDown={onSearchKey}
        {...(mode === 'list'
          ? {
              role: 'combobox',
              'aria-expanded': results.length > 0,
              'aria-controls': listId,
              'aria-autocomplete': 'list' as const,
              ...(active ? { 'aria-activedescendant': optionId(active.id) } : {}),
            }
          : {})}
      />
      <div className="explorer-filters">
        <div>
          <label htmlFor={`${base}-type`}>Type</label>
          <select
            id={`${base}-type`}
            value={query.kind}
            onChange={(e) => set({ kind: e.target.value as Kind | 'all' })}
          >
            <option value="all">All</option>
            {(Object.keys(KIND_NAMES) as Kind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_NAMES[k]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${base}-sort`}>Sort by</label>
          <select
            id={`${base}-sort`}
            value={query.sort}
            onChange={(e) => {
              const sort = e.target.value as SortKey;
              set({ sort, ...(isProperty(sort) ? {} : { compared: 'any' }) });
            }}
          >
            {(Object.keys(SORT_NAMES) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_NAMES[k]}
              </option>
            ))}
          </select>
        </div>
        {/* The name starts with the words on the button (WCAG 2.5.3, label in name). */}
        <button
          type="button"
          aria-label={`${query.direction === 'up' ? 'Low to high' : 'High to low'}, press to reverse`}
          onClick={() => set({ direction: query.direction === 'up' ? 'down' : 'up' })}
        >
          <span aria-hidden="true">{query.direction === 'up' ? '↑' : '↓'}</span>{' '}
          {query.direction === 'up' ? 'Low to high' : 'High to low'}
        </button>
        <div>
          <label htmlFor={`${base}-show`}>Compared with Earth</label>
          <select
            id={`${base}-show`}
            value={query.compared}
            disabled={!property}
            onChange={(e) => set({ compared: e.target.value as Query['compared'] })}
          >
            <option value="any">Any value</option>
            {property && <option value="less">{PROPERTIES[property].less}</option>}
            {property && <option value="more">{PROPERTIES[property].more}</option>}
          </select>
        </div>
        <div className="explorer-mode" role="group" aria-label="Show results as">
          {(['list', 'table'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
              {m === 'list' ? 'List' : 'Table'}
            </button>
          ))}
        </div>
      </div>
      <p className="explorer-count" role="status">
        {countLine(results.length)}
        {trip ? '. Travelling: choose again when you land.' : ''}
      </p>
      <div className="explorer-results">
        {mode === 'list' ? (
          <ul id={listId} role="listbox" aria-label="Bodies">
            {results.map((r) => (
              <li
                key={r.id}
                id={optionId(r.id)}
                role="option"
                aria-selected={r === active}
                data-here={r.id === here ? '' : undefined}
                // Keep focus in the search box, so typing carries on after a click.
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => setActiveId(r.id)}
                onClick={() => onChoose(r.id)}
              >
                <span className="explorer-name">{r.name}</span>
                <span className="explorer-kind">
                  {r.kindLabel}
                  {r.id === here && ' · you are here'}
                </span>
                <span className="explorer-value">{reading(r, property ?? 'gravity')}</span>
              </li>
            ))}
          </ul>
        ) : (
          <BodyTable
            rows={results}
            query={query}
            here={here}
            onSort={(sort) =>
              set(
                sort === query.sort
                  ? { direction: query.direction === 'up' ? 'down' : 'up' }
                  : { sort, direction: 'up' },
              )
            }
            onChoose={onChoose}
          />
        )}
      </div>
      <p className="explorer-source">
        Data: <a href={SOURCES.nssdca.url}>{SOURCES.nssdca.name}</a>. Distances are means; the
        Moon’s is Earth’s. Day is sunrise to sunrise. Giants are measured at the 1-bar level.
        {mode === 'list' && ' ↑ ↓ to move, Enter to travel, Escape to close.'}
      </p>
    </div>
  );
}

/** The plain table of every body the query shows; a heading sorts, a name travels. */
function BodyTable({
  rows,
  query,
  here,
  onSort,
  onChoose,
}: {
  rows: readonly Row[];
  query: Query;
  here: BodyId;
  onSort: (key: SortKey) => void;
  onChoose: (id: BodyId) => void;
}) {
  const sortState = (key: SortKey) =>
    query.sort === key ? (query.direction === 'up' ? 'ascending' : 'descending') : undefined;
  return (
    <table className="explorer-table">
      <caption>
        {query.text || query.kind !== 'all' || query.compared !== 'any'
          ? `${countLine(rows.length, ROWS.length)}, filtered`
          : 'Every body in the explorer'}

        {query.sort === 'order'
          ? ', outward from the Sun'
          : `, sorted by ${SORT_NAMES[query.sort].charAt(0).toLowerCase()}${SORT_NAMES[query.sort].slice(1)}`}
      </caption>
      <thead>
        <tr>
          <th scope="col" aria-sort={sortState('name')}>
            <button type="button" onClick={() => onSort('name')}>
              Name
            </button>
          </th>
          <th scope="col">Type</th>
          {COLUMNS.map((p) => (
            <th key={p} scope="col" aria-sort={sortState(p)}>
              <button type="button" onClick={() => onSort(p)}>
                {PROPERTIES[p].heading}
                <span className="explorer-unit"> ({PROPERTIES[p].unit})</span>
              </button>
            </th>
          ))}
          <th scope="col">Moons</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} data-here={r.id === here ? '' : undefined}>
            <th scope="row">
              <button
                type="button"
                aria-label={
                  r.id === here
                    ? `${r.name}: you are here`
                    : r.kind === 'star'
                      ? `${r.name}: why there is no landing`
                      : `Travel to ${r.name}`
                }
                onClick={() => onChoose(r.id)}
              >
                {r.name}
              </button>
            </th>
            <td>{r.kindLabel}</td>
            {COLUMNS.map((p) => {
              const note = readingNote(r, p);
              return (
                <td key={p} className="explorer-num">
                  {r[p] === null ? '—' : reading(r, p).replace(` ${PROPERTIES[p].unit}`, '')}
                  {note && <span className="fact-note"> ({note})</span>}
                </td>
              );
            })}
            <td className="explorer-num">{r.moons ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
