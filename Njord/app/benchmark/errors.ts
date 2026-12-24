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

/** Only explicitly constructed messages may cross the CLI's credential boundary. */
export class BenchmarkError extends Error {}

type FileOperation =
  | 'read accounts'
  | 'create accounts'
  | 'write accounts'
  | 'create report'
  | 'write report';

export function fileFailure(operation: FileOperation, path: string, error: unknown) {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  let detail: string;
  switch (code ?? '') {
    case 'EEXIST':
      detail =
        operation === 'create accounts'
          ? 'the file already exists. Reuse it with --accounts, or choose a new --create-accounts path'
          : 'the file already exists. Choose a new --output path or omit --output';
      break;
    case 'ENOENT':
      detail =
        'the file or its parent directory does not exist. Paths are relative to Njord inside the container';
      break;
    case 'EACCES':
    case 'EPERM':
      detail =
        'permission denied. Check permissions for the container user and use benchmark.local/ for writable files';
      break;
    case 'EROFS':
      detail = 'the filesystem is read-only. Write accounts and reports under benchmark.local/';
      break;
    case 'ENOSPC':
      detail = 'the filesystem is out of space';
      break;
    case 'EISDIR':
      detail = 'the path is a directory; provide a filename';
      break;
    default:
      detail = 'a filesystem operation failed';
  }
  return new BenchmarkError(`Cannot ${operation} file ${JSON.stringify(path)}: ${detail}.`, {
    cause: error,
  });
}

export function networkFailure(error: unknown) {
  const failure = error as { name?: string; cause?: { code?: string } } | undefined;
  switch (failure?.cause?.code ?? '') {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return 'hostname lookup failed inside the benchmark container';
    case 'ECONNREFUSED':
      return 'the connection was refused';
    case 'ETIMEDOUT':
    case 'UND_ERR_CONNECT_TIMEOUT':
      return 'the connection timed out';
    case 'CERT_HAS_EXPIRED':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
      return 'TLS certificate verification failed';
    default:
      return failure?.name === 'TimeoutError'
        ? 'the request timed out'
        : 'the network request failed';
  }
}

export function benchmarkErrorMessage(error: unknown) {
  return error instanceof BenchmarkError
    ? error.message
    : 'Unexpected benchmark failure. Details were suppressed to protect credentials.';
}
