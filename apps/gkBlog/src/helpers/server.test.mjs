import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { getClientIp, getSessionId } from "./server.ts";

const createRequest = (headers) => ({ headers });

test("getClientIp prefers the first x-forwarded-for address", () => {
  const req = createRequest({
    "x-forwarded-for": "203.0.113.10, 10.0.0.1",
    "x-real-ip": "198.51.100.7",
  });

  assert.equal(getClientIp(req), "203.0.113.10");
});

test("getClientIp falls back to x-real-ip and then localhost", () => {
  assert.equal(
    getClientIp(createRequest({ "x-real-ip": "198.51.100.7" })),
    "198.51.100.7",
  );
  assert.equal(getClientIp(createRequest({})), "localhost");
});

test("getSessionId hashes the client IP with the configured salt", () => {
  const previousSalt = process.env.SALT_IP_ADDRESS;
  process.env.SALT_IP_ADDRESS = "test-salt";

  try {
    const req = createRequest({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" });
    const expected = createHash("sha256")
      .update("203.0.113.10test-salt", "utf-8")
      .digest("hex");

    assert.equal(getSessionId(req), expected);
    assert.equal(getSessionId(req), getSessionId(req));
  } finally {
    if (previousSalt === undefined) {
      delete process.env.SALT_IP_ADDRESS;
    } else {
      process.env.SALT_IP_ADDRESS = previousSalt;
    }
  }
});

test("getSessionId fails loudly when the salt is missing", () => {
  const previousSalt = process.env.SALT_IP_ADDRESS;
  delete process.env.SALT_IP_ADDRESS;

  try {
    assert.throws(
      () => getSessionId(createRequest({ "x-forwarded-for": "203.0.113.10" })),
      /SALT_IP_ADDRESS/,
    );
  } finally {
    if (previousSalt !== undefined) {
      process.env.SALT_IP_ADDRESS = previousSalt;
    }
  }
});
