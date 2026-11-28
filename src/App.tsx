import { Suspense, lazy } from 'react';
import { NoticeLine } from './ui/NoticeLine.tsx';
import { SceneBoundary } from './ui/SceneBoundary.tsx';

// The scene (three, React Three Fiber) is its own chunk: the DOM shell paints first and the
// scene streams in behind it (docs/adr/0003-scene-and-figure.md).
const Scene = lazy(() => import('./scene/Scene.tsx').then((m) => ({ default: m.Scene })));
// The world panel and its wording are a chunk of their own too, beside the scene.
const WorldPanel = lazy(() => import('./ui/WorldPanel.tsx'));
// So is the explorer: its ⌘K and / keys arrive with it, just after the first paint.
const Explorer = lazy(() => import('./ui/Explorer.tsx'));
// And the key map, opened with ?.
const KeyHelp = lazy(() => import('./ui/KeyHelp.tsx'));

export function App() {
  return (
    <>
      <main className="hud">
        <h1>solar</h1>
        <p>Walk the worlds of the solar system.</p>
      </main>
      {/* Without WebGL the scene gives way to a notice; the panel and explorer still work. */}
      <SceneBoundary>
        <Suspense>
          <Scene />
        </Suspense>
      </SceneBoundary>
      <Suspense>
        <WorldPanel />
      </Suspense>
      <Suspense>
        <Explorer />
      </Suspense>
      <Suspense>
        <KeyHelp />
      </Suspense>
      <NoticeLine />
      <footer className="credits">
        <span className="credits-long">Surface maps</span>
        <span className="credits-short">Maps</span>:{' '}
        <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
      </footer>
    </>
  );
}
