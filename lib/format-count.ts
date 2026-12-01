/**
 * Re-export of the pure count formatter.
 * Canonical implementation lives in src/lib/format-count.ts (this repo uses
 * the Next.js `src/` layout); this thin alias keeps `lib/format-count`
 * importable as well.
 */
export {
  formatCount,
  formatFull,
  SUFFIX_STYLE,
} from "../src/lib/format-count";

export type { SuffixStyle } from "../src/lib/format-count";
