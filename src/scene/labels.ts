/**
 * The system view's name labels are DOM buttons over the canvas (so Tab, Enter and screen
 * readers reach them); the system view moves them every frame. This registry links the two
 * without React state: the labels register their elements, the frame loop positions them.
 */
export const labelElements = new Map<string, HTMLElement>();

export function registerLabel(id: string, el: HTMLElement | null): void {
  if (el) labelElements.set(id, el);
  else labelElements.delete(id);
}
