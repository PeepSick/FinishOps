const test = require("node:test");
const assert = require("node:assert");
const { convertLine } = require("../src/convert");
test("formats a valid timestamp", () => {
  assert.equal(convertLine("2026-01-02T03:04:05Z UTC"), "2026-01-02 03:04:05 (UTC)");
});
