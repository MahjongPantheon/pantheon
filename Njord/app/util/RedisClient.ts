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

import { RedisClientType, createClient } from 'redis';

export type RedisChange = { key: string; before: unknown; after: unknown; ttl?: number };

export interface IRedisClient {
  compareAndSet(changes: RedisChange[]): Promise<boolean>;
  connect(): Promise<void>;
  onReconnect?(listener: () => void): () => void;
  get<T>(key: string, onNotFound?: T): Promise<T>;
  set<T>(key: string, val: T): Promise<boolean>;
  setNX<T>(key: string, val: T): Promise<boolean>;
  remove(key: string): Promise<boolean>;
  incr(key: string): Promise<number>;
  decr(key: string): Promise<number>;
  publish<T>(channel: string, data: T): Promise<number>;
  subscribe<T>(channel: string, onData: (data: T) => void): Promise<() => Promise<void>>;
  hSet<T>(key: string, hashkey: string, value: T, ttl?: number): Promise<void>;
  hGet<T>(key: string, hashkey: string): Promise<T>;
  hLen(key: string): Promise<number>;
  hExists(key: string, hashkey: string): Promise<boolean>;
  hSetNX<T>(key: string, hashkey: string, value: T): Promise<void>;
  hDel(key: string, hashkey: string): Promise<void>;
  hGetAll<T>(key: string): Promise<Record<string, T>>;
  rPop<T>(key: string): Promise<T>;
  lPush<T>(key: string, value: T): Promise<void>;
  lPos<T>(key: string, value: T): Promise<number | null>;
  lRem<T>(key: string, value: T): Promise<void>;
  timelineAdd(key: string, at: number, member: string): Promise<void>;
  timelineRead(key: string, min: number, max: number, latest?: boolean): Promise<string[]>;
  timelineTrim(key: string, before: number): Promise<void>;
  expire(key: string, seconds: number): Promise<void>;
}

export class RedisClient implements IRedisClient {
  async compareAndSet(changes: RedisChange[]) {
    const result = await this.clientBase.eval(
      `for i,key in ipairs(KEYS) do
        local expected=ARGV[(i-1)*3+1]
        local actual=redis.call('GET',key) or ''
        if actual~=expected then return 0 end
      end
      for i,key in ipairs(KEYS) do
        local value=ARGV[(i-1)*3+2]
        local ttl=tonumber(ARGV[(i-1)*3+3])
        if value=='' then redis.call('DEL',key)
        elseif ttl>0 then redis.call('SET',key,value,'EX',ttl)
        else redis.call('SET',key,value) end
      end
      return 1`,
      {
        keys: changes.map((change) => this.namespace + change.key),
        arguments: changes.flatMap(({ before, after, ttl }) => [
          before == null ? '' : JSON.stringify(before),
          after == null ? '' : JSON.stringify(after),
          String(ttl ?? 0),
        ]),
      }
    );
    return result === 1;
  }
  async hExists(key: string, hashkey: string) {
    return (await this.clientBase.hExists(this.namespace + key, hashkey)) > 0;
  }
  async timelineAdd(key: string, at: number, member: string) {
    await this.clientBase.zAdd(this.namespace + key, { score: at, value: member });
  }
  async timelineRead(key: string, min: number, max: number, latest = false) {
    return this.clientBase.zRange(this.namespace + key, latest ? max : min, latest ? min : max, {
      BY: 'SCORE',
      ...(latest ? { REV: true, LIMIT: { offset: 0, count: 1 } } : {}),
    });
  }
  async timelineTrim(key: string, before: number) {
    await this.clientBase.zRemRangeByScore(this.namespace + key, '-inf', '(' + before);
  }
  async expire(key: string, seconds: number) {
    await this.clientBase.expire(this.namespace + key, seconds);
  }
  public async setNX<T>(key: string, val: T): Promise<boolean> {
    return (
      (await this.clientBase.set(this.namespace + key, JSON.stringify(val), { NX: true })) !== null
    );
  }
  // Same redis client can't be both worker, publisher and consumer, so we use several connections
  private readonly clientBase: RedisClientType;
  private readonly clientPub: RedisClientType;
  private readonly clientSub: RedisClientType;
  constructor(
    username: string,
    password: string,
    host = 'localhost',
    port = 6379,
    private readonly namespace = ''
  ) {
    this.clientBase = createClient({
      url: `redis://${username}:${password}@${host}:${port}`,
    });
    this.clientPub = createClient({
      url: `redis://${username}:${password}@${host}:${port}`,
    });
    this.clientSub = createClient({
      url: `redis://${username}:${password}@${host}:${port}`,
    });
  }

  onReconnect(listener: () => void) {
    this.clientSub.on('ready', listener);
    return () => {
      this.clientSub.off('ready', listener);
    };
  }

  async disconnect() {
    await Promise.all([this.clientBase.close(), this.clientPub.close(), this.clientSub.close()]);
  }

  async clearNamespace() {
    if (!this.namespace.startsWith('njord-test:'))
      throw new Error('Only test namespaces can be cleared');
    for await (const keys of this.clientBase.scanIterator({ MATCH: this.namespace + '*' })) {
      if (keys.length > 0) await this.clientBase.del(keys);
    }
  }

  public async connect() {
    await this.clientBase.connect();
    await this.clientPub.connect();
    await this.clientSub.connect();
  }

  public async rPop<T>(key: string): Promise<T> {
    const val = await this.clientBase.rPop(this.namespace + key);
    if (!val) {
      throw new Error('rpop: Empty value read');
    }
    return JSON.parse(val) as T;
  }

  public async publish<T>(channel: string, data: T): Promise<number> {
    return this.clientPub.publish(this.namespace + channel, JSON.stringify(data));
  }

  public async subscribe<T>(
    channel: string,
    onData: (data: T) => void
  ): Promise<() => Promise<void>> {
    const listener = (data: string) => {
      onData(JSON.parse(data) as T);
    };
    await this.clientSub.subscribe(this.namespace + channel, listener);
    return async () => await this.clientSub.unsubscribe(this.namespace + channel, listener);
  }

  public async decr(key: string): Promise<number> {
    const res = await this.clientPub.decr(this.namespace + key);
    if (res < 0) {
      await this.clientBase.set(this.namespace + key, 0);
      return 0;
    }
    return res;
  }

  public async get<T>(key: string, onNotFound?: T): Promise<T> {
    const val = await this.clientBase.get(this.namespace + key);
    if (!val) {
      if (onNotFound !== undefined) {
        return onNotFound;
      }
      throw new Error('get: Empty value read');
    }
    return JSON.parse(val) as T;
  }

  public async hGetAll<T>(key: string): Promise<Record<string, T>> {
    const values = await this.clientBase.hGetAll(this.namespace + key);
    if (!values) {
      throw new Error('hGetAll: Empty value read');
    }
    return Object.fromEntries(
      Object.entries(values).map(([field, value]) => [field, JSON.parse(value) as T])
    );
  }

  public async hGet<T>(key: string, hashkey: string): Promise<T> {
    const v = await this.clientBase.hGet(this.namespace + key, hashkey);
    if (!v) {
      throw new Error('hGet: Empty value read');
    }
    return JSON.parse(v) as T;
  }

  public async hLen(key: string): Promise<number> {
    return this.clientBase.hLen(this.namespace + key);
  }

  public async hSet<T>(key: string, hashkey: string, value: T, ttl = 0): Promise<void> {
    await this.clientBase.hSet(this.namespace + key, hashkey, JSON.stringify(value));
    if (ttl > 0) {
      await this.clientPub.hExpire(this.namespace + key, hashkey, ttl);
    }
  }

  public async hSetNX<T>(key: string, hashkey: string, value: T): Promise<void> {
    await this.clientBase.hSetNX(this.namespace + key, hashkey, JSON.stringify(value));
  }

  public async hDel(key: string, hashkey: string): Promise<void> {
    await this.clientBase.hDel(this.namespace + key, hashkey);
  }

  public async incr(key: string): Promise<number> {
    return this.clientBase.incr(this.namespace + key);
  }

  public async lPush<T>(key: string, value: T): Promise<void> {
    await this.clientBase.lPush(this.namespace + key, JSON.stringify(value));
  }

  public async lRem<T>(key: string, value: T): Promise<void> {
    await this.clientBase.lRem(this.namespace + key, 0, JSON.stringify(value));
  }

  public async lPos<T>(key: string, value: T): Promise<number | null> {
    return await this.clientBase.lPos(this.namespace + key, JSON.stringify(value));
  }

  public async remove(key: string): Promise<boolean> {
    return this.clientBase.del(this.namespace + key).then((r) => r > 0);
  }

  public async set<T>(key: string, val: T): Promise<boolean> {
    return this.clientBase.set(this.namespace + key, JSON.stringify(val)).then((r) => r !== null);
  }
}

export class RedisClientMock implements IRedisClient {
  async compareAndSet(changes: RedisChange[]) {
    if (
      changes.some(
        ({ key, before }) =>
          (this._data[key] ?? '') !== (before == null ? '' : JSON.stringify(before))
      )
    )
      return false;
    for (const { key, after } of changes) {
      if (after == null) delete this._data[key];
      else this._data[key] = JSON.stringify(after);
    }
    return true;
  }
  async hExists(key: string, hashkey: string) {
    return this._data[key] !== undefined && Object.hasOwn(JSON.parse(this._data[key]), hashkey);
  }
  private readonly timelines = new Map<string, Map<string, number>>();
  async timelineAdd(key: string, at: number, member: string) {
    const entries = this.timelines.get(key) ?? new Map<string, number>();
    entries.set(member, at);
    this.timelines.set(key, entries);
  }
  async timelineRead(key: string, min: number, max: number, latest = false) {
    const entries = [...(this.timelines.get(key) ?? [])]
      .filter(([, at]) => at >= min && at <= max)
      .sort(([a, atA], [b, atB]) => atA - atB || a.localeCompare(b))
      .map(([value]) => value);
    return latest ? entries.slice(-1) : entries;
  }
  async timelineTrim(key: string, before: number) {
    const entries = this.timelines.get(key);
    for (const [value, at] of entries ?? []) if (at < before) entries?.delete(value);
  }
  async expire(_key: string, _seconds: number) {}
  public async setNX<T>(key: string, val: T): Promise<boolean> {
    if (this._data[key] !== undefined) return false;
    this._data[key] = JSON.stringify(val);
    return true;
  }
  private _data: Record<string, string> = {};
  private _queues: Record<string, string[]> = {};
  private _queueListeners: Record<string, Array<(val: string | null) => void>> = {};
  private _channelListeners: Record<string, Array<(data: any) => Promise<void>>> = {};

  public async connect() {
    return Promise.resolve();
  }

  public async incr(key: string): Promise<number> {
    if (!this._data[key]) {
      this._data[key] = '0';
    }
    const newVal = parseInt(this._data[key], 10) + 1;
    this._data[key] = newVal.toString();
    return Promise.resolve(newVal);
  }

  public async decr(key: string): Promise<number> {
    if (!this._data[key]) {
      this._data[key] = '0';
    }
    const newVal = parseInt(this._data[key], 10) - 1;
    this._data[key] = (newVal < 0 ? 0 : newVal).toString();
    return Promise.resolve(newVal);
  }

  public async publish<T>(channel: string, data: T): Promise<number> {
    if (!this._channelListeners[channel]) {
      return Promise.resolve(0);
    }
    return Promise.all(
      this._channelListeners[channel].map((listener) => {
        return listener(data);
      })
    ).then((t) => t.length);
  }

  public async subscribe<T>(
    channel: string,
    onData: (data: T) => void
  ): Promise<() => Promise<void>> {
    if (!this._channelListeners[channel]) {
      this._channelListeners[channel] = [];
    }
    const listener = (data: T) => {
      onData(data);
      return Promise.resolve();
    };
    this._channelListeners[channel].push(listener);
    return Promise.resolve(() => {
      this._channelListeners[channel] = this._channelListeners[channel].filter(
        (l) => l !== listener
      );
      return Promise.resolve();
    });
  }

  public async get<T>(key: string, onNotFound?: T): Promise<T> {
    if (this._data[key] === undefined) {
      if (onNotFound !== undefined) {
        return Promise.resolve(onNotFound);
      }
      return Promise.reject(new Error('Key not found'));
    }
    return Promise.resolve(JSON.parse(this._data[key]) as T);
  }

  public async set<T>(key: string, val: T): Promise<boolean> {
    const updated = this._data[key] !== undefined;
    this._data[key] = JSON.stringify(val);
    return Promise.resolve(!updated);
  }

  public async remove(key: string): Promise<boolean> {
    const exists = this._data[key] !== undefined;
    delete this._data[key];
    return Promise.resolve(exists);
  }

  public async hGet<T>(key: string, hashkey: string): Promise<T> {
    if (this._data[key] === undefined) {
      return Promise.reject(new Error('Key not found'));
    }
    const data = JSON.parse(this._data[key]);
    if (data[hashkey] === undefined) {
      return Promise.reject(new Error('Key not found'));
    }

    return data[hashkey] as T;
  }

  public async hLen(key: string): Promise<number> {
    if (this._data[key] === undefined) {
      return Promise.resolve(0);
    }
    const data = JSON.parse(this._data[key]);
    return Promise.resolve(Object.keys(data).length);
  }

  public async hGetAll<T>(key: string): Promise<Record<string, T>> {
    if (this._data[key] === undefined) {
      return {};
    }
    return Promise.resolve(
      Object.fromEntries(
        Object.entries(JSON.parse(this._data[key]) as Record<string, string>).map(
          ([field, value]) => [field, value as T]
        )
      )
    );
  }

  public async hSet<T>(key: string, hashkey: string, value: T): Promise<void> {
    const hash = this._data[key] !== undefined ? JSON.parse(this._data[key]) : {};
    hash[hashkey] = value;
    this._data[key] = JSON.stringify(hash);
    return Promise.resolve();
  }

  public async hSetNX<T>(key: string, hashkey: string, value: T): Promise<void> {
    const hash = this._data[key] !== undefined ? JSON.parse(this._data[key]) : {};
    if (hash[hashkey] !== undefined) {
      return Promise.resolve();
    }
    hash[hashkey] = value;
    this._data[key] = JSON.stringify(hash);
    return Promise.resolve();
  }

  public async hDel(key: string, hashkey: string): Promise<void> {
    if (this._data[key] !== undefined) {
      const hash = JSON.parse(this._data[key]);
      delete hash[hashkey];
      this._data[key] = JSON.stringify(hash);
    }
    return Promise.resolve();
  }

  public async rPop<T>(key: string): Promise<T> {
    return new Promise((resolve, reject) => {
      const cb = (val: string | null) => {
        this._queueListeners[key] = this._queueListeners[key].filter((cbq) => cb !== cbq);
        if (!val) {
          reject('Empty value');
        } else {
          resolve(JSON.parse(val) as T);
        }
      };

      if (!this._queueListeners[key]) {
        this._queueListeners[key] = [];
      }
      this._queueListeners[key].push(cb);
      if (this._queues[key] && this._queues[key].length > 0) {
        this._queueListeners[key]?.shift()?.(this._queues[key].pop()!);
      }
    });
  }

  public async lPush<T>(key: string, value: T): Promise<void> {
    this._queues[key] ??= [];
    this._queues[key].push(JSON.stringify(value));
    return new Promise((resolve) => {
      setTimeout(() => {
        // schedule for next tick
        this._queueListeners[key]?.shift()?.(this._queues[key].pop()!);
        resolve();
      }, 0);
    });
  }

  public async lRem<T>(key: string, value: T): Promise<void> {
    this._queues[key] ??= [];
    this._queues[key] = this._queues[key].filter((v) => v !== JSON.stringify(value));
  }

  public async lPos<T>(key: string, value: T): Promise<number | null> {
    this._queues[key] ??= [];
    const idx = this._queues[key].indexOf(JSON.stringify(value));
    if (idx !== -1) {
      return Promise.resolve(null);
    } else {
      return Promise.resolve(idx);
    }
  }
}
