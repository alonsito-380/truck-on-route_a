import { describe, expect, it } from 'vitest';
import { titleCaseName } from '../../../src/utils/text.js';

describe('titleCaseName', () => {
  it.each([
    ['santa catarina', 'Santa Catarina'],
    ['SANTA CATARINA', 'Santa Catarina'],
    ['  la   loma ', 'La Loma'],
    ['valle de bravo', 'Valle de Bravo'],
    ['barrio de la cruz', 'Barrio de la Cruz'],
    ['el centro', 'El Centro'],
    ['ampliación ii', 'Ampliación II'],
    ['san josé-las flores', 'San José-Las Flores'],
    ['ñuñoa', 'Ñuñoa'],
  ])('%s → %s', (input, expected) => {
    expect(titleCaseName(input)).toBe(expected);
  });

  it('leaves values that are not text alone', () => {
    expect(titleCaseName(null)).toBeNull();
  });
});
