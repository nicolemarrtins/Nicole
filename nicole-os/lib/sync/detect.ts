import { SECTIONS, SYNC_HEADER } from "./format";

const NAMES = Object.values(SECTIONS).flat().join("|");
const HEADING = new RegExp(`^\\s*(?:#{1,6}\\s*)?(?:\\*\\*)?(${NAMES})(?:\\*\\*)?\\s*:?\\s*(?:\\*\\*)?\\s*$`, "im");

/** Cheap client-side check: is this pasted text a Nicole OS Sync? (Needs the header, or PROJECT + a section.) */
export function looksLikeSync(text: string): boolean {
  if (text.toUpperCase().includes(SYNC_HEADER)) return true;
  if (!/^\s*(?:#{1,6}\s*)?(?:\*\*)?project(?:\*\*)?\s*:/im.test(text)) return false;
  const lines = text.split(/\n/);
  let headings = 0;
  for (const l of lines) if (HEADING.test(l) || new RegExp(`^\\s*(?:#{1,6}\\s*)?(${NAMES})\\s*:`, "i").test(l)) headings++;
  return headings >= 1;
}
