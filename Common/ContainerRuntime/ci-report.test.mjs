/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const reportScript = fileURLToPath(new URL('../../.github/scripts/report-e2e.sh', import.meta.url));

function report(outcomes) {
  const directory = mkdtempSync(join(tmpdir(), 'pantheon-e2e-report-'));
  try {
    const result = spawnSync('bash', [reportScript], {
      cwd: directory,
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        GITHUB_REPOSITORY: 'MahjongPantheon/pantheon',
        GITHUB_RUN_ID: '123',
        GITHUB_SHA: 'test-commit',
        GITHUB_STEP_SUMMARY: join(directory, 'summary.md'),
        ...outcomes,
      },
    });
    assert.equal(result.status, 0, result.stderr);
    const markdown = readFileSync(join(directory, '.ci-e2e-results/report.md'), 'utf8');
    assert.equal(readFileSync(join(directory, 'summary.md'), 'utf8'), markdown);
    return markdown;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('a production startup failure preserves the successful build result', () => {
  const markdown = report({
    CHECK_RESULT: 'failure',
    SETUP_RESULT: 'success',
    CODE_CHECK_RESULT: 'success',
    PRODUCTION_STARTUP_RESULT: 'failure',
    DEVELOPMENT_STARTUP_RESULT: 'skipped',
    E2E_RESULT: 'skipped',
  });
  assert.ok(markdown.includes('| Dependencies, migrations, and build | ✅ Passed |'));
  assert.ok(markdown.includes('| Skadi production startup | ❌ Failed |'));
  assert.ok(markdown.includes('| Skadi development startup | Skipped |'));
  assert.ok(markdown.includes('| Playwright tests | Skipped |'));
});

test('a development startup failure keeps the completed production check visible', () => {
  const markdown = report({
    SETUP_RESULT: 'success',
    PRODUCTION_STARTUP_RESULT: 'success',
    DEVELOPMENT_STARTUP_RESULT: 'failure',
  });
  assert.ok(markdown.includes('| Dependencies, migrations, and build | ✅ Passed |'));
  assert.ok(markdown.includes('| Skadi production startup | ✅ Passed |'));
  assert.ok(markdown.includes('| Skadi development startup | ❌ Failed |'));
});

test('a failed build leaves unattempted startup checks skipped', () => {
  const markdown = report({ SETUP_RESULT: 'failure' });
  assert.ok(markdown.includes('| Dependencies, migrations, and build | ❌ Failed |'));
  assert.ok(markdown.includes('| Skadi production startup | Skipped |'));
  assert.ok(markdown.includes('| Skadi development startup | Skipped |'));
});

test('a completed e2e run reports all successful stages independently', () => {
  const markdown = report({
    CHECK_RESULT: 'success',
    SETUP_RESULT: 'success',
    CODE_CHECK_RESULT: 'success',
    PRODUCTION_STARTUP_RESULT: 'success',
    DEVELOPMENT_STARTUP_RESULT: 'success',
    E2E_RESULT: 'success',
  });
  assert.equal((markdown.match(/✅ Passed/g) ?? []).length, 6);
  assert.ok(!markdown.includes('Skipped'));
});
