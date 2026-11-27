import { Suspense, lazy } from 'react';

// The scene (three, React Three Fiber) is its own chunk: the DOM shell paints first and the
// scene streams in behind it (docs/adr/0003-scene-and-bundle.md).
const Scene = lazy(() => import('./scene/Scene.tsx').then((m) => ({ default: m.Scene })));

export function App() {
  return (
    <>
      <main className="hud">
        <h1>solar</h1>
        <p>Walk the worlds of the solar system.</p>
      </main>
      <Suspense>
        <Scene />
      </Suspense>
    </>
  );
}
