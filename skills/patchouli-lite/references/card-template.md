# Patchouli v2 Markdown

Keep the English field names and six section headings in this order in every language. This complete example uses a hypothetical lesson with a previously verified peer card.

```markdown
---
cssclasses: ["patchouli-card"]
id: "2c9ced72-0eb1-46e0-b8b4-ed501c87026a"
title: "02 UTF-8"
categories: ["Encoding"]
created_at: "2026-09-13T14:20:00Z"
source_types: ["chat"]
---

# 02 UTF-8

## Summary

UTF-8 stores a Unicode scalar value as one to four bytes.

## Core

The leading byte tells a decoder how long a valid sequence is. ASCII values use one byte. In longer sequences the remaining bytes begin with the bits `10`. Counting bytes can therefore give a different result from counting code points.

### Why can a visible character take more than four bytes?

A single grapheme can combine multiple code points. Each has its own encoded sequence.

## FYI

The character 中 is U+4E2D. Its three UTF-8 bytes are `E4 B8 AD`.

## Evidence

- The worked example maps one code point to three bytes. — Current conversation

## Connections

- [[01 Unicode|01 Unicode]] — Unicode defines the values that UTF-8 encodes.

## Sources

- chat: Current conversation
```

## Adapt the example

- Replace all sample values and links. Generate a fresh UUID for each new file and use an ISO 8601 creation time with `Z` or an explicit offset. Include `updated_at` only on update. Never recycle the sample identity. In a copy-only draft lacking reliable values, clearly mark unresolved metadata and explain how to fill it before import.
- Keep the YAML delimiters on their own lines. Quote strings with JSON-style escaping. Keep categories and source types as distinct string lists, using `[]` when empty. Trim duplicates without renaming categories. Match the H1 to the title.
- Write a concise Summary and a self-contained Core with reasoning, qualifications and mechanisms. Use `###` or deeper subheadings inside sections, fenced code, `$...$` and `$$...$$` for math. Keep worked exercises, model-specific figures and secondary examples in FYI.
- Put `_None._` under any empty optional section. Support evidence with short paraphrased claims and truthful source labels. List only actual sources with types such as `chat`, `text` or `markdown`. Use URLs only when supplied or verified.
- Use `[[filename|title]]` for an unambiguous peer in the same folder. For other folders or duplicate names use a vault-relative target without the `.md` extension, e.g. `[[Notes/Sep_13_26/01 Unicode|01 Unicode]]`. Use only verified files or peers included in the approved batch. Never invent a source or relationship to fill a section.
