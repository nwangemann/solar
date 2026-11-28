import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { bodyById } from '../core/bodies/index.ts';
import { accentTokens } from '../core/palette.ts';
import {
  SOURCES,
  gravityComparison,
  kindLine,
  overviewFacts,
  propertyGroups,
  rankLine,
  referenceWorld,
  sourcesOf,
  type Fact,
} from '../core/worldFacts.ts';
import { WORLDS, WORLD_IDS, type WorldId } from '../core/worlds.ts';
import { currentTrip, subscribeTrip } from '../state/travel.ts';
import { currentView, subscribeView } from '../state/view.ts';
import { currentWorld, previousWorld, subscribeWorld } from '../state/world.ts';

const TABS = ['Overview', 'Properties'] as const;
type Tab = (typeof TABS)[number];

/** True when a key belongs to a field or is a shortcut, so the panel's own keys stay out of it. */
function ignored(e: globalThis.KeyboardEvent): boolean {
  const t = e.target;
  return (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.repeat ||
    (t instanceof HTMLElement &&
      (t.isContentEditable || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement))
  );
}

/**
 * The world panel: what the figure is standing on, in the world's accent colour. It opens on
 * every arrival and shows one ranked line, the gravity compared with the last world, the
 * overview and every property with its unit and source. I (or its button) closes and reopens
 * it; Escape inside it closes it and returns focus to the scene. Hidden in the system view and
 * in flight. A lazy chunk of its own, so the shell stays small.
 */
export default function WorldPanel() {
  const id = useSyncExternalStore(subscribeWorld, currentWorld);
  const view = useSyncExternalStore(subscribeView, currentView);
  const trip = useSyncExternalStore(subscribeTrip, currentTrip);
  // Closed on this world; a new world opens it again, even one it was closed on before.
  const [closedOn, setClosedOn] = useState<WorldId | null>(null);
  const [shownFor, setShownFor] = useState(id);
  if (shownFor !== id) {
    setShownFor(id);
    setClosedOn(null);
  }
  const open = closedOn !== id;
  const panel = useRef<HTMLElement>(null);
  const shown = view === 'world' && !trip;

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (ignored(e) || currentView() !== 'world') return;
      const world = currentWorld();
      if (e.code === 'KeyI') {
        setClosedOn((c) => (c === world ? null : world));
      } else if (e.code === 'Escape' && panel.current?.contains(e.target as Node)) {
        e.preventDefault();
        setClosedOn(world);
        document.getElementById('scene')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!shown) return null;
  const body = bodyById(id);
  if (!body) return null;
  const { accent, accentInk } = accentTokens(id);
  const style = { '--accent': accent, '--accent-ink': accentInk } as CSSProperties;

  if (!open) {
    return (
      <button
        type="button"
        className="panel-open"
        style={style}
        aria-keyshortcuts="I"
        onClick={() => setClosedOn(null)}
      >
        About {body.name} <kbd>I</kbd>
      </button>
    );
  }

  const reference = referenceWorld(id, previousWorld());
  return (
    <aside
      ref={panel}
      className="panel"
      aria-labelledby="panel-name"
      data-world={id}
      style={style}
      // Arrow keys inside the panel scroll it or move between tabs; the figure stays put.
      onKeyDown={(e) => {
        if (e.key.startsWith('Arrow')) e.stopPropagation();
      }}
    >
      <header className="panel-head">
        <span className="panel-disc" aria-hidden="true" />
        <div>
          <h2 id="panel-name">{body.name}</h2>
          <p className="panel-meta">{kindLine(id, WORLD_IDS)}</p>
        </div>
        <button
          type="button"
          className="panel-close"
          aria-label={`Close the panel about ${body.name}`}
          aria-keyshortcuts="I"
          onClick={() => {
            setClosedOn(id);
            document.getElementById('scene')?.focus();
          }}
        >
          ×
        </button>
      </header>
      <ul className="panel-highlights" aria-label="Highlights">
        <li className="panel-rank">{rankLine(id, WORLD_IDS)}</li>
        <li className="panel-compared">{gravityComparison(id, reference)}</li>
      </ul>
      {WORLDS[id].ground === 'platform' && (
        <p className="panel-note">
          {body.name} has no ground. You stand on a platform at the 1-bar level, where the air
          pressure equals Earth’s at sea level.
        </p>
      )}
      <Tabs id={id} />
    </aside>
  );
}

function Tabs({ id }: { id: WorldId }) {
  const [active, setActive] = useState<Tab>('Overview');
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();

  // Left and Right, Home and End move between tabs (WAI-ARIA tabs pattern).
  const onKeyDown = (e: KeyboardEvent) => {
    const i = TABS.indexOf(active);
    const last = TABS.length - 1;
    const next =
      e.key === 'ArrowRight'
        ? i === last
          ? 0
          : i + 1
        : e.key === 'ArrowLeft'
          ? i === 0
            ? last
            : i - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    setActive(TABS[next]!);
    buttons.current[next]?.focus();
  };

  const slug = (t: Tab) => `${base}-${t.toLowerCase()}`;
  return (
    <>
      <div className="panel-tabs" role="tablist" aria-label="World details">
        {TABS.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${slug(t)}-tab`}
            aria-selected={t === active}
            aria-controls={slug(t)}
            tabIndex={t === active ? 0 : -1}
            onClick={() => setActive(t)}
            onKeyDown={onKeyDown}
          >
            {t}
          </button>
        ))}
      </div>
      <div
        className="panel-body"
        role="tabpanel"
        id={slug(active)}
        aria-labelledby={`${slug(active)}-tab`}
        tabIndex={0}
      >
        {active === 'Overview' ? <Overview id={id} /> : <Properties id={id} />}
      </div>
    </>
  );
}

function Overview({ id }: { id: WorldId }) {
  return (
    <>
      <FactList facts={overviewFacts(id)} />
      <Sources ids={['nssdca']} />
    </>
  );
}

function Properties({ id }: { id: WorldId }) {
  const groups = propertyGroups(id);
  return (
    <>
      {groups.map((g) => (
        <section key={g.title} className="panel-group" aria-label={g.title}>
          <h3>{g.title}</h3>
          <FactList facts={g.facts} />
        </section>
      ))}
      <Sources ids={sourcesOf(groups)} />
    </>
  );
}

function FactList({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className="facts">
      {facts.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>
            {f.value}
            {f.note && <span className="fact-note"> ({f.note})</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Sources({ ids }: { ids: readonly (keyof typeof SOURCES)[] }) {
  return (
    <p className="panel-source">
      {ids.map((s, i) => (
        <span key={s}>
          {i === 0 ? 'Data: ' : s === 'wikidata' ? '; discovery: ' : '; '}
          <a href={SOURCES[s].url}>{SOURCES[s].name}</a>
        </span>
      ))}
      . Values in AU, Earth days and Earth years are converted from the fact sheet’s.
    </p>
  );
}
