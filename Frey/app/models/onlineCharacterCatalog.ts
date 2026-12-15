import type {
  OnlineCharacter,
  OnlineTicketOffer,
  OnlineMagicToolOffer,
} from 'tsclients/proto/frey.pb';

export const onlineCharacters: OnlineCharacter[] = [
  {
    id: 'female1',
    name: 'Haruka Saeki',
    history:
      "Haruka rebuilt her academy's forgotten mahjong club with a borrowed table and a notebook full of practice hands. A careful planner behind her immaculate blazer, she now travels between clubs on her days off from Little Sparrow to find opponents who can surprise her.",
  },
  {
    id: 'female2',
    name: 'Midori Hayase',
    history:
      'A bicycle courier with an uncanny memory for side streets, Midori learned mahjong during rainy afternoons at the dispatch office. She treats every hand like a route through the canal town: stay flexible, watch the intersections, and always leave another way home.',
  },
  {
    id: 'female3',
    name: 'Hiyori Umezawa',
    history:
      'Hiyori keeps a little tea house where the mountain road disappears into mist. Travelers come for warm tea and stay for her playful games; only the most observant notice that her cat ears twitch whenever she spots an interesting discard.',
  },
  {
    id: 'female4',
    name: 'Aoi Mizushiro',
    history:
      'Aoi catalogs old maps of The Manyfold in a seaside archive, restoring lost journeys one faded line at a time. Her red glasses are usually balanced over a puzzle book, but at the mahjong table she studies people as closely as patterns.',
  },
  {
    id: 'female5',
    name: 'Liora Asterveil',
    history:
      'Once an apprentice in a tower that charted the stars, Liora left to search for a constellation missing from every atlas. She carries a small light to guide fellow travelers and plays mahjong to discover how ordinary people make choices beneath an uncertain sky.',
  },
  {
    id: 'female6',
    name: 'Shizune Ayukawa',
    history:
      'Shizune tends the Moon Gate, a shrine whose bells can be heard only after midnight. When the road into town grows quiet, she joins a table at Little Sparrow, trading old riddles for stories of the changing world.',
  },
  {
    id: 'female7',
    name: 'Akane Kurosawa',
    history:
      'Akane is the guitarist of a band that rehearses above an all-night mahjong parlor. Years of carrying amplifiers and settling rehearsal disputes have made her fiercely dependable; her bold opening plays hide a patient ear for the rhythm of a table.',
  },
  {
    id: 'female8',
    name: 'Natsumi Minato',
    history:
      "Natsumi grew up helping at her family's harbor café, where sailors taught her mahjong while waiting for the tide. She now captains a coastal ferry and wears her cap as a promise to herself to see every port on the map.",
  },
  {
    id: 'female9',
    name: 'Yui Asahina',
    history:
      'Yui inherited a box of annotated score sheets from the mentor who first invited her to play. She organizes friendly club evenings to keep that welcome alive, quietly collecting new lessons and making sure nobody has to learn their first game alone.',
  },
  {
    id: 'female10',
    name: 'Hina Otonashi',
    history:
      'Hina records the sounds of train stations, summer festivals, and unfamiliar neighborhoods for her independent radio show. Her headphones are never far away; between journeys, she plays mahjong to hear the small stories people tell when they finally slow down.',
  },
  {
    id: 'female11',
    name: 'Seraphine Vesper',
    history:
      'A knight of the Violet Watch, Seraphine once guarded a royal road that no longer appears on any map. Between shifts in the theater wardrobe, she escorts wandering scholars through the borderlands, carrying her old oath with her and seeking worthy rivals whenever the company stops for the night.',
  },
  {
    id: 'female12',
    name: 'Reika Tsukishiro',
    history:
      "Reika has cared for an old theater's dolls and lace costumes for more generations than she cares to count. Her mahjong guests arrive after sunset, welcomed with dry wit and the occasional glimpse of a fang. Ask about the covered mirrors, and she will smile and suggest another round.",
  },
  {
    id: 'female13',
    name: 'Akari Ryuzen',
    history:
      'Akari is the last ember keeper of a mountain shrine watched over by a restless dragon. Sent down the mountain to learn restraint, she discovered that a mahjong table can test her fiery spirit more thoroughly than any ceremonial trial.',
  },
  {
    id: 'female14',
    name: 'Eirlys Snowfeather',
    history:
      'Eirlys dances across a frozen lake where migrating birds shelter from the northern winds. Curious about the lands beyond the thaw, she follows the first spring caravans south, collecting songs, friendships, and a growing fondness for the warm clatter of mahjong tiles.',
  },
  {
    id: 'male1',
    name: 'Ren Kisaragi',
    history:
      'Ren repairs old radios by day and designs puzzle games in the margins of his sketchbook at night. A neighborhood mahjong club became his favorite testing ground for ideas about uncertainty, though his friends insist that some mysteries are better enjoyed than solved.',
  },
  {
    id: 'male2',
    name: 'Masato Saionji',
    history:
      'Masato spent decades playing piano in a grand hotel, listening to the ambitions and disappointments of its passing guests. Now retired from playing for guests, he brings the same unhurried courtesy to mahjong, along with a walking cane and an inexhaustible collection of improbable travel stories.',
  },
  {
    id: 'male3',
    name: 'Takumi Shirogane',
    history:
      'Takumi trained to manage the dining room of a celebrated old inn, learning to notice what a guest needs before they ask. He joined its evening mahjong games to understand his colleagues better, and found a competitive streak that his polished manners rarely reveal.',
  },
  {
    id: 'male4',
    name: 'Genshu Takamine',
    history:
      'Genshu left his mountain monastery to help reopen village schools along an old pilgrimage road. He teaches arithmetic with mahjong tiles and welcomes challengers of every skill, believing that a well-played hand begins with the patience to listen.',
  },
];

export const onlineTicketOffers: OnlineTicketOffer[] = [
  { type: 'SILVER', price: 5000, successPercent: 15 },
  { type: 'GOLD', price: 7500, successPercent: 25 },
];

export const onlineMagicToolOffers: OnlineMagicToolOffer[] = [
  ...onlineTicketOffers.map((offer) => ({
    id: offer.type === 'SILVER' ? 'silverTicket' : 'goldTicket',
    price: offer.price,
  })),
  { id: 'crystal', price: 3000 },
];
