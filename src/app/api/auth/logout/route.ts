import { clearSessionResponse, getSessionUser } from "@/lib/auth/session";
import { appendAuditLog, mutateDb } from "@/lib/db/store";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await mutateDb((db) => {
      appendAuditLog(db, user, "LOGOUT", "STAFF", user.id);
    });
  }
  return clearSessionResponse();
}
