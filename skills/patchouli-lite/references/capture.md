# Capture and update

## Decide what to keep

1. Inventory what the user actually learned. Follow an explicit grouping or count. Otherwise prefer a few substantial cards in discussion order. Split a well-developed prerequisite, distinct method or sustained line of questions only if it can be reviewed on its own. Keep brief clarifications and tightly coupled steps together. A byte-pair encoding lesson that develops Unicode in depth may need two related cards. A single token-count exercise belongs in FYI.
2. Search the agreed base across dates using the [inquiry workflow](inquiry.md). Read plausible matches and their existing links. Offer to update the same concept in place. A shared title alone cannot justify merging. When scope or access limits the search, state the limit.
3. Draft using the [v2 card format](card-template.md). Preserve the user's useful questions, corrections, assumptions, formulas and unresolved uncertainty. Paraphrase in the user's language. In Chinese, prefer specific verbs and concise sentences, preserving technical terms, qualifiers, code and math. Assign categories per concept. Reuse the user's spelling.
4. Consider links to existing cards and between proposed peers. Explain each dependency, contrast or application. Keep unrelated notes separate. One directed wikilink creates an Obsidian backlink automatically. Never edit the target note just to add a reverse link.

## Choose the destination

- Keep updates in their existing files. For new cards, use the selected base. If given only the vault root, propose `Patchouli/` as the base and show it in the review. Honor an explicit exact folder.
- By default add one folder for the local date. For 2026-09-13 use `Sep_13_26`. With an explicitly supplied topic of `tokenization` use `tokenization_Sep1326` instead. Use English month abbreviations and two-digit day and year. Never infer a topic from content, append another date to an already dated destination, or move an update into today's folder.
- Number new titles in discussion order, e.g. `01 Unicode`, `02 Byte-level BPE`. Continue numbering for the same session in the same folder. Keep established names when updating. Use short portable filenames matching the title with a `.md` suffix. Avoid path separators, control characters, Windows device names, wikilink delimiters and trailing spaces or dots. Show the exact proposed filename if it differs.
- Resolve paths against the approved vault and base. Reject traversal, absolute child paths, ambiguous case or Unicode aliases, and symlinks or junctions that could escape the scope. Check existing parent directories before creating any missing component. If containment is uncertain, return Markdown for manual placement.

## Review before saving

Show the destination and complete Markdown of each proposed new card. For updates show the current path, a short explanation and an exact diff or complete replacement. Include all proposed links and their reasons. Make it easy to select a subset. An initial “save this” starts a review. One explicit “save all” or “都保存” after review approves the displayed selection.

Keep previews in chat, including when the user requests changes. No temporary files, new folders, configuration changes or vault writes during review. If a peer is omitted, remove links to it. Show changed content or destinations for confirmation before saving. Respect cancellation.

## Apply the reviewed selection

1. Before writing, check every target and link again. Compare each update with the full original content read for review. If it changed, reload it, reconcile and present a new review. Stop on a filename collision, ambiguous identity or changed scope. Never silently append suffixes, overwrite a different file or invent link targets.
2. Create only the approved directories and notes. Use create-only writes for new files and an exact-match edit or version-aware replacement for updates. Prefer atomic file operations when supported. Use reliable host-generated UUIDs and timestamps. If safe writes or metadata generation are unavailable, provide the Markdown and identify any fields requiring completion.
3. For updates, retain the original path, `id`, `created_at`, custom metadata, other CSS classes, user sections, useful earlier content and valid links. Set `updated_at` at the confirmed edit. Preserve unrelated formatting. Leave legacy notes intact unless conversion was explicitly reviewed.
4. Reopen each changed note. Verify identity, reviewed content and link targets. Report saved paths, skipped cards and any failures. A group can partially succeed. On retry inspect what exists, preserve completed files, and review outstanding changes without duplicating writes.
