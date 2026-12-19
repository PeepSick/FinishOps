import { expect, it } from "vitest";
import { db } from "../src/db";
it("creates a task row", () => {
  const c = db();
  c.prepare("insert into tenants(id, name) values ('t1', 'Acme')").run();
  c.prepare("insert into tasks(tenant_id, title) values ('t1', 'ship')").run();
  expect(c.prepare("select count(*) as n from tasks where tenant_id = 't1'").get()).toEqual({ n: 1 });
});
