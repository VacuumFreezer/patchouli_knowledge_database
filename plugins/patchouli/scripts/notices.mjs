import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

// Use the files included in the actual bundles, including browser-only assets.
// pnpm links and scoped packages both resolve at the final node_modules boundary.
export async function writeNotices(workspace, plugin, metafiles) {
  const roots = new Set();
  for (const meta of metafiles) {
    for (const output of Object.values(meta.outputs)) {
      for (const input of Object.keys(output.inputs)) {
        const parts = path.resolve(workspace, input).split(path.sep);
        const i = parts.lastIndexOf("node_modules");
        if (i < 0) continue;
        roots.add(parts.slice(0, i + (parts[i + 1].startsWith("@") ? 3 : 2)).join(path.sep));
      }
    }
  }
  const entries = new Map();
  for (const root of roots) {
    const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
    const key = pkg.name + "@" + pkg.version;
    // These two npm tarballs refer to the shared upstream license at
    // https://github.com/remarkjs/remark-math/blob/main/license
    if (["rehype-katex@7.0.1", "remark-math@6.0.0"].includes(key)) {
      entries.set(key, (await readFile(path.join(plugin, "scripts/remark-math-license.txt"), "utf8")).trim());
      continue;
    }
    const files = (await readdir(root)).filter(name => /^(licen[cs]e|copying|notice)(?:[.-].*)?$/i.test(name)).sort();
    if (!files.some(name => !/^notice/i.test(name))) throw new Error("Missing license for " + key);
    const texts = await Promise.all(files.map(name => readFile(path.join(root, name), "utf8")));
    entries.set(key, texts.join("\n\n").trim());
  }
  const sections = [
    "Patchouli includes the following third-party software.\n" +
    "The bundled Chinese editing skill has its own license in skills/humanizer-zh/LICENSE.",
    ...Array.from(entries.keys()).sort().map(key => key + "\n\n" + entries.get(key)),
    (await readFile(path.join(plugin, "scripts/katex-fonts-OFL.txt"), "utf8")).trim(),
  ];
  const contents = sections.join("\n\n" + "=".repeat(72) + "\n\n").replace(/\r\n/g, "\n").replace(/[ \t]+$/gm, "");
  await writeFile(path.join(plugin, "THIRD_PARTY_NOTICES.txt"), contents + "\n");
  console.log("Included third-party notices for " + entries.size + " packages and KaTeX fonts.");
}
