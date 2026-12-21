<p><a href="README.md"><kbd><b>English</b></kbd></a> &nbsp; <a href="README.zh-CN.md"><kbd>简体中文</kbd></a></p>

# ![Patchouli](plugins/patchouli/assets/patchouli-launch.png) Patchouli

**Turn what you learn in conversation into knowledge worth revisiting.**

Patchouli turns a learning conversation into linked Markdown cards. Review the explanation, your questions and the proposed connections before saving to an Obsidian vault.

| Choose an edition | Review and storage | Best fit |
| --- | --- | --- |
| [Patchouli Lite](#patchouli-lite) | Chat preview and your agent's file tools | A portable skill with no MCP server. You can also copy the Markdown by hand. |
| [Full Codex plugin](#-installation-and-updates) | Interactive editor, local MCP server and optional checkpoints | Native macOS or Windows, especially for long sessions and concurrent edits |

## Patchouli Lite

[View on Skills.sh](https://www.skills.sh/vacuumfreezer/patchouli_knowledge_database/patchouli-lite) · [Full plugin release](https://github.com/VacuumFreezer/patchouli_knowledge_database/releases/latest)

Install [the standalone skill](skills/patchouli-lite/SKILL.md) from GitHub using the [Skills.sh CLI](https://skills.sh/docs/cli). Run this in the project where you want to use it. The installer needs `npx` and Git.

```sh
npx skills add VacuumFreezer/patchouli_knowledge_database --skill patchouli-lite -a codex
```

For Claude Code replace `-a codex` with `-a claude-code`. Omit the agent flag to choose a supported agent, or add `-g` for a user-wide installation. Lite itself ships only instructions, examples, UI metadata and the license. It uses the agent's existing permissions. No vault data is needed to install it.

Start a new session in the project and try these requests in Codex.

```text
$patchouli-lite Turn this discussion into linked cards. Show Markdown only.
$patchouli-lite Review these cards for my Obsidian vault in ./Vault under Notes.
$patchouli-lite Search ./Vault/Notes for UTF-8 and cite the notes you read.
```

Replace the example path with a vault you want the agent to access. After reviewing the drafts, say “save all” or choose specific cards. A host with read-only access can search and draft. Without file access, paste the relevant notes or copy the Markdown yourself. Lite checks for conflicts using the host's file tools. It has no background capture, shared plugin configuration or interactive widget.

Both editions use the same v2 Markdown. To switch to Full, configure the **same vault and base folder**. Existing cards stay in place. If both are installed, invoke `$patchouli-lite` or `$patchouli` explicitly. Use `npx skills remove patchouli-lite -a codex` to remove the project skill, adding `-g` for a global install. Your notes remain in the vault.

The rest of this guide covers the full Codex plugin.

## 📦 Installation and updates

Use native macOS or Windows with **Node.js 20.19+** (24 recommended) and a [Codex CLI](https://developers.openai.com/codex/cli/) that supports `codex plugin`. The installer uses the prebuilt local MCP server and both skills. Obsidian needs no community plugin. Hooks are optional for long conversations.

1. On GitHub select **Code → Download ZIP** and extract it. Open Terminal or PowerShell in the folder containing `install.mjs`.
2. Run the installer.

```sh
node install.mjs
```

3. Look for `SUCCESS` and `MCP: 17 tools available`. Start a **new Codex session** and ask `$patchouli Show my vault configuration.` You can configure a vault when you first save cards.

The installer checks the MCP server before registration, stores a runtime-only copy under `$CODEX_HOME/patchouli/marketplace` (default `~/.codex/patchouli/marketplace`), and registers `patchouli@patchouli-project` with Codex. It checks the enabled version, installed files and MCP startup. You can delete the extracted ZIP folder after success. Installation requires no Git, pnpm, Python or separate MCP setup.

### Update or migrate

- **ZIP** — Extract the newer ZIP and rerun `node install.mjs`. Unchanged runtime files reuse their version.
- **Git** — Clone [this repository](https://github.com/VacuumFreezer/patchouli_knowledge_database), then use `node install.mjs` for the first install. Run `node install.mjs --update` from a clean checkout for a fast-forward update. The legacy `node scripts/sync-install.mjs --no-pull` command still installs the current checkout.
- **Earlier personal installation** — If Codex lists `patchouli@personal` as active, remove that plugin with `codex plugin remove patchouli@personal` before installing the new one. Keep any other plugins in the personal marketplace. If the old marketplace points to a checkout, migrate before replacing that checkout.

### Check or uninstall

Run `node install.mjs --check` to test the bundled MCP and CLI without registering anything. If the CLI cannot be found, set `CODEX_CLI_PATH` to the full path of the Codex executable. Check `codex plugin --help` if your CLI lacks these commands. If the review UI is unavailable, ask for a text preview.

```sh
codex plugin remove patchouli@patchouli-project
codex plugin marketplace remove patchouli-project
```

Uninstalling leaves your notes, vault settings, local configuration and drafts in place. After removing the marketplace you can delete its copy under `$CODEX_HOME/patchouli/marketplace`. See [data and scope](#data-and-scope) below.

## 📝 Your first capture

Tell Patchouli where your vault is and what you want to keep, directly in your Codex conversation:

```text
$patchouli Turn what I have understood in this conversation into cards for review.
My vault is /Users/me/ExampleVault; save the cards under NLP.
Keep my key questions and clarifications, and put specific exercises and examples in FYI.
```

On Windows, use a local path such as `C:\Users\me\ExampleVault`. Patchouli also accepts clear natural-language requests, so you do not need to memorize tool names.

1. **Discuss a subject.** Learn, ask follow-up questions, and check your understanding in the current session. You can also provide learning notes to organize.
2. **Request a capture.** Patchouli identifies independent concepts, searches existing cards, and proposes new cards or updates.
3. **Review them together.** Inspect the full card group, destinations, and connection reasons. Edit content, titles, and selected links.
4. **Confirm the save.** Say “save all” after reviewing, or use the save button in the review interface.
5. **Open Obsidian.** Read your cards and follow their links to revisit related concepts.

The preview puts **Summary** and **Core** directly below the title and destination. Click a paragraph or formula to edit it in place. Move focus away to restore formatting. The pencil opens the whole section in Markdown. Sources and Properties start collapsed.

Use Previous, Next or the page counter to move between cards. **Connections** shows both existing notes and cards in this review. Click a title to read an existing note or jump to a peer. Incoming links appear separately. Edits survive paging across folders in the same vault. Groups hold up to 64 cards, with numbered groups for larger captures.

Edited groups are checked automatically. After editing in the preview, use **Save all selected cards** when the check completes. Patchouli only writes the reviewed selection after confirmation. The chat shows a full text preview only when the interactive review is unavailable.

### One conversation can produce several cards

If a discussion of tokenization explores Unicode in depth, Patchouli separates the concepts: one card explains tokenization, another covers character encoding, and a connection explains their relationship.

Without a requested count, Patchouli prefers fewer substantial cards. Small branches (such as brief CBOW/Skip-gram introductions within Word2Vec) and brief clarifications in three or fewer questions stay with their parent. Developed prerequisites from another domain, clear technical transitions, important standalone concepts, or sustained clarification can justify a separate card. More than three questions is a depth signal, not an automatic split; substantial families such as PPO and GRPO can stand separately.

## What goes into a card?

Cards preserve understanding and reasoning in a structure that separates essentials from supporting detail:

| Content | Purpose |
| --- | --- |
| **Summary** | A concise statement of the most useful takeaway |
| **Core · Key points** | A self-contained explanation of mechanisms, conditions, distinctions, formulas, and essential reasoning |
| **Core · Your questions and clarifications** | Optional subsections organized around what confused you, how it was clarified, and what remains unresolved |
| **FYI · Examples and extras** | Specific exercises, examples, model- or version-specific figures, and secondary applications |
| **Evidence / Sources** | Supporting evidence and references you can revisit |
| **Connections** | Links to related cards, with an explanation of each relationship |

For example, a tokenization card could use the following body structure. A complete card also includes evidence and sources:

```markdown
# Byte-level BPE

## Summary
Byte-level BPE starts from bytes and builds tokens by merging frequent adjacent pieces.

## Core
### Key points
Text is encoded as UTF-8 bytes, then combined into tokens using learned merge rules.
A token can span multiple characters or cover only part of a character's bytes.

### My questions and clarifications
**Why isn't one emoji necessarily one token?**
Characters, UTF-8 bytes, and tokens have different boundaries, so visible character
counts do not directly determine token counts.

## FYI
### Exercises and examples
Keep the sample strings, tokenization results, and verification steps from this discussion here.

## Connections
- [[Unicode and UTF-8]] — Understanding how characters become bytes helps explain byte-level tokenization.
```

Your questions can be retained as a Core subsection; they are not a separate fixed metadata field. Cards support formulas, code blocks, and tables. In Obsidian's reading view, properties and duplicate inline titles are hidden to keep the focus on the content.

## 🔎 Search and knowledge questions

Ask questions directly against your knowledge base:

```text
$patchouli Based on my vault, why does character count differ from token count?
Please cite the relevant cards.
```

Patchouli searches for cards, reads the relevant content, and builds an answer with references to supporting cards. When the vault does not contain enough evidence, it makes that gap explicit.

Search uses local keyword matching across titles, categories, and body text, with no vector database required. The current Codex agent explains concepts and judges their relationships.

## 🔗 Connections and evolving knowledge

Patchouli considers both **existing vault cards** and **unsaved cards in the current capture**. During preview, it proposes prerequisite, explanation, application, or contrast relationships with specific reasons. You can keep or deselect these connections.

Connections use native Obsidian `[[wikilinks]]`, making them available through links, backlinks, and the graph view. Concepts from the same conversation are checked for relationships, without forcing a connection between every pair.

When new understanding belongs to an existing concept, update its card:

```text
$patchouli Use our latest discussion to expand the existing Byte-level BPE card.
Show me a preview of the update first.
```

Updates also require review and confirmation. They preserve the card's identity, creation time, and unrelated custom content. If another edit changes a card after preview, Patchouli reports a conflict instead of overwriting changes you have not reviewed.

## 📚 Obsidian integration and folders

Cards are Markdown files in your chosen vault and base folder. Patchouli adds one folder level for newly created cards, using the current local date:

| What you specify | Example destination |
| --- | --- |
| A vault and base folder, without an explicit topic | `Notes/Sep_13_26/` |
| An explicit topic of `tokenization` | `NLP/tokenization_Sep1326/` |

“Daily update” alone does not count as an explicit topic, and category tags do not automatically become topics. No extra `Patchouli` directory is added beneath your chosen base folder. Updates keep existing cards in their original folders, and search covers the configured base folder and its subfolders.

In a vault with an existing `.obsidian` configuration, Patchouli installs and enables a dedicated CSS snippet that provides:

- Clear section and subsection hierarchy, with distinct Core and FYI styling.
- A small Patchouli icon to the left of the title.
- Hidden properties and duplicate titles in reading view, while metadata remains in the Markdown file.

Styles are scoped to cards with the `patchouli-card` class. No additional theme or community plugin is required. The vault's Markdown files remain the durable knowledge store, editable in Obsidian or any text editor.

## 🧠 Long conversations and the Compact Hook

At the start of a longer learning discussion, explicitly launch Patchouli:

```text
$patchouli launch
```

The small Patchouli icon and **Patchouli capture active** indicate that checkpoints are active for the current task. When Codex emits `PreCompact` before compressing context, the enabled and trusted Hook distills private drafts from the session transcript, aiming to retain important mechanisms, formulas, judgments, and unresolved questions.

These drafts stay outside your vault. When you later request a capture, Patchouli combines them with the current conversation to prepare a review. Card contents are saved only after you confirm.

- **Launch is scoped to the task.** Start it separately for a new learning session. Ordinary card capture does not require a prior launch.
- **Ending the session stops automatic checkpoints.** Outstanding drafts remain available in the original task; launch again to resume automatic checkpoints.
- **The Hook depends on host support and trust settings.** A timeout or failure produces a warning without blocking normal context compaction.

Checkpoints preserve knowledge you can continue organizing; they are not a complete, verbatim conversation backup.

## Skill and MCP tools

For everyday use, a single **`patchouli` skill** routes requests into launch, capture/update, or knowledge inquiry workflows. MCP tools handle local retrieval, previews, and file operations. You generally do not need to call them directly.

The bundled **[`humanizer-zh`](plugins/patchouli/skills/humanizer-zh/SKILL.md)** skill polishes Chinese card prose before review, including updates and cards recovered from checkpoints. It removes empty or repetitive wording while preserving meaning, uncertainty, terminology, formulas, code, and references. The preview shows the polished content; saving does not trigger another rewrite. Both macOS and Windows installations include this skill.

| Capability | Main tools |
| --- | --- |
| Vault configuration | `configure_vault`, `get_configuration` |
| Search and reading | `search_cards`, `get_card`, `list_categories` |
| Connection candidates | `suggest_links` |
| Group preview and save | `preview_capture`, `save_capture` |
| Individual card creation and updates | `preview_card`, `save_card`, `preview_card_update`, `update_card` |
| Activation and draft management | `launch_patchouli`, `get_patchouli_status`, `get_checkpoint_drafts`, `stop_patchouli`, `discard_checkpoint_drafts` |

See the [skill instructions](plugins/patchouli/skills/patchouli/SKILL.md) for complete workflows and [MCP tool registration](plugins/patchouli/src/mcp/register-tools.ts) for the implementation.

## Data and scope

- **Model use.** Codex processes the current conversation, supplied material and retrieved notes as needed. With a trusted Hook, explicit `$patchouli launch` enables automatic checkpoints for this task. Before compaction, the Hook sends user and assistant messages and previous drafts to an additional `codex exec` invocation. This may use network access and model quota.
- **Local state.** The default directory is `~/Library/Application Support/Patchouli` on macOS and `%APPDATA%\Patchouli` on Windows. It contains `configuration.json` with the vault path and `session-checkpoints/` with private drafts. Ending the session or calling `stop_patchouli` stops automatic capture. To explicitly delete drafts, request `discard_checkpoint_drafts` in the original task.
- **Vault changes.** When configuring a vault that has `.obsidian`, Patchouli attempts to install `.obsidian/snippets/patchouli-cards-v2.css` and enable it in `.obsidian/appearance.json`. This may happen before a preview. Creating and updating cards requires confirmation. You can disable the snippet in Obsidian's Appearance settings after uninstalling.

## Development and licensing

See [CONTRIBUTING.md](CONTRIBUTING.md) for builds, tests and packaging. Patchouli uses the [MIT License](LICENSE). The bundled [humanizer-zh](plugins/patchouli/skills/humanizer-zh/LICENSE) retains its original MIT notice. See [third-party notices](plugins/patchouli/THIRD_PARTY_NOTICES.txt) for dependencies and fonts.

For help, open an [issue](https://github.com/VacuumFreezer/patchouli_knowledge_database/issues) with your operating system, installation error, or reproduction steps. Remove private conversations and sensitive paths before sharing logs. See the [changelog](CHANGELOG.md) for release history.
