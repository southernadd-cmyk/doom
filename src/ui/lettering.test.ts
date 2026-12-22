import { describe, expect, it } from 'vitest';
import { layout } from './lettering';

describe('Freedoom menu lettering', () => {
  const ten = () => 10;
  it('overlaps neighbouring letters by one pixel', () => {
    expect(layout('New', ten)).toEqual({ at: [0, 9, 18], width: 28 });
  });
  it('tightens the pairs Freedoom lists', () => {
    expect(layout('pl', ten).at).toEqual([0, 9]);
    expect(layout('pa', ten).at).toEqual([0, 8]);
  });
  it('gives a space its full width', () => {
    expect(layout('w t', ten).at).toEqual([0, 9, 16]);
  });
});
