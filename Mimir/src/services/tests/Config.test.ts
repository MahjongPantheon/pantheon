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

import { vi } from 'vitest';
import dotenv from 'dotenv';
import { ConfigService } from '../Config.js';

describe('Service configuration', () => {
  const environment = { ...process.env };
  beforeEach(() => {
    process.env = {};
    vi.spyOn(dotenv, 'config').mockReturnValue({ parsed: {} });
  });
  afterEach(() => {
    process.env = { ...environment };
    vi.restoreAllMocks();
  });

  it('provides development defaults without an environment file', () => {
    const config = new ConfigService();
    expect(config.development).toBe(true);
    expect(config.test).toBe(false);
    expect(process.env.TZ).toBe('UTC');
    expect(config.db).toEqual({
      host: 'db.pantheon.internal',
      username: 'mimir2',
      password: 'pgpass',
      dbname: 'mimir2',
      port: 5432,
    });
    expect(config.redis).toEqual({
      host: 'redis.pantheon.internal',
      username: 'redis',
      password: 'redispass',
      port: 6379,
    });
    expect(config.mailer).toEqual({
      remoteUrl: 'hermod.pantheon.internal',
      remoteActionKey: '',
      mailerAddr: 'noreply@pantheon.local',
      guiUrl: 'http://forseti.pantheon.internal',
    });
    expect(config.cookieDomain).toBe('pantheon.internal');
    expect(config.gullveigUrl).toBe('http://gullveig.pantheon.internal');
    expect(config.freyUrl).toBe('http://frey.pantheon.internal');
    expect(config.huginUrl).toBe('hugin.pantheon.internal');
    expect(config.njordUrl).toBe('http://njord.pantheon.internal');
    expect(config.pantheonAddonEnabled).toBe(false);
    expect(config.skirnirUrl).toBe('skirnir.pantheon.internal');
    expect(config.sigrunUrl).toBe('http://sigrun.pantheon.internal');
    expect(config.roninUrl).toBe('https://ronin.mahjong.click');
    expect(config.roninUrlInternal).toBe('https://ronin.mahjong.click');
    expect(config.userinfoHook).toBeNull();
    expect(config.userinfoHookApiKey).toBe('');
    expect(config.internalQuerySecret).toBe('');
    expect(config.logFacility).toBe('stdout');
    expect(config.cronConcurrency).toBe(2);
  });

  it('drops trailing slashes from the Ronin addresses', () => {
    process.env.RONIN_URL = 'https://ronin.example/';
    expect(new ConfigService().roninUrl).toBe('https://ronin.example');
    expect(new ConfigService().roninUrlInternal).toBe('https://ronin.example');
    process.env.RONIN_URL_INTERNAL = 'http://ronin.internal:8800/';
    expect(new ConfigService().roninUrlInternal).toBe('http://ronin.internal:8800');
  });

  it('configures cron concurrency from the environment', () => {
    process.env.MIMIR_CRON_CONCURRENCY = '4';
    expect(new ConfigService().cronConcurrency).toBe(4);
  });

  it.each([undefined, '', 'false'])(
    'keeps the production add-on disabled with flag %s and no game configuration',
    (flag) => {
      process.env.NODE_ENV = 'production';
      if (flag !== undefined) process.env.VITE_ENABLE_PANTHEON_ADDON = flag;
      const config = new ConfigService();
      expect(config.development).toBe(false);
      expect(config.pantheonAddonEnabled).toBe(false);
      expect(config.njordUrl).toBe('http://njord.pantheon.internal');
    }
  );

  it.each(['', '0', '-1', '1.5', 'invalid', 'Infinity'])(
    'rejects invalid cron concurrency %s',
    (value) => {
      process.env.MIMIR_CRON_CONCURRENCY = value;
      expect(() => new ConfigService().cronConcurrency).toThrow('positive integer');
    }
  );

  it('selects production configuration and prioritizes process overrides', () => {
    process.env.NODE_ENV = 'production';
    process.env.FREY_URL_INTERNAL = 'http://override-frey';
    process.env.INTERNAL_QUERY_SECRET = 'override-secret';
    process.env.DB_MIMIR_NAME = 'override-db';
    vi.mocked(dotenv.config).mockReturnValue({
      parsed: {
        FREY_URL_INTERNAL: 'http://file-frey',
        INTERNAL_QUERY_SECRET: 'file-secret',
        DB_MIMIR_NAME: 'file-db',
        DB_MIMIR_PORT: '5433',
        DB_MIMIR_REDIS_PORT: '6380',
        TEST: 'true',
        TZ: 'Asia/Tokyo',
        COOKIE_DOMAIN: 'example.com',
        USERINFO_HOOK: 'http://hook',
        USERINFO_HOOK_API_KEY: 'hook-key',
        MAIL_ACTION_KEY: 'mail-key',
        ALLOWED_SENDER_DOMAINS: 'example.com',
      },
    });
    const config = new ConfigService();
    expect(dotenv.config).toHaveBeenCalledWith({ path: '.env.production' });
    expect(config.development).toBe(false);
    expect(config.test).toBe(true);
    expect(process.env.TZ).toBe('Asia/Tokyo');
    expect(config.freyUrl).toBe('http://override-frey');
    expect(config.internalQuerySecret).toBe('override-secret');
    expect(config.db.dbname).toBe('override-db');
    expect(config.db.port).toBe(5433);
    expect(config.redis.port).toBe(6380);
    expect(config.cookieDomain).toBe('example.com');
    expect(config.userinfoHook).toBe('http://hook');
    expect(config.userinfoHookApiKey).toBe('hook-key');
    expect(config.mailer.remoteActionKey).toBe('mail-key');
    expect(config.mailer.mailerAddr).toBe('noreply@example.com');
  });

  it('loads container-only settings without a dotenv file', () => {
    process.env.NODE_ENV = 'production';
    process.env.DB_MIMIR_PORT = '5544';
    process.env.DB_MIMIR_REDIS_PASSWORD = 'redis-secret';
    process.env.MAIL_ACTION_KEY = 'mail-secret';
    process.env.COOKIE_DOMAIN = 'container.test';
    const config = new ConfigService();
    expect(config.development).toBe(false);
    expect(config.db.port).toBe(5544);
    expect(config.redis.password).toBe('redis-secret');
    expect(config.mailer.remoteActionKey).toBe('mail-secret');
    expect(config.cookieDomain).toBe('container.test');
  });
});
