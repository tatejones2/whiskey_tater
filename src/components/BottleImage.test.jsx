// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { makeBottle } from '../test/app.jsx';
import BottleImage from './BottleImage.jsx';

afterEach(cleanup);
const photo = () => document.querySelector('img');

it('shows the new photo after an earlier one failed to load', () => {
  const { rerender } = render(<BottleImage bottle={makeBottle({ imageUrl: 'https://example.com/broken.jpg' })} />);
  fireEvent.error(photo());
  expect(photo()).toBeNull();
  expect(screen.getByLabelText?.(/no photo/) ?? document.querySelector('svg')).toBeTruthy();

  rerender(<BottleImage bottle={makeBottle({ imageUrl: 'https://example.com/good.jpg' })} />);
  expect(photo()?.getAttribute('src')).toBe('https://example.com/good.jpg');
});
