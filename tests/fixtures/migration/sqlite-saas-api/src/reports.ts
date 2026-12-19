import { db } from "./db";
export function tenantSummary(): { tenant_id: string; open: number }[] {
  return db().prepare("select tenant_id, sum(case when done = 0 then 1 else 0 end) as open from tasks group by tenant_id").all() as { tenant_id: string; open: number }[];
}
