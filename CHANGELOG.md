# Changelog

## 2026-12-21 — Patchouli Lite

- Add a standalone skill for chat review, vault search and file-based card updates without an MCP server.
- Share the full plugin's Markdown format, dated folders and wikilinks. Include copyable output for hosts without vault access.
- Check the Lite example against the full plugin's parser, search and update logic.

## 2026-12-21 — Patchouli v2.0.0 open-source release

- License Patchouli under MIT and include notices for bundled dependencies.
- Install prebuilt runtime files from a ZIP or checkout with Node.js and the Codex CLI.
- Use an original bookmark badge for the public release. Preserve custom Obsidian styles.
- Keep local validation records out of source distributions.

### 2026-12-15 — Review cards as notes

- Put Summary and Core first. Edit Markdown blocks and formulas in place, with sources and properties folded below the note.
- Check edited groups automatically, keep confirmation explicit and reject superseded reviews.
- Show existing and same-group links together. Open an existing card read-only or follow a peer link and its backlink.

### 2026-12-15 — Edit formulas in place

- Click an inline or display formula to edit its LaTeX. Moving focus away renders it again and keeps changes in the draft. Other formulas and surrounding text stay rendered.
- Use **Markdown** for full-field edits. Both editors close automatically on blur.

### 2026-10-26 — Readable formulas and cross-directory review

- Default Markdown fields to rendered reading mode; explicit Edit/Done toggles expose source only when needed and retain exact LaTeX through save.
- Add per-member vault-relative `destinationDirectory` for new cards, without changing global configuration. Keep updates in place and all members in one review; support up to 64 members without an eight-card truncation.

### 2026-10-23 — Paged previews and fewer fragmented cards

- Add Previous/Next controls, page count, direct jump and a bounded scrolling body to group review; preserve edits, selections and refresh-before-save behavior across pages.
- Use the review UI as the sole preview when displayed; keep full conversational review for unavailable UI hosts. Align skill, server/tool instructions and widget description.
- Consolidate small branches and brief clarifications; retain substantive prerequisite/domain/technical boundaries, standalone concepts and sustained clarification. Apply the same guidance to compact drafts.

### 2026-10-16 — Chinese card polishing

- Bundle the user-supplied Codex adaptation of `humanizer-zh`, with its MIT license, references, fixtures and structure checker, for macOS and Windows.
- Apply it to Chinese card prose after drafting/merging and connection selection, before preview, including checkpoint-derived cards and revised previews. Preserve meaning, technical content and protected fields; never rewrite a confirmed payload.

### 2026-09-16 — Cross-platform installation

- Select the native macOS or Windows MCP launcher on the target machine.
- Support fast-forward updates from a clean Git checkout.

### 2026-09-13 — Date and topic folders

- File new cards under a local date or an explicitly chosen topic and date.
- Preserve existing locations on update and search across date folders.

### 2026-09-09 — Connected capture in v2

- Review multiple concepts, edit Core and FYI, and select links between new and existing cards.
- Check for conflicting edits and retry partial saves without duplicating successful writes.
- Style cards in Obsidian with a scoped CSS snippet. Preserve custom styles.
- Retain unsaved checkpoint drafts when automatic capture stops.

### August–September 2026 — Initial release

- Add local vault configuration, Markdown cards, lexical search, preview and confirmed writes.
- Bundle the review interface, math rendering, MCP server and optional pre-compaction hooks.
