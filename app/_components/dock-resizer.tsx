'use client';
// BEACON — the draggable divider between the map and the docked panels (desktop only). Everything is
// opt-in: until the operator drags or presses a key, NO inline style is set and the aside keeps its
// stylesheet width (lg:w-[var(--dock-w,24rem)] = the old lg:w-96), so the page is pixel-identical at rest.
// The width is deliberately NOT persisted (no storage, no cookie): a reload returns to the default, which
// also means server and client markup can never differ. Used by cop-layout.tsx only.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode, RefObject } from 'react';
import { useT } from '../_lib/i18n.js';
import { cn } from '../_lib/cn.js';
import {
  DOCK_DEFAULT_PX,
  DOCK_MIN_PX,
  clampDock,
  dockLimits,
  inlineSign,
  widthForDrag,
  widthForKey,
} from './dock-width.js';
import type { DockLimits } from './dock-width.js';

export interface DockResize {
  asideId: string;
  asideRef: RefObject<HTMLElement | null>;
  /** undefined until the first interaction — so no `style` attribute exists at rest. */
  style: CSSProperties | undefined;
  handle: ReactNode;
}

export function useDockResize(): DockResize {
  const t = useT('shell');
  const asideId = useId();
  const asideRef = useRef<HTMLElement | null>(null);
  const drag = useRef<{ x: number; width: number } | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const [max, setMax] = useState(DOCK_DEFAULT_PX);

  // Measured when used (never cached): the row's width changes with the window and the toolbar.
  const limits = useCallback((): DockLimits => {
    const row = asideRef.current?.parentElement;
    return dockLimits(row?.clientWidth ?? 0, window.innerWidth);
  }, []);
  const sign = (): 1 | -1 => inlineSign(getComputedStyle(asideRef.current as Element).direction);
  const current = (): number =>
    width ?? asideRef.current?.getBoundingClientRect().width ?? DOCK_DEFAULT_PX;

  // A narrowed window must not leave the map squeezed: re-clamp an already-chosen width on every resize.
  useEffect(() => {
    const sync = (): void => {
      const l = limits();
      setMax(l.max);
      setWidth((w) => (w === null ? null : clampDock(w, l)));
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [limits]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection while dragging
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, width: current() };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (drag.current === null) return;
    setWidth(widthForDrag(drag.current.width, drag.current.x, e.clientX, limits(), sign()));
  };
  const endDrag = (): void => {
    drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setWidth(null);
      return;
    }
    const next = widthForKey(e.key, current(), limits(), sign());
    if (next === null) return;
    e.preventDefault();
    setWidth(next);
  };

  const handle = (
    // A ZERO-WIDTH flex item between map and aside (so it takes no layout space) that anchors a transparent
    // 8 px strip straddling the aside's start border. It is not inside the aside on purpose: the aside
    // clips its overflow and must not become a positioned box (see cop-layout.tsx). Hidden below lg.
    <div className="relative z-10 hidden w-0 shrink-0 lg:block">
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t('resizePanels')}
        aria-controls={asideId}
        aria-valuenow={width ?? DOCK_DEFAULT_PX}
        aria-valuemin={DOCK_MIN_PX}
        aria-valuemax={max}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => setWidth(null)}
        onKeyDown={onKeyDown}
        // Colour only on hover, drag (:active, held by pointer capture) and keyboard focus.
        className={cn(
          'absolute inset-y-0 -start-[4px] w-2 cursor-col-resize touch-none select-none',
          'hover:bg-focus active:bg-focus focus-visible:bg-focus focus-visible:outline-offset-[-2px]',
        )}
      />
    </div>
  );

  const style = width === null ? undefined : ({ '--dock-w': `${width}px` } as CSSProperties);
  return { asideId, asideRef, style, handle };
}
