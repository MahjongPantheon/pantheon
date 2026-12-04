const suits = ['Man', 'Pin', 'Sou'];
const files = [
  ...suits.flatMap((suit) => Array.from({ length: 9 }, (_, rank) => `${suit}${rank + 1}`)),
  'Ton',
  'Nan',
  'Shaa',
  'Pei',
  'Haku',
  'Hatsu',
  'Chun',
  ...suits.map((suit) => `${suit}5-Dora`),
];
const images = import.meta.glob<string>('./*.svg', {
  eager: true,
  import: 'default',
  query: '?url',
});

export const streamTiles = files.map((file, index) => ({
  id: index + 1,
  image: images[`./${file}.svg`],
  label:
    index < 27
      ? `${(index % 9) + 1}${'mps'[Math.floor(index / 9)]}`
      : index < 34
        ? `${index - 26}z`
        : `0${'mps'[index - 34]}`,
}));
