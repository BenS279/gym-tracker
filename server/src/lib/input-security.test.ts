import assert from "node:assert/strict";
import {
  assertSafePlainText,
  containsDangerousMarkup,
  validateDisplayName,
  validateMessageBody,
  validateRelativeAppPath,
} from "./input-security.js";
import { validatePhotoDataUrl } from "./photo-validation.js";

assert.equal(containsDangerousMarkup('<script>alert(1)</script>'), true);
assert.equal(containsDangerousMarkup("Use < 50kg"), false);
assert.equal(containsDangerousMarkup("javascript:alert(1)"), true);

assert.throws(() => validateDisplayName("<img onerror=alert(1)>"));
assert.equal(validateDisplayName("  Alex Coach  "), "Alex Coach");
assert.equal(validateMessageBody("Hello coach"), "Hello coach");

assert.equal(validateRelativeAppPath("/coach/settings", "/coach/settings"), "/coach/settings");
assert.throws(() => validateRelativeAppPath("https://evil.test", "/coach/settings"));
assert.throws(() => validateRelativeAppPath("/../admin", "/coach/settings"));

assert.throws(() =>
  assertSafePlainText("hello\x00world", { maxLength: 20, fieldName: "Test" })
);

const tinyPng =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
assert.equal(validatePhotoDataUrl(tinyPng)?.startsWith("data:image/png"), true);

const fakePng =
  "data:image/png;base64,AAECAwQFBgcICQoLDA0ODw==";
assert.throws(() => validatePhotoDataUrl(fakePng));

console.log("input-security tests passed");
