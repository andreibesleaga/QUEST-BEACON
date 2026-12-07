// BEACON — pure width rules of the resizable dock.
import { describe, it, expect } from 'vitest';
import {
  DOCK_DEFAULT_PX,
  clampDock,
  dockLimits,
  inlineSign,
  widthForDrag,
  widthForKey,
} from './dock-width.js';

const L = { min: 320, max: 700 };

describe('dockLimits', () => {
  it('keeps the map at 320 px when the row is the limit', () => {
    expect(dockLimits(1000, 1440)).toEqual({ min: 320, max: 680 });
  });
  it('never exceeds 92vw when the viewport is the limit', () => {
    expect(dockLimits(2000, 1000)).toEqual({ min: 320, max: 920 });
  });
  it('never drops below the minimum on a very narrow row', () => {
    expect(dockLimits(500, 500)).toEqual({ min: 320, max: 320 });
  });
  it('at the smallest desktop width the default still fits', () => {
    expect(dockLimits(1024, 1024).max).toBeGreaterThanOrEqual(DOCK_DEFAULT_PX);
  });
});

describe('clampDock', () => {
  it('clamps both ends and rounds', () => {
    expect(clampDock(100, L)).toBe(320);
    expect(clampDock(900, L)).toBe(700);
    expect(clampDock(400.6, L)).toBe(401);
  });
});

describe('inlineSign', () => {
  it('follows the computed direction', () => {
    expect(inlineSign('ltr')).toBe(1);
    expect(inlineSign('rtl')).toBe(-1);
    expect(inlineSign('')).toBe(1);
  });
});

describe('widthForKey', () => {
  it('steps 16 px, direction-aware', () => {
    expect(widthForKey('ArrowLeft', 400, L, 1)).toBe(416);
    expect(widthForKey('ArrowRight', 400, L, 1)).toBe(384);
    expect(widthForKey('ArrowLeft', 400, L, -1)).toBe(384);
    expect(widthForKey('ArrowRight', 400, L, -1)).toBe(416);
  });
  it('clamps steps and jumps to the limits on Home/End', () => {
    expect(widthForKey('ArrowRight', 320, L, 1)).toBe(320);
    expect(widthForKey('ArrowLeft', 700, L, 1)).toBe(700);
    expect(widthForKey('Home', 500, L, 1)).toBe(320);
    expect(widthForKey('End', 500, L, -1)).toBe(700);
  });
  it('ignores other keys', () => {
    expect(widthForKey('a', 400, L, 1)).toBeNull();
    expect(widthForKey('ArrowUp', 400, L, 1)).toBeNull();
  });
});

describe('widthForDrag', () => {
  it('dragging toward the map (left in LTR) widens', () => {
    expect(widthForDrag(400, 1000, 950, L, 1)).toBe(450);
    expect(widthForDrag(400, 1000, 1050, L, 1)).toBe(350);
  });
  it('is mirrored in RTL', () => {
    expect(widthForDrag(400, 400, 450, L, -1)).toBe(450);
    expect(widthForDrag(400, 400, 350, L, -1)).toBe(350);
  });
  it('clamps', () => {
    expect(widthForDrag(400, 1000, 0, L, 1)).toBe(700);
    expect(widthForDrag(400, 1000, 2000, L, 1)).toBe(320);
  });
});
