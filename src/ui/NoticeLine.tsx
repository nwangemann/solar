import { useEffect, useSyncExternalStore } from 'react';
import { clearNotice, getNotice, subscribeNotice } from '../state/notice.ts';

/** How long a note stays, ms: long enough to read two sentences. */
const SHOW_MS = 8000;

/**
 * The scene's notes ("On the Moon you jump 6.1× as high…") as a polite live region, so screen
 * readers announce them too. The region is always present; only its text changes.
 */
export function NoticeLine() {
  const notice = useSyncExternalStore(subscribeNotice, getNotice);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => clearNotice(notice.id), SHOW_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <p className="notice" role="status" aria-live="polite">
      {notice?.text}
    </p>
  );
}
