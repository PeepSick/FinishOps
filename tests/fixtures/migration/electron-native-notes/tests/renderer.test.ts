import { describe, expect, it } from "vitest";
import { formatTitle } from "../src/renderer/format";

describe("formatTitle", () => {
  it("trims long titles", () => expect(formatTitle("  hello   world  ")).toBe("hello world"));
});
