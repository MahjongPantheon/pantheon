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

import { Embeddable, Property } from '@mikro-orm/decorators/legacy';

import { Yaku, yakuListExcept } from '../../src/helpers/yaku.js';
import {
  ComplexUma,
  EndingPolicy,
  RulesetConfig,
  TurnDuration,
  Uma,
  UmaType,
} from 'tsclients/proto/atoms.pb.js';

@Embeddable()
export class RulesetEntity {
  @Property()
  baseRuleset!:
    | 'ema'
    | 'ema2025'
    | 'wrc'
    | 'jpmlA'
    | 'tenhounet'
    | 'rrc'
    | 'sanma'
    | 'pantheon'
    | 'custom';

  @Property()
  title!: string;

  @Property({ type: 'json' })
  rules!: RulesetConfig;

  constructor(
    baseRuleset:
      | 'ema'
      | 'ema2025'
      | 'wrc'
      | 'jpmlA'
      | 'tenhounet'
      | 'rrc'
      | 'sanma'
      | 'pantheon'
      | 'custom',
    title: string,
    rules: RulesetConfig
  ) {
    this.baseRuleset = baseRuleset;
    this.title = title;
    this.rules = rules;
  }

  static createRuleset(baseRuleset: RulesetEntity['baseRuleset']): RulesetEntity {
    switch (baseRuleset) {
      case 'ema':
        return new RulesetEntity(baseRuleset, 'European Mahjong Association rules', {
          complexUma: {} as ComplexUma, // TODO: make optional
          endingPolicy: EndingPolicy.ENDING_POLICY_EP_ONE_MORE_HAND,
          uma: { place1: 15000, place2: 5000, place3: -5000, place4: -15000 },
          umaType: UmaType.UMA_TYPE_UMA_SIMPLE,
          doubleronHonbaAtamahane: false,
          doubleronRiichiAtamahane: false,
          equalizeUma: true,
          extraChomboPayments: false,
          playAdditionalRounds: false,
          riichiGoesToWinner: true,
          tonpuusen: false,
          withAbortives: false,
          allowTripleRonWithAbortives: false,
          withAtamahane: false,
          withTobi: false,
          withKazoe: false,
          withKiriageMangan: false,
          withKuitan: true,
          useAggregatedYakuhai: false,
          withLeadingDealerGameOver: false,
          withMultiYakumans: false,
          withNagashiMangan: false,
          withWinningDealerHonbaSkipped: false,
          chipsValue: 0,
          chomboAmount: 20000,
          gameExpirationTime: 0,
          goalPoints: 0,
          maxPenalty: 20000,
          minPenalty: 100,
          oka: 0,
          penaltyStep: 100,
          replacementPlayerFixedPoints: -15000,
          replacementPlayerOverrideUma: -15000,
          startPoints: 30000,
          startRating: 0,
          allowedYaku: yakuListExcept([
            Yaku.OPENRIICHI,
            Yaku.SUUANKOUTANKI,
            Yaku.CHUURENPOUTOPURE,
            Yaku.KOKUSHIMUSOU13,
          ]),
          yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHII],
          withYakitori: false,
          yakitoriPenalty: 0,
          chomboCountsAsHand: false,
          honbaValuePerPlayer: 100,
          doubleYakuman: [],
          withAkadora: true,
          turnDuration: TurnDuration.TURN_DURATION_20_5,
          withSanma: false,
          sanmaDrawPayments: 0,
          sanmaChomboPayments: 0,
        });
      case 'ema2025': {
        const ruleset = RulesetEntity.createRuleset('ema');
        return new RulesetEntity(baseRuleset, 'European Mahjong Association rules (2025)', {
          ...ruleset.rules,
          withKiriageMangan: true,
          chomboCountsAsHand: true,
        });
      }
      case 'jpmlA':
        return new RulesetEntity(baseRuleset, 'Japanese Professional Mahjong League A rules', {
          complexUma: {
            neg3: {
              place1: 12000,
              place2: -1000,
              place3: -3000,
              place4: -8000,
            },
            neg1: {
              place1: 8000,
              place2: 3000,
              place3: 1000,
              place4: -12000,
            },
            otherwise: {
              place1: 8000,
              place2: 4000,
              place3: -4000,
              place4: -8000,
            },
          },
          endingPolicy: EndingPolicy.ENDING_POLICY_EP_END_AFTER_HAND,
          uma: {} as Uma, // TODO make optional
          umaType: UmaType.UMA_TYPE_UMA_COMPLEX,
          doubleronHonbaAtamahane: false,
          doubleronRiichiAtamahane: false,
          equalizeUma: true,
          extraChomboPayments: false,
          playAdditionalRounds: false,
          riichiGoesToWinner: false,
          tonpuusen: false,
          withAbortives: true,
          allowTripleRonWithAbortives: false,
          withAtamahane: true,
          withTobi: false,
          withKazoe: false,
          withKiriageMangan: false,
          withKuitan: true,
          useAggregatedYakuhai: false,
          withLeadingDealerGameOver: false,
          withMultiYakumans: false,
          withNagashiMangan: false,
          withWinningDealerHonbaSkipped: false,
          chipsValue: 0,
          chomboAmount: 20000,
          gameExpirationTime: 0,
          goalPoints: 0,
          maxPenalty: 20000,
          minPenalty: 100,
          oka: 0,
          penaltyStep: 100,
          replacementPlayerFixedPoints: -15000,
          replacementPlayerOverrideUma: -15000,
          startPoints: 30000,
          startRating: 0,
          allowedYaku: yakuListExcept([
            Yaku.IPPATSU,
            Yaku.OPENRIICHI,
            Yaku.SUUANKOUTANKI,
            Yaku.CHUURENPOUTOPURE,
            Yaku.KOKUSHIMUSOU13,
          ]),
          yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHII, Yaku.SUUKANTSU],
          withYakitori: false,
          yakitoriPenalty: 0,
          chomboCountsAsHand: false,
          honbaValuePerPlayer: 100,
          doubleYakuman: [],
          withAkadora: true,
          turnDuration: TurnDuration.TURN_DURATION_20_5,
          withSanma: false,
          sanmaDrawPayments: 0,
          sanmaChomboPayments: 0,
        });
      case 'wrc':
        return new RulesetEntity(baseRuleset, 'World Riichi Championship rules', {
          complexUma: {} as ComplexUma, // TODO: make optional
          endingPolicy: EndingPolicy.ENDING_POLICY_EP_END_AFTER_HAND,
          uma: { place1: 15000, place2: 5000, place3: -5000, place4: -15000 },
          umaType: UmaType.UMA_TYPE_UMA_SIMPLE,
          doubleronHonbaAtamahane: false,
          doubleronRiichiAtamahane: false,
          equalizeUma: true,
          extraChomboPayments: false,
          playAdditionalRounds: false,
          riichiGoesToWinner: true,
          tonpuusen: false,
          withAbortives: false,
          allowTripleRonWithAbortives: false,
          withAtamahane: true,
          withTobi: false,
          withKazoe: false,
          withKiriageMangan: true,
          withKuitan: true,
          useAggregatedYakuhai: false,
          withLeadingDealerGameOver: false,
          withMultiYakumans: false,
          withNagashiMangan: false,
          withWinningDealerHonbaSkipped: false,
          chipsValue: 0,
          chomboAmount: 20000,
          gameExpirationTime: 0,
          goalPoints: 0,
          maxPenalty: 20000,
          minPenalty: 100,
          oka: 0,
          penaltyStep: 100,
          replacementPlayerFixedPoints: -15000,
          replacementPlayerOverrideUma: -15000,
          startPoints: 30000,
          startRating: 0,
          allowedYaku: yakuListExcept([
            Yaku.OPENRIICHI,
            Yaku.SUUANKOUTANKI,
            Yaku.CHUURENPOUTOPURE,
            Yaku.KOKUSHIMUSOU13,
          ]),
          yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHII],
          withYakitori: false,
          yakitoriPenalty: 0,
          chomboCountsAsHand: false,
          honbaValuePerPlayer: 100,
          doubleYakuman: [],
          withAkadora: true,
          turnDuration: TurnDuration.TURN_DURATION_20_5,
          withSanma: false,
          sanmaDrawPayments: 0,
          sanmaChomboPayments: 0,
        });
      case 'tenhounet':
        return new RulesetEntity(baseRuleset, 'Tenhou.net compatible rules', {
          complexUma: {} as ComplexUma, // TODO: make optional
          endingPolicy: EndingPolicy.ENDING_POLICY_EP_UNSPECIFIED,
          uma: { place1: 15000, place2: 5000, place3: -5000, place4: -15000 },
          umaType: UmaType.UMA_TYPE_UMA_SIMPLE,
          doubleronHonbaAtamahane: true,
          doubleronRiichiAtamahane: true,
          equalizeUma: false,
          extraChomboPayments: true,
          playAdditionalRounds: true,
          riichiGoesToWinner: true,
          tonpuusen: false,
          withAbortives: true,
          allowTripleRonWithAbortives: false,
          withAtamahane: false,
          withTobi: true,
          withKazoe: true,
          withKiriageMangan: false,
          withKuitan: true,
          useAggregatedYakuhai: false,
          withLeadingDealerGameOver: true,
          withMultiYakumans: true,
          withNagashiMangan: true,
          withWinningDealerHonbaSkipped: false,
          chipsValue: 0,
          chomboAmount: 0,
          gameExpirationTime: 87600, // hours, to cover JST difference
          goalPoints: 30000,
          maxPenalty: 20000,
          minPenalty: 100,
          oka: 20000,
          penaltyStep: 100,
          replacementPlayerFixedPoints: -15000,
          replacementPlayerOverrideUma: -15000,
          startPoints: 25000,
          startRating: 0,
          allowedYaku: yakuListExcept([Yaku.OPENRIICHI]),
          yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHII, Yaku.SUUKANTSU],
          withYakitori: false,
          yakitoriPenalty: 0,
          chomboCountsAsHand: false,
          honbaValuePerPlayer: 100,
          doubleYakuman: [],
          withAkadora: true,
          turnDuration: TurnDuration.TURN_DURATION_20_5,
          withSanma: false,
          sanmaDrawPayments: 0,
          sanmaChomboPayments: 0,
        });
      case 'rrc':
        return new RulesetEntity(baseRuleset, 'Russian Riichi Community rules', {
          complexUma: {} as ComplexUma, // TODO: make optional
          endingPolicy: EndingPolicy.ENDING_POLICY_EP_ONE_MORE_HAND,
          uma: { place1: 15000, place2: 5000, place3: -5000, place4: -15000 },
          umaType: UmaType.UMA_TYPE_UMA_SIMPLE,
          doubleronHonbaAtamahane: false,
          doubleronRiichiAtamahane: false,
          equalizeUma: true,
          extraChomboPayments: false,
          playAdditionalRounds: false,
          riichiGoesToWinner: true,
          tonpuusen: false,
          withAbortives: true,
          allowTripleRonWithAbortives: true,
          withAtamahane: false,
          withTobi: false,
          withKazoe: true,
          withKiriageMangan: false,
          withKuitan: true,
          useAggregatedYakuhai: false,
          withLeadingDealerGameOver: false,
          withMultiYakumans: true,
          withNagashiMangan: false,
          withWinningDealerHonbaSkipped: false,
          chipsValue: 0,
          chomboAmount: 20000,
          gameExpirationTime: 0,
          goalPoints: 0,
          maxPenalty: 64000,
          minPenalty: 1000,
          oka: 0,
          penaltyStep: 1000,
          replacementPlayerFixedPoints: -15000,
          replacementPlayerOverrideUma: -15000,
          startPoints: 30000,
          startRating: 0,
          allowedYaku: yakuListExcept([
            Yaku.OPENRIICHI,
            Yaku.SUUANKOUTANKI,
            Yaku.CHUURENPOUTOPURE,
            Yaku.KOKUSHIMUSOU13,
          ]),
          yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHII],
          withYakitori: false,
          yakitoriPenalty: 0,
          chomboCountsAsHand: true,
          honbaValuePerPlayer: 100,
          doubleYakuman: [],
          withAkadora: true,
          turnDuration: TurnDuration.TURN_DURATION_20_5,
          withSanma: false,
          sanmaDrawPayments: 0,
          sanmaChomboPayments: 0,
        });
      case 'pantheon': {
        const rules = RulesetEntity.createRuleset('tenhounet').rules;
        return new RulesetEntity(baseRuleset, 'Pantheon online game', {
          ...rules,
          playAdditionalRounds: false,
          withTobi: false,
          withLeadingDealerGameOver: false,
          withNagashiMangan: false,
          gameExpirationTime: 0,
        });
      }
      case 'sanma': {
        const rules = RulesetEntity.createRuleset('ema').rules;
        return new RulesetEntity(baseRuleset, 'Three-player riichi (sanma) rules', {
          ...rules,
          withSanma: true,
          sanmaDrawPayments: 3000,
          sanmaChomboPayments: 6000,
          startPoints: 35000,
          goalPoints: 40000,
          uma: { place1: 15000, place2: 0, place3: -15000, place4: 0 },
        });
      }
      case 'custom':
        throw new Error('Custom ruleset creation not supported');
    }
  }

  get playerCount(): 3 | 4 {
    return this.rules.withSanma ? 3 : 4;
  }

  equalizedUma(scores: number[], uma: number[]): number[] {
    const sortedScores = [...scores].sort((a, b) => b - a);

    if (sortedScores.length === 3) {
      if (sortedScores.every((score) => score === sortedScores[0])) return [0, 0, 0];
      const result = [...uma];
      if (sortedScores[0] === sortedScores[1]) {
        result[0] = (uma[0] + uma[1]) / 2;
        result[1] = result[0];
      }
      if (sortedScores[1] === sortedScores[2]) {
        result[1] = (uma[1] + uma[2]) / 2;
        result[2] = result[1];
      }
      return result;
    }

    if (sortedScores.every((val) => val === sortedScores[0])) {
      return [0, 0, 0, 0];
    }

    if (sortedScores[0] === sortedScores[1] && sortedScores[1] === sortedScores[2]) {
      // 1 == 2 == 3 places
      const eqUma = (uma[0] + uma[1] + uma[2]) / 3;
      return [eqUma, eqUma, eqUma, uma[3]];
    }

    if (sortedScores[1] === sortedScores[2] && sortedScores[2] === sortedScores[3]) {
      // 2 == 3 == 4 places
      const eqUma = (uma[1] + uma[2] + uma[3]) / 3;
      return [uma[0], eqUma, eqUma, eqUma];
    }

    if (sortedScores[0] === sortedScores[1]) {
      const eqUma = (uma[0] + uma[1]) / 2;
      if (sortedScores[2] === sortedScores[3]) {
        const eqUma2 = (uma[2] + uma[3]) / 2;
        return [eqUma, eqUma, eqUma2, eqUma2];
      }
      return [eqUma, eqUma, uma[2], uma[3]];
    }

    if (sortedScores[1] === sortedScores[2]) {
      const eqUma = (uma[1] + uma[2]) / 2;
      return [uma[0], eqUma, eqUma, uma[3]];
    }

    if (sortedScores[2] === sortedScores[3]) {
      const eqUma = (uma[2] + uma[3]) / 2;
      return [uma[0], uma[1], eqUma, eqUma];
    }

    return [...uma];
  }

  complexUma(
    scores: number[],
    uma: { 3: number[]; 1: number[]; default: number[] },
    startPoints: number
  ): number[] {
    const sortedScores = [...scores].sort((a, b) => b - a);
    const minusedPlayers = sortedScores.reduce(
      (acc, score) => acc + (score < startPoints ? 1 : 0),
      0
    );
    if (minusedPlayers === 1 || minusedPlayers === 3) {
      return uma[minusedPlayers];
    }
    return uma.default;
  }

  getUma(scores: number[]): number[] {
    let uma: number[];
    // Some imported events are marked simple but only contain complex UMA tables.
    const legacyComplexUma =
      !this.rules.uma &&
      this.rules.complexUma?.neg1 &&
      this.rules.complexUma?.neg3 &&
      this.rules.complexUma?.otherwise;
    if (this.rules.umaType === UmaType.UMA_TYPE_UMA_COMPLEX || legacyComplexUma) {
      uma = this.complexUma(
        scores,
        {
          3: [
            this.rules.complexUma.neg3.place1,
            this.rules.complexUma.neg3.place2,
            this.rules.complexUma.neg3.place3,
            this.rules.complexUma.neg3.place4,
          ],
          1: [
            this.rules.complexUma.neg1.place1,
            this.rules.complexUma.neg1.place2,
            this.rules.complexUma.neg1.place3,
            this.rules.complexUma.neg1.place4,
          ],
          default: [
            this.rules.complexUma.otherwise.place1,
            this.rules.complexUma.otherwise.place2,
            this.rules.complexUma.otherwise.place3,
            this.rules.complexUma.otherwise.place4,
          ],
        },
        this.rules.startPoints
      );
    } else {
      uma = [
        this.rules.uma.place1,
        this.rules.uma.place2,
        this.rules.uma.place3,
        this.rules.uma.place4,
      ];
    }

    // Protobuf JSON omits zero-valued fields in stored UMA tables.
    uma = uma.slice(0, this.playerCount).map((points) => points ?? 0);

    if (this.rules.equalizeUma) {
      return this.equalizedUma(scores, uma);
    }

    return uma;
  }

  getOka(place: number) {
    if (place === 1) {
      return ((this.rules.oka ?? 0) * (this.playerCount - 1)) / this.playerCount;
    } else {
      return -(this.rules.oka ?? 0) / this.playerCount;
    }
  }
}
