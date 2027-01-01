#!/usr/bin/env node
import fs from 'node:fs';

const argv = process.argv.slice(2);
const arg = (name, fallback = '') => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] ?? fallback : fallback;
};
const sha = arg('--sha');
const requestedMode = arg('--mode', 'auto');
const token = process.env.GITHUB_TOKEN || '';
const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');

const output = (key, value) => {
  const file = process.env.GITHUB_OUTPUT;
  if (file) fs.appendFileSync(file, `${key}=${value}\n`);
};

const api = async (route) => {
  const response = await fetch(`https://api.github.com${route}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'uilo-release-classify',
    },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub API ${route} failed: ${response.status}`);
  return response.json();
};

const getReason = (body) => {
  const patterns = [
    /非\s*patch\s*升版原因[^\n:：]*[:：]\s*([^\n]+)/i,
    /(?:^|\n)\s*Reason\s*[:：]\s*([^\n]+)/i,
    /(?:^|\n)\s*原因\s*[:：]\s*([^\n]+)/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(body || '');
    if (match?.[1]?.trim()) return match[1].trim();
  }
  return '';
};

const main = async () => {
  if (requestedMode === 'plan' || requestedMode === 'publish') {
    output('mode', requestedMode);
    output('labels', '');
    output('reason', '');
    return;
  }
  if (!owner || !repo || !sha || !token) {
    output('mode', 'plan');
    output('labels', '');
    output('reason', '');
    return;
  }
  const pulls = (await api(`/repos/${owner}/${repo}/commits/${sha}/pulls?per_page=20`)) ?? [];
  const merged =
    pulls.find((item) => item.state === 'closed' && item.merged_at) ??
    pulls.find((item) => item.merged_at) ??
    null;
  let isRelease = false;
  let labels = '';
  let reason = '';
  if (merged) {
    const labelsList = (merged.labels ?? []).map((item) => item.name);
    labels = labelsList.join(',');
    reason = getReason(merged.body);
    isRelease =
      labelsList.includes('release') ||
      labelsList.includes('release:major') ||
      labelsList.includes('release:minor') ||
      labelsList.includes('release:patch') ||
      String(merged.title ?? '').startsWith('chore(release):') ||
      String(merged.head?.ref ?? '').startsWith('release/');
  } else {
    const commit = await api(`/repos/${owner}/${repo}/commits/${sha}`);
    const message = String(commit?.commit?.message ?? '');
    if (/^chore\(release\):/i.test(message)) {
      isRelease = true;
      reason = getReason(message);
    }
  }
  output('mode', isRelease ? 'publish' : 'plan');
  output('labels', labels);
  output('reason', reason);
};

main().catch((error) => {
  console.error(`release-classify: ${error.message}`);
  process.exitCode = 1;
});
