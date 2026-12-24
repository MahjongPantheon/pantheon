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

import { TwirpError } from 'twirpscript';

export class NotFoundError extends TwirpError {
  constructor(message: string) {
    super({
      code: 'not_found',
      msg: message,
    });
  }
}

export class DataMalformedError extends TwirpError {
  constructor(message: string) {
    super({
      code: 'malformed',
      msg: message,
    });
  }
}

export class ExistsError extends TwirpError {
  constructor(message: string) {
    super({
      code: 'already_exists',
      msg: message,
    });
  }
}

export class ActionNotAllowedError extends TwirpError {
  constructor(message: string) {
    super({
      code: 'permission_denied',
      msg: message,
    });
  }
}

export class InvalidInputError extends TwirpError {
  constructor(message: string) {
    super({
      code: 'invalid_argument',
      msg: message,
    });
  }
}

export function wrapErrorObject(e: Error | TwirpError) {
  if (e instanceof TwirpError) {
    return e;
  }
  return new TwirpError({
    msg: e.message,
    code: 'internal',
    meta: { originalError: e.message + e.stack },
  });
}

export async function wrapError<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (e: any) {
    throw wrapErrorObject(e);
  }
}
