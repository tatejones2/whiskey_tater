// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { button, click, makeBeta, makeBottle, openSite, pageText, setupBrowser, stored, teardownBrowser } from './app.jsx';

beforeEach(setupBrowser);
afterEach(teardownBrowser);

describe('unknown fill level', () => {
  it('keeps an open bottle with no level as unknown and shows "Not set"', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle({ status: 'Open', fillLevel: null })]);
    expect(stored()[0].fillLevel).toBeNull();
    expect(pageText()).toContain('Not set');
  });

  it('shows "Not set" in the list view', async () => {
    await openSite('/?view=list', [makeBottle({ status: 'Open', fillLevel: null })]);
    expect(document.querySelector('.table-fill').textContent).toContain('Not set');
  });

  it('asks how full the bottle is before logging a pour on an unknown level', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle({ status: 'Open', fillLevel: null })]);
    click(button(/Log a pour/));
    const dialog = await screen.findByRole('dialog', { name: 'How full is it now?' });
    expect(stored()[0].fillLevel).toBeNull(); // nothing saved yet
    fireEvent.change(within(dialog).getByLabelText(/left before pouring/), { target: { value: '60' } });
    click(within(dialog).getByRole('button', { name: 'Log the pour' }));
    expect(stored()[0].fillLevel).toBe(55);
    click(await screen.findByRole('button', { name: 'Undo' }));
    expect(stored()[0].fillLevel).toBeNull();
  });
});

describe('Stats', () => {
  it('shows Total spent and On the shelf, and says how many prices are missing', async () => {
    await openSite('/stats', [
      makeBottle({ price: 50, status: 'Open' }),
      makeBeta({ price: 30, status: 'Empty', fillLevel: 0 }),
      makeBottle({ id: 'c', name: 'Gamma', price: null }),
    ]);
    expect(pageText()).toContain('Total spent');
    expect(pageText()).toContain('On the shelf');
    expect(pageText()).not.toContain('Collection value');
    expect(pageText()).toMatch(/1 has no price/);
  });

  it('counts two spellings of a distillery together', async () => {
    await openSite('/stats', [
      makeBottle({ distillery: 'Brown-Forman Distillery' }),
      makeBeta({ distillery: 'Brown-Forman' }),
    ]);
    expect(pageText()).toContain('Counted together: Brown-Forman = Brown-Forman Distillery');
  });
});

describe('More from', () => {
  it('includes bottles from the other spelling of the distillery', async () => {
    await openSite('/bottle/test-alpha-2025', [
      makeBottle({ distillery: 'Brown-Forman Distillery' }),
      makeBeta({ distillery: 'Brown-Forman' }),
    ]);
    const related = screen.getByRole('region', { name: /More from Brown-Forman$/ });
    expect(within(related).getByText('Test Beta')).toBeTruthy();
  });
});
