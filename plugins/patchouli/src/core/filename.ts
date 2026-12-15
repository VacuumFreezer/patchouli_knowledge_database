import { PatchouliError } from "./errors.js";

const WINDOWS_INVALID_FILENAME = /[<>:"/\\|?*\u0000-\u001F\u007F]+/gu;
const WINDOWS_RESERVED_NAME = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?$/iu;

export function sanitizeTitleToFilename(title: string): string {
  if (typeof title !== "string" || title.trim().length === 0) {
    throw new PatchouliError("VALIDATION_ERROR", "title must be a non-empty string.", {
      field: "title",
    });
  }

  let stem = title
    .normalize("NFKC")
    .replace(WINDOWS_INVALID_FILENAME, "-")
    .replace(/\s+/gu, " ")
    .replace(/-+/gu, "-")
    .replace(/(?:-\s*){2,}/gu, "-")
    .replace(/^[.\s-]+|[.\s-]+$/gu, "");

  if (stem.length === 0) {
    throw new PatchouliError("VALIDATION_ERROR", "title does not contain any filename-safe characters.", {
      field: "title",
    });
  }

  if (WINDOWS_RESERVED_NAME.test(stem)) stem = `_${stem}`;
  stem = Array.from(stem).slice(0, 116).join("").replace(/[.\s]+$/gu, "");
  // APFS and other Unix filesystems limit UTF-8 filename bytes, not JS characters.
  while (new Blob([stem]).size > 236) {
    stem = Array.from(stem).slice(0, -1).join("");
  }
  stem = stem.replace(/[.\s]+$/gu, "");
  if (stem.length === 0) {
    throw new PatchouliError("VALIDATION_ERROR", "title does not produce a valid filename.", {
      field: "title",
    });
  }
  return `${stem}.md`;
}
