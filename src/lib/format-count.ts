/**
 * Stats number formatting (PURE function, no I/O).
 * Canonical implementation lives at lib/format-count.ts; this re-export keeps
 * the `@/lib/format-count` import path (this repo uses Next.js `src/` layout).
 */
export { formatCount, formatFull, SUFFIX_STYLE } from "../../lib/format-count.ts";
export type { SuffixStyle } from "../../lib/format-count.ts";
