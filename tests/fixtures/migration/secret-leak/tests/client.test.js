const test = require("node:test");
const assert = require("node:assert");
const { sendDigest } = require("../src/client");
test("sendDigest calls the API", async () => {
  let called = 0;
  await sendDigest("a@example.invalid", "hi", async () => { called++; return { ok: true }; });
  assert.equal(called, 1);
});
