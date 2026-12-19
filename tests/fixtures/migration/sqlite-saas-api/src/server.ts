import Fastify from "fastify";
import { db } from "./db";

const app = Fastify();
const connection = db();

app.get("/api/tasks", async (req) => {
  const tenant = (req.headers["x-tenant-id"] as string) ?? "";
  return connection.prepare("select id, title, done from tasks where tenant_id = ?").all(tenant);
});

app.post("/api/tasks", async (req, reply) => {
  const body = req.body as { title: string };
  const tenant = (req.headers["x-tenant-id"] as string) ?? "";
  const info = connection.prepare("insert into tasks(tenant_id, title) values (?, ?)").run(tenant, body.title);
  return reply.code(201).send({ id: info.lastInsertRowid });
});

app.listen({ port: 8080, host: "0.0.0.0" });
