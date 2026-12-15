import type { ColumnType, JSONColumnType } from 'kysely';
import type { OnlineRank, OnlineRatingChange } from 'tsclients/proto/frey.pb';

export type Generated<T> =
  T extends ColumnType<infer S, infer I, infer U>
    ? ColumnType<S, I | undefined, U>
    : ColumnType<T, T | undefined, T>;

export interface MajsoulPlatformAccount {
  account_id: number;
  friend_id: number;
  id: Generated<number>;
  nickname: string;
  person_id: number;
}

export type RowMajsoulPlatformAccount = Omit<MajsoulPlatformAccount, 'id'>;

export interface Person {
  code_account: Generated<boolean>;
  auth_hash: string;
  /**
   * This field stores temporary secure token if user requests changing his password
   */
  auth_reset_token: string | null;
  auth_reset_expires_at: string | null;
  /**
   * App-level salt to make client-side permanent token
   */
  auth_salt: string;
  city: string | null;
  country: string;
  disabled: number;
  /**
   * PERSONAL DATA
   */
  email: string;
  has_avatar: number | null;
  id: Generated<number>;
  is_superadmin: number | null;
  last_update: string | null; // date string
  notifications: string | null;
  /**
   * PERSONAL DATA
   */
  phone: string | null;
  telegram_id: string | null;
  tenhou_id: string | null;
  ronin_id: string | null;
  title: string;
  nickname: Generated<string>;
  last_login: string | null; // date string
}

export type RowPerson = Omit<Person, 'id'>;

export interface PersonAccess {
  /**
   * ACL item recognizable name to differentiate this one from others
   */
  acl_name: string;
  /**
   * ACL value 1 or 0
   */
  acl_value: number;
  /**
   * -1 for system-wide access rule
   */
  event_id: number;
  id: Generated<number>;
  person_id: number;
}

export type RowPersonAccess = Omit<PersonAccess, 'id'>;

export interface Registrant {
  approval_code: string;
  auth_hash: string;
  /**
   * App-level salt to make client-side permanent token
   */
  auth_salt: string;
  email: string;
  id: Generated<number>;
  title: Generated<string>;
}

export type RowRegistrant = Omit<Registrant, 'id'>;

export interface Database {
  online_character_challenge: {
    id: string;
    person_id: number;
    character_id: string;
    status: Generated<import('tsclients/proto/frey.pb').OnlineChallengeStatus>;
    match_id: string | null;
    player_score: Generated<number>;
    target_score: Generated<number>;
    forfeited: Generated<boolean>;
    awarded_gems: Generated<number>;
    acknowledged: Generated<boolean>;
    created_at: Generated<Date>;
  };
  account_upgrade: {
    person_id: number;
    approval_hash: string;
    expires_at: string;
    email: string;
    title: string;
    auth_salt: string;
    auth_hash: string;
    original_auth_hash: string;
  };
  tournament_bot: { slot: number; person_id: number };
  online_rating: {
    gaming_claimed: Generated<boolean>;
    person_id: number;
    points: number;
    rank: OnlineRank;
    coins: Generated<number>;
    last_coin_refill_at: Generated<Date | null>;
    silver_tickets: Generated<number>;
    gold_tickets: Generated<number>;
    owned_characters: Generated<string[]>;
    selected_character: Generated<string>;
    gems: Generated<number>;
    unlocked_bond_characters: Generated<string[]>;
    active_bond_characters: Generated<string[]>;
    outfit_gems: Generated<JSONColumnType<Record<string, number>>>;
    owned_shop_items: Generated<string[]>;
    selected_shop_items: Generated<string[]>;
  };
  online_outfit_action: {
    person_id: number;
    request_id: string;
    character_id: string;
    amount: number;
    created_at: Generated<Date>;
  };
  online_character_action: {
    challenge_id: string | null;
    person_id: number;
    request_id: string;
    operation: 'buy' | 'spend';
    ticket_type: 'SILVER' | 'GOLD' | 'CRYSTAL';
    acquired_character: string | null;
    awarded_gems: Generated<number>;
    created_at: Generated<Date>;
  };
  online_rating_session: {
    match_id: string;
    fingerprint: string;
    changes: JSONColumnType<OnlineRatingChange[]>;
    created_at: Generated<Date>;
  };
  majsoul_platform_account: MajsoulPlatformAccount;
  person: Person;
  person_access: PersonAccess;
  registrant: Registrant;
}
