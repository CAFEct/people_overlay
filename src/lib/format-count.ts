/**
 * Stats number formatting (PURE function, no I/O).
 *
 * Compact count formatting for the stats bar. Values are always TRUNCATED
 * (floor), never rounded up, so a counter can never overstate.
 *
 * Brackets (n = floored integer value):
 *   0-999            exact number:            7, 999
 *   1,000-9,999      one decimal, trim .0:   1.2k, 5k, 9.9k
 *   10,000-999,999   no decimals:             12k, 50k, 999k
 *   1,000,000-9,999,999 one decimal, trim .0: 1.2m, 5m
 *   10,000,000+      no decimals:             12m, 60m, 250m
 *
 * Truncation examples: 1,980 -> 1.9k; 999,999 -> 999k (never 1000k);
 * 9,999,999 -> 9.9m; 9,999,999.99 -> 9.9m.
 *
 * Fractional inputs (e.g. a value mid-animation) are floored first, so the
 * displayed count never overstates the underlying raw value.
 */

export type SuffixStyle = "lower" | "upper";

/**
 * Single config constant for suffix casing. "lower" -> k/m, "upper" -> K/M.
 * Switch this one value to change every suffix everywhere.
 */
export const SUFFIX_STYLE: SuffixStyle = "lower";

const SUFFIXES: Record<SuffixStyle, { k: string; m: string }> = {
  lower: { k: "k", m: "m" },
  upper: { k: "K", m: "M" },
};

const K_SUFFIX = SUFFIXES[SUFFIX_STYLE].k;
const M_SUFFIX = SUFFIXES[SUFFIX_STYLE].m;

const THOUSAND = 1_000;
const TEN_THOUSAND = 10_000;
const MILLION = 1_000_000;
const TEN_MILLION = 10_000_000;

/** Floor to integer; non-finite -> 0. */
function toFlooredInt(n: number): number {
  return Number.isFinite(n) ? Math.floor(n) : 0;
}

/** Format an integer count of tenths (e.g. 19 -> "1.9", 10 -> "1", 99 -> "9.9"). */
function formatTenths(tenths: number, suffix: string): string {
  const whole = Math.floor(tenths / 10);
  const frac = tenths % 10;
  const num = frac === 0 ? `${whole}` : `${whole}.${frac}`;
  return `${num}${suffix}`;
}

/**
 * Compact count string. Pure; truncates (floor), never rounds up.
 */
export function formatCount(raw: number): string {
  const n = toFlooredInt(raw);

  if (n >= TEN_MILLION) {
    return `${Math.floor(n / MILLION)}${M_SUFFIX}`;
  }
  if (n >= MILLION) {
    // one decimal, truncated: floor to nearest 100_000 then emit tenths of a million
    return formatTenths(Math.floor(n / 100_000), M_SUFFIX);
  }
  if (n >= TEN_THOUSAND) {
    return `${Math.floor(n / THOUSAND)}${K_SUFFIX}`;
  }
  if (n >= THOUSAND) {
    // one decimal, truncated: floor to nearest 100 then emit tenths of a thousand
    return formatTenths(Math.floor(n / 100), K_SUFFIX);
  }
  return `${n}`;
}

/**
 * Exact number with thousands separators (no compaction, no truncation of
 * digits beyond flooring a fractional input). Used for ?format=full.
 */
export function formatFull(raw: number): string {
  const n = toFlooredInt(raw);
  const sign = n < 0 ? "-" : "";
  const digits = Math.abs(n).toString();
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
