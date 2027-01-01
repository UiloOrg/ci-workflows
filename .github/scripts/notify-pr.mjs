#!/usr/bin/env node
import fs from 'node:fs';

const argv = process.argv.slice(2);
const arg = (name, fallback = '') => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] ?? fallback : fallback;
};
const headSha = arg('--head-sha');
const runUrl = arg('--run-url');
const runName = arg('--run-name', 'CI');
const checkName = arg('--check-name', 'CI');
const token = process.env.GITHUB_TOKEN || '';
const repoFull = process.env.GITHUB_REPOSITORY || '';
const [owner, repo] = repoFull.split('/');

const output = (key, value) => {
  const file = process.env.GITHUB_OUTPUT;
  if (file) fs.appendFileSync(file, `${key}=${value}\n`);
};

const api = async (route) => {
  const response = await fetch(`https://api.github.com${route}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'uilo-notify',
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub API ${route} failed: ${response.status}`);
  }
  return response.json();
};

const sanitize = (value, max = 160) =>
  String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });

const main = async () => {
  if (!owner || !repo || !headSha || !token) {
    output('has_pr', 'false');
    console.log('notify: skipped (missing repository, head sha, or token)');
    return;
  }
  if (!runUrl) {
    output('has_pr', 'false');
    console.log('notify: skipped (checks are not successful or no run url)');
    return;
  }
  const pulls = await api(`/repos/${owner}/${repo}/commits/${headSha}/pulls?per_page=20`);
  const pr = pulls.find((item) => item.state === 'open');
  if (!pr) {
    output('has_pr', 'false');
    console.log(`notify: no open pull request for ${headSha}`);
    return;
  }
  const files = await api(`/repos/${owner}/${repo}/pulls/${pr.number}/files?per_page=100`);
  const additions = files.reduce((sum, item) => sum + Number(item.additions ?? 0), 0);
  const deletions = files.reduce((sum, item) => sum + Number(item.deletions ?? 0), 0);
  const title = sanitize(pr.title);
  const fileSummaryPlain = files
    .slice(0, 8)
    .map((item) => `${item.filename} (+${item.additions ?? 0}/-${item.deletions ?? 0})`)
    .join('\n');
  const fileSummaryHtml = files
    .slice(0, 8)
    .map(
      (item) =>
        `${escapeHtml(item.filename)} (+${item.additions ?? 0}/-${item.deletions ?? 0})`,
    )
    .join('<br>');
  const subject = `[${repoFull}] PR #${pr.number} 需要审核：${title}`;
  const body = [
    `仓库：${repoFull}`,
    `PR：#${pr.number} ${title}`,
    `作者：${pr.user?.login ?? 'unknown'}`,
    `分支：${pr.head?.ref ?? 'unknown'} → ${pr.base?.ref ?? 'unknown'}`,
    `提交：${headSha}`,
    `文件：${files.length} 个，+${additions}/-${deletions}`,
    fileSummaryPlain ? `变更摘要：\n${fileSummaryPlain}` : '',
    `检查：${runName}（${checkName}） ${runUrl}`,
    `PR 链接：${pr.html_url}`,
    '',
    '审批后 Auto-merge，发布/部署需产品确认。',
  ]
    .filter(Boolean)
    .join('\n');
  const htmlBody = [
    `仓库：${escapeHtml(repoFull)}`,
    `PR：#${pr.number} ${escapeHtml(title)}`,
    `作者：${escapeHtml(pr.user?.login ?? 'unknown')}`,
    `分支：${escapeHtml(pr.head?.ref ?? 'unknown')} → ${escapeHtml(pr.base?.ref ?? 'unknown')}`,
    `提交：${escapeHtml(headSha)}`,
    `文件：${files.length} 个，+${additions}/-${deletions}`,
    fileSummaryHtml ? `变更摘要：<br>${fileSummaryHtml}` : '',
    `检查：${escapeHtml(runName)}（${escapeHtml(checkName)}） <a href="${escapeHtml(runUrl)}">${escapeHtml(runUrl)}</a>`,
    `PR 链接：<a href="${escapeHtml(pr.html_url)}">${escapeHtml(pr.html_url)}</a>`,
    '',
    '审批后 Auto-merge，发布/部署需产品确认。',
  ]
    .filter(Boolean)
    .join('<br>\n');
  fs.mkdirSync('/tmp/uilo-notify', { recursive: true });
  fs.writeFileSync('/tmp/uilo-notify/subject.txt', subject);
  fs.writeFileSync('/tmp/uilo-notify/body.txt', body);
  fs.writeFileSync('/tmp/uilo-notify/body.html', htmlBody);
  output('has_pr', 'true');
  output('pr_number', String(pr.number));
  output(
    'dedupe_key',
    `${repoFull}#${pr.number}@${headSha}:${sanitize(checkName, 40).replace(/[^A-Za-z0-9_.-]/g, '-')}`,
  );
  console.log(`notify: prepared email for ${repoFull}#${pr.number} @ ${headSha}`);
};

main().catch((error) => {
  console.error(`notify: ${error.message}`);
  process.exitCode = 1;
});
