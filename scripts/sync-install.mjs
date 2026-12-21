#!/usr/bin/env node
import * as fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { checkMcp, expectedTools, marketplace, pluginId, stagePackage, verifyFiles } from './runtime-package.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function platformName(platform) {
  if (!['darwin', 'win32'].includes(platform)) throw new Error(`Unsupported OS: ${platform}. Use macOS or Windows.`);
  return platform === 'darwin' ? 'macOS' : 'Windows';
}

// Native executables use argument arrays. Only batch shims need cmd.exe;
// reject shell expansion characters rather than guessing their escaping.
export function invocation(command, args, platform = process.platform) {
  if (platform !== 'win32' || !/\.(cmd|bat)$/i.test(command)) return { command, args, windowsVerbatimArguments: false };
  const quote = value => {
    if (/["%!^&|<>\r\n]/.test(value)) throw new Error('Unsafe character in Windows batch command; use an .exe or a path without shell metacharacters.');
    return `"${value}"`;
  };
  return { command: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', `"${[command, ...args].map(quote).join(' ')}"`], windowsVerbatimArguments: true };
}

export function assertClean(status) {
  if (status.trim()) throw new Error('Repository has uncommitted/untracked files. Commit or move them before syncing; nothing was stashed or discarded. After reviewing local changes, run node install.mjs to install this checkout without syncing.');
}

export function verifyInstalled(list, name, marketplace, version) {
  const installed = list.installed?.find(x => x.pluginId === `${name}@${marketplace}`);
  if (!installed?.installed || !installed.enabled || installed.version !== version) throw new Error('Installed version/enabled state did not match; installation is NOT confirmed.');
  return installed;
}

function findExecutable(names, extra = []) {
  const paths = (process.env.PATH || '').split(path.delimiter).filter(dir => path.isAbsolute(dir));
  for (const candidate of [...extra, ...names.flatMap(name => paths.flatMap(dir => process.platform === 'win32'
    ? [path.join(dir, `${name}.exe`), path.join(dir, `${name}.cmd`), path.join(dir, name)]
    : [path.join(dir, name)]))]) {
    if (candidate && existsSync(candidate)) return path.resolve(candidate);
  }
  return undefined;
}

function run(command, args, { cwd = root, env = process.env, capture = false } = {}) {
  const call = invocation(command, args);
  const result = spawnSync(call.command, call.args, { cwd, env, windowsVerbatimArguments: call.windowsVerbatimArguments, stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${path.basename(command)} ${args.join(' ')} failed (${result.status ?? result.error?.code}).\n${result.stderr || result.error?.message || ''}`);
  return result.stdout?.trim() || '';
}

const marker = '.patchouli-installer';
const markerText = 'Patchouli local marketplace v1\n';

function codexClient() {
  const override = process.env.CODEX_CLI_PATH?.trim();
  const codex = override || findExecutable(['codex']) || findExecutable([], [
    '/Applications/ChatGPT.app/Contents/Resources/codex', '/Applications/Codex.app/Contents/Resources/codex',
    ...['Codex', 'ChatGPT'].map(name => path.join(os.homedir(), 'Applications', name + '.app/Contents/Resources/codex')),
  ]);
  if (!codex || !existsSync(codex)) throw new Error('Codex CLI not found. Set CODEX_CLI_PATH to the codex executable.');
  return (...args) => JSON.parse(run(codex, ['plugin', ...args, '--json'], { capture: true }));
}

async function checkRegistration(client, target) {
  const { marketplaces } = client('marketplace', 'list');
  if (!Array.isArray(marketplaces)) throw new Error('Update Codex CLI to a version with plugin marketplace support.');
  const existing = marketplaces.find(row => row.name === marketplace);
  if (existing && path.relative(await fs.realpath(existing.root), await fs.realpath(target))) {
    throw new Error('A different marketplace already uses ' + marketplace + '. No registration changed.');
  }
  if (marketplaces.some(row => row.name === 'personal')) {
    const legacy = client('list', '--marketplace', 'personal').installed.find(row => row.pluginId === 'patchouli@personal');
    if (legacy?.installed && legacy.enabled) {
      throw new Error('Patchouli is already active. To migrate, run "codex plugin remove patchouli@personal" and retry. Your other personal plugins can stay installed.');
    }
  }
  return existing;
}

// Only replace an installer-owned folder. Keep the last source intact until
// Codex accepts the new version and its installed runtime passes the smoke test.
export async function installPackage(client, codexHome, source = root) {
  const parent = path.join(codexHome, 'patchouli');
  const target = path.join(parent, 'marketplace');
  const existing = await checkRegistration(client, target);
  await fs.mkdir(parent, { recursive: true });
  const lock = path.join(parent, 'install.lock');
  try { await fs.writeFile(lock, String(process.pid), { flag: 'wx' }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error('Another installation is active. If interrupted, check the process before removing ' + lock);
  }
  let stage, backup, activated = false, added = false;
  try {
    if (existsSync(target)) {
      if (!(await fs.lstat(target)).isDirectory() || await fs.readFile(path.join(target, marker), 'utf8').catch(() => '') !== markerText) {
        throw new Error('Refusing to replace an unmanaged folder: ' + target);
      }
    }
    stage = await fs.mkdtemp(path.join(parent, 'stage-'));
    const pkg = await stagePackage(stage, process.platform, source);
    await checkMcp(pkg.directory);
    await fs.writeFile(path.join(stage, marker), markerText);
    if (existsSync(target)) {
      backup = stage + '.previous';
      await fs.rename(target, backup);
    }
    await fs.rename(stage, target);
    activated = true;
    if (!existing) {
      client('marketplace', 'add', target);
      added = true;
    }
    client('add', pluginId);
    verifyInstalled(client('list', '--marketplace', marketplace), 'patchouli', marketplace, pkg.version);
    const installed = path.join(codexHome, 'plugins/cache', marketplace, 'patchouli', pkg.version);
    await verifyFiles(installed, pkg.files);
    await checkMcp(installed);
    if (backup) await fs.rm(backup, { recursive: true, force: true }).catch(error => console.warn(error.message));
    return pkg.version;
  } catch (error) {
    // Codex owns its cache/config. Do not uninstall a user's previous plugin.
    if (activated) {
      if (added) {
        try { client('marketplace', 'remove', marketplace); }
        catch (failure) {
          throw new Error(error.message + '\nCould not unregister this source: ' + failure.message + '\nKept source at ' + target + (backup ? '\nPrevious source: ' + backup : ''));
        }
      }
      await fs.rename(target, stage);
    }
    if (backup && existsSync(backup)) await fs.rename(backup, target);
    throw error;
  } finally {
    if (stage) await fs.rm(stage, { recursive: true, force: true });
    await fs.rm(lock, { force: true });
  }
}

export async function main(args = process.argv.slice(2), syncByDefault = false) {
  if (args.includes('--help')) {
    console.log('node install.mjs             Install this ZIP or checkout (Node >=20.19 and Codex CLI).\n' +
      'node install.mjs --check     Check the packaged MCP and Codex CLI without registering a plugin.\n' +
      'node install.mjs --update    Fast-forward a clean Git checkout, then install it.\n' +
      'node scripts/sync-install.mjs defaults to --update. --no-pull skips Git.\n' +
      'Set CODEX_CLI_PATH to override CLI detection.');
    return;
  }
  if (args.length > 1 || args.some(x => !['--check', '--update', '--no-pull'].includes(x))) throw new Error('Unknown option. Run with --help.');
  const platform = platformName(process.platform);
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 20 || (major === 20 && minor < 19)) throw new Error('Node 20.19 or newer is required.');
  if (args.includes('--update') || (syncByDefault && !args.length)) {
    const git = findExecutable(['git']);
    if (!git || !existsSync(path.join(root, '.git'))) throw new Error('Updating requires a Git checkout. For ZIP installs, extract the new ZIP and run node install.mjs.');
    assertClean(run(git, ['status', '--porcelain', '--untracked-files=normal'], { capture: true }));
    run(git, ['pull', '--ff-only']);
    run(process.execPath, [path.join(root, 'install.mjs')]);
    return;
  }
  const client = codexClient();
  if (args.includes('--check')) {
    const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'patchouli-check-'));
    try {
      const pkg = await stagePackage(temp);
      await checkMcp(pkg.directory);
      const { marketplaces } = client('marketplace', 'list');
      if (!Array.isArray(marketplaces)) throw new Error('Invalid Codex marketplace response.');
      console.log('Checks passed on ' + platform + '. MCP: ' + expectedTools.length + ' tools. No plugin registered. 检查通过，未安装。');
    } finally { await fs.rm(temp, { recursive: true, force: true }); }
    return;
  }
  const codexHome = path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'));
  console.log('Checking Patchouli and installing ' + pluginId + ' for ' + platform + '...');
  const version = await installPackage(client, codexHome);
  console.log('SUCCESS: Patchouli installed and verified on ' + platform + '.\nVersion: ' + version +
    '\nMCP: ' + expectedTools.length + ' tools available\nStart a new Codex session. 安装成功，请开启新会话。');
}

export function reportFailure(error) {
  console.error('FAILED: ' + error.message + '\n安装未确认成功。请检查上方提示。');
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2), true).catch(reportFailure);
}
