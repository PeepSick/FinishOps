import { expect, it } from "vitest";
import { openLedger } from "../src/db";
import { addTransaction, balance } from "../src/ledger";
it("adds and sums transactions", () => {
  const db = openLedger(":memory:");
  db.prepare("insert into accounts(id, name) values (1, 'cash')").run();
  addTransaction(db, 1, 1250, "coffee");
  expect(balance(db, 1)).toBe(1250);
});
