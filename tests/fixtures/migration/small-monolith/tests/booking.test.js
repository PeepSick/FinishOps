const test = require("node:test");
const assert = require("node:assert");
test("booking module loads", () => { assert.ok(require("../src/booking/service")); });
