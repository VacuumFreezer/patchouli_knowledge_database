import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { mcpConfiguration, transportOptions } from '../plugins/patchouli/scripts/runtime-config.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const pluginPath = 'plugins/patchouli';
export const catalogPath = '.agents/plugins/marketplace.json';
const manifestPath = '.codex-plugin/plugin.json';
export const marketplace = 'patchouli-project';
export const pluginId = 'patchouli@' + marketplace;
const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));

// Keep the source tree and its platform-specific development outputs untouched.
// A ZIP and a checkout use exactly the same allowlist, without a Git dependency.
export async function stagePackage(destination, platform = process.platform, source = root) {
  const plugin = path.join(source, pluginPath);
  const catalog = await readJson(path.join(source, 'scripts/marketplace.json'));
  const entry = catalog.plugins?.[0];
  if (catalog.name !== marketplace || catalog.plugins.length !== 1 || entry?.name !== 'patchouli'
    || entry.source?.source !== 'local' || entry.source.path !== './' + pluginPath) {
    throw new Error('Invalid Patchouli marketplace configuration.');
  }
  const manifest = await readJson(path.join(plugin, manifestPath));
  if (manifest.name !== 'patchouli' || !/^\d+\.\d+\.\d+$/.test(manifest.version) || manifest.license !== 'MIT') {
    throw new Error('Invalid Patchouli manifest. Download a complete release.');
  }
  const files = new Map();
  const names = await readJson(path.join(source, 'scripts/runtime-files.json'));
  for (const name of names) {
    if (!/^[\w./-]+$/.test(name) || name.split('/').some(part => !part || part.startsWith('.')) || files.has(name)) {
      throw new Error('Invalid package path: ' + name);
    }
    const file = path.join(plugin, name);
    if (!(await fs.lstat(file)).isFile()) throw new Error('Expected a regular file: ' + name);
    const bytes = await fs.readFile(file);
    if (!bytes.length) throw new Error('Empty runtime file: ' + name);
    files.set(name, bytes);
  }
  files.set('.mcp.json', json(mcpConfiguration(platform)));
  const digest = createHash('sha256').update(json(manifest)).update(json(catalog));
  for (const [name, bytes] of files) digest.update(name + ':' + bytes.length + ':').update(bytes);
  manifest.version += '+codex.' + digest.digest('hex').slice(0, 16);
  files.set(manifestPath, json(manifest));
  const directory = path.join(destination, pluginPath);
  for (const [name, bytes] of files) {
    const target = path.join(directory, name);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, bytes, { flag: 'wx', mode: name.endsWith('.sh') ? 0o755 : 0o644 });
  }
  const index = path.join(destination, catalogPath);
  await fs.mkdir(path.dirname(index), { recursive: true });
  await fs.writeFile(index, json(catalog), { flag: 'wx' });
  return { directory, version: manifest.version, files };
}

export async function verifyFiles(directory, files) {
  for (const [name, expected] of files) {
    if (!expected.equals(await fs.readFile(path.join(directory, name)))) {
      throw new Error('Installed file mismatch: ' + name);
    }
  }
}

// The installer runs before any development dependencies exist. Negotiate stdio
// in order and make no tool calls, so checking startup never opens a user's vault.
export async function checkMcp(directory) {
  const config = await readJson(path.join(directory, '.mcp.json'));
  const { command, args, cwd } = transportOptions(config, directory);
  const child = spawn(command, args, { cwd, windowsHide: true, stdio: 'pipe' });
  const lines = createInterface({ input: child.stdout });
  let errors = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { errors = (errors + chunk).slice(-2000); });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('MCP startup timed out.')), 15000);
      const done = error => {
        clearTimeout(timer);
        if (error) reject(error);
        else resolve();
      };
      child.once('error', done);
      child.stdin.once('error', done);
      child.once('close', code => done(new Error('MCP exited (' + code + '). ' + errors)));
      const send = message => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
      lines.on('line', line => {
        try {
          const message = JSON.parse(line);
          if (message.error) throw new Error(message.error.message);
          if (message.id === 1) {
            if (message.result?.serverInfo?.name !== 'patchouli') throw new Error('Unexpected MCP server.');
            send({ method: 'notifications/initialized' });
            send({ id: 2, method: 'tools/list' });
          } else if (message.id === 2) {
            const names = message.result.tools.map(tool => tool.name).sort();
            if (names.join(',') !== expectedTools.join(',')) throw new Error('Unexpected MCP tool catalog.');
            done();
          }
        } catch (error) { done(error); }
      });
      send({ id: 1, method: 'initialize', params: {
        protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'patchouli-installer', version: '1' },
      } });
    });
  } finally {
    lines.close();
    child.stdin.end();
    if (child.exitCode === null && child.pid) {
      const timer = setTimeout(() => child.kill(), 1500);
      await new Promise(resolve => child.once('close', resolve));
      clearTimeout(timer);
    }
  }
}

export const expectedTools = [
  'configure_vault', 'discard_checkpoint_drafts', 'get_card', 'get_checkpoint_drafts',
  'get_configuration', 'get_patchouli_status', 'launch_patchouli', 'list_categories',
  'preview_capture', 'preview_card', 'preview_card_update', 'save_capture', 'save_card',
  'search_cards', 'stop_patchouli', 'suggest_links', 'update_card',
];
