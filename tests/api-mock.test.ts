import { test } from "node:test";
import assert from "node:assert/strict";

import { GET } from "../src/app/api/mock/route.ts";
import {
  buildMockStats,
  MOCK_VIEWERS,
  MOCK_LIKES,
  MOCK_SUBS,
  MOCK_SMALL_VIEWERS,
  MOCK_SMALL_LIKES,
  MOCK_SMALL_SUBS,
} from "../src/lib/mock-stats.ts";
import { formatCount, formatFull } from "../src/lib/format-count.ts";

const req = (path: string) => new Request(`http://localhost${path}`);

/* ------------------------------------------------------------------------ */
/* Constants                                                                 */
/* ------------------------------------------------------------------------ */

test("mock constants match required values", () => {
  assert.equal(MOCK_VIEWERS, 50000);
  assert.equal(MOCK_LIKES, 12000);
  assert.equal(MOCK_SUBS, 60000000);
});

/* ------------------------------------------------------------------------ */
/* GET /api/mock                                                             */
/* ------------------------------------------------------------------------ */

test("GET /api/mock returns viewers 50000, likes 12000, subs 60000000", async () => {
  const res = await GET(req("/api/mock"));
  assert.equal(res.ok, true);
  const body = (await res.json()) as Record<string, unknown>;

  assert.equal(body.viewers, 50000);
  assert.equal(body.likes, 12000);
  assert.equal(body.subs, 60000000);
  assert.equal(body.isLive, true);
  assert.equal(typeof body.updatedAt, "string");
});

test("GET /api/mock no-store header", async () => {
  const res = await GET(req("/api/mock"));
  assert.match(res.headers.get("Cache-Control") ?? "", /no-store/);
});

test("mock values in /api/mock format correctly", async () => {
  const res = await GET(req("/api/mock"));
  const body = (await res.json()) as { viewers: number; likes: number; subs: number };

  assert.equal(formatCount(body.viewers), "50k");
  assert.equal(formatCount(body.likes), "12k");
  assert.equal(formatCount(body.subs), "60m");

  assert.equal(formatFull(body.viewers), "50,000");
  assert.equal(formatFull(body.likes), "12,000");
  assert.equal(formatFull(body.subs), "60,000,000");
});

/* ------------------------------------------------------------------------ */
/* Small values                                                              */
/* ------------------------------------------------------------------------ */

test("GET /api/mock?small=1 returns small values", async () => {
  const res = await GET(req("/api/mock?small=1"));
  const body = (await res.json()) as { viewers: number; likes: number; subs: number };

  assert.equal(body.viewers, MOCK_SMALL_VIEWERS);
  assert.equal(body.likes, MOCK_SMALL_LIKES);
  assert.equal(body.subs, MOCK_SMALL_SUBS);

  // small values stay exact
  assert.equal(formatCount(body.viewers), `${body.viewers}`);
  assert.equal(formatCount(body.likes), `${body.likes}`);
  assert.equal(formatCount(body.subs), `${body.subs}`);
});

test("GET /api/mock accepts small-value overrides", async () => {
  const res = await GET(req("/api/mock?viewers=7&likes=3&subs=999"));
  const body = (await res.json()) as { viewers: number; likes: number; subs: number };

  assert.equal(body.viewers, 7);
  assert.equal(body.likes, 3);
  assert.equal(body.subs, 999);

  assert.equal(formatCount(body.viewers), "7");
  assert.equal(formatCount(body.likes), "3");
  assert.equal(formatCount(body.subs), "999");
});

test("GET /api/mock ignores invalid overrides, keeps defaults", async () => {
  const res = await GET(req("/api/mock?viewers=abc&likes=&subs=-5"));
  const body = (await res.json()) as { viewers: number; likes: number; subs: number };

  assert.equal(body.viewers, MOCK_VIEWERS); // invalid -> default
  assert.equal(body.likes, MOCK_LIKES); // empty -> default
  assert.equal(body.subs, 0); // negative clamped to 0
});

/* ------------------------------------------------------------------------ */
/* Pure builder                                                              */
/* ------------------------------------------------------------------------ */

test("buildMockStats is pure with required defaults", () => {
  const a = buildMockStats({ updatedAt: "2026-01-01T00:00:00.000Z" });
  assert.deepEqual(a, {
    viewers: 50000,
    likes: 12000,
    subs: 60000000,
    updatedAt: "2026-01-01T00:00:00.000Z",
    isLive: true,
  });

  // small
  const s = buildMockStats({ small: true, updatedAt: "2026-01-01T00:00:00.000Z" });
  assert.equal(s.viewers, MOCK_SMALL_VIEWERS);
  assert.equal(s.likes, MOCK_SMALL_LIKES);
  assert.equal(s.subs, MOCK_SMALL_SUBS);
});
