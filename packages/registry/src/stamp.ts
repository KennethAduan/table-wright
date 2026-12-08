import { createHash } from "node:crypto";
import { SITE_URL } from "./canonical";

/** The CLI is not on npm yet, so the notice points at the guide for running it from a clone. */
const NOTICE = `// You own this file. To pull in upstream changes, run the CLI from a clone: ${SITE_URL}/docs/installation/cli`;
const STAMP = /^\/\/ tablewright: (\S+)@(\S+) \(sha:([0-9a-f]+)\)\n\/\/ You own this file\.[^\n]*\n/;

/** A BOM and CRLF line endings (an editor or Git on Windows) are not edits: the stamp is checked on the LF text without a BOM. */
export function normalizeText(text: string) {
  return text.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
}

/** First 7 hex characters of the SHA-256 of a file body (the file without its stamp), as LF text without a BOM. */
export function shortSha(body: string) {
  return createHash("sha256").update(normalizeText(body)).digest("hex").slice(0, 7);
}

/** Spec §11: two comment lines on top of every copied file. */
export function addStamp(path: string, version: string, body: string) {
  return `// tablewright: ${path}@${version} (sha:${shortSha(body)})\n${NOTICE}\n${body}`;
}

export interface ParsedStamp {
  path: string;
  version: string;
  sha: string;
  body: string;
}

/** `null` when the file has no stamp. */
export function parseStamp(content: string): ParsedStamp | null {
  const text = normalizeText(content);
  const match = STAMP.exec(text);
  if (!match) return null;
  return { path: match[1]!, version: match[2]!, sha: match[3]!, body: text.slice(match[0].length) };
}

/** A file is edited when its body no longer matches the stamped hash, or it has no stamp. */
export function isEdited(content: string) {
  const stamp = parseStamp(content);
  return !stamp || shortSha(stamp.body) !== stamp.sha;
}
