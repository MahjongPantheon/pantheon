import { onlineCharacters } from './onlineCharacterCatalog';

it('provides unique familiar names and complete stories for all 18 portrait IDs', () => {
  expect(onlineCharacters.map((character) => character.id)).toEqual([
    ...Array.from({ length: 14 }, (_, index) => `female${index + 1}`),
    ...Array.from({ length: 4 }, (_, index) => `male${index + 1}`),
  ]);
  expect(new Set(onlineCharacters.map((character) => character.name)).size).toBe(18);
  for (const character of onlineCharacters) {
    expect(character.name.trim()).not.toBe('');
    expect(character.history.length).toBeGreaterThan(120);
    expect(character.history.length).toBeLessThan(450);
  }
});
