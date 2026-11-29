import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAttachment, MAX_ATTACHMENT_BYTES } from "../src/lib/attachment-policy.ts";

const file = (size: number, type: string, name = "lesson.pdf") => ({ size, type, name });

test("accepts a supported PDF within the limit", () => {
  assert.deepEqual(evaluateAttachment(file(2048, "application/pdf")), { accepted: true, reason: "supported" });
});

test("rejects missing files", () => {
  assert.equal(evaluateAttachment(null).reason, "missing");
});

test("rejects files over 10 MB", () => {
  assert.equal(evaluateAttachment(file(MAX_ATTACHMENT_BYTES + 1, "application/pdf")).reason, "too-large");
});

test("rejects unsupported MIME types", () => {
  assert.equal(evaluateAttachment(file(2048, "image/png")).reason, "unsupported-type");
});
