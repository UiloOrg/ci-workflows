#!/usr/bin/env node
import fs from 'node:fs';

const argv = process.argv.slice(2);
const arg = (name, fallback = '') => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] ?? fallback : fallback;
};
const kind = arg('--kind', 'release');
const repo = process.env.GITHUB_REPOSITORY || arg('--repo', 'unknown/repository');
const sha = arg('--sha', '');
const version = arg('--version', '');
const runUrl = arg('--run-url', '');
const project = arg('--name', repo.split('/')[1] || 'site');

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

const subject =
  kind === 'pages'
    ? `[${repo}] Pages 发布需要产品确认：${project}`
    : `[${repo}] 发布需要产品确认：${version || project}`;
const runLink = runUrl
  ? `<a href="${escapeHtml(runUrl)}">打开审核页</a>`
  : '未提供审核链接';
const body = [
  `仓库：${escapeHtml(repo)}`,
  `类型：${kind === 'pages' ? '文档站 Pages 部署' : '版本发布'}`,
  version ? `版本：${escapeHtml(version)}` : '',
  `提交：${escapeHtml(sha)}`,
  `审核页：${runLink}${runUrl ? `（${escapeHtml(runUrl)}）` : ''}`,
  '',
  kind === 'pages'
    ? '审批后执行 Pages 部署；未确认前不会部署。'
    : '审批（release-confirm）后才执行 tag、npm publish 与 GitHub Release；不会自动发布。',
]
  .filter(Boolean)
  .join('<br>\n');
fs.mkdirSync('/tmp/uilo-notify', { recursive: true });
fs.writeFileSync('/tmp/uilo-notify/subject.txt', subject);
fs.writeFileSync('/tmp/uilo-notify/body.txt', body);
const output = process.env.GITHUB_OUTPUT;
if (output) {
  fs.appendFileSync(
    output,
    `subject=${subject}\nbody<<UILO_NOTIFY_BODY_EOF\n${body}\nUILO_NOTIFY_BODY_EOF\n`,
  );
}
console.log(subject);
