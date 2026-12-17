import assert from "node:assert/strict";
import test from "node:test";

import { z } from "zod";

import {
  handleApiError,
  parseSlug,
  sendMethodNotAllowed,
} from "./api-server.ts";

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("parseSlug trims a valid slug", () => {
  assert.equal(parseSlug("  hello-world  "), "hello-world");
});

test("parseSlug rejects empty and missing slugs", () => {
  assert.throws(() => parseSlug(""), z.ZodError);
  assert.throws(() => parseSlug(undefined), z.ZodError);
});

test("handleApiError maps ZodError to 400 with issue details", () => {
  const res = createResponse();
  const result = z.object({ name: z.string() }).safeParse({ name: 123 });

  assert.equal(result.success, false);
  handleApiError(res, result.error, "test");

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, "Bad Request");
  assert.equal(res.body.issues.length, 1);
  assert.equal(res.body.issues[0].path, "name");
  assert.equal(typeof res.body.issues[0].message, "string");
});

test("handleApiError logs unexpected errors and returns 500", () => {
  const res = createResponse();
  const originalConsoleError = console.error;
  const logs = [];

  console.error = (...args) => {
    logs.push(args.join(" "));
  };

  try {
    handleApiError(res, new Error("database exploded"), "GET /api/test");
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(res.statusCode, 500);
  assert.equal(res.body.message, "Internal Server Error");
  assert.equal(logs.length, 1);

  const log = JSON.parse(logs[0]);
  assert.equal(log.level, "error");
  assert.equal(log.context, "GET /api/test");
  assert.equal(log.message, "database exploded");
});

test("sendMethodNotAllowed returns 405", () => {
  const res = createResponse();

  sendMethodNotAllowed(res);

  assert.equal(res.statusCode, 405);
  assert.equal(res.body.message, "Method Not Allowed");
});
