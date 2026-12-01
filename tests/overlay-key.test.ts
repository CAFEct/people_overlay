import { test } from "node:test";
import assert from "node:assert/strict";

import { overlayKeyMatches } from "../src/lib/overlay-key.ts";

function request(key: string | null, header?: string): { url: URL; headers: Headers } {
  const url = new URL("https://example.test/api/stats");
  if (key !== null) url.searchParams.set("key", key);
  const headers = new Headers();
  if (header !== undefined) headers.set("x-overlay-key", header);
  return { url, headers };
}

test("no OVERLAY_SECRET configured -> open access", () => {
  process.env.OVERLAY_SECRET = "";
  const r = request(null);
  assert.equal(overlayKeyMatches(r.url, r.headers), true);
});

test("matching ?key= is accepted", () => {
  process.env.OVERLAY_SECRET = "s3cret";
  const r = request("s3cret");
  assert.equal(overlayKeyMatches(r.url, r.headers), true);
});

test("matching x-overlay-key header is accepted", () => {
  process.env.OVERLAY_SECRET = "s3cret";
  const r = request(null, "s3cret");
  assert.equal(overlayKeyMatches(r.url, r.headers), true);
});

test("wrong key is rejected", () => {
  process.env.OVERLAY_SECRET = "s3cret";
  const r = request("wrong");
  assert.equal(overlayKeyMatches(r.url, r.headers), false);
});

test("missing key is rejected", () => {
  process.env.OVERLAY_SECRET = "s3cret";
  const r = request(null);
  assert.equal(overlayKeyMatches(r.url, r.headers), false);
});

test("different-length keys are rejected without throwing", () => {
  process.env.OVERLAY_SECRET = "s3cret";
  const r = request("s3cret-longer-value");
  assert.equal(overlayKeyMatches(r.url, r.headers), false);
});

test("empty provided key with secret configured is rejected", () => {
  process.env.OVERLAY_SECRET = "s3cret";
  const r = request("");
  assert.equal(overlayKeyMatches(r.url, r.headers), false);
});
