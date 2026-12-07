// BEACON — pure width rules for the resizable desktop dock (cop-layout.tsx). No DOM here, so every rule
// is unit-tested without a browser. DOCK_DEFAULT_PX is lg:w-96's 24rem: the width when nobody has dragged.
export const DOCK_DEFAULT_PX = 384;
export const DOCK_MIN_PX = 320;
/** The map keeps at least this much of the row (it is the operator's primary surface). */
export const MAP_MIN_PX = 320;
export const DOCK_STEP_PX = 16;
/** The same cap the stylesheet already applies (`lg:max-w-[92vw]`), so the two can never disagree. */
const VIEWPORT_CAP = 0.92;

export interface DockLimits {
  min: number;
  max: number;
}

/** Bounds for the dock now: the map keeps MAP_MIN_PX and the dock stays within 92vw; never below min. */
export function dockLimits(containerPx: number, viewportPx: number): DockLimits {
  const room = Math.min(containerPx - MAP_MIN_PX, Math.floor(viewportPx * VIEWPORT_CAP));
  return { min: DOCK_MIN_PX, max: Math.max(DOCK_MIN_PX, room) };
}

export function clampDock(px: number, { min, max }: DockLimits): number {
  return Math.min(max, Math.max(min, Math.round(px)));
}

/**
 * +1 when widening means moving the divider toward the start of the screen on the LEFT (LTR: the dock is
 * on the right), -1 in RTL where the dock sits on the left. Takes the COMPUTED direction of the element,
 * so it follows whatever the document says rather than a list of locales.
 */
export function inlineSign(direction: string): 1 | -1 {
  return direction === 'rtl' ? -1 : 1;
}

/** Width after a keyboard press, or null when the key is not one the separator handles. */
export function widthForKey(
  key: string,
  current: number,
  limits: DockLimits,
  sign: 1 | -1,
): number | null {
  if (key === 'Home') return limits.min;
  if (key === 'End') return limits.max;
  // ArrowLeft moves the divider left: it widens an LTR (right-hand) dock and narrows an RTL (left-hand) one.
  if (key === 'ArrowLeft') return clampDock(current + sign * DOCK_STEP_PX, limits);
  if (key === 'ArrowRight') return clampDock(current - sign * DOCK_STEP_PX, limits);
  return null;
}

/** Width during a drag: moving the pointer toward the map (left in LTR) widens the dock. */
export function widthForDrag(
  startWidth: number,
  startX: number,
  x: number,
  limits: DockLimits,
  sign: 1 | -1,
): number {
  return clampDock(startWidth + sign * (startX - x), limits);
}
