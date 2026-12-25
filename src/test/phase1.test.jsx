// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { button, click, makeBottle, openSite, setupBrowser, stored, teardownBrowser } from './app.jsx';

beforeEach(setupBrowser);
afterEach(teardownBrowser);

const escape = () => fireEvent.keyDown(document.activeElement || document.body, { key: 'Escape' });

describe('Pour Tonight', () => {
  // setupBrowser reports reduced motion, so this exercises the real spinning path.
  const withMotion = () => {
    window.matchMedia = (query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} });
  };

  it('closes with Escape during a spin and after the result lands, with focus on the result', async () => {
    withMotion();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openSite('/', [makeBottle()]);
    click(button(/Pour Tonight/));
    click(await screen.findByRole('button', { name: 'Pour!' }));
    // Spinning: the Spin button is disabled, focus must not be lost.
    expect(screen.getByRole('button', { name: /Pour!|Spin again/ }).disabled).toBe(true);
    await act(async () => vi.advanceTimersByTime(5000));
    expect(document.activeElement.className).toContain('pour-result');
    escape();
    await act(async () => vi.advanceTimersByTime(400));
    expect(screen.queryByRole('dialog')).toBeNull();

    click(button(/Pour Tonight/));
    click(await screen.findByRole('button', { name: 'Pour!' }));
    document.activeElement.blur(); // even if focus drops to the page
    escape();
    await act(async () => vi.advanceTimersByTime(400));
    expect(screen.queryByRole('dialog')).toBeNull();
    vi.useRealTimers();
  });
});

describe('Undo on quick updates', () => {
  it('restores status and fill level after Log a pour', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle({ status: 'Open', fillLevel: 50 })]);
    click(button(/Log a pour/));
    expect(stored()[0].fillLevel).toBe(45);
    click(await screen.findByRole('button', { name: 'Undo' }));
    expect(stored()[0]).toMatchObject({ status: 'Open', fillLevel: 50 });
  });

  it('restores status and fill level after Mark empty', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle({ status: 'Open', fillLevel: 30 })]);
    click(button('Mark empty'));
    expect(stored()[0]).toMatchObject({ status: 'Empty', fillLevel: 0 });
    click(await screen.findByRole('button', { name: 'Undo' }));
    expect(stored()[0]).toMatchObject({ status: 'Open', fillLevel: 30 });
  });

  it('keeps the Undo toast up for several seconds, and while hovered', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openSite('/bottle/test-alpha-2025', [makeBottle()]);
    click(button(/Log a pour/));
    await act(async () => vi.advanceTimersByTime(6000));
    const undo = screen.getByRole('button', { name: 'Undo' });
    fireEvent.mouseEnter(undo.closest('.toast'));
    await act(async () => vi.advanceTimersByTime(20000));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    fireEvent.mouseLeave(undo.closest('.toast'));
    await act(async () => vi.advanceTimersByTime(9000));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull());
    vi.useRealTimers();
  });
});
