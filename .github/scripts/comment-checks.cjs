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

// Called by actions/github-script. Push and manual runs update associated open
// PRs if one exists when the report is ready; otherwise only the summary is kept.
module.exports = async ({ github, context, core, reportPath = '.ci-results/report.md', marker = '<!-- pantheon-service-checks -->', clearPrevious = false }) => {
  const fs = require('node:fs');
  if (!clearPrevious && !fs.existsSync(reportPath)) return;
  const { owner, repo } = context.repo;
  const pullRequests = context.payload.pull_request
    ? [context.payload.pull_request]
    : await github.paginate(github.rest.repos.listPullRequestsAssociatedWithCommit, {
        owner, repo, commit_sha: context.sha, per_page: 100,
      });
  const body = clearPrevious ? undefined : fs.readFileSync(reportPath, 'utf8');
  const checkedHead = context.payload.pull_request?.head.sha || context.sha;
  for (const pr of pullRequests) {
    if (pr.state !== 'open' || pr.head.repo?.full_name !== `${owner}/${repo}`) continue;
    // Event payloads retain the old head after another push. Read the current PR
    // before publishing so stale PR runs cannot replace results for a newer head.
    const { data: current } = await github.rest.pulls.get({ owner, repo, pull_number: pr.number });
    if (current.state !== 'open' || current.head.repo?.full_name !== `${owner}/${repo}` || current.head.sha !== checkedHead) {
      core.info(`Skipping stale or closed PR #${pr.number}`);
      continue;
    }
    const comments = await github.paginate(github.rest.issues.listComments, {
      owner, repo, issue_number: pr.number, per_page: 100,
    });
    const reportComments = comments.filter(comment =>
      comment.user?.login === 'github-actions[bot]' &&
      comment.body?.includes(marker));
    if (clearPrevious) {
      for (const comment of reportComments) {
        await github.rest.issues.deleteComment({ owner, repo, comment_id: comment.id });
      }
      core.info(`Cleared previous report on PR #${pr.number}`);
      continue;
    }
    const existing = reportComments[0];
    if (existing) {
      await github.rest.issues.updateComment({ owner, repo, comment_id: existing.id, body });
    } else {
      await github.rest.issues.createComment({ owner, repo, issue_number: pr.number, body });
    }
    core.info(`Updated service results on PR #${pr.number}`);
  }
};
