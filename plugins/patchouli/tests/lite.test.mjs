import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { VaultCardEngine, captureFolderForDate, parseCard, sanitizeTitleToFilename } from "../dist/core.mjs";

const repo = fileURLToPath(new URL("../../../", import.meta.url));
const lite = path.join(repo, "skills/patchouli-lite");
const read = name => readFile(path.join(lite, name), "utf8");

test("Lite is a portable skill with a complete local reference graph and no required tools", async () => {
  const entry = await read("SKILL.md");
  const metadata = parse(entry.match(/^---\r?\n([\s\S]+?)\r?\n---/u)[1]);
  assert.equal(metadata.name, path.basename(lite));
  assert.ok(metadata.description.trim() && metadata.description.length <= 1024);
  assert.equal(metadata.license, "MIT");
  assert.equal(await read("LICENSE"), await readFile(path.join(repo, "LICENSE"), "utf8"));
  const ui = parse(await read("agents/openai.yaml"));
  assert.equal(ui.dependencies, undefined);
  assert.ok(ui.interface.default_prompt.includes("$" + metadata.name));
  const reachable = new Set(["LICENSE", "agents/openai.yaml"]);
  async function visit(name) {
    if (reachable.has(name)) return;
    reachable.add(name);
    const markdown = await read(name);
    for (const [, link] of markdown.matchAll(/\]\(([^)]+)\)/gu)) {
      if (link.startsWith("https://")) continue;
      const relative = path.posix.normalize(path.posix.join(path.posix.dirname(name), link));
      assert.ok(!relative.startsWith("..") && !path.posix.isAbsolute(link));
      await visit(relative);
    }
  }
  await visit("SKILL.md");
  const files = await readdir(lite, { withFileTypes: true, recursive: true });
  const publicFiles = files.filter(file => !file.isDirectory() && !file.name.startsWith("."));
  for (const file of publicFiles) {
    assert.ok(file.isFile(), file.name);
    assert.ok(reachable.has(path.relative(lite, path.join(file.parentPath, file.name)).split(path.sep).join("/")), file.name);
  }
});

test("the full plugin can find, link and safely update the Lite example in a dated folder", async t => {
  const temp = await mkdtemp(path.join(tmpdir(), "patchouli-lite-"));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const vault = path.join(temp, "Vault");
  const folder = "Notes/" + captureFolderForDate("2026-09-13");
  await mkdir(path.join(vault, folder), { recursive: true });
  const engine = new VaultCardEngine({ configurationPath: path.join(temp, "config.json") });
  await engine.configureVault({ vaultPath: vault, cardsDirectory: "Notes", captureDate: "2026-09-13" });
  const template = await read("references/card-template.md");
  const markdown = template.split("```markdown")[1].split("```")[0].trim() + "\n";
  const cardRef = folder + "/02 UTF-8.md";
  const sample = parseCard(markdown, cardRef);
  assert.deepEqual(sample.warnings, []);
  assert.equal(sanitizeTitleToFilename(sample.title), sample.filename);
  assert.match(sample.id, /^[0-9a-f-]{36}$/u);
  assert.ok(Number.isFinite(Date.parse(sample.createdAt)));
  assert.deepEqual(sample.sourceTypes, ["chat"]);
  const draft = {
    title: "01 Unicode", categories: ["Encoding"], summaryMarkdown: "Characters have code points.",
    detailMarkdown: "Encodings translate scalar values to code units.", connections: [], evidence: [], sources: [],
  };
  const peer = await engine.writeCard(draft);
  assert.equal(sample.links[0].cardRef + ".md", peer.card.filename);
  const target = path.join(vault, cardRef);
  await writeFile(target, markdown.replace("---", '---\nowner: "reader"') + "\n## 手写备注\n\n保留我。\n");
  assert.equal((await engine.searchCards("grapheme"))[0].cardRef, cardRef);
  const original = await engine.getCard(cardRef);
  const update = {
    ...draft, title: sample.title, summaryMarkdown: "UTF-8 encodes Unicode scalar values.",
    connections: [{ cardRef: peer.card.cardRef, title: draft.title, selected: true, reason: "Defines the values" }],
  };
  const { card } = await engine.updateCard(cardRef, original.revision, update);
  assert.equal(card.id, original.id);
  assert.equal(card.createdAt, original.createdAt);
  assert.ok(card.updatedAt);
  assert.deepEqual(card.links, original.links);
  assert.equal(parse(card.markdown.split("---")[1]).owner, "reader");
  assert.ok(card.markdown.includes("保留我。"));
  await assert.rejects(engine.updateCard(cardRef, original.revision, update), { code: "REVISION_CONFLICT" });
});
