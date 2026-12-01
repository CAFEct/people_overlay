import { test } from "node:test";
import assert from "node:assert/strict";

import {
  formatCount,
  formatFull,
  SUFFIX_STYLE,
  type SuffixStyle,
} from "../src/lib/format-count.ts";

/* ------------------------------------------------------------------------ */
/* Required boundaries                                                       */
/* ------------------------------------------------------------------------ */

const BOUNDARIES: Array<[number, string]> = [
  [0, "0"],
  [999, "999"],
  [1000, "1k"],
  [1999, "1.9k"],
  [9999, "9.9k"],
  [10000, "10k"],
  [12345, "12k"],
  [999999, "999k"],
  [1000000, "1m"],
  [1203213, "1.2m"],
  [9999999, "9.9m"],
  [10000000, "10m"],
  [60000000, "60m"],
];

for (const [input, expected] of BOUNDARIES) {
  test(`formatCount(${input}) === ${JSON.stringify(expected)}`, () => {
    assert.equal(formatCount(input), expected);
  });
}

/* ------------------------------------------------------------------------ */
/* Format rules                                                              */
/* ------------------------------------------------------------------------ */

test("0-999 exact numbers", () => {
  assert.equal(formatCount(0), "0");
  assert.equal(formatCount(1), "1");
  assert.equal(formatCount(7), "7");
  assert.equal(formatCount(42), "42");
  assert.equal(formatCount(999), "999");
});

test("1,000-9,999 one decimal, trailing .0 removed", () => {
  assert.equal(formatCount(1000), "1k");
  assert.equal(formatCount(1001), "1k");
  assert.equal(formatCount(1099), "1k");
  assert.equal(formatCount(1100), "1.1k");
  assert.equal(formatCount(1980), "1.9k"); // truncate, not round up
  assert.equal(formatCount(1999), "1.9k");
  assert.equal(formatCount(5000), "5k");
  assert.equal(formatCount(5001), "5k");
  assert.equal(formatCount(5999), "5.9k");
  assert.equal(formatCount(9090), "9k"); // 9.09k -> floor -> 9.0k -> 9k
  assert.equal(formatCount(9999), "9.9k");
});

test("10,000-999,999 no decimals", () => {
  assert.equal(formatCount(10000), "10k");
  assert.equal(formatCount(10999), "10k");
  assert.equal(formatCount(11000), "11k");
  assert.equal(formatCount(12345), "12k");
  assert.equal(formatCount(49999), "49k");
  assert.equal(formatCount(50000), "50k");
  assert.equal(formatCount(99999), "99k");
  assert.equal(formatCount(999999), "999k"); // never 1000k
});

test("1,000,000-9,999,999 one decimal, trailing .0 removed", () => {
  assert.equal(formatCount(1000000), "1m");
  assert.equal(formatCount(1000001), "1m");
  assert.equal(formatCount(1203213), "1.2m");
  assert.equal(formatCount(1999999), "1.9m");
  assert.equal(formatCount(5000000), "5m");
  assert.equal(formatCount(5000001), "5m");
  assert.equal(formatCount(9999999), "9.9m"); // never 10m from truncation
});

test("10,000,000+ no decimals", () => {
  assert.equal(formatCount(10000000), "10m");
  assert.equal(formatCount(10999999), "10m");
  assert.equal(formatCount(12000000), "12m");
  assert.equal(formatCount(60000000), "60m");
  assert.equal(formatCount(250000000), "250m");
  assert.equal(formatCount(123456789), "123m");
});

/* ------------------------------------------------------------------------ */
/* Truncation (floor), never round up                                        */
/* ------------------------------------------------------------------------ */

test("always truncate, never round up", () => {
  // just below boundaries stay below
  assert.equal(formatCount(999.99), "999");
  assert.equal(formatCount(9999.99), "9.9k");
  assert.equal(formatCount(99999.99), "99k");
  assert.equal(formatCount(999999.99), "999k");
  assert.equal(formatCount(999999.999), "999k");
  assert.equal(formatCount(9999999.99), "9.9m");
  assert.equal(formatCount(9999999.999), "9.9m");

  // 999,999 -> 999k, not 1000k
  assert.equal(formatCount(999999), "999k");
  // 1,980 -> 1.9k
  assert.equal(formatCount(1980), "1.9k");
});

test("fractional raw values (mid-animation frames) are floored", () => {
  assert.equal(formatCount(7.9), "7");
  assert.equal(formatCount(9999.99), "9.9k");
  assert.equal(formatCount(11999.5), "11k"); // 10k+ bracket: no decimals
  assert.equal(formatCount(11999.9999), "11k");
  assert.equal(formatCount(12000.0001), "12k");
  assert.equal(formatCount(12345.67), "12k");
  assert.equal(formatCount(1000000.5), "1m");
  assert.equal(formatCount(1203213.99), "1.2m");
  assert.equal(formatCount(60000000.9), "60m");
});

test("compact output flips smoothly across boundaries as raw value climbs", () => {
  // k-low -> k-high boundary: 9.9k -> 10k at raw=10000
  assert.equal(formatCount(9999), "9.9k");
  assert.equal(formatCount(9999.99), "9.9k");
  assert.equal(formatCount(10000), "10k");

  // k-high boundary: 11k -> 12k at raw=12000
  assert.equal(formatCount(11999), "11k");
  assert.equal(formatCount(11999.99), "11k");
  assert.equal(formatCount(12000), "12k");
  assert.equal(formatCount(12001), "12k");
  assert.equal(formatCount(12010), "12k");

  // k -> m boundary: 999k -> 1m at raw=1000000 (never 1000k)
  assert.equal(formatCount(999999), "999k");
  assert.equal(formatCount(999999.99), "999k");
  assert.equal(formatCount(1000000), "1m");

  // m-low -> m-high boundary: 9.9m -> 10m at raw=10000000
  assert.equal(formatCount(9999999), "9.9m");
  assert.equal(formatCount(9999999.99), "9.9m");
  assert.equal(formatCount(10000000), "10m");
});

/* ------------------------------------------------------------------------ */
/* Suffix config constant                                                    */
/* ------------------------------------------------------------------------ */

test("SUFFIX_STYLE is a single config constant, lowercase by default", () => {
  const style: SuffixStyle = SUFFIX_STYLE;
  assert.equal(style, "lower");
  assert.ok(style === "lower" || style === "upper");
});

test("lowercase suffixes k/m by default", () => {
  assert.match(formatCount(1000), /k$/);
  assert.match(formatCount(1000000), /m$/);
  assert.equal(formatCount(1000).endsWith("k"), true);
  assert.equal(formatCount(1000000).endsWith("m"), true);
});

/* ------------------------------------------------------------------------ */
/* Full format (?format=full): exact number with separators                  */
/* ------------------------------------------------------------------------ */

test("formatFull shows exact number with separators", () => {
  assert.equal(formatFull(0), "0");
  assert.equal(formatFull(7), "7");
  assert.equal(formatFull(999), "999");
  assert.equal(formatFull(1000), "1,000");
  assert.equal(formatFull(12000), "12,000");
  assert.equal(formatFull(50000), "50,000");
  assert.equal(formatFull(12345), "12,345");
  assert.equal(formatFull(999999), "999,999");
  assert.equal(formatFull(1000000), "1,000,000");
  assert.equal(formatFull(1203213), "1,203,213");
  assert.equal(formatFull(9999999), "9,999,999");
  assert.equal(formatFull(10000000), "10,000,000");
  assert.equal(formatFull(60000000), "60,000,000");
  assert.equal(formatFull(250000000), "250,000,000");
});

test("formatFull floors fractional inputs", () => {
  assert.equal(formatFull(1234.9), "1,234");
  assert.equal(formatFull(999.999), "999");
});

/* ------------------------------------------------------------------------ */
/* Mock values (as served by /api/mock) format correctly                     */
/* ------------------------------------------------------------------------ */

test("mock values in /api/mock format correctly (compact + full)", () => {
  // viewers 50000, likes 12000, subs 60000000
  assert.equal(formatCount(50000), "50k");
  assert.equal(formatCount(12000), "12k");
  assert.equal(formatCount(60000000), "60m");

  assert.equal(formatFull(50000), "50,000");
  assert.equal(formatFull(12000), "12,000");
  assert.equal(formatFull(60000000), "60,000,000");

  // plus small values
  assert.equal(formatCount(0), "0");
  assert.equal(formatCount(5), "5");
  assert.equal(formatCount(7), "7");
  assert.equal(formatCount(12), "12");
  assert.equal(formatCount(42), "42");
  assert.equal(formatCount(328), "328");
  assert.equal(formatCount(999), "999");
});
