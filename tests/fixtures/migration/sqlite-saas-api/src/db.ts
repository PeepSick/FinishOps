import Database from "better-sqlite3";
export function db(): Database.Database {
  const conn = new Database(process.env.DATABASE_PATH ?? "/data/teamtasks.sqlite");
  conn.pragma("journal_mode = WAL");
  conn.exec(`create table if not exists tenants (id text primary key, name text not null);
             create table if not exists tasks (id integer primary key, tenant_id text not null, title text, done integer default 0);
             create index if not exists idx_tasks_tenant on tasks(tenant_id);`);
  return conn;
}
