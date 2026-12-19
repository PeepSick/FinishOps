import { getSessionUser } from "@/lib/auth";
import Intro from "@/components/Intro";
import Console from "@/components/Console";

// Generated dynamically on every request because the session cookie is read.
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (user) return <Console username={user.username} />;
  return <Intro />;
}
