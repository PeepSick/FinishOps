import "dotenv/config";
import { db } from "../src/db";
import { users } from "../src/db/schema";
import { hashPassword } from "../src/lib/password";
import { eq } from "drizzle-orm";

async function main() {
  const username = (process.argv[2] ?? "admin").trim().toLowerCase();
  const password = process.argv[3];

  if (!password || password.length < 6) {
    console.error(
      "Usage: npm run create-user <username> <password(6+ characters)>",
    );
    process.exit(1);
  }

  const passwordHash = hashPassword(password);
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (existing.length) {
    await db.update(users).set({ passwordHash }).where(eq(users.username, username));
    console.log(`Password for user "${username}" updated.`);
  } else {
    await db.insert(users).values({ username, passwordHash });
    console.log(`User "${username}" created.`);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
