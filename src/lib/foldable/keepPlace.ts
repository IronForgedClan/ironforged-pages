/**
 * Keeps the user's place across a layout switch: notes the element under a point and where it sits, runs the
 * switch, then scrolls that element's scrolling ancestor so it sits where it was. The fold layouts move
 * content between panes, so the browser's own scroll anchoring can't do this on its own.
 */

type ScrollStyle = { overflowY: string };
interface Anchorable {
  isConnected?: boolean;
  parentElement: unknown;
  getBoundingClientRect(): { top: number };
}

function scrollingAncestor(
  el: Anchorable,
  styleOf: (el: Element) => ScrollStyle,
): { scrollBy: (x: number, y: number) => void } | null {
  let node = el.parentElement as
    | (Anchorable & { scrollBy?: (x: number, y: number) => void })
    | null;
  while (node) {
    const overflow = styleOf(node as unknown as Element).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollBy)
      return node as { scrollBy: (x: number, y: number) => void };
    node = node.parentElement as typeof node;
  }
  return null;
}

/**
 * @param doc - Anything with `elementFromPoint` (the document); without it the switch just runs.
 * @param point - Where to look for the anchor, in viewport pixels.
 * @param apply - The layout switch.
 * @param styleOf - `getComputedStyle`, injectable for tests.
 */
export function keepPlace(
  doc: { elementFromPoint?: (x: number, y: number) => Element | null },
  point: { x: number; y: number },
  apply: () => void,
  styleOf: (el: Element) => ScrollStyle = (el) => getComputedStyle(el),
): void {
  const el = doc.elementFromPoint?.(point.x, point.y) as unknown as Anchorable | null | undefined;
  const before = el?.getBoundingClientRect().top;
  apply();
  if (!el || before === undefined || el.isConnected === false) return;
  const moved = el.getBoundingClientRect().top - before;
  if (Math.abs(moved) < 1) return;
  scrollingAncestor(el, styleOf)?.scrollBy(0, moved);
}
