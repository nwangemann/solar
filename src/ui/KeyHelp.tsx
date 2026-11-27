import { useCallback, useEffect, useId, useRef } from 'react';
import { isTextEntry } from '../scene/useKeyboardInput.ts';

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);

/** Every key the app answers to, and the touch gestures, as the overlay lists them. */
const KEY_GROUPS: readonly { title: string; rows: readonly [keys: string[], action: string][] }[] =
  [
    {
      title: 'On a world',
      rows: [
        [['W', 'A', 'S', 'D'], 'Walk'],
        [['↑', '←', '↓', '→'], 'Walk'],
        [['Shift'], 'Hold to walk slowly'],
        [['Space'], 'Jump, under this world’s gravity'],
        [['Click'], 'Walk to that spot on the ground'],
        [['I'], 'Show or hide this world’s panel'],
      ],
    },
    {
      title: 'Worlds',
      rows: [
        [[']', '['], 'Travel to the next or previous world from the Sun'],
        [['M'], 'Open or leave the solar system'],
        [[IS_MAC ? '⌘ K' : 'Ctrl K', '/'], 'Find a world: search, sort and filter'],
        [['?'], 'Show or hide this list'],
      ],
    },
    {
      title: 'Solar system',
      rows: [
        [['Tab', 'Enter'], 'Pick a world’s name to travel there'],
        [['←', '→', '↑', '↓'], 'Turn the view'],
        [['+', '−'], 'Zoom in or out'],
        [['Esc'], 'Back to your world'],
      ],
    },
    {
      title: 'Touch',
      rows: [
        [['Tap'], 'Walk to that spot on the ground'],
        [['Drag'], 'Steer with the on-screen joystick (on a phone, it appears under your thumb)'],
      ],
    },
  ];

/**
 * The key map (ADR 12): a native modal `<dialog>` listing every key, opened with `?` (outside
 * text fields) or its button, closed with `?`, Esc, the close button or a click outside. A lazy
 * chunk of its own, beside the explorer; keys stop at the dialog, as the explorer's do.
 * Adapted from elemental's.
 */
export default function KeyHelp() {
  const dialog = useRef<HTMLDialogElement>(null);
  const base = useId();

  const toggle = useCallback(() => {
    const d = dialog.current;
    if (!d) return;
    if (d.open) d.close();
    else d.showModal();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey || isTextEntry(e.target)) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  return (
    <>
      <button type="button" className="keys-open" onClick={toggle} aria-keyshortcuts="?">
        Keys <kbd>?</kbd>
      </button>
      <dialog
        ref={dialog}
        className="keyhelp"
        aria-labelledby={`${base}-title`}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === '?') {
            e.preventDefault();
            dialog.current?.close();
          }
        }}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <header className="keyhelp-head">
          <h2 id={`${base}-title`}>Keys</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close">
            ×
          </button>
        </header>
        {KEY_GROUPS.map((g, i) => (
          <section key={g.title} aria-labelledby={`${base}-${i}`}>
            <h3 id={`${base}-${i}`}>{g.title}</h3>
            <dl>
              {g.rows.map(([keys, action]) => (
                <div key={keys.join()}>
                  <dt>
                    {keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <p className="keyhelp-note">
          Focus the scene (Tab) to walk with a screen reader; it says which world you are on.
        </p>
      </dialog>
    </>
  );
}
