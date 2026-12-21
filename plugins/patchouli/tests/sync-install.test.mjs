import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { cpSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkMcp, stagePackage, marketplace, pluginId, pluginPath, catalogPath } from '../../../scripts/runtime-package.mjs';
import { spawnSync } from 'node:child_process';
import { platformName, invocation, assertClean, verifyInstalled, installPackage } from '../../../scripts/sync-install.mjs';

test('installer selects OS, rejects unsafe batch interpolation, and keeps native args literal', () => {
 assert.equal(platformName('darwin'),'macOS');assert.equal(platformName('win32'),'Windows');assert.throws(()=>platformName('linux'));
 const args=['a b','中文'];
 assert.deepEqual(invocation('/Applications/ChatGPT.app/codex',args,'darwin').args,args);
 const win=invocation('C:\\Program Files\\Corepack\\corepack.cmd',['pnpm','test'],'win32');
 assert.equal(win.windowsVerbatimArguments,true);assert.equal(win.args[3],'""C:\\Program Files\\Corepack\\corepack.cmd" "pnpm" "test""');
 for(const value of ['x&calc','%PATH%','a"b','x\ny','!name!'])assert.throws(()=>invocation('pnpm.cmd',[value],'win32'));
 assert.deepEqual(invocation('codex.exe',['a&b'],'win32').args,['a&b']);
 assert.throws(()=>assertClean(' M file'));assert.throws(()=>assertClean('?? file'));assertClean('');
});

test('success requires matching enabled installed version', () => {
 const row={pluginId,installed:true,enabled:true,version:'2.0.0+codex.test'};
 verifyInstalled({installed:[row]},'patchouli',marketplace,row.version);
 for(const change of [{enabled:false},{installed:false},{version:'old'},{pluginId:'other@personal'}]) assert.throws(()=>verifyInstalled({installed:[{...row,...change}]},'patchouli',marketplace,row.version));
});

test('Windows batch invocation preserves spaces/Unicode and propagates failure', {skip:process.platform!=='win32'}, async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'patchouli installer 中文 '));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const file=path.join(root,'test shim.cmd');await fs.writeFile(file,'@echo off\r\necho %~1\r\nexit /b 7\r\n');
 const call=invocation(file,['space argument']);
 const result=spawnSync(call.command,call.args,{encoding:'utf8',windowsVerbatimArguments:call.windowsVerbatimArguments});
 assert.equal(result.status,7);assert.match(result.stdout,/space argument/);
});

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'Patchouli 安装 '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return dir;
}

test('a checkout can stage both platforms without changing the source or shipping development files', async t => {
  const temp = await fixture(t);
  const cfg = path.join(source, pluginPath, '.mcp.json');
  const original = await fs.readFile(cfg);
  const mac = await stagePackage(path.join(temp, 'mac'), 'darwin');
  const win = await stagePackage(path.join(temp, 'windows'), 'win32');
  assert.notEqual(mac.version, win.version);
  for (const [pkg, cmd] of [[mac, '/bin/sh'], [win, 'cmd.exe']]) {
    assert.equal(JSON.parse(pkg.files.get('.mcp.json')).mcpServers.patchouli.command, cmd);
    for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.txt', 'skills/humanizer-zh/LICENSE',
      'skills/patchouli/SKILL.md', 'hooks/hooks.json', 'assets/patchouli-launch.png']) {
      assert.ok(pkg.files.has(file), file);
    }
    for (const name of ['node_modules', 'tests', 'src', '.DS_Store', 'dist/meta.json', 'dist/server.mjs.map']) {
      assert.equal(existsSync(path.join(pkg.directory, name)), false);
    }
  }
  assert.deepEqual(await fs.readFile(cfg), original);
  await checkMcp((process.platform === 'darwin' ? mac : win).directory);
});

// Exercise the real files, launchers and MCP. Only Codex registration/cache
// operations are simulated here so tests can never change a developer's setup.
function localClient(home) {
  const state = { markets: [], calls: [] };
  const client = (...args) => {
    const op = args.join(' ');
    state.calls.push(op);
    if (op === 'marketplace list') return { marketplaces: state.markets };
    if (op.startsWith('marketplace add ')) {
      const catalog = JSON.parse(readFileSync(path.join(args[2], catalogPath)));
      state.markets.push({ name: catalog.name, root: args[2] });
      return {};
    }
    if (op === 'marketplace remove ' + marketplace) { state.markets = []; return {}; }
    if (op === 'list --marketplace personal') return { installed: [{ pluginId: 'patchouli@personal', installed: true, enabled: true }] };
    if (op === 'add ' + pluginId) {
      if (state.fail) throw new Error('installation interrupted');
      const directory = path.join(state.markets[0].root, pluginPath);
      state.version = JSON.parse(readFileSync(path.join(directory, '.codex-plugin/plugin.json'))).version;
      state.cache = path.join(home, 'plugins/cache', marketplace, 'patchouli', state.version);
      if (!existsSync(state.cache)) cpSync(directory, state.cache, { recursive: true });
      return {};
    }
    if (op === 'list --marketplace ' + marketplace) {
      return { installed: [{ pluginId, version: state.version, installed: true, enabled: true }] };
    }
    throw new Error('Unexpected Codex operation: ' + op);
  };
  return { client, state };
}

test('install, retry and update from a ZIP with no node_modules, Git metadata or user logs', async t => {
  const home = await fixture(t);
  const { client, state } = localClient(home);
  const version = await installPackage(client, home);
  assert.equal(await installPackage(client, home), version);
  assert.equal(state.markets.length, 1);
  assert.equal(state.calls.filter(op => op.startsWith('marketplace add ')).length, 1);
  const unzip = path.join(home, 'another download');
  const runtime = path.join(unzip, pluginPath);
  await fs.cp(state.cache, runtime, { recursive: true });
  await fs.copyFile(path.join(source, pluginPath, '.codex-plugin/plugin.json'), path.join(runtime, '.codex-plugin/plugin.json'));
  await fs.mkdir(path.join(unzip, 'scripts'));
  for (const file of ['marketplace.json', 'runtime-files.json']) await fs.copyFile(path.join(source, 'scripts', file), path.join(unzip, 'scripts', file));
  await fs.writeFile(path.join(runtime, 'skills/patchouli/private.md'), 'private!');
  assert.equal(await installPackage(client, home, unzip), version);
  assert.equal(existsSync(path.join(state.cache, 'skills/patchouli/private.md')), false);
  await fs.appendFile(path.join(runtime, 'skills/patchouli/SKILL.md'), '\nChanged documentation.\n');
  const next = await installPackage(client, home, unzip);
  assert.notEqual(next, version);
  state.fail = true;
  await assert.rejects(installPackage(client, home), /interrupted/);
  const current = path.join(state.markets[0].root, pluginPath, '.codex-plugin/plugin.json');
  assert.equal(JSON.parse(await fs.readFile(current)).version, next);
  state.fail = false;
  await fs.writeFile(path.join(state.cache, 'dist/hook.mjs'), 'corrupt');
  await assert.rejects(installPackage(client, home, unzip), /Installed file mismatch/);
  assert.deepEqual(await fs.readdir(path.join(home, 'patchouli')), ['marketplace']);
});

test('reject legacy installs, conflicting sources, locks and unowned folders before writing', async t => {
  const home = await fixture(t);
  const { client, state } = localClient(home);
  state.markets.push({ name: 'personal' });
  await assert.rejects(installPackage(client, home), /patchouli@personal/);
  const dir = path.join(home, 'patchouli/marketplace');
  await fs.mkdir(dir, { recursive: true });
  state.markets = [{ name: marketplace, root: home }];
  await assert.rejects(installPackage(client, home), /different marketplace/);
  state.markets = [];
  await assert.rejects(installPackage(client, home), /unmanaged folder/);
  await fs.writeFile(path.join(home, 'patchouli/install.lock'), 'locked');
  await assert.rejects(installPackage(client, home), /Another installation/);
  assert.ok(!state.calls.some(op => op.startsWith('marketplace add')));
});

test('first-install failure releases the lock and removes only the newly registered source', async t => {
  const home = await fixture(t);
  const { client, state } = localClient(home);
  state.fail = true;
  await assert.rejects(installPackage(client, home), /interrupted/);
  assert.deepEqual(state.markets, []);
  assert.deepEqual(await fs.readdir(path.join(home, 'patchouli')), []);
});
