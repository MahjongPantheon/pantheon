/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import type { OnlineCharacterChallenge } from 'tsclients/proto/frey.pb';
import type { BaseCharacterType } from '../gui/overlay/characters/CharacterType';
import { i18n } from '../i18n';

type Teammate = Exclude<BaseCharacterType, 'charbot'>;
type CharacterLines = Record<'name' | 'history' | 'request' | 'passed' | 'farewell', () => string>;

// Resolve text in the current locale. Each English message is its own fallback.
const characters = {
  female1: {
    name: () => i18n._t('Haruka Saeki'),
    history: () => i18n._t('Between lessons at the Mahjong Academy, Haruka serves tea at Little Sparrow. On your second morning in Eastern Harbour she leaned across the counter and asked, “The usual?” There was the blue cup you’d admired yesterday, with the chipped saucer and two lumps of sugar. You’d been in town for twenty hours and already you were a regular.'),
    request: () => i18n._t('Teammates can challenge each other, can’t they? I challenge you!'),
    passed: () => i18n._t('You beat me! I’m so glad we’re usually on the same side.'),
    farewell: () => i18n._t('Let’s leave it for another day. Your usual?'),
  },
  female2: {
    name: () => i18n._t('Midori Hayase'),
    history: () => i18n._t('On your first free afternoon in Eastern Harbour, Midori took you along on her delivery round. By teatime you knew how to get from the quay to the theatre in four minutes, where to oil a bicycle chain for nothing and which of the eleven stone lions along the canal would purr if you scratched it under the chin.'),
    request: () => i18n._t('Race you to the end of East! Higher score wins.'),
    passed: () => i18n._t('You got me! Good thing I ride for your team.'),
    farewell: () => i18n._t('Another day, then. Give me a shout when I ride past!'),
  },
  female3: {
    name: () => i18n._t('Hiyori Umezawa'),
    history: () => i18n._t('Hiyori’s cat ears stand straight up whenever she draws a tile she likes. She spent a whole winter practising in front of a mirror until she could draw a red five without so much as a twitch. Then, at the spring tournament, somebody asked what the purring sound was.'),
    request: () => i18n._t('I’ve put the good tea on. Let’s see which of us forgets to drink it.'),
    passed: () => i18n._t('I did purr, didn’t I? Well, that’s a team secret now.'),
    farewell: () => i18n._t('Stay for a cup if you like. I always warm two.'),
  },
  female4: {
    name: () => i18n._t('Aoi Mizushiro'),
    history: () => i18n._t('The woman who charted the coasts of all seven worlds keeps a little book of her defeats at Little Sparrow. After each game Aoi sketches the hand that cost her the most, with a dotted line for her intended course. “And the shipwreck?” you asked her once. “That’s where I decided the five of bamboo was safe.”'),
    request: () => i18n._t('This little book? Every game I’ve lost here. Care to give me a fresh page?'),
    passed: () => i18n._t('I keep a map of my defeats. Would you sign by the little shipwreck?'),
    farewell: () => i18n._t('Would you mark your favourite table on here? I’d like to know where to find you.'),
  },
  female5: {
    name: () => i18n._t('Liora Asterveil'),
    history: () => i18n._t('Since word got round that an astronomer in Eastern Harbour was looking for a lost constellation, drawings of the night sky have reached Liora from all seven worlds. She keeps one square of plain grey paper in its envelope. On the envelope, in a child’s careful hand, are the words “I’m sorry about the weather. I’ll try again tomorrow.”'),
    request: () => i18n._t('I’d love a game. If you outscore me, may I join your team?'),
    passed: () => i18n._t('I meant to look up when the first star came out. You had my whole attention.'),
    farewell: () => i18n._t('Oh, there’s no hurry. I once waited six weeks for a gap in the clouds.'),
  },
  female6: {
    name: () => i18n._t('Shizune Ayukawa'),
    history: () => i18n._t('Shizune counts the travellers who pass between worlds by listening to the bells of the Moon Gate. One morning a woman stepped through alone with a basket of clean linen on her arm. The bells rang twice. Shizune lifted a corner of the top sheet. A striped paw reached up and very deliberately pulled it down again.'),
    request: () => i18n._t('It’s quiet here. Shall we play?'),
    passed: () => i18n._t('Put my name by yours.'),
    farewell: () => i18n._t('Wave if you pass the Moon Gate. I’ll see you.'),
  },
  female7: {
    name: () => i18n._t('Akane Kurosawa'),
    history: () => i18n._t('Akane’s band rehearses above a mahjong parlour. The first time she brought her guitar to the Academy, a nervous student asked her to keep playing until he made his first discard. She learnt three very long songs that week.'),
    request: () => i18n._t('Beat me and I’m in. Fair warning, I hate losing.'),
    passed: () => i18n._t('That deserves a guitar solo. Lucky for you, you’ve just recruited a guitarist.'),
    farewell: () => i18n._t('Catch you another night. I’ll be ready!'),
  },
  female8: {
    name: () => i18n._t('Natsumi Minato'),
    history: () => i18n._t('Natsumi learnt mahjong from sailors waiting for the tide at her family’s café. For years she thought the player in last place had to leave halfway through the game and run down the quay. Then she played her first full game at the Academy and discovered just how good a comeback feels.'),
    request: () => i18n._t('Outscore me and I’ll join your crew. Deal?'),
    passed: () => i18n._t('I was still plotting my comeback when they put up the scores! Got room for a captain?'),
    farewell: () => i18n._t('Catch me between crossings. I’m always up for a game.'),
  },
  female9: {
    name: () => i18n._t('Yui Asahina'),
    history: () => i18n._t('Yui was the first at Little Sparrow to notice how often newcomers turned the wooden sparrow towards the room, waited a minute, then turned it back and slipped away. Now she eats lunch by the door. As soon as the bird squeaks on its peg, she looks up. “Are you free? We need a fourth.”'),
    request: () => i18n._t('I was just about to turn the little bird round. Would you be our fourth?'),
    passed: () => i18n._t('You did it! Can I tell everyone I’m on your team now?'),
    farewell: () => i18n._t('I’m glad we met. Give me a wave next time you come in.'),
  },
  female10: {
    name: () => i18n._t('Hina Otonashi'),
    history: () => i18n._t('Hina records Eastern Harbour for her radio show. This term she asked the night class for the sound of home. Between a kettle and a distant thunderstorm you can hear four pairs of hands mixing tiles. It was the only recording everyone recognised.'),
    request: () => i18n._t('Hear that little squeak? That’s me pulling out a chair for you. Fancy a game?'),
    passed: () => i18n._t('Did you hear that tiny ‘yes’? That was me when I saw your score.'),
    farewell: () => i18n._t('I’m off to catch the boat whistles. You can hear three at once from the bridge.'),
  },
  female11: {
    name: () => i18n._t('Seraphine Vesper'),
    history: () => i18n._t('Years after leaving the Violet Watch, Seraphine still insists on walking the last person home from Little Sparrow. One evening the regulars quietly agreed that for once they’d see her home. They made three complete circuits of Eastern Harbour before somebody suggested breakfast.'),
    request: () => i18n._t('Shall we play? I take a friendly contest quite seriously.'),
    passed: () => i18n._t('A fair victory. I am at your service.'),
    farewell: () => i18n._t('Until we meet again. It was a pleasure to be invited.'),
  },
  female12: {
    name: () => i18n._t('Reika Tsukishiro'),
    history: () => i18n._t('Reika has looked after the theatre dolls for longer than the Academy has kept attendance records. Every autumn she joins the beginners’ class. By now the caretaker knows to cover the mirror before her first lesson. One year he forgot. Reika spent the whole evening teaching him mahjong so he’d have something else to look at.'),
    request: () => i18n._t('I’m in the beginners’ class. Have been for years. Care for a game?'),
    passed: () => i18n._t('I shall have to introduce you to the dolls. They like to know who I’m working with.'),
    farewell: () => i18n._t('Another time, perhaps. I’m rather good at making a second entrance.'),
  },
  female13: {
    name: () => i18n._t('Akari Ryuzen'),
    history: () => i18n._t('On bitter winter mornings Akari takes live coals from the fire she tends at the mountain shrine to anyone whose hearth has gone cold overnight. She carries the coals in an iron pot and her little dragon on her sleeve. At the last house the children always ask, “Could we have a light from him instead?”'),
    request: () => i18n._t('He wants to play too. I told him he can sit on my sleeve and keep score. You in?'),
    passed: () => i18n._t('We’re both in! He signs with a paw print. Mind the ink.'),
    farewell: () => i18n._t('I’m putting the kettle on. You can stay if you like. I’m getting quite good at tea.'),
  },
  female14: {
    name: () => i18n._t('Eirlys Snowfeather'),
    history: () => i18n._t('Eirlys had learnt to keep a perfectly straight face while waiting for her winning tile. It took her rather longer to discover why Hiyori kept glancing at her tea. The little cloud of steam above the cup had begun to snow. The next evening Hiyori brought Eirlys a cup with a lid. Eirlys, who’d noticed a thing or two herself, brought Hiyori a woolly hat big enough to hide both ears.'),
    request: () => i18n._t('Hear the tiles at the next table? Let’s see if we can play along.'),
    passed: () => i18n._t('I’ve been tapping my foot under the table. I think our team has a tune already.'),
    farewell: () => i18n._t('You’ll find me by the quay. If you hear humming, you’re close.'),
  },
  male1: {
    name: () => i18n._t('Ren Kisaragi'),
    history: () => i18n._t('When the theatre’s clockwork conjuror stopped pulling rabbits out of his hat, Reika took him up the hill to Ren. The inventor found the broken spring and replaced it in ten minutes. At midnight, knee-deep in rabbits, he was still turning the little brass key, trying to see where the next one came from.'),
    request: () => i18n._t('Beat my score and I’m in. Don’t worry about beating the Eidolons. I rarely do.'),
    passed: () => i18n._t('You beat me. Excellent! Can we repeat the experiment at practice?'),
    farewell: () => i18n._t('Another time, then. I’ll bring a sharper pencil.'),
  },
  male2: {
    name: () => i18n._t('Masato Saionji'),
    history: () => i18n._t('Halfway through her audition at the old harbour hotel, the young pianist lost her place. “I once played the same eight bars eleven times,” said Masato from the doorway. “Did they let you stay?” “For forty years.” He drew up a chair. “I own the place now. I’d rather like to hear how that piece ends.”'),
    request: () => i18n._t('A match, then? Finish ahead of me and I’ll gladly join you.'),
    passed: () => i18n._t('‘Our team.’ I do like the sound of that. Would you say it once more?'),
    farewell: () => i18n._t('If you pass the hotel, do look in. I’m at the desk these days.'),
  },
  male3: {
    name: () => i18n._t('Takumi Shirogane'),
    history: () => i18n._t('At the old inn, Takumi can tell by the way a guest folds a napkin whether to offer a second helping. At Little Sparrow you can tell by what the head waiter does with his white gloves how long you’ll be playing. If he lays them neatly beside his tea, an hour. If he tucks them in his pocket, order breakfast.'),
    request: () => i18n._t('You’ve invited me to sit down. How delightful. How very unwise.'),
    passed: () => i18n._t('You have my congratulations. And, as promised, a new teammate.'),
    farewell: () => i18n._t('Another occasion, then. Thank you for thinking of me.'),
  },
  male4: {
    name: () => i18n._t('Genshu Takamine'),
    history: () => i18n._t('At Little Sparrow a girl was taking her time over a discard. Her father drew breath. “I taught you to play, too,” Genshu whispered, laying a hand on his sleeve. “I know what you’d do.” She put out the three of bamboo. The old teacher pulled up a chair. “Now that,” he said with delight, “you’ll have to explain to me.”'),
    request: () => i18n._t('Beat this old teacher’s score and you’ll have him on your team. How’s that?'),
    passed: () => i18n._t('Splendid. I’ve joined your team just in time for my first lesson. You’re teaching.'),
    farewell: () => i18n._t('Another day will do nicely. I know the way now.'),
  },
} satisfies Record<Teammate, CharacterLines>;

function character(id: string) {
  return Object.hasOwn(characters, id) ? characters[id as Teammate] : undefined;
}

export function characterName(id: string) {
  return character(id)?.name() ?? id;
}

export function characterText(id: string) {
  const text = character(id);
  return { id, name: text?.name() ?? id, history: text?.history() ?? '' };
}

export function challengeSpeech({ characterId, status }: OnlineCharacterChallenge) {
  const speaker = character(characterId);
  if (!speaker) return '';
  switch (status) {
    case 'OFFERED':
    case 'PLAYING':
      return speaker.request();
    case 'WON':
      return speaker.passed();
    case 'LOST':
    case 'DECLINED':
      return speaker.farewell();
  }
}
