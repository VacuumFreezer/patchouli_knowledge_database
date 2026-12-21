import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const files = git('ls-files', '-z').split('\0').filter(Boolean);
const blocked = /(^|\/)(?:\.DS_Store|Thumbs\.db|\.local|\.obsidian|\.env(?!\.example$)(?:\..*)?|validation|PROGRESS\.md|node_modules|\.pnpm-store|[^/]+\.(?:log|pem|key|p12|pfx|jsonl|map|apng))($|\/)/i;
const rules = [
  ['user profile path', /(?:\/Users\/|\/home\/|[a-z]:[\\/]+Users[\\/]+)(?!(?:me|example|name|fallback|姓名)[\\/]+)[\w.\p{L}-]+[\\/]+/iu],
  ['local workspace', /(?:[A-Z]:[\\/]+Codex[\\/]+workspaces[\\/]+|\/private\/var\/folders\/|\/var\/folders\/[a-z0-9_]{2}\/)/i],
  ['private key', /-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----/],
  ['possible token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[\w]{50,}|sk-(?:proj-)?[\w-]{32,})\b/],
];
const problems = [];
for (const name of files) {
  if (blocked.test(name)) problems.push([name, 'private or generated file']);
  if (name.endsWith('.png')) continue;
  const source = git('show', ':' + name);
  for (const [rule, expression] of rules) {
    if (expression.test(source)) problems.push([name, rule]);
  }
}
if (problems.length) {
  for (const [name, rule] of problems) console.error(name + ' — ' + rule);
  process.exitCode = 1;
} else {
  console.log('Checked ' + files.length + ' indexed files for private artifacts and common credential formats.');
}
