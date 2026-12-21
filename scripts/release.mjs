import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim();
if (run('git', 'status', '--porcelain')) throw new Error('Package a clean, reviewed commit.');
console.log(run(process.execPath, 'scripts/check-public-files.mjs'));
console.log(run(process.execPath, 'scripts/validate-plugin.mjs'));
const { version } = JSON.parse(await readFile(path.join(cwd, 'plugins/patchouli/package.json')));
const base = 'patchouli-' + version;
const name = base + '.zip';
const directory = path.join(cwd, 'release');
await mkdir(directory, { recursive: true });
const output = path.join(directory, name);
// Archive the tree, not a local directory or a commit with identifying metadata.
const tree = run('git', 'rev-parse', 'HEAD^{tree}');
run('git', 'archive', '--format=zip', '--prefix=' + base + '/', '-o', output, tree);
const checksum = createHash('sha256').update(await readFile(output)).digest('hex');
await writeFile(output + '.sha256', checksum + '  ' + name + '\n');
console.log('Created ' + name + ' and SHA-256 checksum under release/.');
