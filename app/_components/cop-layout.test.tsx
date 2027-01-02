// @vitest-environment happy-dom
// BEACON — CopLayout tests (E8·T-350). Renders the map + both docked panels; the collapse control is
// keyboard-operable and hides its panel body (aria-expanded reflects state).
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CopLayout } from './cop-layout.js';

function renderLayout() {
  render(
    <CopLayout
      map={<div>MAP-SLOT</div>}
      sitrep={<div>SITREP-PANEL</div>}
      logistics={<div>LOGISTICS-PANEL</div>}
      toolbar={<button type="button">Region</button>}
    />,
  );
}

describe('CopLayout', () => {
  it('renders the map slot and both docked panels', () => {
    renderLayout();
    expect(screen.getByText('MAP-SLOT')).toBeInTheDocument();
    expect(screen.getByText('SITREP-PANEL')).toBeInTheDocument();
    expect(screen.getByText('LOGISTICS-PANEL')).toBeInTheDocument();
    expect(screen.getByRole('main', { name: /operating picture/i })).toBeInTheDocument();
  });

  it('collapse control is keyboard-operable and hides the panel body', async () => {
    const user = userEvent.setup();
    renderLayout();
    const collapse = screen.getByRole('button', { name: 'Collapse Situation Report' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');

    collapse.focus();
    expect(collapse).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: 'Expand Situation Report' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByText('SITREP-PANEL')).not.toBeVisible();
  });
});

// Resizable dock. happy-dom does no layout, so the sizes the component measures are stubbed: the row is
// 1440 px wide, the viewport 1440 px, the aside is whatever `--dock-w` says (24rem = 384 px by default).
describe('CopLayout resize divider', () => {
  let direction = 'ltr';
  beforeEach(() => {
    direction = 'ltr';
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1440);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const w = parseFloat(this.style.getPropertyValue('--dock-w')) || 384;
      return { width: w } as DOMRect;
    });
    const real = window.getComputedStyle.bind(window);
    // Only the layout's own direction read is overridden; every other caller (a11y name) gets the real thing.
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
      const cs = real(el);
      if (el.tagName !== 'ASIDE') return cs;
      return new Proxy(cs, {
        get: (target, key) => {
          if (key === 'direction') return direction;
          const value: unknown = Reflect.get(target, key);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
    });
  });
  afterEach(() => vi.restoreAllMocks());

  const separator = () => screen.getByRole('separator');
  const aside = () => screen.getByRole('complementary');
  const now = () => Number(separator().getAttribute('aria-valuenow'));

  it('is an accessible vertical separator wired to the aside, with no inline width at rest', () => {
    renderLayout();
    expect(separator()).toHaveAttribute('aria-orientation', 'vertical');
    expect(separator()).toHaveAttribute('tabindex', '0');
    expect(separator()).toHaveAccessibleName('Resize panels');
    expect(separator()).toHaveAttribute('aria-controls', aside().id);
    expect(aside().id).not.toBe('');
    expect(now()).toBe(384);
    expect(separator()).toHaveAttribute('aria-valuemin', '320');
    expect(separator()).toHaveAttribute('aria-valuemax', '1120');
    expect(aside()).not.toHaveAttribute('style');
  });

  it('ArrowLeft widens and ArrowRight narrows by 16 px in LTR', () => {
    renderLayout();
    fireEvent.keyDown(separator(), { key: 'ArrowLeft' });
    expect(now()).toBe(400);
    expect(aside().style.getPropertyValue('--dock-w')).toBe('400px');
    fireEvent.keyDown(separator(), { key: 'ArrowRight' });
    fireEvent.keyDown(separator(), { key: 'ArrowRight' });
    expect(now()).toBe(368);
  });

  it('does the opposite in a right-to-left document', () => {
    direction = 'rtl';
    renderLayout();
    fireEvent.keyDown(separator(), { key: 'ArrowRight' });
    expect(now()).toBe(400);
    fireEvent.keyDown(separator(), { key: 'ArrowLeft' });
    fireEvent.keyDown(separator(), { key: 'ArrowLeft' });
    expect(now()).toBe(368);
  });

  it('Home and End go to the limits', () => {
    renderLayout();
    fireEvent.keyDown(separator(), { key: 'Home' });
    expect(now()).toBe(320);
    fireEvent.keyDown(separator(), { key: 'End' });
    expect(now()).toBe(1120);
  });

  it('Enter and double-click reset to the default and remove the inline width', () => {
    renderLayout();
    fireEvent.keyDown(separator(), { key: 'ArrowLeft' });
    fireEvent.keyDown(separator(), { key: 'Enter' });
    expect(now()).toBe(384);
    expect(aside().style.getPropertyValue('--dock-w')).toBe('');
    fireEvent.keyDown(separator(), { key: 'Home' });
    fireEvent.doubleClick(separator());
    expect(now()).toBe(384);
    expect(aside().style.getPropertyValue('--dock-w')).toBe('');
  });

  it('re-clamps a chosen width when the window narrows', () => {
    renderLayout();
    fireEvent.keyDown(separator(), { key: 'End' });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(800);
    fireEvent(window, new Event('resize'));
    expect(now()).toBe(480);
    expect(separator()).toHaveAttribute('aria-valuemax', '480');
  });
});
