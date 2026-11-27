import { describe, expect, it, vi } from 'vitest';
import { clearNotice, getNotice, showNotice, subscribeNotice } from './notice.ts';

describe('notice store', () => {
  it('shows the latest note, tells listeners, and clears only its own id', () => {
    const listener = vi.fn();
    const stop = subscribeNotice(listener);
    showNotice('first');
    const first = getNotice()!;
    showNotice('second');
    const second = getNotice()!;
    expect(second.text).toBe('second');
    clearNotice(first.id);
    expect(getNotice()).toBe(second);
    clearNotice(second.id);
    expect(getNotice()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(3);
    stop();
    showNotice('third');
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
